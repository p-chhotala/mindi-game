export type Suit = 'spades' | 'hearts' | 'clubs' | 'diamonds';

export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;
// 11 = J, 12 = Q, 13 = K, 14 = A

export interface Card {
  id: string; // e.g., "spades-14", "hearts-10"
  suit: Suit;
  rank: Rank;
}

export type SeatIndex = 0 | 1 | 2 | 3;
// Team 0 (Emerald): Seats 0 (South) & 2 (North)
// Team 1 (Brass):   Seats 1 (West)  & 3 (East)
export type TeamIndex = 0 | 1;

export type GameMode = 'hide' | 'katte';
export type BotDifficulty = 'casual' | 'pro';

export type HandPhase =
  | 'choose_trump'
  | 'playing'
  | 'trick_resolve'
  | 'hand_complete';

export type RoomStatus = 'waiting' | 'playing' | 'hand_summary';

export interface SeatInfo {
  seat: SeatIndex;
  team: TeamIndex;
  name: string;
  isBot: boolean;
  playerId: string | null;
  connected: boolean;
}

export interface TrickPlay {
  seat: SeatIndex;
  card: Card;
  isTrumpPlay: boolean;
}

export interface TrickState {
  trickNumber: number; // 1..13
  leadSeat: SeatIndex;
  ledSuit: Suit | null;
  plays: TrickPlay[];
  winnerSeat: SeatIndex | null;
  capturedMindis: Card[];
}

export interface HandSummary {
  handNumber: number;
  winningTeam: TeamIndex;
  reason: 'mindis' | 'kot' | 'tiebreaker_tricks';
  isKot: boolean;
  teamMindis: [Card[], Card[]];
  teamTricks: [number, number];
  pointsAwarded: number;
}

export interface MatchScore {
  handsPlayed: number;
  points: [number, number];
  handsWon: [number, number];
  totalMindis: [number, number];
  kots: [number, number];
}

export interface RoomConfig {
  mode: GameMode;
  botDifficulty: BotDifficulty;
}

export interface HandState {
  handNumber: number;
  mode: GameMode;
  phase: HandPhase;
  dealerSeat: SeatIndex;
  trumpChooserSeat: SeatIndex;
  currentTurnSeat: SeatIndex;
  hands: Record<SeatIndex, Card[]>;
  remainingDeck: Card[];
  hiddenTrumpCard: Card | null;
  trumpSuit: Suit | null;
  trumpRevealed: boolean;
  trumpRevealedBy: SeatIndex | null;
  trumpRevealedOnTrick: number | null;
  // In Hide mode, if a seat just revealed trump on the current trick, they must play trump if able
  mustPlayTrumpSeat: SeatIndex | null;
  // In Hide mode, if a seat explicitly chose "Keep Hidden" for the current trick
  declinedRevealSeat: SeatIndex | null;
  currentTrick: TrickState;
  lastTrick: TrickState | null;
  tricksPlayed: number;
  teamTricks: [number, number];
  teamMindis: [Card[], Card[]];
  summary: HandSummary | null;
  lastEventMessage: string | null;
}

export interface EmotePreset {
  id: string;
  label: string;
  symbol: string;
}

export const EMOTE_PRESETS: EmotePreset[] = [
  { id: 'mindi', label: 'Mindi!', symbol: '10' },
  { id: 'nice_cut', label: 'Nice Cut!', symbol: '♠' },
  { id: 'well_played', label: 'Well Played', symbol: '★' },
  { id: 'kot', label: 'Going for Kot!', symbol: '♛' },
  { id: 'oops', label: 'Tough Break', symbol: '!' },
  { id: 'thinking', label: 'Thinking...', symbol: '…' },
];

export interface ActiveEmote {
  id: string;
  seat: SeatIndex;
  presetId: string;
  label: string;
  symbol: string;
  timestamp: number;
}

export interface SanitizedSeatState extends SeatInfo {
  cardCount: number;
}

export type NextRoundVote = 'agree' | 'decline';

export interface TableViewState {
  roomCode: string | null; // null in solo mode
  isOnline: boolean;
  hostPlayerId: string | null;
  myPlayerId: string;
  mySeat: SeatIndex;
  config: RoomConfig;
  status: RoomStatus;
  seats: [SanitizedSeatState, SanitizedSeatState, SanitizedSeatState, SanitizedSeatState];
  matchScore: MatchScore;
  nextRoundVotes: Partial<Record<SeatIndex, NextRoundVote>>;
  hand: {
    handNumber: number;
    mode: GameMode;
    phase: HandPhase;
    dealerSeat: SeatIndex;
    trumpChooserSeat: SeatIndex;
    currentTurnSeat: SeatIndex;
    myHand: Card[];
    hasHiddenTrump: boolean;
    revealedTrumpCard: Card | null; // Only populated when trumpRevealed is true in hide mode
    trumpSuit: Suit | null;
    trumpRevealed: boolean;
    trumpRevealedBy: SeatIndex | null;
    trumpRevealedOnTrick: number | null;
    mustPlayTrumpSeat: SeatIndex | null;
    currentTrick: TrickState;
    lastTrick: TrickState | null;
    tricksPlayed: number;
    teamTricks: [number, number];
    teamMindis: [Card[], Card[]];
    summary: HandSummary | null;
    lastEventMessage: string | null;
    legalCardIds: string[];
    canRevealTrump: boolean;
  } | null;
}

// Client -> Server WebSocket messages
export type ClientMessage =
  | { type: 'room:create'; playerId: string; playerName: string; config: RoomConfig }
  | { type: 'room:join'; roomCode: string; playerId: string; playerName: string }
  | { type: 'room:reconnect'; roomCode: string; playerId: string; playerName: string }
  | { type: 'room:switch_seat'; seat: SeatIndex }
  | { type: 'room:update_config'; config: RoomConfig }
  | { type: 'room:start' }
  | { type: 'room:next_hand' }
  | { type: 'room:vote_next_round'; vote: NextRoundVote }
  | { type: 'room:leave' }
  | { type: 'game:select_trump'; cardId: string }
  | { type: 'game:reveal_trump' }
  | { type: 'game:decline_reveal' }
  | { type: 'game:play_card'; cardId: string }
  | { type: 'room:emote'; presetId: string };

// Server -> Client WebSocket messages
export type ServerMessage =
  | { type: 'state:sync'; state: TableViewState }
  | { type: 'room:emote'; emote: ActiveEmote }
  | { type: 'room:error'; message: string }
  | { type: 'room:left' };
