import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveEmote,
  ClientMessage,
  EMOTE_PRESETS,
  HandState,
  MatchScore,
  NextRoundVote,
  RoomConfig,
  RoomStatus,
  SeatIndex,
  SeatInfo,
  ServerMessage,
  TableViewState,
} from '../game/types';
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
} from '../game/engine';
import {
  BOT_NAMES,
  chooseBotCard,
  chooseBotHiddenTrump,
  shouldBotRevealTrump,
} from '../game/bot';
import { clubSound } from '../utils/sound';

function getOrCreatePlayerId(): string {
  if (typeof window === 'undefined') return 'local-player';
  const existing = window.sessionStorage.getItem('mindi_player_id');
  if (existing) return existing;
  const fresh = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  window.sessionStorage.setItem('mindi_player_id', fresh);
  return fresh;
}

export function getSavedPlayerName(): string {
  if (typeof window === 'undefined') return 'You';
  return window.localStorage.getItem('mindi_player_name') || '';
}

export function savePlayerName(name: string) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem('mindi_player_name', name.trim().slice(0, 18));
}

interface SoloInternalState {
  config: RoomConfig;
  status: RoomStatus;
  seats: [SeatInfo, SeatInfo, SeatInfo, SeatInfo];
  matchScore: MatchScore;
  hand: HandState;
  dealerSeat: SeatIndex;
}

export function useMindiGame() {
  const playerIdRef = useRef<string>(getOrCreatePlayerId());
  const [tableState, setTableState] = useState<TableViewState | null>(null);
  const [activeEmotes, setActiveEmotes] = useState<ActiveEmote[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<boolean>(false);
  const [wsConnected, setWsConnected] = useState<boolean>(false);

  // Refs for local Solo engine & WebSocket lifecycle
  const soloRef = useRef<SoloInternalState | null>(null);
  const soloTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeOnlineRoomRef = useRef<{ roomCode: string; playerName: string } | null>(null);
  const prevSoundSnapRef = useRef<{
    playsLen: number;
    trumpRevealed: boolean;
    tricksPlayed: number;
    handPhase: string | null;
    mindisCount: number;
  }>({ playsLen: 0, trumpRevealed: false, tricksPlayed: 0, handPhase: null, mindisCount: 0 });

  const pushEmote = useCallback((emote: ActiveEmote) => {
    setActiveEmotes((prev) => {
      if (prev.some((e) => e.id === emote.id)) return prev;
      return [...prev.filter((e) => e.seat !== emote.seat), emote];
    });
    clubSound.playEmotePop();
    setTimeout(() => {
      setActiveEmotes((prev) => prev.filter((e) => e.id !== emote.id));
    }, 2600);
  }, []);

  // Trigger audio feedback cleanly whenever authoritative state transitions
  useEffect(() => {
    const h = tableState?.hand;
    if (!h) {
      prevSoundSnapRef.current = {
        playsLen: 0,
        trumpRevealed: false,
        tricksPlayed: 0,
        handPhase: null,
        mindisCount: 0,
      };
      return;
    }

    const prev = prevSoundSnapRef.current;
    const playsLen = h.currentTrick.plays.length;
    const mindisCount = h.teamMindis[0].length + h.teamMindis[1].length;

    if (prev.handPhase === null && h.phase !== null) {
      clubSound.playDealRustle();
    } else if (!prev.trumpRevealed && h.trumpRevealed) {
      clubSound.playTrumpReveal();
    } else if (playsLen > prev.playsLen) {
      clubSound.playCardSnap();
    }

    if (mindisCount > prev.mindisCount) {
      clubSound.playMindiCapture();
    } else if (h.tricksPlayed > prev.tricksPlayed && h.phase !== 'hand_complete') {
      clubSound.playTrickSweep();
    }

    if (prev.handPhase !== 'hand_complete' && h.phase === 'hand_complete' && h.summary) {
      clubSound.playHandVictory(h.summary.isKot);
    }

    prevSoundSnapRef.current = {
      playsLen,
      trumpRevealed: h.trumpRevealed,
      tricksPlayed: h.tricksPlayed,
      handPhase: h.phase,
      mindisCount,
    };
  }, [tableState]);

  const clearSoloTimers = useCallback(() => {
    if (soloTimerRef.current) {
      clearTimeout(soloTimerRef.current);
      soloTimerRef.current = null;
    }
  }, []);

  const syncSoloView = useCallback(() => {
    const solo = soloRef.current;
    if (!solo) return;
    setTableState(
      projectTableView({
        roomCode: null,
        isOnline: false,
        hostPlayerId: playerIdRef.current,
        myPlayerId: playerIdRef.current,
        mySeat: 0,
        config: solo.config,
        status: solo.status,
        seats: solo.seats,
        matchScore: solo.matchScore,
        hand: solo.hand,
      })
    );
  }, []);

  const scheduleSoloBotStep = useCallback(() => {
    clearSoloTimers();
    const solo = soloRef.current;
    if (!solo || solo.status !== 'playing') return;

    const seatNames: Record<SeatIndex, string> = {
      0: solo.seats[0].name,
      1: solo.seats[1].name,
      2: solo.seats[2].name,
      3: solo.seats[3].name,
    };

    if (solo.hand.phase === 'trick_resolve') {
      soloTimerRef.current = setTimeout(() => {
        const s = soloRef.current;
        if (!s || s.hand.phase !== 'trick_resolve') return;
        const result = resolveCompletedTrick(s.hand, s.matchScore, seatNames);
        s.hand = result.hand;
        s.matchScore = result.matchScore;
        if (result.handFinished) {
          s.status = 'hand_summary';
        }
        syncSoloView();
        if (!result.handFinished) {
          scheduleSoloBotStep();
        }
      }, 1300);
      return;
    }

    if (solo.hand.phase !== 'choose_trump' && solo.hand.phase !== 'playing') return;

    const activeSeat = solo.hand.currentTurnSeat;
    if (!solo.seats[activeSeat].isBot) return;

    const delay = 1000;
    soloTimerRef.current = setTimeout(() => {
      const s = soloRef.current;
      if (!s || s.status !== 'playing') return;
      const h = s.hand;
      const seatIdx = h.currentTurnSeat;
      if (!s.seats[seatIdx].isBot) return;

      if (h.phase === 'choose_trump') {
        const cardId = chooseBotHiddenTrump(h, seatIdx, s.config.botDifficulty);
        s.hand = selectHiddenTrump(h, seatIdx, cardId, s.seats[seatIdx].name);
        syncSoloView();
        scheduleSoloBotStep();
        return;
      }

      if (h.phase === 'playing') {
        if (shouldBotRevealTrump(h, seatIdx, s.config.botDifficulty)) {
          s.hand = revealHiddenTrump(h, seatIdx, s.seats[seatIdx].name);
          syncSoloView();
          soloTimerRef.current = setTimeout(() => {
            const s2 = soloRef.current;
            if (!s2 || s2.hand.phase !== 'playing') return;
            const cId = chooseBotCard(s2.hand, seatIdx, s2.config.botDifficulty);
            s2.hand = playCard(s2.hand, seatIdx, cId, s2.seats[seatIdx].name);
            syncSoloView();
            scheduleSoloBotStep();
          }, 1000);
          return;
        }

        const cId = chooseBotCard(h, seatIdx, s.config.botDifficulty);
        s.hand = playCard(h, seatIdx, cId, s.seats[seatIdx].name);
        syncSoloView();
        scheduleSoloBotStep();
      }
    }, delay);
  }, [clearSoloTimers, syncSoloView]);

  const closeSocket = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    activeOnlineRoomRef.current = null;
    if (wsRef.current) {
      try {
        wsRef.current.onclose = null;
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setWsConnected(false);
    setConnecting(false);
  }, []);

  const ensureSocketAndSend = useCallback(
    (payload: ClientMessage) => {
      setError(null);

      const openAndSend = () => {
        setConnecting(true);
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
        wsRef.current = ws;

        ws.onopen = () => {
          setWsConnected(true);
          setConnecting(false);
          ws.send(JSON.stringify(payload));
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(String(event.data)) as ServerMessage;
            if (msg.type === 'state:sync') {
              setError(null);
              setTableState(msg.state);
              if (msg.state.roomCode) {
                const me = msg.state.seats[msg.state.mySeat];
                activeOnlineRoomRef.current = {
                  roomCode: msg.state.roomCode,
                  playerName: me?.name || getSavedPlayerName() || 'Player',
                };
              }
            } else if (msg.type === 'room:emote') {
              pushEmote(msg.emote);
            } else if (msg.type === 'room:error') {
              setError(msg.message);
              setConnecting(false);
            } else if (msg.type === 'room:left') {
              setTableState(null);
              closeSocket();
            }
          } catch {
            // ignore malformed frames
          }
        };

        ws.onerror = () => {
          setConnecting(false);
          setError('Unable to connect to the live table server.');
        };

        ws.onclose = () => {
          setWsConnected(false);
          wsRef.current = null;
          // Auto-reconnect if we are still in an active online room
          if (activeOnlineRoomRef.current) {
            const { roomCode, playerName } = activeOnlineRoomRef.current;
            reconnectTimerRef.current = setTimeout(() => {
              if (!activeOnlineRoomRef.current) return;
              ensureSocketAndSend({
                type: 'room:reconnect',
                roomCode,
                playerId: playerIdRef.current,
                playerName,
              });
            }, 1500);
          }
        };
      };

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify(payload));
      } else {
        if (wsRef.current) {
          try {
            wsRef.current.onclose = null;
            wsRef.current.close();
          } catch {
            // ignore
          }
        }
        openAndSend();
      }
    },
    [closeSocket, pushEmote]
  );

  // Clean up on unmount
  useEffect(() => {
    return () => {
      clearSoloTimers();
      closeSocket();
    };
  }, [clearSoloTimers, closeSocket]);

  // --- Public Actions ---

  const startSoloMatch = useCallback(
    (playerName: string, config: RoomConfig) => {
      closeSocket();
      clearSoloTimers();
      setError(null);
      const cleanName = playerName.trim().slice(0, 18) || 'You';
      savePlayerName(cleanName);

      const seats: [SeatInfo, SeatInfo, SeatInfo, SeatInfo] = [
        { seat: 0, team: getTeamForSeat(0), name: cleanName, isBot: false, playerId: playerIdRef.current, connected: true },
        { seat: 1, team: getTeamForSeat(1), name: `${BOT_NAMES[0]} (Bot)`, isBot: true, playerId: null, connected: true },
        { seat: 2, team: getTeamForSeat(2), name: `${BOT_NAMES[1]} (Partner)`, isBot: true, playerId: null, connected: true },
        { seat: 3, team: getTeamForSeat(3), name: `${BOT_NAMES[2]} (Bot)`, isBot: true, playerId: null, connected: true },
      ];

      // Dealer is Seat 3 so Seat 0 (human) is Trump Chooser on Hand 1!
      const dealerSeat: SeatIndex = 3;
      const hand = createNewHand(1, config.mode, dealerSeat);

      soloRef.current = {
        config,
        status: 'playing',
        seats,
        matchScore: createInitialMatchScore(),
        hand,
        dealerSeat,
      };
      syncSoloView();
      scheduleSoloBotStep();
    },
    [clearSoloTimers, closeSocket, scheduleSoloBotStep, syncSoloView]
  );

  const createOnlineRoom = useCallback(
    (playerName: string, config: RoomConfig) => {
      clearSoloTimers();
      soloRef.current = null;
      const cleanName = playerName.trim().slice(0, 18) || 'Host';
      savePlayerName(cleanName);
      ensureSocketAndSend({
        type: 'room:create',
        playerId: playerIdRef.current,
        playerName: cleanName,
        config,
      });
    },
    [clearSoloTimers, ensureSocketAndSend]
  );

  const joinOnlineRoom = useCallback(
    (roomCode: string, playerName: string) => {
      clearSoloTimers();
      soloRef.current = null;
      const cleanCode = roomCode.trim().toUpperCase();
      if (cleanCode.length < 4) {
        setError('Enter a valid 6-character table code.');
        return;
      }
      const cleanName = playerName.trim().slice(0, 18) || 'Guest';
      savePlayerName(cleanName);
      ensureSocketAndSend({
        type: 'room:join',
        roomCode: cleanCode,
        playerId: playerIdRef.current,
        playerName: cleanName,
      });
    },
    [clearSoloTimers, ensureSocketAndSend]
  );

  const switchSeat = useCallback(
    (seat: SeatIndex) => {
      if (!tableState?.isOnline) return;
      ensureSocketAndSend({ type: 'room:switch_seat', seat });
    },
    [ensureSocketAndSend, tableState?.isOnline]
  );

  const updateRoomConfig = useCallback(
    (config: RoomConfig) => {
      if (!tableState?.isOnline) return;
      ensureSocketAndSend({ type: 'room:update_config', config });
    },
    [ensureSocketAndSend, tableState?.isOnline]
  );

  const startOnlineMatch = useCallback(() => {
    if (!tableState?.isOnline) return;
    ensureSocketAndSend({ type: 'room:start' });
  }, [ensureSocketAndSend, tableState?.isOnline]);

  const selectTrumpCard = useCallback(
    (cardId: string) => {
      if (!tableState) return;
      if (tableState.isOnline) {
        ensureSocketAndSend({ type: 'game:select_trump', cardId });
        return;
      }
      const solo = soloRef.current;
      if (!solo) return;
      try {
        solo.hand = selectHiddenTrump(solo.hand, 0, cardId, solo.seats[0].name);
        syncSoloView();
        scheduleSoloBotStep();
      } catch (err) {
        setError((err as Error).message);
      }
    },
    [ensureSocketAndSend, scheduleSoloBotStep, syncSoloView, tableState]
  );

  const revealTrump = useCallback(() => {
    if (!tableState) return;
    if (tableState.isOnline) {
      ensureSocketAndSend({ type: 'game:reveal_trump' });
      return;
    }
    const solo = soloRef.current;
    if (!solo) return;
    try {
      solo.hand = revealHiddenTrump(solo.hand, 0, solo.seats[0].name);
      syncSoloView();
    } catch (err) {
      setError((err as Error).message);
    }
  }, [ensureSocketAndSend, syncSoloView, tableState]);

  const declineReveal = useCallback(() => {
    if (!tableState) return;
    if (tableState.isOnline) {
      ensureSocketAndSend({ type: 'game:decline_reveal' });
      return;
    }
    const solo = soloRef.current;
    if (!solo) return;
    solo.hand = declineRevealTrump(solo.hand, 0);
    syncSoloView();
  }, [ensureSocketAndSend, syncSoloView, tableState]);

  const playHandCard = useCallback(
    (cardId: string) => {
      if (!tableState) return;
      if (tableState.isOnline) {
        ensureSocketAndSend({ type: 'game:play_card', cardId });
        return;
      }
      const solo = soloRef.current;
      if (!solo) return;
      try {
        solo.hand = playCard(solo.hand, 0, cardId, solo.seats[0].name);
        syncSoloView();
        scheduleSoloBotStep();
      } catch (err) {
        setError((err as Error).message);
      }
    },
    [ensureSocketAndSend, scheduleSoloBotStep, syncSoloView, tableState]
  );

  const dealNextHand = useCallback(() => {
    if (!tableState) return;
    if (tableState.isOnline) {
      ensureSocketAndSend({ type: 'room:vote_next_round', vote: 'agree' });
      return;
    }
    const solo = soloRef.current;
    if (!solo) return;
    clearSoloTimers();
    solo.dealerSeat = getNextSeat(solo.dealerSeat);
    solo.status = 'playing';
    solo.hand = createNewHand(solo.hand.handNumber + 1, solo.config.mode, solo.dealerSeat);
    syncSoloView();
    scheduleSoloBotStep();
  }, [clearSoloTimers, ensureSocketAndSend, scheduleSoloBotStep, syncSoloView, tableState]);

  const voteNextRound = useCallback(
    (vote: NextRoundVote) => {
      if (!tableState || !tableState.isOnline) return;
      ensureSocketAndSend({ type: 'room:vote_next_round', vote });
    },
    [ensureSocketAndSend, tableState]
  );

  const sendEmote = useCallback(
    (presetId: string) => {
      if (!tableState) return;
      if (tableState.isOnline) {
        ensureSocketAndSend({ type: 'room:emote', presetId });
        return;
      }
      const preset = EMOTE_PRESETS.find((e) => e.id === presetId);
      if (!preset) return;
      pushEmote({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        seat: tableState.mySeat,
        presetId: preset.id,
        label: preset.label,
        symbol: preset.symbol,
        timestamp: Date.now(),
      });
    },
    [ensureSocketAndSend, pushEmote, tableState]
  );

  const leaveTable = useCallback(() => {
    clearSoloTimers();
    soloRef.current = null;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'room:leave' }));
      } catch {
        // ignore
      }
    }
    closeSocket();
    setTableState(null);
    setActiveEmotes([]);
    setError(null);
    // Strip ?room= from URL cleanly without page reload
    if (typeof window !== 'undefined' && window.location.search.includes('room=')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.pathname);
    }
  }, [clearSoloTimers, closeSocket]);

  return {
    tableState,
    activeEmotes,
    error,
    clearError: () => setError(null),
    connecting,
    wsConnected,
    startSoloMatch,
    createOnlineRoom,
    joinOnlineRoom,
    switchSeat,
    updateRoomConfig,
    startOnlineMatch,
    selectTrumpCard,
    revealTrump,
    declineReveal,
    playHandCard,
    dealNextHand,
    voteNextRound,
    sendEmote,
    leaveTable,
  };
}
