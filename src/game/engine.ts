import {
  Card,
  GameMode,
  HandState,
  HandSummary,
  MatchScore,
  NextRoundVote,
  Rank,
  RoomConfig,
  RoomStatus,
  SanitizedSeatState,
  SeatIndex,
  SeatInfo,
  Suit,
  TableViewState,
  TeamIndex,
  TrickPlay,
  TrickState,
} from './types';

export const SUITS: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
export const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

const SUIT_SORT_ORDER: Record<Suit, number> = {
  spades: 0,
  hearts: 1,
  clubs: 2,
  diamonds: 3,
};

export function getTeamForSeat(seat: SeatIndex): TeamIndex {
  return (seat % 2) as TeamIndex;
}

export function getPartnerSeat(seat: SeatIndex): SeatIndex {
  return ((seat + 2) % 4) as SeatIndex;
}

export function getNextSeat(seat: SeatIndex): SeatIndex {
  return ((seat + 1) % 4) as SeatIndex;
}

export function isMindi(card: Card): boolean {
  return card.rank === 10;
}

export function formatRank(rank: Rank): string {
  switch (rank) {
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
    case 14:
      return 'A';
    default:
      return String(rank);
  }
}

export function formatSuitSymbol(suit: Suit): string {
  switch (suit) {
    case 'spades':
      return '♠';
    case 'hearts':
      return '♥';
    case 'clubs':
      return '♣';
    case 'diamonds':
      return '♦';
  }
}

export function formatSuitName(suit: Suit): string {
  switch (suit) {
    case 'spades':
      return 'Spades';
    case 'hearts':
      return 'Hearts';
    case 'clubs':
      return 'Clubs';
    case 'diamonds':
      return 'Diamonds';
  }
}

export function isRedSuit(suit: Suit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
      });
    }
  }
  return deck;
}

export function shuffleDeck(cards: Card[]): Card[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function sortHand(cards: Card[], trumpSuit: Suit | null = null): Card[] {
  return [...cards].sort((a, b) => {
    if (trumpSuit) {
      const aTrump = a.suit === trumpSuit ? -1 : 0;
      const bTrump = b.suit === trumpSuit ? -1 : 0;
      if (aTrump !== bTrump) return aTrump - bTrump;
    }
    const suitDiff = SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
    if (suitDiff !== 0) return suitDiff;
    return b.rank - a.rank;
  });
}

export function createInitialMatchScore(): MatchScore {
  return {
    handsPlayed: 0,
    points: [0, 0],
    handsWon: [0, 0],
    totalMindis: [0, 0],
    kots: [0, 0],
  };
}

export function createEmptyTrick(trickNumber: number, leadSeat: SeatIndex): TrickState {
  return {
    trickNumber,
    leadSeat,
    ledSuit: null,
    plays: [],
    winnerSeat: null,
    capturedMindis: [],
  };
}

export function createNewHand(
  handNumber: number,
  mode: GameMode,
  dealerSeat: SeatIndex
): HandState {
  const deck = shuffleDeck(createDeck());
  const trumpChooserSeat = getNextSeat(dealerSeat);

  if (mode === 'hide') {
    // Classic Bandh Hukum: deal 5 cards to each player first, chooser hides 1 card, then remaining 8 are dealt
    const hands: Record<SeatIndex, Card[]> = {
      0: sortHand(deck.slice(0, 5)),
      1: sortHand(deck.slice(5, 10)),
      2: sortHand(deck.slice(10, 15)),
      3: sortHand(deck.slice(15, 20)),
    };
    const remainingDeck = deck.slice(20);

    return {
      handNumber,
      mode,
      phase: 'choose_trump',
      dealerSeat,
      trumpChooserSeat,
      currentTurnSeat: trumpChooserSeat,
      hands,
      remainingDeck,
      hiddenTrumpCard: null,
      trumpSuit: null,
      trumpRevealed: false,
      trumpRevealedBy: null,
      trumpRevealedOnTrick: null,
      mustPlayTrumpSeat: null,
      declinedRevealSeat: null,
      currentTrick: createEmptyTrick(1, trumpChooserSeat),
      lastTrick: null,
      tricksPlayed: 0,
      teamTricks: [0, 0],
      teamMindis: [[], []],
      summary: null,
      lastEventMessage: 'Select a face-down Hukum (trump) card from the opening five.',
    };
  }

  // Katte Mode: deal all 13 cards immediately; trump is unset until first off-suit cut
  const hands: Record<SeatIndex, Card[]> = {
    0: sortHand(deck.slice(0, 13)),
    1: sortHand(deck.slice(13, 26)),
    2: sortHand(deck.slice(26, 39)),
    3: sortHand(deck.slice(39, 52)),
  };

  return {
    handNumber,
    mode,
    phase: 'playing',
    dealerSeat,
    trumpChooserSeat,
    currentTurnSeat: trumpChooserSeat,
    hands,
    remainingDeck: [],
    hiddenTrumpCard: null,
    trumpSuit: null,
    trumpRevealed: false,
    trumpRevealedBy: null,
    trumpRevealedOnTrick: null,
    mustPlayTrumpSeat: null,
    declinedRevealSeat: null,
    currentTrick: createEmptyTrick(1, trumpChooserSeat),
    lastTrick: null,
    tricksPlayed: 0,
    teamTricks: [0, 0],
    teamMindis: [[], []],
    summary: null,
    lastEventMessage: 'Katte Mode — first player unable to follow suit sets Hukum.',
  };
}

export function canSeatRevealTrump(hand: HandState, seat: SeatIndex): boolean {
  if (hand.mode !== 'hide') return false;
  if (hand.phase !== 'playing') return false;
  if (hand.currentTurnSeat !== seat) return false;
  if (hand.trumpRevealed || !hand.hiddenTrumpCard) return false;
  if (hand.declinedRevealSeat === seat) return false;
  const ledSuit = hand.currentTrick.ledSuit;
  if (!ledSuit) return false; // Cannot reveal while leading
  const seatHand = hand.hands[seat];
  const hasLedSuit = seatHand.some((c) => c.suit === ledSuit);
  return !hasLedSuit;
}

export function getLegalCardIds(hand: HandState, seat: SeatIndex): string[] {
  if (hand.phase === 'choose_trump') {
    if (seat !== hand.trumpChooserSeat) return [];
    return hand.hands[seat].map((c) => c.id);
  }

  if (hand.phase !== 'playing' || hand.currentTurnSeat !== seat) {
    return [];
  }

  const seatCards = hand.hands[seat];
  const ledSuit = hand.currentTrick.ledSuit;

  // Leading a trick: any card is legal
  if (!ledSuit) {
    return seatCards.map((c) => c.id);
  }

  // Must follow led suit if holding any
  const matchingLed = seatCards.filter((c) => c.suit === ledSuit);
  if (matchingLed.length > 0) {
    return matchingLed.map((c) => c.id);
  }

  // Void in led suit: if this seat just revealed trump in Hide mode, must play trump if able
  if (hand.mustPlayTrumpSeat === seat && hand.trumpSuit) {
    const trumpCards = seatCards.filter((c) => c.suit === hand.trumpSuit);
    if (trumpCards.length > 0) {
      return trumpCards.map((c) => c.id);
    }
  }

  // Otherwise any card is legal
  return seatCards.map((c) => c.id);
}

export function selectHiddenTrump(
  hand: HandState,
  seat: SeatIndex,
  cardId: string,
  seatName: string
): HandState {
  if (hand.mode !== 'hide' || hand.phase !== 'choose_trump' || seat !== hand.trumpChooserSeat) {
    throw new Error('Cannot select hidden trump right now.');
  }

  const chooserCards = hand.hands[seat];
  const chosenCard = chooserCards.find((c) => c.id === cardId);
  if (!chosenCard) {
    throw new Error('Selected card is not in hand.');
  }

  const remainingChooserCards = chooserCards.filter((c) => c.id !== cardId);
  const deck = hand.remainingDeck;

  const newHands: Record<SeatIndex, Card[]> = {
    0: sortHand([
      ...(seat === 0 ? remainingChooserCards : hand.hands[0]),
      ...deck.slice(0, 8),
    ]),
    1: sortHand([
      ...(seat === 1 ? remainingChooserCards : hand.hands[1]),
      ...deck.slice(8, 16),
    ]),
    2: sortHand([
      ...(seat === 2 ? remainingChooserCards : hand.hands[2]),
      ...deck.slice(16, 24),
    ]),
    3: sortHand([
      ...(seat === 3 ? remainingChooserCards : hand.hands[3]),
      ...deck.slice(24, 32),
    ]),
  };

  return {
    ...hand,
    phase: 'playing',
    hands: newHands,
    remainingDeck: [],
    hiddenTrumpCard: chosenCard,
    currentTurnSeat: hand.trumpChooserSeat,
    currentTrick: createEmptyTrick(1, hand.trumpChooserSeat),
    lastEventMessage: `${seatName} placed the hidden Hukum. Lead the first hand.`,
  };
}

export function revealHiddenTrump(
  hand: HandState,
  seat: SeatIndex,
  seatName: string,
  automatic = false
): HandState {
  if (hand.mode !== 'hide' || hand.trumpRevealed || !hand.hiddenTrumpCard) {
    throw new Error('No hidden trump card to reveal.');
  }
  if (!automatic && !canSeatRevealTrump(hand, seat)) {
    throw new Error('You must be void in the led suit to reveal Hukum.');
  }

  const hiddenCard = hand.hiddenTrumpCard;
  const trumpSuit = hiddenCard.suit;
  const chooserSeat = hand.trumpChooserSeat;

  // Return hidden card to chooser's hand so all 52 cards are played across 13 tricks
  const updatedHands: Record<SeatIndex, Card[]> = {
    0: sortHand(seat === 0 && chooserSeat === 0 ? [...hand.hands[0], hiddenCard] : chooserSeat === 0 ? [...hand.hands[0], hiddenCard] : hand.hands[0], trumpSuit),
    1: sortHand(chooserSeat === 1 ? [...hand.hands[1], hiddenCard] : hand.hands[1], trumpSuit),
    2: sortHand(chooserSeat === 2 ? [...hand.hands[2], hiddenCard] : hand.hands[2], trumpSuit),
    3: sortHand(chooserSeat === 3 ? [...hand.hands[3], hiddenCard] : hand.hands[3], trumpSuit),
  };

  return {
    ...hand,
    hands: updatedHands,
    trumpSuit,
    trumpRevealed: true,
    trumpRevealedBy: seat,
    trumpRevealedOnTrick: hand.currentTrick.trickNumber,
    mustPlayTrumpSeat: automatic ? null : seat,
    declinedRevealSeat: null,
    lastEventMessage: automatic
      ? `Final hand — Hukum revealed as ${formatSuitName(trumpSuit)} ${formatSuitSymbol(trumpSuit)}!`
      : `${seatName} opened Hukum: ${formatSuitName(trumpSuit)} ${formatSuitSymbol(trumpSuit)}!`,
  };
}

export function declineRevealTrump(hand: HandState, seat: SeatIndex): HandState {
  if (!canSeatRevealTrump(hand, seat)) {
    return hand;
  }
  return {
    ...hand,
    declinedRevealSeat: seat,
    lastEventMessage: 'Hukum kept hidden — play any card to discard.',
  };
}

export function evaluateTrickWinner(plays: TrickPlay[], ledSuit: Suit): SeatIndex {
  const trumpPlays = plays.filter((p) => p.isTrumpPlay);
  if (trumpPlays.length > 0) {
    let best = trumpPlays[0];
    for (let i = 1; i < trumpPlays.length; i++) {
      if (trumpPlays[i].card.rank > best.card.rank) {
        best = trumpPlays[i];
      }
    }
    return best.seat;
  }

  const ledPlays = plays.filter((p) => p.card.suit === ledSuit);
  let best = ledPlays[0];
  for (let i = 1; i < ledPlays.length; i++) {
    if (ledPlays[i].card.rank > best.card.rank) {
      best = ledPlays[i];
    }
  }
  return best.seat;
}

export function playCard(
  hand: HandState,
  seat: SeatIndex,
  cardId: string,
  seatName: string
): HandState {
  if (hand.phase !== 'playing' || hand.currentTurnSeat !== seat) {
    throw new Error('Not your turn to play.');
  }

  const legalIds = getLegalCardIds(hand, seat);
  if (!legalIds.includes(cardId)) {
    throw new Error('Illegal card play — you must follow suit.');
  }

  const seatCards = hand.hands[seat];
  const card = seatCards.find((c) => c.id === cardId);
  if (!card) {
    throw new Error('Card not found in hand.');
  }

  const remainingHand = seatCards.filter((c) => c.id !== cardId);
  let nextTrumpSuit = hand.trumpSuit;
  let nextTrumpRevealed = hand.trumpRevealed;
  let nextTrumpRevealedBy = hand.trumpRevealedBy;
  let nextTrumpRevealedOnTrick = hand.trumpRevealedOnTrick;
  let eventMsg = hand.lastEventMessage;

  const isLead = hand.currentTrick.plays.length === 0;
  const ledSuit = isLead ? card.suit : hand.currentTrick.ledSuit!;

  let isTrumpPlay = false;

  if (hand.mode === 'katte') {
    if (!nextTrumpRevealed && !isLead && card.suit !== ledSuit) {
      // First off-suit play in Katte mode establishes Hukum immediately!
      nextTrumpSuit = card.suit;
      nextTrumpRevealed = true;
      nextTrumpRevealedBy = seat;
      nextTrumpRevealedOnTrick = hand.currentTrick.trickNumber;
      isTrumpPlay = true;
      eventMsg = `${seatName} cut with ${formatSuitName(card.suit)} ${formatSuitSymbol(card.suit)} — Hukum is now ${formatSuitName(card.suit)}!`;
    } else if (nextTrumpRevealed && nextTrumpSuit && card.suit === nextTrumpSuit) {
      isTrumpPlay = true;
    }
  } else {
    // Hide mode
    if (nextTrumpRevealed && nextTrumpSuit && card.suit === nextTrumpSuit) {
      isTrumpPlay = true;
    }
  }

  if (isMindi(card) && !eventMsg?.includes('Hukum is now')) {
    eventMsg = `${seatName} played the ${formatRank(card.rank)}${formatSuitSymbol(card.suit)} Mindi!`;
  }

  const newHands: Record<SeatIndex, Card[]> = {
    ...hand.hands,
    [seat]: nextTrumpRevealed && nextTrumpSuit ? sortHand(remainingHand, nextTrumpSuit) : remainingHand,
  };

  // Re-sort all hands if Katte trump was just established
  if (!hand.trumpRevealed && nextTrumpRevealed && nextTrumpSuit) {
    for (const s of [0, 1, 2, 3] as SeatIndex[]) {
      newHands[s] = sortHand(newHands[s], nextTrumpSuit);
    }
  }

  const newPlays: TrickPlay[] = [
    ...hand.currentTrick.plays,
    { seat, card, isTrumpPlay },
  ];

  const updatedTrick: TrickState = {
    ...hand.currentTrick,
    ledSuit,
    plays: newPlays,
  };

  if (newPlays.length < 4) {
    const nextSeat = getNextSeat(seat);
    let nextState: HandState = {
      ...hand,
      hands: newHands,
      trumpSuit: nextTrumpSuit,
      trumpRevealed: nextTrumpRevealed,
      trumpRevealedBy: nextTrumpRevealedBy,
      trumpRevealedOnTrick: nextTrumpRevealedOnTrick,
      mustPlayTrumpSeat: null,
      declinedRevealSeat: null,
      currentTurnSeat: nextSeat,
      currentTrick: updatedTrick,
      lastEventMessage: eventMsg,
    };

    // Edge case: in Hide mode on trick 13, if chooser has 0 cards left in hand because trump was never revealed, auto-reveal!
    if (
      nextState.mode === 'hide' &&
      !nextState.trumpRevealed &&
      nextState.hiddenTrumpCard &&
      nextState.hands[nextSeat].length === 0 &&
      nextSeat === nextState.trumpChooserSeat
    ) {
      nextState = revealHiddenTrump(nextState, nextSeat, seatName, true);
    }

    return nextState;
  }

  // 4th card played: determine winner and enter brief trick_resolve pause
  const winnerSeat = evaluateTrickWinner(newPlays, ledSuit);
  const capturedMindis = newPlays.map((p) => p.card).filter(isMindi);

  return {
    ...hand,
    phase: 'trick_resolve',
    hands: newHands,
    trumpSuit: nextTrumpSuit,
    trumpRevealed: nextTrumpRevealed,
    trumpRevealedBy: nextTrumpRevealedBy,
    trumpRevealedOnTrick: nextTrumpRevealedOnTrick,
    mustPlayTrumpSeat: null,
    declinedRevealSeat: null,
    currentTurnSeat: winnerSeat,
    currentTrick: {
      ...updatedTrick,
      winnerSeat,
      capturedMindis,
    },
    lastEventMessage:
      capturedMindis.length > 0
        ? `Mindi captured (${capturedMindis.map((c) => `10${formatSuitSymbol(c.suit)}`).join(', ')})!`
        : eventMsg,
  };
}

export function resolveCompletedTrick(
  hand: HandState,
  matchScore: MatchScore,
  seatNames: Record<SeatIndex, string>
): { hand: HandState; matchScore: MatchScore; handFinished: boolean } {
  if (hand.phase !== 'trick_resolve' || hand.currentTrick.winnerSeat === null) {
    return { hand, matchScore, handFinished: false };
  }

  const winnerSeat = hand.currentTrick.winnerSeat;
  const winningTeam = getTeamForSeat(winnerSeat);
  const nextTricksPlayed = hand.tricksPlayed + 1;

  const nextTeamTricks: [number, number] = [hand.teamTricks[0], hand.teamTricks[1]];
  nextTeamTricks[winningTeam] += 1;

  const nextTeamMindis: [Card[], Card[]] = [
    [...hand.teamMindis[0]],
    [...hand.teamMindis[1]],
  ];
  if (hand.currentTrick.capturedMindis.length > 0) {
    nextTeamMindis[winningTeam].push(...hand.currentTrick.capturedMindis);
  }

  if (nextTricksPlayed >= 13) {
    const m0 = nextTeamMindis[0].length;
    const m1 = nextTeamMindis[1].length;
    let handWinner: TeamIndex;
    let reason: HandSummary['reason'];
    let isKot = false;

    if (m0 > m1) {
      handWinner = 0;
      isKot = m0 === 4;
      reason = isKot ? 'kot' : 'mindis';
    } else if (m1 > m0) {
      handWinner = 1;
      isKot = m1 === 4;
      reason = isKot ? 'kot' : 'mindis';
    } else {
      handWinner = nextTeamTricks[0] >= 7 ? 0 : 1;
      reason = 'tiebreaker_tricks';
    }

    const pointsAwarded = isKot ? 2 : 1;
    const summary: HandSummary = {
      handNumber: hand.handNumber,
      winningTeam: handWinner,
      reason,
      isKot,
      teamMindis: nextTeamMindis,
      teamTricks: nextTeamTricks,
      pointsAwarded,
    };

    const nextScore: MatchScore = {
      handsPlayed: matchScore.handsPlayed + 1,
      points: [
        matchScore.points[0] + (handWinner === 0 ? pointsAwarded : 0),
        matchScore.points[1] + (handWinner === 1 ? pointsAwarded : 0),
      ],
      handsWon: [
        matchScore.handsWon[0] + (handWinner === 0 ? 1 : 0),
        matchScore.handsWon[1] + (handWinner === 1 ? 1 : 0),
      ],
      totalMindis: [
        matchScore.totalMindis[0] + m0,
        matchScore.totalMindis[1] + m1,
      ],
      kots: [
        matchScore.kots[0] + (isKot && handWinner === 0 ? 1 : 0),
        matchScore.kots[1] + (isKot && handWinner === 1 ? 1 : 0),
      ],
    };

    return {
      hand: {
        ...hand,
        phase: 'hand_complete',
        lastTrick: hand.currentTrick,
        tricksPlayed: nextTricksPlayed,
        teamTricks: nextTeamTricks,
        teamMindis: nextTeamMindis,
        summary,
        lastEventMessage: isKot
          ? `Mindi Kot! 4–0 Sweep!`
          : `Round ${hand.handNumber} complete.`,
      },
      matchScore: nextScore,
      handFinished: true,
    };
  }

  let nextHand: HandState = {
    ...hand,
    phase: 'playing',
    currentTurnSeat: winnerSeat,
    lastTrick: hand.currentTrick,
    currentTrick: createEmptyTrick(nextTricksPlayed + 1, winnerSeat),
    tricksPlayed: nextTricksPlayed,
    teamTricks: nextTeamTricks,
    teamMindis: nextTeamMindis,
    mustPlayTrumpSeat: null,
    declinedRevealSeat: null,
    lastEventMessage: `${seatNames[winnerSeat]} won the hand and leads next.`,
  };

  // Edge case: Hide mode trick 13 where chooser leads with 0 cards in hand and hidden trump unrevealed
  if (
    nextHand.mode === 'hide' &&
    !nextHand.trumpRevealed &&
    nextHand.hiddenTrumpCard &&
    nextHand.hands[winnerSeat].length === 0 &&
    winnerSeat === nextHand.trumpChooserSeat
  ) {
    nextHand = revealHiddenTrump(nextHand, winnerSeat, seatNames[winnerSeat], true);
  }

  return { hand: nextHand, matchScore, handFinished: false };
}

export function projectTableView(params: {
  roomCode: string | null;
  isOnline: boolean;
  hostPlayerId: string | null;
  myPlayerId: string;
  mySeat: SeatIndex;
  config: RoomConfig;
  status: RoomStatus;
  seats: [SeatInfo, SeatInfo, SeatInfo, SeatInfo];
  matchScore: MatchScore;
  nextRoundVotes?: Partial<Record<SeatIndex, NextRoundVote>>;
  hand: HandState | null;
}): TableViewState {
  const { hand, seats, mySeat } = params;

  const sanitizedSeats = seats.map((s) => ({
    ...s,
    cardCount: hand ? hand.hands[s.seat].length : 0,
  })) as [SanitizedSeatState, SanitizedSeatState, SanitizedSeatState, SanitizedSeatState];

  return {
    roomCode: params.roomCode,
    isOnline: params.isOnline,
    hostPlayerId: params.hostPlayerId,
    myPlayerId: params.myPlayerId,
    mySeat,
    config: params.config,
    status: params.status,
    seats: sanitizedSeats,
    matchScore: params.matchScore,
    nextRoundVotes: params.nextRoundVotes ?? {},
    hand: hand
      ? {
          handNumber: hand.handNumber,
          mode: hand.mode,
          phase: hand.phase,
          dealerSeat: hand.dealerSeat,
          trumpChooserSeat: hand.trumpChooserSeat,
          currentTurnSeat: hand.currentTurnSeat,
          myHand: hand.hands[mySeat],
          hasHiddenTrump: hand.mode === 'hide' && hand.hiddenTrumpCard !== null,
          revealedTrumpCard: hand.trumpRevealed ? hand.hiddenTrumpCard : null,
          trumpSuit: hand.trumpSuit,
          trumpRevealed: hand.trumpRevealed,
          trumpRevealedBy: hand.trumpRevealedBy,
          trumpRevealedOnTrick: hand.trumpRevealedOnTrick,
          mustPlayTrumpSeat: hand.mustPlayTrumpSeat,
          currentTrick: hand.currentTrick,
          lastTrick: hand.lastTrick,
          tricksPlayed: hand.tricksPlayed,
          teamTricks: hand.teamTricks,
          teamMindis: hand.teamMindis,
          summary: hand.summary,
          lastEventMessage: hand.lastEventMessage,
          legalCardIds: getLegalCardIds(hand, mySeat),
          canRevealTrump: canSeatRevealTrump(hand, mySeat),
        }
      : null,
  };
}
