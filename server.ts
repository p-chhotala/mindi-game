import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  EMOTE_PRESETS,
  type ActiveEmote,
  type ClientMessage,
  type HandState,
  type MatchScore,
  type NextRoundVote,
  type RoomConfig,
  type RoomStatus,
  type SeatIndex,
  type SeatInfo,
  type ServerMessage,
} from './src/game/types';
import {
  createInitialMatchScore,
  createNewHand,
  declineRevealTrump,
  getNextSeat,
  getTeamForSeat,
  playCard,
  projectTableView,
  resolveCompletedTrick,
  revealHiddenTrump,
  selectHiddenTrump,
} from './src/game/engine';
import {
  BOT_NAMES,
  chooseBotCard,
  chooseBotHiddenTrump,
  shouldBotRevealTrump,
} from './src/game/bot';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function generateRoomCode(existing: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!existing.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function sanitizeName(raw: string): string {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned || 'Player';
}

interface RoomState {
  roomCode: string;
  hostPlayerId: string;
  config: RoomConfig;
  status: RoomStatus;
  seats: [SeatInfo, SeatInfo, SeatInfo, SeatInfo];
  matchScore: MatchScore;
  nextRoundVotes: Partial<Record<SeatIndex, NextRoundVote>>;
  hand: HandState | null;
  dealerSeat: SeatIndex;
  sockets: Map<string, WebSocket>; // playerId -> ws
  actionTimer: ReturnType<typeof setTimeout> | null;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
  disconnectBotTimers: Map<string, ReturnType<typeof setTimeout>>;
}

interface SocketMeta {
  playerId: string | null;
  roomCode: string | null;
}

const rooms = new Map<string, RoomState>();
const socketMeta = new WeakMap<WebSocket, SocketMeta>();

function sendMsg(ws: WebSocket | undefined, msg: ServerMessage) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    // Ignore transient send errors on closing sockets
  }
}

function getSeatNames(room: RoomState): Record<SeatIndex, string> {
  return {
    0: room.seats[0].name,
    1: room.seats[1].name,
    2: room.seats[2].name,
    3: room.seats[3].name,
  };
}

function broadcastState(room: RoomState) {
  for (const seat of room.seats) {
    if (!seat.playerId) continue;
    const ws = room.sockets.get(seat.playerId);
    if (!ws) continue;
    const view = projectTableView({
      roomCode: room.roomCode,
      isOnline: true,
      hostPlayerId: room.hostPlayerId,
      myPlayerId: seat.playerId,
      mySeat: seat.seat,
      config: room.config,
      status: room.status,
      seats: room.seats,
      matchScore: room.matchScore,
      nextRoundVotes: room.nextRoundVotes,
      hand: room.hand,
    });
    sendMsg(ws, { type: 'state:sync', state: view });
  }
}

function tryAdvanceIfAllHumansAgreed(room: RoomState): boolean {
  if (room.status !== 'hand_summary' || !room.hand) return false;
  const humanSeats = room.seats.filter((s) => s.playerId !== null && !s.isBot);
  if (humanSeats.length === 0) return false;
  const allAgreed = humanSeats.every((s) => room.nextRoundVotes[s.seat] === 'agree');
  if (!allAgreed) return false;

  const nextHandNum = room.hand.handNumber + 1;
  room.dealerSeat = getNextSeat(room.dealerSeat);
  room.status = 'playing';
  room.nextRoundVotes = {};
  room.hand = createNewHand(nextHandNum, room.config.mode, room.dealerSeat);
  broadcastState(room);
  scheduleNextEngineStep(room);
  return true;
}

function clearRoomTimers(room: RoomState) {
  if (room.actionTimer) {
    clearTimeout(room.actionTimer);
    room.actionTimer = null;
  }
  if (room.cleanupTimer) {
    clearTimeout(room.cleanupTimer);
    room.cleanupTimer = null;
  }
  for (const timer of room.disconnectBotTimers.values()) {
    clearTimeout(timer);
  }
  room.disconnectBotTimers.clear();
}

function scheduleRoomCleanupIfEmpty(room: RoomState) {
  const anyConnected = room.seats.some((s) => s.playerId && s.connected);
  if (anyConnected) {
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
    return;
  }
  if (room.cleanupTimer) return;
  room.cleanupTimer = setTimeout(() => {
    const stillEmpty = room.seats.every((s) => !s.playerId || !s.connected);
    if (stillEmpty) {
      clearRoomTimers(room);
      rooms.delete(room.roomCode);
    }
  }, 120_000);
}

function scheduleNextEngineStep(room: RoomState) {
  if (room.actionTimer) {
    clearTimeout(room.actionTimer);
    room.actionTimer = null;
  }
  const hand = room.hand;
  if (!hand || room.status !== 'playing') return;

  // Pause after 4th card so players see the trick winner and watch cards sweep to the winner
  if (hand.phase === 'trick_resolve') {
    room.actionTimer = setTimeout(() => {
      room.actionTimer = null;
      if (!room.hand || room.hand.phase !== 'trick_resolve') return;
      const result = resolveCompletedTrick(room.hand, room.matchScore, getSeatNames(room));
      room.hand = result.hand;
      room.matchScore = result.matchScore;
      if (result.handFinished) {
        room.status = 'hand_summary';
        room.nextRoundVotes = {};
      }
      broadcastState(room);
      if (!result.handFinished) {
        scheduleNextEngineStep(room);
      }
    }, 1300);
    return;
  }

  if (hand.phase !== 'choose_trump' && hand.phase !== 'playing') return;

  const activeSeat = room.seats[hand.currentTurnSeat];
  // Act automatically if seat is a bot OR a disconnected human who timed out to bot takeover
  if (!activeSeat.isBot) return;

  const delay = 1000;
  room.actionTimer = setTimeout(() => {
    room.actionTimer = null;
    if (!room.hand || room.status !== 'playing') return;
    const h = room.hand;
    const seatIdx = h.currentTurnSeat;
    const seatInfo = room.seats[seatIdx];
    if (!seatInfo.isBot) return;

    try {
      if (h.phase === 'choose_trump') {
        const cardId = chooseBotHiddenTrump(h, seatIdx, room.config.botDifficulty);
        room.hand = selectHiddenTrump(h, seatIdx, cardId, seatInfo.name);
        broadcastState(room);
        scheduleNextEngineStep(room);
        return;
      }

      if (h.phase === 'playing') {
        if (shouldBotRevealTrump(h, seatIdx, room.config.botDifficulty)) {
          room.hand = revealHiddenTrump(h, seatIdx, seatInfo.name);
          broadcastState(room);
          // 1-second pause after revealing trump before playing card
          room.actionTimer = setTimeout(() => {
            room.actionTimer = null;
            if (!room.hand || room.hand.phase !== 'playing') return;
            const cardId = chooseBotCard(room.hand, seatIdx, room.config.botDifficulty);
            room.hand = playCard(room.hand, seatIdx, cardId, seatInfo.name);
            broadcastState(room);
            scheduleNextEngineStep(room);
          }, 1000);
          return;
        }

        const cardId = chooseBotCard(h, seatIdx, room.config.botDifficulty);
        room.hand = playCard(room.hand, seatIdx, cardId, seatInfo.name);
        broadcastState(room);
        scheduleNextEngineStep(room);
      }
    } catch (err) {
      console.error('[Mindi Bot Error]', err);
    }
  }, delay);
}

function createEmptySeats(): [SeatInfo, SeatInfo, SeatInfo, SeatInfo] {
  return [
    { seat: 0, team: getTeamForSeat(0), name: 'Open Seat', isBot: false, playerId: null, connected: false },
    { seat: 1, team: getTeamForSeat(1), name: 'Open Seat', isBot: false, playerId: null, connected: false },
    { seat: 2, team: getTeamForSeat(2), name: 'Open Seat', isBot: false, playerId: null, connected: false },
    { seat: 3, team: getTeamForSeat(3), name: 'Open Seat', isBot: false, playerId: null, connected: false },
  ];
}

function detachPlayerFromRoom(ws: WebSocket, explicitLeave: boolean) {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.roomCode || !meta.playerId) return;

  const room = rooms.get(meta.roomCode);
  const playerId = meta.playerId;
  meta.roomCode = null;
  meta.playerId = null;

  if (!room) return;
  if (room.sockets.get(playerId) === ws) {
    room.sockets.delete(playerId);
  }

  const seat = room.seats.find((s) => s.playerId === playerId);
  if (!seat) return;

  if (room.status === 'waiting') {
    seat.playerId = null;
    seat.name = 'Open Seat';
    seat.connected = false;
    seat.isBot = false;

    if (room.hostPlayerId === playerId) {
      const nextHuman = room.seats.find((s) => s.playerId && s.connected);
      if (nextHuman && nextHuman.playerId) {
        room.hostPlayerId = nextHuman.playerId;
      }
    }
    broadcastState(room);
    scheduleRoomCleanupIfEmpty(room);
    return;
  }

  // Active game or hand summary
  seat.connected = false;
  if (explicitLeave) {
    seat.isBot = true;
    seat.name = `${seat.name} (Bot)`;
    delete room.nextRoundVotes[seat.seat];
    if (room.hostPlayerId === playerId) {
      const nextHuman = room.seats.find((s) => s.playerId && s.connected);
      if (nextHuman && nextHuman.playerId) {
        room.hostPlayerId = nextHuman.playerId;
      }
    }
    if (!tryAdvanceIfAllHumansAgreed(room)) {
      broadcastState(room);
      scheduleNextEngineStep(room);
    }
    scheduleRoomCleanupIfEmpty(room);
  } else {
    // Grace window for network hiccup / page refresh before bot steps in
    broadcastState(room);
    const existingTimer = room.disconnectBotTimers.get(playerId);
    if (existingTimer) clearTimeout(existingTimer);
    const timer = setTimeout(() => {
      room.disconnectBotTimers.delete(playerId);
      if (!seat.connected) {
        seat.isBot = true;
        delete room.nextRoundVotes[seat.seat];
        if (!tryAdvanceIfAllHumansAgreed(room)) {
          broadcastState(room);
          scheduleNextEngineStep(room);
        }
      }
    }, 12_000);
    room.disconnectBotTimers.set(playerId, timer);
    scheduleRoomCleanupIfEmpty(room);
  }
}

function handleMessage(ws: WebSocket, msg: ClientMessage) {
  const meta = socketMeta.get(ws) ?? { playerId: null, roomCode: null };
  socketMeta.set(ws, meta);

  switch (msg.type) {
    case 'room:create': {
      detachPlayerFromRoom(ws, true);
      const existingCodes = new Set(rooms.keys());
      const roomCode = generateRoomCode(existingCodes);
      const playerId = String(msg.playerId || '').slice(0, 48);
      if (!playerId) {
        sendMsg(ws, { type: 'room:error', message: 'Invalid player session.' });
        return;
      }
      const playerName = sanitizeName(msg.playerName);
      const seats = createEmptySeats();
      seats[0] = {
        seat: 0,
        team: 0,
        name: playerName,
        isBot: false,
        playerId,
        connected: true,
      };

      const room: RoomState = {
        roomCode,
        hostPlayerId: playerId,
        config: {
          mode: msg.config?.mode === 'katte' ? 'katte' : 'hide',
          botDifficulty: msg.config?.botDifficulty === 'casual' ? 'casual' : 'pro',
        },
        status: 'waiting',
        seats,
        matchScore: createInitialMatchScore(),
        nextRoundVotes: {},
        hand: null,
        dealerSeat: 3, // So Seat 0 is initial trumpChooserSeat (getNextSeat(3) = 0)
        sockets: new Map([[playerId, ws]]),
        actionTimer: null,
        cleanupTimer: null,
        disconnectBotTimers: new Map(),
      };

      rooms.set(roomCode, room);
      meta.playerId = playerId;
      meta.roomCode = roomCode;
      broadcastState(room);
      return;
    }

    case 'room:join':
    case 'room:reconnect': {
      const code = String(msg.roomCode || '').trim().toUpperCase();
      const playerId = String(msg.playerId || '').slice(0, 48);
      const playerName = sanitizeName(msg.playerName);

      const room = rooms.get(code);
      if (!room) {
        sendMsg(ws, {
          type: 'room:error',
          message: `Table "${code}" was not found. Check the 6-letter code or create a new table.`,
        });
        return;
      }

      // Check if player already owns a seat (reconnect / resume)
      let seat = room.seats.find((s) => s.playerId === playerId);
      if (seat) {
        const dcTimer = room.disconnectBotTimers.get(playerId);
        if (dcTimer) {
          clearTimeout(dcTimer);
          room.disconnectBotTimers.delete(playerId);
        }
        seat.connected = true;
        seat.isBot = false;
        seat.name = playerName;
        room.sockets.set(playerId, ws);
        meta.playerId = playerId;
        meta.roomCode = code;
        scheduleRoomCleanupIfEmpty(room);
        broadcastState(room);
        return;
      }

      if (msg.type === 'room:reconnect') {
        sendMsg(ws, { type: 'room:error', message: 'Previous seat is no longer available.' });
        return;
      }

      if (room.status !== 'waiting') {
        // Allow replacing an AI bot seat mid-match if there is one!
        const botSeat = room.seats.find((s) => s.isBot && !s.playerId);
        if (!botSeat) {
          sendMsg(ws, { type: 'room:error', message: 'This table is already full and in progress.' });
          return;
        }
        botSeat.playerId = playerId;
        botSeat.name = playerName;
        botSeat.isBot = false;
        botSeat.connected = true;
        room.sockets.set(playerId, ws);
        meta.playerId = playerId;
        meta.roomCode = code;
        scheduleRoomCleanupIfEmpty(room);
        broadcastState(room);
        return;
      }

      const openSeat = room.seats.find((s) => !s.playerId);
      if (!openSeat) {
        sendMsg(ws, { type: 'room:error', message: 'This table already has 4 players.' });
        return;
      }

      openSeat.playerId = playerId;
      openSeat.name = playerName;
      openSeat.isBot = false;
      openSeat.connected = true;
      room.sockets.set(playerId, ws);
      meta.playerId = playerId;
      meta.roomCode = code;
      scheduleRoomCleanupIfEmpty(room);
      broadcastState(room);
      return;
    }

    case 'room:leave': {
      detachPlayerFromRoom(ws, true);
      sendMsg(ws, { type: 'room:left' });
      return;
    }

    default:
      break;
  }

  // Remaining actions require an active room & player
  if (!meta.roomCode || !meta.playerId) return;
  const room = rooms.get(meta.roomCode);
  if (!room) return;
  const senderSeat = room.seats.find((s) => s.playerId === meta.playerId);
  if (!senderSeat) return;

  switch (msg.type) {
    case 'room:switch_seat': {
      if (room.status !== 'waiting') return;
      const targetIdx = msg.seat;
      if (targetIdx < 0 || targetIdx > 3) return;
      const targetSeat = room.seats[targetIdx];
      if (targetSeat.playerId !== null) return;

      targetSeat.playerId = senderSeat.playerId;
      targetSeat.name = senderSeat.name;
      targetSeat.connected = senderSeat.connected;
      targetSeat.isBot = false;

      senderSeat.playerId = null;
      senderSeat.name = 'Open Seat';
      senderSeat.connected = false;
      senderSeat.isBot = false;

      broadcastState(room);
      return;
    }

    case 'room:update_config': {
      if (room.status !== 'waiting') return;
      if (room.hostPlayerId !== meta.playerId) return;
      room.config = {
        mode: msg.config?.mode === 'katte' ? 'katte' : 'hide',
        botDifficulty: msg.config?.botDifficulty === 'casual' ? 'casual' : 'pro',
      };
      broadcastState(room);
      return;
    }

    case 'room:start': {
      if (room.status !== 'waiting') return;
      if (room.hostPlayerId !== meta.playerId) return;

      // Backfill unoccupied seats with named Computer Bots
      const usedNames = new Set(room.seats.map((s) => s.name.toLowerCase()));
      let botIdx = 0;
      for (const s of room.seats) {
        if (!s.playerId) {
          while (botIdx < BOT_NAMES.length && usedNames.has(BOT_NAMES[botIdx].toLowerCase())) {
            botIdx++;
          }
          const bName = BOT_NAMES[botIdx % BOT_NAMES.length];
          botIdx++;
          usedNames.add(bName.toLowerCase());
          s.isBot = true;
          s.name = `${bName} (Bot)`;
          s.connected = true;
        }
      }

      room.status = 'playing';
      room.nextRoundVotes = {};
      room.hand = createNewHand(1, room.config.mode, room.dealerSeat);
      broadcastState(room);
      scheduleNextEngineStep(room);
      return;
    }

    case 'room:next_hand': {
      // Online games require unanimous agreement from all seated human players
      if (room.status !== 'hand_summary' || !room.hand) return;
      room.nextRoundVotes[senderSeat.seat] = 'agree';
      if (!tryAdvanceIfAllHumansAgreed(room)) {
        broadcastState(room);
      }
      return;
    }

    case 'room:vote_next_round': {
      if (room.status !== 'hand_summary' || !room.hand) return;
      room.nextRoundVotes[senderSeat.seat] = msg.vote === 'decline' ? 'decline' : 'agree';
      if (!tryAdvanceIfAllHumansAgreed(room)) {
        broadcastState(room);
      }
      return;
    }

    case 'game:select_trump': {
      if (!room.hand || room.status !== 'playing') return;
      try {
        room.hand = selectHiddenTrump(room.hand, senderSeat.seat, msg.cardId, senderSeat.name);
        broadcastState(room);
        scheduleNextEngineStep(room);
      } catch (err) {
        sendMsg(ws, { type: 'room:error', message: (err as Error).message });
      }
      return;
    }

    case 'game:reveal_trump': {
      if (!room.hand || room.status !== 'playing') return;
      try {
        room.hand = revealHiddenTrump(room.hand, senderSeat.seat, senderSeat.name);
        broadcastState(room);
        scheduleNextEngineStep(room);
      } catch (err) {
        sendMsg(ws, { type: 'room:error', message: (err as Error).message });
      }
      return;
    }

    case 'game:decline_reveal': {
      if (!room.hand || room.status !== 'playing') return;
      room.hand = declineRevealTrump(room.hand, senderSeat.seat);
      broadcastState(room);
      return;
    }

    case 'game:play_card': {
      if (!room.hand || room.status !== 'playing') return;
      try {
        room.hand = playCard(room.hand, senderSeat.seat, msg.cardId, senderSeat.name);
        broadcastState(room);
        scheduleNextEngineStep(room);
      } catch (err) {
        sendMsg(ws, { type: 'room:error', message: (err as Error).message });
      }
      return;
    }

    case 'room:emote': {
      const preset = EMOTE_PRESETS.find((e) => e.id === msg.presetId);
      if (!preset) return;
      const emote: ActiveEmote = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        seat: senderSeat.seat,
        presetId: preset.id,
        label: preset.label,
        symbol: preset.symbol,
        timestamp: Date.now(),
      };
      for (const sock of room.sockets.values()) {
        sendMsg(sock, { type: 'room:emote', emote });
      }
      return;
    }
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false });
      return;
    }
    const occupied = room.seats.filter((s) => s.playerId !== null).length;
    res.json({
      exists: true,
      roomCode: room.roomCode,
      status: room.status,
      mode: room.config.mode,
      players: occupied,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    socketMeta.set(ws, { playerId: null, roomCode: null });

    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(String(raw)) as ClientMessage;
        handleMessage(ws, parsed);
      } catch {
        sendMsg(ws, { type: 'room:error', message: 'Invalid message payload.' });
      }
    });

    ws.on('close', () => {
      detachPlayerFromRoom(ws, false);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Mindi Club server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Mindi Club server:', err);
  process.exit(1);
});
