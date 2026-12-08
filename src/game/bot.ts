import {
  canSeatRevealTrump,
  evaluateTrickWinner,
  getLegalCardIds,
  getPartnerSeat,
  getTeamForSeat,
  isMindi,
} from './engine';
import { BotDifficulty, Card, HandState, SeatIndex, Suit } from './types';

export const BOT_NAMES = ['Aarav', 'Meera', 'Kabir', 'Diya', 'Rohan', 'Ananya'];

export function chooseBotHiddenTrump(
  hand: HandState,
  seat: SeatIndex,
  difficulty: BotDifficulty
): string {
  const cards = hand.hands[seat];
  if (cards.length === 0) throw new Error('Bot has no cards to choose trump.');

  if (difficulty === 'casual' && Math.random() < 0.25) {
    const nonMindis = cards.filter((c) => !isMindi(c));
    const pool = nonMindis.length > 0 ? nonMindis : cards;
    return pool[Math.floor(Math.random() * pool.length)].id;
  }

  // Score each suit by length + high-card control
  const suitCounts = new Map<Suit, Card[]>();
  for (const c of cards) {
    const list = suitCounts.get(c.suit) ?? [];
    list.push(c);
    suitCounts.set(c.suit, list);
  }

  let bestSuit: Suit = cards[0].suit;
  let bestScore = -1;

  for (const [suit, suitCards] of suitCounts.entries()) {
    let score = suitCards.length * 10;
    for (const c of suitCards) {
      if (c.rank === 14) score += 4;
      else if (c.rank === 13) score += 3;
      else if (c.rank === 12) score += 2;
      else if (c.rank === 10) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestSuit = suit;
    }
  }

  // Hide a low non-10 card from the chosen suit (keep Ace/King/10 in hand for early play)
  const candidates = (suitCounts.get(bestSuit) ?? cards).sort((a, b) => a.rank - b.rank);
  const nonTen = candidates.filter((c) => !isMindi(c));
  return (nonTen[0] ?? candidates[0]).id;
}

export function shouldBotRevealTrump(
  hand: HandState,
  seat: SeatIndex,
  difficulty: BotDifficulty
): boolean {
  if (!canSeatRevealTrump(hand, seat)) return false;

  const trick = hand.currentTrick;
  const myTeam = getTeamForSeat(seat);
  const currentWinner = trick.ledSuit
    ? evaluateTrickWinner(trick.plays, trick.ledSuit)
    : seat;
  const partnerWinning = getTeamForSeat(currentWinner) === myTeam;
  const hasMindiOnTable = trick.plays.some((p) => isMindi(p.card));

  // If partner is winning and either last player or partner played Ace/King, keep hidden!
  if (partnerWinning) {
    if (trick.plays.length === 3) return false;
    const partnerPlay = trick.plays.find((p) => p.seat === getPartnerSeat(seat));
    if (partnerPlay && partnerPlay.card.rank >= 13) return false;
  }

  // Always reveal if opponents are winning a trick containing a 10!
  if (!partnerWinning && hasMindiOnTable) {
    return true;
  }

  if (difficulty === 'casual') {
    return !partnerWinning && Math.random() < 0.65;
  }

  // Club Pro: reveal when opponents are winning and we are past trick 1 or have a high card at stake
  const highCardOnTable = trick.plays.some((p) => p.card.rank >= 12);
  if (!partnerWinning && (highCardOnTable || trick.plays.length >= 2)) {
    return true;
  }

  return !partnerWinning && hand.tricksPlayed >= 2;
}

function lowestNonMindi(cards: Card[]): Card {
  const sorted = [...cards].sort((a, b) => a.rank - b.rank);
  const nonTen = sorted.filter((c) => !isMindi(c));
  return nonTen[0] ?? sorted[0];
}

function highestCard(cards: Card[]): Card {
  return [...cards].sort((a, b) => b.rank - a.rank)[0];
}

export function chooseBotCard(
  hand: HandState,
  seat: SeatIndex,
  difficulty: BotDifficulty
): string {
  const legalIds = new Set(getLegalCardIds(hand, seat));
  const legalCards = hand.hands[seat].filter((c) => legalIds.has(c.id));

  if (legalCards.length === 0) {
    throw new Error('No legal cards for bot.');
  }
  if (legalCards.length === 1) {
    return legalCards[0].id;
  }

  // Occasional softer play in Casual mode
  if (difficulty === 'casual' && Math.random() < 0.2) {
    return lowestNonMindi(legalCards).id;
  }

  const trick = hand.currentTrick;
  const myTeam = getTeamForSeat(seat);
  const trumpSuit = hand.trumpRevealed ? hand.trumpSuit : null;

  // CASE 1: Leading the trick
  if (trick.plays.length === 0) {
    // Prefer leading an Ace (non-trump first, or trump if holding >= 4 trumps)
    const nonTrumpAces = legalCards.filter((c) => c.rank === 14 && c.suit !== trumpSuit);
    if (nonTrumpAces.length > 0) return nonTrumpAces[0].id;

    // Avoid leading a 10 or trump early if possible
    const nonTenNonTrump = legalCards.filter((c) => !isMindi(c) && c.suit !== trumpSuit);
    if (nonTenNonTrump.length > 0) {
      // Lead King if holding Queen too, otherwise lead lowest card from a short suit to create void
      const kings = nonTenNonTrump.filter((c) => c.rank === 13);
      for (const k of kings) {
        if (legalCards.some((c) => c.suit === k.suit && c.rank === 12)) {
          return k.id;
        }
      }
      return [...nonTenNonTrump].sort((a, b) => a.rank - b.rank)[0].id;
    }

    return lowestNonMindi(legalCards).id;
  }

  const ledSuit = trick.ledSuit!;
  const currentWinnerSeat = evaluateTrickWinner(trick.plays, ledSuit);
  const partnerWinning = getTeamForSeat(currentWinnerSeat) === myTeam;
  const isLastToPlay = trick.plays.length === 3;
  const hasMindiOnTable = trick.plays.some((p) => isMindi(p.card));

  const currentWinningPlay = trick.plays.find((p) => p.seat === currentWinnerSeat)!;
  const trickHasTrump = trick.plays.some((p) => p.isTrumpPlay);

  const followingSuit = legalCards.every((c) => c.suit === ledSuit);

  // CASE 2: Following led suit
  if (followingSuit) {
    const mindiInHand = legalCards.find(isMindi);

    // If partner is winning cleanly (last seat, or partner played Ace/high trump), feed our 10!
    if (partnerWinning) {
      const partnerSafe =
        isLastToPlay ||
        (currentWinningPlay.isTrumpPlay && currentWinningPlay.card.rank >= 12) ||
        (!trickHasTrump && currentWinningPlay.card.rank === 14);
      if (partnerSafe && mindiInHand) {
        return mindiInHand.id;
      }
      return lowestNonMindi(legalCards).id;
    }

    // Opponents are winning
    if (!trickHasTrump || ledSuit === trumpSuit) {
      const winningCards = legalCards
        .filter((c) => c.rank > currentWinningPlay.card.rank)
        .sort((a, b) => a.rank - b.rank);

      if (winningCards.length > 0) {
        // If last to play or a Mindi is on the table, take with cheapest winning card (or high card if 2nd/3rd seat on a Mindi)
        if (isLastToPlay) {
          // If 10 itself wins as last card, awesome!
          return winningCards[0].id;
        }
        if (hasMindiOnTable) {
          return highestCard(winningCards).id;
        }
        // Prefer winning with Ace/King/Queen rather than risking a 10 in 2nd/3rd seat
        const safeWinners = winningCards.filter((c) => !isMindi(c));
        if (safeWinners.length > 0) {
          return safeWinners[safeWinners.length - 1].id;
        }
      }
    }

    // Cannot safely beat opponent — protect our 10 at all costs
    return lowestNonMindi(legalCards).id;
  }

  // CASE 3: Void in led suit
  // Subcase 3a: Katte mode and trump is not yet set! Playing any card sets trump & cuts the trick.
  if (hand.mode === 'katte' && !hand.trumpRevealed) {
    // Pick longest suit (avoiding cutting with a 10 unless it's safe/only card)
    const suitGroups = new Map<Suit, Card[]>();
    for (const c of legalCards) {
      const arr = suitGroups.get(c.suit) ?? [];
      arr.push(c);
      suitGroups.set(c.suit, arr);
    }
    let bestSuitCards: Card[] = legalCards;
    let maxLen = -1;
    for (const group of suitGroups.values()) {
      const nonTenCount = group.filter((c) => !isMindi(c)).length;
      const score = group.length * 10 + nonTenCount;
      if (score > maxLen) {
        maxLen = score;
        bestSuitCards = group;
      }
    }
    // If last to play and we can cut with a 10 to capture it immediately, that's a legendary move!
    if (isLastToPlay) {
      const tenInSuit = bestSuitCards.find(isMindi);
      if (tenInSuit) return tenInSuit.id;
    }
    return lowestNonMindi(bestSuitCards).id;
  }

  // Subcase 3b: Trump is revealed
  if (trumpSuit) {
    const trumpCards = legalCards
      .filter((c) => c.suit === trumpSuit)
      .sort((a, b) => a.rank - b.rank);
    const nonTrumpCards = legalCards.filter((c) => c.suit !== trumpSuit);

    // If partner is winning safely, don't cut partner! Feed a 10 if safe, else dump junk
    if (partnerWinning) {
      const partnerSafe =
        isLastToPlay ||
        (currentWinningPlay.isTrumpPlay && currentWinningPlay.card.rank >= 11) ||
        (!trickHasTrump && currentWinningPlay.card.rank === 14);
      if (partnerSafe) {
        const nonTrumpMindi = nonTrumpCards.find(isMindi);
        if (nonTrumpMindi) return nonTrumpMindi.id;
      }
      if (nonTrumpCards.length > 0) {
        return lowestNonMindi(nonTrumpCards).id;
      }
      return lowestNonMindi(trumpCards).id;
    }

    // Opponents are winning: try to cut with winning trump
    const beatingTrumps = trickHasTrump
      ? trumpCards.filter((c) => c.rank > currentWinningPlay.card.rank)
      : trumpCards;

    if (beatingTrumps.length > 0) {
      if (isLastToPlay) {
        // Cut with trump 10 if we have it as 4th player and it wins!
        const winningTen = beatingTrumps.find(isMindi);
        if (winningTen) return winningTen.id;
        return beatingTrumps[0].id;
      }
      // If Mindi on table in 2nd/3rd seat, cut decently high
      const safeTrumps = beatingTrumps.filter((c) => !isMindi(c));
      if (hasMindiOnTable && safeTrumps.length > 0) {
        return safeTrumps[Math.min(safeTrumps.length - 1, 1)].id;
      }
      return (safeTrumps[0] ?? beatingTrumps[0]).id;
    }

    // Can't overtrump: dump lowest non-trump non-10 card
    if (nonTrumpCards.length > 0) {
      return lowestNonMindi(nonTrumpCards).id;
    }
    return lowestNonMindi(legalCards).id;
  }

  // Subcase 3c: Hide mode, trump kept hidden (discard)
  if (partnerWinning && isLastToPlay) {
    const tenCard = legalCards.find(isMindi);
    if (tenCard) return tenCard.id;
  }
  return lowestNonMindi(legalCards).id;
}
