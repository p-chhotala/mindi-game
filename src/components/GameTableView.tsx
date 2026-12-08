import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Check,
  Copy,
  History,
  LogOut,
  Maximize2,
  MessageSquare,
  Minimize2,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ActiveEmote,
  Card,
  EMOTE_PRESETS,
  NextRoundVote,
  SeatIndex,
  TableViewState,
  TeamIndex,
} from '../game/types';
import {
  formatSuitName,
  formatSuitSymbol,
  getTeamForSeat,
  isRedSuit,
} from '../game/engine';
import { PlayingCard, SuitBadgeGlyph } from './PlayingCard';

interface GameTableViewProps {
  state: TableViewState;
  activeEmotes: ActiveEmote[];
  error: string | null;
  wsConnected: boolean;
  muted: boolean;
  isFullscreen: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onOpenRules: () => void;
  onSelectTrumpCard: (cardId: string) => void;
  onRevealTrump: () => void;
  onDeclineReveal: () => void;
  onPlayCard: (cardId: string) => void;
  onDealNextHand: () => void;
  onVoteNextRound: (vote: NextRoundVote) => void;
  onSendEmote: (presetId: string) => void;
  onLeave: () => void;
}

type RelativePos = 'bottom' | 'left' | 'top' | 'right';

function getRelativePosition(seat: SeatIndex, mySeat: SeatIndex): RelativePos {
  const diff = (seat - mySeat + 4) % 4;
  if (diff === 0) return 'bottom';
  if (diff === 1) return 'left';
  if (diff === 2) return 'top';
  return 'right';
}

function getSeatForRelative(pos: RelativePos, mySeat: SeatIndex): SeatIndex {
  const offset = pos === 'bottom' ? 0 : pos === 'left' ? 1 : pos === 'top' ? 2 : 3;
  return ((mySeat + offset) % 4) as SeatIndex;
}

function MindiMiniStrip({
  cards,
  label,
  compact = false,
}: {
  cards: Card[];
  label: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex items-center ${compact ? 'gap-0.5' : 'gap-1'}`}
      aria-label={`${label}: ${cards.length} Mindis`}
    >
      {[0, 1, 2, 3].map((slot) => {
        const card = cards[slot];
        if (!card) {
          return (
            <span
              key={slot}
              className={`${
                compact ? 'w-3.5 h-4 text-[6.5px]' : 'w-5 h-6 text-[9px]'
              } rounded-[3px] border border-white/15 bg-black/25 inline-flex items-center justify-center text-white/25 font-mono-tabular`}
            >
              10
            </span>
          );
        }
        return (
          <span
            key={card.id}
            className={`${
              compact ? 'w-3.5 h-4' : 'w-5 h-6'
            } rounded-[3px] bg-[#FAF6EC] border border-[#D4AF37] inline-flex flex-col items-center justify-center leading-none shadow-xs ${
              isRedSuit(card.suit) ? 'text-[#B91C1C]' : 'text-[#181C20]'
            }`}
            title={`10 of ${formatSuitName(card.suit)}`}
          >
            <span className={compact ? 'text-[6.5px] font-bold' : 'text-[8px] font-bold'}>10</span>
            <span className={compact ? 'text-[6.5px] -mt-0.5' : 'text-[8px] -mt-0.5'}>
              {formatSuitSymbol(card.suit)}
            </span>
          </span>
        );
      })}
    </div>
  );
}

export const GameTableView: React.FC<GameTableViewProps> = ({
  state,
  activeEmotes,
  error,
  wsConnected,
  muted,
  isFullscreen,
  onToggleMute,
  onToggleFullscreen,
  onOpenRules,
  onSelectTrumpCard,
  onRevealTrump,
  onDeclineReveal,
  onPlayCard,
  onDealNextHand,
  onVoteNextRound,
  onSendEmote,
  onLeave,
}) => {
  const [showLastTrick, setShowLastTrick] = useState(false);
  const [showEmoteMenu, setShowEmoteMenu] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [sweepingTo, setSweepingTo] = useState<RelativePos | null>(null);

  const hand = state.hand;
  const mySeat = state.mySeat;
  const myTeam: TeamIndex = getTeamForSeat(mySeat);
  const oppTeam: TeamIndex = (myTeam === 0 ? 1 : 0) as TeamIndex;

  const topSeat = getSeatForRelative('top', mySeat);
  const leftSeat = getSeatForRelative('left', mySeat);
  const rightSeat = getSeatForRelative('right', mySeat);

  const legalSet = useMemo(() => new Set(hand?.legalCardIds ?? []), [hand?.legalCardIds]);

  const isMyTurn =
    !!hand &&
    (hand.phase === 'playing' || hand.phase === 'choose_trump') &&
    hand.currentTurnSeat === mySeat;

  // Keep all 4 cards visible to read for 0.76s, then sweep them into the winner's seat over the final 0.52s of the 1.3s gap
  const resolveTrickNumber = hand?.currentTrick.trickNumber ?? 0;
  const resolveWinnerSeat = hand?.currentTrick.winnerSeat ?? null;
  const resolvePhase = hand?.phase ?? null;

  useEffect(() => {
    if (resolvePhase !== 'trick_resolve' || resolveWinnerSeat === null) {
      setSweepingTo(null);
      return;
    }
    setSweepingTo(null);
    const winnerRel = getRelativePosition(resolveWinnerSeat, mySeat);
    const timer = setTimeout(() => {
      setSweepingTo(winnerRel);
    }, 760);
    return () => clearTimeout(timer);
  }, [resolvePhase, resolveTrickNumber, resolveWinnerSeat, mySeat]);

  const emotesBySeat = useMemo(() => {
    const map = new Map<SeatIndex, ActiveEmote>();
    for (const e of activeEmotes) {
      map.set(e.seat, e);
    }
    return map;
  }, [activeEmotes]);

  const copyRoomCode = async () => {
    if (!state.roomCode) return;
    try {
      await navigator.clipboard.writeText(state.roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore
    }
  };

  if (!hand) return null;

  const trickWinnerName =
    hand.currentTrick.winnerSeat !== null
      ? state.seats[hand.currentTrick.winnerSeat].name
      : null;

  const renderOpponentSeat = (seatIdx: SeatIndex, pos: 'top' | 'left' | 'right') => {
    const info = state.seats[seatIdx];
    const isPartner = info.team === myTeam;
    const isActiveTurn =
      (hand.phase === 'playing' || hand.phase === 'choose_trump') &&
      hand.currentTurnSeat === seatIdx;
    const isChooser = hand.trumpChooserSeat === seatIdx;
    const emote = emotesBySeat.get(seatIdx);
    const visibleBacks = Math.min(info.cardCount, pos === 'top' ? 7 : 5);

    const isCollectingHere =
      hand.phase === 'trick_resolve' &&
      hand.currentTrick.winnerSeat === seatIdx &&
      sweepingTo === pos;

    const isSideSeat = pos === 'left' || pos === 'right';
    const emoteAlignClass =
      pos === 'left'
        ? 'left-0 sm:left-auto'
        : pos === 'right'
        ? 'right-0 sm:right-auto'
        : '';

    return (
      <div className="relative flex flex-col items-center gap-1 sm:gap-2 compact-h:gap-0">
        {/* Opponent Fanned Card Backs (tall tablet/desktop only — hidden on phone portrait & landscape) */}
        {visibleBacks > 0 && (
          <div
            className={`hidden sm:flex compact-h:hidden items-center justify-center ${
              pos === 'top' ? '-space-x-5' : '-space-x-6'
            }`}
            aria-hidden="true"
          >
            {Array.from({ length: visibleBacks }).map((_, i) => (
              <PlayingCard
                key={i}
                faceDown
                size="xs"
                className="transition-transform"
                style={{
                  transform: `rotate(${(i - (visibleBacks - 1) / 2) * 3.5}deg)`,
                }}
              />
            ))}
          </div>
        )}

        {/* Seat Nameplate */}
        <div
          className={`rounded-lg border transition-all duration-200 text-center ${
            isSideSeat
              ? 'w-[58px] px-1 py-1.5 sm:w-auto sm:min-w-[140px] sm:px-3 sm:py-2 compact-h:w-[76px] compact-h:min-w-0 compact-h:px-1.5 compact-h:py-1.5'
              : 'min-w-[104px] max-w-[148px] px-2.5 py-1 sm:min-w-[144px] sm:max-w-none sm:px-3.5 sm:py-2 compact-h:min-w-0 compact-h:max-w-none compact-h:px-2.5 compact-h:py-1 compact-h:flex compact-h:items-center compact-h:gap-2'
          } ${
            isCollectingHere
              ? 'bg-[#194E37] border-[#E5C45C] scale-105 shadow-[0_0_26px_rgba(229,196,92,0.45)]'
              : isActiveTurn
              ? 'bg-[#123D2B] border-[#E5C45C] shadow-[0_0_20px_rgba(229,196,92,0.28)]'
              : 'bg-[#071C13]/88 border-white/12'
          }`}
        >
          <div className="flex items-center justify-center gap-1 text-[11px] sm:text-sm compact-h:text-[11px] font-semibold text-[#FAF6EC] truncate">
            <span
              className={`truncate ${
                isSideSeat
                  ? 'max-w-[50px] sm:max-w-[120px] compact-h:max-w-[66px]'
                  : 'max-w-[110px] sm:max-w-[120px] compact-h:max-w-[96px]'
              }`}
            >
              {info.name}
            </span>
          </div>

          {isSideSeat ? (
            <>
              {/* Compact metadata for phone portrait & phone landscape */}
              <div className="mt-0.5 flex sm:hidden compact-h:flex flex-col items-center gap-0.5 text-[10px] leading-tight text-[#A2BCB0]">
                <span className="font-mono-tabular font-semibold text-[#E5C45C]">
                  {info.cardCount}c
                </span>
                {isChooser && <span className="text-[9px] text-[#E5C45C]">Hukum</span>}
              </div>
              {/* Tall tablet/desktop metadata for West/East */}
              <div className="mt-0.5 hidden sm:flex compact-h:hidden items-center justify-center gap-1.5 text-[11px] text-[#A2BCB0]">
                <span className={isPartner ? 'text-[#7DD3A8]' : 'text-[#E5C45C]'}>
                  {isPartner ? 'Partner' : 'Opponent'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{info.cardCount}</span>
                {isChooser && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#E5C45C]">Hukum</span>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="mt-0.5 compact-h:mt-0 flex items-center justify-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] compact-h:text-[10px] text-[#A2BCB0] whitespace-nowrap">
              <span className={isPartner ? 'text-[#7DD3A8]' : 'text-[#E5C45C]'}>
                {isPartner ? 'Partner' : 'Opp'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{info.cardCount}</span>
              {isChooser && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#E5C45C]">Hukum</span>
                </>
              )}
            </div>
          )}

          {isActiveTurn && (
            <div className="mt-0.5 sm:mt-1 compact-h:mt-0 text-[9px] sm:text-[11px] compact-h:text-[9px] font-medium text-[#E5C45C] truncate">
              {hand.phase === 'choose_trump'
                ? isSideSeat
                  ? 'Hukum...'
                  : 'Choosing...'
                : isSideSeat
                ? 'Turn...'
                : 'Thinking...'}
            </div>
          )}
          {!info.connected && !info.isBot && (
            <div className="mt-0.5 compact-h:mt-0 text-[9px] sm:text-[11px] text-[#FCA5A5] truncate">
              Offline
            </div>
          )}
        </div>

        {/* Floating Emote Bubble */}
        <AnimatePresence>
          {emote && (
            <motion.div
              key={emote.id}
              initial={{ opacity: 0, y: 6, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.95 }}
              transition={{ duration: 0.18 }}
              className={`absolute -bottom-8 sm:-bottom-9 z-30 px-2.5 sm:px-3 py-1 rounded-lg bg-[#FAF6EC] text-[#091F16] border border-[#D4AF37] shadow-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 ${emoteAlignClass}`}
            >
              <span className="text-[#9A7516]">{emote.symbol}</span>
              <span>{emote.label}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  const myHandCount = hand.myHand.length;
  const handOverlapClass =
    myHandCount >= 11
      ? '-space-x-7 md:-space-x-6 lg:-space-x-5 compact-h:-space-x-2 min-[640px]:compact-h:-space-x-1 min-[780px]:compact-h:-space-x-0.5'
      : myHandCount >= 8
      ? '-space-x-5 md:-space-x-4 lg:-space-x-3 compact-h:-space-x-1 min-[640px]:compact-h:space-x-0.5'
      : '-space-x-1 md:space-x-1 compact-h:space-x-1';

  const mobileSplitIndex = myHandCount > 7 ? Math.floor(myHandCount / 2) : 0;
  const mobileTopRow = mobileSplitIndex > 0 ? hand.myHand.slice(0, mobileSplitIndex) : [];
  const mobileBottomRow = mobileSplitIndex > 0 ? hand.myHand.slice(mobileSplitIndex) : hand.myHand;

  const handleCardPress = (cardId: string, canClick: boolean) => {
    if (!canClick) return;
    if (hand.phase === 'choose_trump') {
      onSelectTrumpCard(cardId);
    } else {
      onPlayCard(cardId);
    }
  };

  const myEmote = emotesBySeat.get(mySeat);

  return (
    <div className="h-dvh w-full overflow-hidden overscroll-none flex flex-col club-felt-bg text-[#F4EFE4] select-none">
      {/* Desktop Brand Header Bar (removed on phones & tablets for maximum play area) */}
      <header className="hidden lg:block compact-h:hidden w-full shrink-0 border-b border-[#D4AF37]/20 bg-[#071B12]/94 backdrop-blur-xs z-20">
        <div className="max-w-7xl mx-auto px-5 py-2.5 flex items-center justify-between gap-3">
          {/* Left: Brand + Unboxed Match Metadata */}
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-lg font-semibold text-[#FAF6EC] whitespace-nowrap shrink-0">
              Mindi Club
            </span>
            <div className="flex items-center gap-2 text-xs text-[#A9C1B4] whitespace-nowrap">
              <span aria-hidden="true">·</span>
              <span>{hand.mode === 'hide' ? 'Hide Mode' : 'Katte Mode'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">Hand {hand.handNumber}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                Trick {Math.min(hand.tricksPlayed + 1, 13)}/13
              </span>
            </div>
            {state.roomCode && (
              <button
                type="button"
                onClick={copyRoomCode}
                title="Copy Room Code"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/6 hover:bg-white/12 border border-[#D4AF37]/25 text-xs font-mono-tabular text-[#E5C45C] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{state.roomCode}</span>
                {copiedCode ? <Check className="w-3 h-3 text-[#7DD3A8]" /> : <Copy className="w-3 h-3" />}
              </button>
            )}
          </div>

          {/* Center: Team Mindi & Trick Scoreboard */}
          <div className="flex items-center gap-6">
            {/* Your Team */}
            <div className="flex items-center gap-2.5">
              <div className="text-right">
                <div className="text-[11px] font-semibold text-[#7DD3A8] leading-tight whitespace-nowrap">
                  Your Team
                </div>
                <div className="text-[11px] text-[#B7CCC0] font-mono-tabular whitespace-nowrap">
                  {hand.teamTricks[myTeam]} tricks · {state.matchScore.points[myTeam]} pts
                </div>
              </div>
              <MindiMiniStrip cards={hand.teamMindis[myTeam]} label="Your Team Mindis" />
            </div>

            <div className="h-6 w-px bg-white/15" aria-hidden="true" />

            {/* Opponents */}
            <div className="flex items-center gap-2.5">
              <MindiMiniStrip cards={hand.teamMindis[oppTeam]} label="Opponent Mindis" />
              <div className="text-left">
                <div className="text-[11px] font-semibold text-[#E5C45C] leading-tight whitespace-nowrap">
                  Opponents
                </div>
                <div className="text-[11px] text-[#B7CCC0] font-mono-tabular whitespace-nowrap">
                  {hand.teamTricks[oppTeam]} tricks · {state.matchScore.points[oppTeam]} pts
                </div>
              </div>
            </div>
          </div>

          {/* Right: Table Utility Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={!hand.lastTrick}
              onClick={() => setShowLastTrick((v) => !v)}
              title="View last trick"
              aria-label="View last trick"
              className="h-9 px-2.5 rounded-lg text-xs font-medium text-[#C8DBD0] hover:text-white hover:bg-white/10 disabled:opacity-35 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <History className="w-4 h-4" />
              <span>Last Trick</span>
            </button>
            <button
              type="button"
              onClick={onOpenRules}
              title="Mindi Rules"
              aria-label="Mindi Rules"
              className="h-9 px-2.5 rounded-lg text-xs font-medium text-[#C8DBD0] hover:text-white hover:bg-white/10 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              <span>Rules</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Unmute sounds' : 'Mute sounds'}
              aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
              className="h-9 w-9 rounded-lg flex items-center justify-center text-[#C8DBD0] hover:text-white hover:bg-white/10 transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="h-9 w-9 rounded-lg flex items-center justify-center text-[#C8DBD0] hover:text-white hover:bg-white/10 transition-colors"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onLeave}
              title="Leave Table"
              aria-label="Leave Table"
              className="h-9 px-2.5 rounded-lg text-xs font-medium text-[#E5B7B7] hover:text-white hover:bg-[#5E1D1D]/60 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>Leave</span>
            </button>
          </div>
        </div>
      </header>

      {/* Ultra-Slim Single-Row Phone & Tablet HUD (No Brand Header Bar) */}
      <div className="flex lg:hidden compact-h:flex w-full shrink-0 items-center justify-between gap-1 px-2 sm:px-3 py-1 border-b border-[#D4AF37]/15 bg-[#061810]/85 z-20">
        {/* Compact Scoreboard */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <div className="flex items-center gap-1 min-w-0">
            <span className="text-[10px] font-semibold text-[#7DD3A8] font-mono-tabular whitespace-nowrap">
              {hand.teamTricks[myTeam]}t
              <span className="hidden min-[440px]:inline text-[#9CB7A8] font-normal">
                ·{state.matchScore.points[myTeam]}p
              </span>
            </span>
            <MindiMiniStrip cards={hand.teamMindis[myTeam]} label="Your Team Mindis" compact />
          </div>

          <span className="h-3.5 w-px bg-white/15 shrink-0" aria-hidden="true" />

          <div className="flex items-center gap-1 min-w-0">
            <MindiMiniStrip cards={hand.teamMindis[oppTeam]} label="Opponent Mindis" compact />
            <span className="text-[10px] font-semibold text-[#E5C45C] font-mono-tabular whitespace-nowrap">
              {hand.teamTricks[oppTeam]}t
              <span className="hidden min-[440px]:inline text-[#9CB7A8] font-normal">
                ·{state.matchScore.points[oppTeam]}p
              </span>
            </span>
          </div>

          <span className="hidden min-[520px]:inline text-[10px] font-mono-tabular text-[#8EA99B] whitespace-nowrap shrink-0 ml-1">
            T{Math.min(hand.tricksPlayed + 1, 13)}/13
          </span>

          {state.roomCode && (
            <button
              type="button"
              onClick={copyRoomCode}
              title="Copy Room Code"
              className="hidden min-[460px]:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/6 hover:bg-white/12 border border-[#D4AF37]/25 text-[10px] font-mono-tabular text-[#E5C45C] whitespace-nowrap shrink-0"
            >
              <span>{state.roomCode}</span>
              {copiedCode ? <Check className="w-2.5 h-2.5 text-[#7DD3A8]" /> : <Copy className="w-2.5 h-2.5" />}
            </button>
          )}
        </div>

        {/* Slim Icon-Only Utility Controls */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={!hand.lastTrick}
            onClick={() => setShowLastTrick((v) => !v)}
            title="View last trick"
            aria-label="View last trick"
            className="h-7 w-6 min-[390px]:w-7 rounded-md text-[#C8DBD0] hover:text-white hover:bg-white/10 disabled:opacity-35 transition-colors inline-flex items-center justify-center"
          >
            <History className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenRules}
            title="Mindi Rules"
            aria-label="Mindi Rules"
            className="h-7 w-6 min-[390px]:w-7 rounded-md text-[#C8DBD0] hover:text-white hover:bg-white/10 transition-colors inline-flex items-center justify-center"
          >
            <BookOpen className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Unmute sounds' : 'Mute sounds'}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            className="h-7 w-6 min-[390px]:w-7 rounded-md text-[#C8DBD0] hover:text-white hover:bg-white/10 transition-colors inline-flex items-center justify-center"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="h-7 w-6 min-[390px]:w-7 rounded-md text-[#C8DBD0] hover:text-white hover:bg-white/10 transition-colors inline-flex items-center justify-center"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onLeave}
            title="Leave Table"
            aria-label="Leave Table"
            className="h-7 w-6 min-[390px]:w-7 rounded-md text-[#E5B7B7] hover:text-white hover:bg-[#5E1D1D]/60 transition-colors inline-flex items-center justify-center"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Reconnection / Error Toast Strip */}
      {(error || (state.isOnline && !wsConnected)) && (
        <div className="w-full bg-[#3A1414]/95 border-b border-[#DC2626]/45 px-3 py-1 text-center text-[11px] sm:text-xs text-[#FECACA] z-20">
          {error || 'Connection paused — reconnecting to live table...'}
        </div>
      )}

      {/* Main Card Table Felt Workspace */}
      <main className="relative flex-1 w-full max-w-7xl mx-auto px-2 sm:px-5 compact-h:px-2.5 py-1 sm:py-2.5 compact-h:py-1 flex flex-col justify-between min-h-0">
        {/* Top Seat (North / Partner) + Hukum Card Indicator */}
        <div className="relative grid grid-cols-[1fr_auto_1fr] sm:flex sm:items-start sm:justify-center compact-h:grid compact-h:grid-cols-[1fr_auto_1fr] items-center gap-1.5 pt-0.5 compact-h:pt-0 shrink-0">
          {/* Hukum (Trump) Slot docked top-left of felt without colliding with North */}
          <div className="justify-self-start sm:absolute sm:left-0 sm:top-0 compact-h:static z-10 flex items-center gap-1.5 sm:gap-2.5 compact-h:gap-1.5 px-2 py-1 sm:px-3 sm:py-2 compact-h:px-2 compact-h:py-1 rounded-lg sm:rounded-xl compact-h:rounded-lg bg-[#071C13]/88 border border-[#D4AF37]/30 max-w-full">
            {hand.mode === 'hide' && !hand.trumpRevealed && hand.hasHiddenTrump ? (
              <>
                <PlayingCard faceDown size="xs" highlighted className="hidden sm:block compact-h:hidden" />
                <div className="sm:hidden compact-h:flex w-4 h-6 rounded-[3px] border border-[#E5C45C]/80 bg-[#591122] shrink-0 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rotate-45 border border-[#E5C45C]/85" />
                </div>
                <div className="text-left min-w-0">
                  <div className="text-[10px] sm:text-[11px] compact-h:text-[10px] font-semibold text-[#E5C45C] leading-tight truncate">
                    <span className="sm:hidden compact-h:inline">Hidden Hukum</span>
                    <span className="hidden sm:inline compact-h:hidden">Hidden Hukum</span>
                  </div>
                  <div className="hidden sm:block compact-h:hidden text-[10px] text-[#9EB7A9] mt-0.5 truncate">
                    By {state.seats[hand.trumpChooserSeat].name}
                  </div>
                </div>
              </>
            ) : hand.trumpRevealed && hand.trumpSuit ? (
              <>
                <div className="w-6 h-7 sm:w-9 sm:h-10 compact-h:w-6 compact-h:h-6 rounded-md bg-[#FAF6EC] border border-[#D4AF37] flex items-center justify-center shadow-xs shrink-0">
                  <SuitBadgeGlyph suit={hand.trumpSuit} className="w-3.5 h-3.5 sm:w-5 sm:h-5 compact-h:w-3.5 compact-h:h-3.5" />
                </div>
                <div className="text-left min-w-0">
                  <div className="text-[10px] sm:text-[11px] compact-h:text-[10px] font-semibold text-[#E5C45C] leading-tight truncate">
                    <span className="sm:hidden compact-h:inline">{formatSuitName(hand.trumpSuit)}</span>
                    <span className="hidden sm:inline compact-h:hidden">
                      Hukum · {formatSuitName(hand.trumpSuit)}
                    </span>
                  </div>
                  <div className="hidden sm:block compact-h:hidden text-[10px] text-[#A2BCB0] mt-0.5 truncate">
                    {hand.trumpRevealedBy !== null
                      ? `Opened by ${state.seats[hand.trumpRevealedBy].name}`
                      : 'Active Trump'}
                  </div>
                </div>
              </>
            ) : (
              <div className="text-left py-0.5 min-w-0">
                <div className="text-[10px] sm:text-[11px] compact-h:text-[10px] font-semibold text-[#E5C45C] leading-tight truncate">
                  {hand.mode === 'hide' ? 'Hukum' : 'Open Cut'}
                </div>
                <div className="hidden sm:block compact-h:hidden text-[10px] text-[#9EB7A9] mt-0.5 truncate">
                  {hand.mode === 'hide'
                    ? `${state.seats[hand.trumpChooserSeat].name} picking card`
                    : 'First off-suit sets trump'}
                </div>
              </div>
            )}
          </div>

          <div className="justify-self-center">{renderOpponentSeat(topSeat, 'top')}</div>

          {/* Right symmetry cell: shows tiny room code copy pill on narrow portrait phones if online */}
          <div className="sm:hidden compact-h:flex justify-self-end flex items-center">
            {state.roomCode && (
              <button
                type="button"
                onClick={copyRoomCode}
                title="Copy Room Code"
                className="min-[460px]:hidden inline-flex items-center gap-1 px-1.5 py-1 rounded-md bg-[#071C13]/85 border border-[#D4AF37]/30 text-[10px] font-mono-tabular text-[#E5C45C]"
              >
                <span>{state.roomCode}</span>
                {copiedCode ? <Check className="w-2.5 h-2.5 text-[#7DD3A8]" /> : <Copy className="w-2.5 h-2.5" />}
              </button>
            )}
          </div>
        </div>

        {/* Middle Row: West Seat — Center Trick Arena — East Seat */}
        <div className="relative z-10 flex-1 grid grid-cols-[58px_1fr_58px] sm:grid-cols-[auto_1fr_auto] compact-h:grid-cols-[78px_1fr_78px] items-center gap-1.5 sm:gap-4 compact-h:gap-2 min-h-0 py-0.5 sm:py-1 compact-h:py-0">
          {/* West Seat */}
          <div className="flex items-center justify-start">{renderOpponentSeat(leftSeat, 'left')}</div>

          {/* Center Trick Arena */}
          <div className="relative h-full min-h-0 flex flex-col items-center justify-center min-w-0">
            {/* Subtle octagonal brass inlay ring on felt */}
            <div
              className="relative w-full max-w-[206px] h-[142px] sm:w-[286px] sm:max-w-none sm:h-[186px] xl:w-[316px] xl:h-[210px] compact-h:w-[228px] compact-h:max-w-[244px] compact-h:h-[120px] max-h-[calc(100%-18px)] rounded-2xl border border-[#D4AF37]/18 bg-[#072619]/35 flex items-center justify-center shrink"
              aria-label="Current trick"
            >
              {/* Led suit subtle caption in center when trick started */}
              {hand.currentTrick.ledSuit && hand.currentTrick.plays.length < 4 && (
                <div className="flex flex-col items-center justify-center opacity-45 pointer-events-none">
                  <SuitBadgeGlyph
                    suit={hand.currentTrick.ledSuit}
                    light
                    className="w-4 h-4 sm:w-6 sm:h-6 compact-h:w-4 compact-h:h-4"
                  />
                  <span className="text-[9px] sm:text-[10px] compact-h:text-[8px] text-[#C8DBD0] mt-0.5">
                    Led {formatSuitName(hand.currentTrick.ledSuit)}
                  </span>
                </div>
              )}

              {/* Empty trick prompt when leading */}
              {hand.currentTrick.plays.length === 0 && hand.phase === 'playing' && (
                <div className="text-[11px] sm:text-xs text-[#9AB4A6] text-center px-3 sm:px-4">
                  {hand.currentTurnSeat === mySeat
                    ? 'Your lead — tap any card'
                    : `${state.seats[hand.currentTurnSeat].name} to lead`}
                </div>
              )}

              {/* Played Cards in Compass Slots + Trick Collection Sweep */}
              <AnimatePresence>
                {hand.currentTrick.plays.map((play, idx) => {
                  const rel = getRelativePosition(play.seat, mySeat);
                  const isWinningCard =
                    hand.phase === 'trick_resolve' && hand.currentTrick.winnerSeat === play.seat;

                  const posClasses: Record<RelativePos, string> = {
                    top: 'top-1 sm:top-1.5 left-1/2 -translate-x-1/2',
                    bottom: 'bottom-1 sm:bottom-1.5 left-1/2 -translate-x-1/2',
                    left: 'left-1.5 sm:left-4 top-1/2 -translate-y-1/2',
                    right: 'right-1.5 sm:right-4 top-1/2 -translate-y-1/2',
                  };

                  const enterOffset: Record<RelativePos, { x: number; y: number }> = {
                    top: { x: 0, y: -20 },
                    bottom: { x: 0, y: 20 },
                    left: { x: -20, y: 0 },
                    right: { x: 20, y: 0 },
                  };

                  const sweepTarget: Record<RelativePos, { x: number; y: number }> = {
                    top: { x: 0, y: -150 },
                    bottom: { x: 0, y: 150 },
                    left: { x: -165, y: 0 },
                    right: { x: 165, y: 0 },
                  };

                  const isSweepingNow = sweepingTo !== null;
                  const targetVec = sweepingTo ? sweepTarget[sweepingTo] : { x: 0, y: 0 };

                  return (
                    <motion.div
                      key={`${hand.currentTrick.trickNumber}-${play.card.id}`}
                      initial={{
                        opacity: 0,
                        x: enterOffset[rel].x,
                        y: enterOffset[rel].y,
                        scale: 0.92,
                        rotate: 0,
                      }}
                      animate={
                        isSweepingNow
                          ? {
                              opacity: 0,
                              x: targetVec.x,
                              y: targetVec.y,
                              scale: 0.42,
                              rotate: (idx - 1.5) * 8,
                            }
                          : {
                              opacity: 1,
                              x: 0,
                              y: 0,
                              scale: isWinningCard ? 1.06 : 1,
                              rotate: 0,
                            }
                      }
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={
                        isSweepingNow
                          ? { duration: 0.52, ease: [0.32, 0, 0.2, 1] }
                          : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
                      }
                      className={`absolute ${isWinningCard ? 'z-20' : 'z-10'} ${posClasses[rel]}`}
                    >
                      <PlayingCard
                        card={play.card}
                        size="md"
                        highlighted={isWinningCard}
                        isTrump={play.isTrumpPlay}
                      />
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>

            {/* Quiet single-line table status / trick resolution banner */}
            <div className="mt-0.5 sm:mt-1.5 compact-h:mt-0.5 h-4 sm:h-5 compact-h:h-3.5 shrink-0 flex items-center justify-center px-2 w-full">
              {hand.phase === 'trick_resolve' && trickWinnerName ? (
                <p className="text-[11px] sm:text-sm compact-h:text-[10px] font-semibold text-[#E5C45C] text-center truncate max-w-full">
                  {hand.currentTrick.capturedMindis.length > 0
                    ? `Mindi Captured! ${trickWinnerName} takes it`
                    : `${trickWinnerName} wins the trick`}
                </p>
              ) : hand.lastEventMessage ? (
                <p className="text-[10px] sm:text-xs compact-h:text-[10px] text-[#BDD0C5] text-center truncate max-w-full">
                  {hand.lastEventMessage}
                </p>
              ) : null}
            </div>
          </div>

          {/* East Seat */}
          <div className="flex items-center justify-end">{renderOpponentSeat(rightSeat, 'right')}</div>
        </div>

        {/* Inline Interactive Action Prompts (Choose Hukum / Reveal Hukum) + Hand Dock */}
        <div className="relative z-30 shrink-0 flex flex-col items-center gap-1 sm:gap-2 compact-h:gap-0.5 pb-[max(4px,env(safe-area-inset-bottom))]">
          {hand.phase === 'choose_trump' && hand.currentTurnSeat === mySeat && (
            <div className="relative compact-h:absolute compact-h:-top-9 compact-h:left-1/2 compact-h:-translate-x-1/2 compact-h:w-max compact-h:max-w-[94vw] z-40 px-3 sm:px-4 py-1.5 sm:py-2 compact-h:py-1 rounded-xl bg-[#092117]/98 border border-[#D4AF37] text-[11px] sm:text-sm compact-h:text-[11px] text-[#FAF6EC] flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-center shadow-[0_12px_30px_rgba(3,14,9,0.8)]">
              <span className="font-semibold text-[#E5C45C]">Choose Hidden Hukum:</span>
              <span>Tap any of your 5 cards to place it face-down as trump.</span>
            </div>
          )}

          {hand.canRevealTrump && (
            <div className="relative compact-h:absolute compact-h:-top-11 compact-h:left-1/2 compact-h:-translate-x-1/2 compact-h:w-max compact-h:max-w-[94vw] z-40 px-3 sm:px-4 py-1.5 sm:py-2.5 compact-h:py-1 rounded-xl bg-[#092117]/98 border border-[#D4AF37] text-xs sm:text-sm compact-h:text-[11px] text-[#FAF6EC] flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-center shadow-[0_12px_30px_rgba(3,14,9,0.82)]">
              <span>
                Void in{' '}
                <strong>
                  {hand.currentTrick.ledSuit ? formatSuitName(hand.currentTrick.ledSuit) : 'suit'}
                </strong>
                . Open Hukum?
              </span>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={onRevealTrump}
                  className="px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-lg bg-[#D4AF37] text-[#081F15] font-semibold text-xs hover:bg-[#E5C45C] transition-colors whitespace-nowrap"
                >
                  Reveal Hukum
                </button>
                <button
                  type="button"
                  onClick={onDeclineReveal}
                  className="px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-lg bg-white/10 text-[#E5EFE9] font-medium text-xs hover:bg-white/18 transition-colors whitespace-nowrap"
                >
                  Keep Hidden
                </button>
              </div>
            </div>
          )}

          {hand.mustPlayTrumpSeat === mySeat && hand.trumpSuit && (
            <div className="relative compact-h:absolute compact-h:-top-8 compact-h:left-1/2 compact-h:-translate-x-1/2 compact-h:w-max compact-h:max-w-[94vw] z-40 px-3 sm:px-4 py-1 sm:py-1.5 rounded-lg bg-[#123D2B] border border-[#D4AF37]/60 text-[11px] sm:text-xs text-[#E5C45C] text-center shadow-lg">
              Hukum opened ({formatSuitName(hand.trumpSuit)}) — play a trump card if holding one.
            </div>
          )}

          {/* South Player Controls Row + Fanned Hand */}
          <div className="relative w-full flex flex-col items-center">
            {/* Player Turn Status & Emote Button */}
            <div className="w-full max-w-3xl flex items-center justify-between gap-2 px-1 sm:px-2 mb-0.5 sm:mb-1.5 compact-h:mb-0.5">
              <div className="flex items-center gap-1.5 sm:gap-2.5 text-[11px] sm:text-xs compact-h:text-[10px] min-w-0">
                <span className="font-semibold text-[#FAF6EC] truncate max-w-[110px] sm:max-w-none">
                  {state.seats[mySeat].name} (You)
                </span>
                <span aria-hidden="true" className="text-white/25 shrink-0">
                  ·
                </span>
                <span
                  className={`truncate ${
                    isMyTurn ? 'font-semibold text-[#E5C45C]' : 'text-[#9AB4A6]'
                  }`}
                >
                  {isMyTurn
                    ? hand.phase === 'choose_trump'
                      ? 'Select Hidden Hukum'
                      : 'Your Turn'
                    : hand.phase === 'trick_resolve'
                    ? 'Resolving trick...'
                    : `Waiting for ${state.seats[hand.currentTurnSeat].name}`}
                </span>
              </div>

              {/* Quick Emote Button */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setShowEmoteMenu((v) => !v)}
                  className="h-6 sm:h-8 compact-h:h-6 px-2 sm:px-3 compact-h:px-2 rounded-lg bg-[#082016]/90 border border-[#D4AF37]/25 text-[10px] sm:text-xs compact-h:text-[10px] font-medium text-[#D6E4DC] hover:text-white hover:border-[#D4AF37]/60 transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <MessageSquare className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#D4AF37]" />
                  <span>Emote</span>
                </button>

                <AnimatePresence>
                  {showEmoteMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.14 }}
                      className="absolute right-0 bottom-8 sm:bottom-10 compact-h:bottom-7 z-40 w-52 p-2 rounded-xl bg-[#081F15] border border-[#D4AF37]/35 shadow-2xl grid grid-cols-2 gap-1.5"
                    >
                      {EMOTE_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            onSendEmote(preset.id);
                            setShowEmoteMenu(false);
                          }}
                          className="px-2.5 py-2 rounded-lg bg-[#0E2F21] hover:bg-[#164531] text-left text-xs text-[#FAF6EC] transition-colors flex items-center gap-1.5"
                        >
                          <span className="text-[#E5C45C] font-semibold">{preset.symbol}</span>
                          <span className="truncate">{preset.label}</span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Self Emote Floating Bubble */}
            <AnimatePresence>
              {myEmote && (
                <motion.div
                  key={myEmote.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="absolute -top-8 sm:-top-9 z-30 px-3 py-1 rounded-lg bg-[#FAF6EC] text-[#091F16] border border-[#D4AF37] shadow-lg text-xs font-semibold flex items-center gap-1.5"
                >
                  <span className="text-[#9A7516]">{myEmote.symbol}</span>
                  <span>{myEmote.label}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Portrait Mobile Hand (2 staggered compact rows when > 7 cards; hidden in landscape compact-h) */}
            <div
              className="flex sm:hidden compact-h:hidden flex-col items-center w-full pt-1 pb-0.5"
              role="group"
              aria-label="Your cards"
            >
              {mobileTopRow.length > 0 && (
                <div className="relative z-10 flex items-end justify-center -space-x-1.5 min-[400px]:-space-x-1 max-w-full">
                  {mobileTopRow.map((card, idx) => {
                    const isLegal = legalSet.has(card.id);
                    const canClick = isMyTurn && isLegal && !hand.canRevealTrump;
                    const dimmed = isMyTurn && !isLegal;
                    const isTrumpCard = hand.trumpRevealed && hand.trumpSuit === card.suit;

                    return (
                      <div
                        key={card.id}
                        className={`transition-transform duration-150 ${
                          canClick ? '-translate-y-1' : ''
                        }`}
                        style={{ zIndex: idx + 1 }}
                      >
                        <PlayingCard
                          card={card}
                          size="lg"
                          playable={canClick}
                          dimmed={dimmed}
                          isTrump={isTrumpCard}
                          onClick={() => handleCardPress(card.id, canClick)}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              <div
                className={`relative z-20 flex items-end justify-center max-w-full ${
                  mobileTopRow.length > 0
                    ? '-mt-4 -space-x-2 min-[380px]:-space-x-1.5 min-[410px]:-space-x-1'
                    : '-space-x-1.5 min-[400px]:-space-x-1'
                }`}
              >
                {mobileBottomRow.map((card, idx) => {
                  const isLegal = legalSet.has(card.id);
                  const canClick = isMyTurn && isLegal && !hand.canRevealTrump;
                  const dimmed = isMyTurn && !isLegal;
                  const isTrumpCard = hand.trumpRevealed && hand.trumpSuit === card.suit;

                  return (
                    <div
                      key={card.id}
                      className={`transition-transform duration-150 ${
                        canClick ? '-translate-y-1' : ''
                      }`}
                      style={{ zIndex: idx + 1 }}
                    >
                      <PlayingCard
                        card={card}
                        size="lg"
                        playable={canClick}
                        dimmed={dimmed}
                        isTrump={isTrumpCard}
                        onClick={() => handleCardPress(card.id, canClick)}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Single-Row Interactive Hand (Phone Landscape compact-h + Tablet + Desktop) */}
            <div
              className={`hidden sm:flex compact-h:flex items-end justify-center pt-2.5 pb-1 compact-h:pt-1 compact-h:pb-0 px-2 compact-h:px-1 max-w-full ${handOverlapClass}`}
              role="group"
              aria-label="Your cards"
            >
              {hand.myHand.map((card, idx) => {
                const isLegal = legalSet.has(card.id);
                const canClick = isMyTurn && isLegal && !hand.canRevealTrump;
                const dimmed = isMyTurn && !isLegal;
                const centerIdx = (myHandCount - 1) / 2;
                const angle = myHandCount > 1 ? (idx - centerIdx) * 1.15 : 0;
                const isTrumpCard = hand.trumpRevealed && hand.trumpSuit === card.suit;

                return (
                  <div
                    key={card.id}
                    className={`transition-transform duration-150 ${
                      canClick ? '-translate-y-1.5 compact-h:-translate-y-1' : ''
                    }`}
                    style={{
                      transform: `rotate(${angle}deg)`,
                      transformOrigin: 'bottom center',
                      zIndex: idx + 1,
                    }}
                  >
                    <PlayingCard
                      card={card}
                      size="lg"
                      playable={canClick}
                      dimmed={dimmed}
                      isTrump={isTrumpCard}
                      onClick={() => handleCardPress(card.id, canClick)}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>

      {/* Last Trick Inspection Modal */}
      <AnimatePresence>
        {showLastTrick && hand.lastTrick && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4"
            onClick={() => setShowLastTrick(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-xl bg-[#0A251A] border border-[#D4AF37]/35 p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#FAF6EC]">
                    Trick {hand.lastTrick.trickNumber}
                  </h3>
                  <p className="text-xs text-[#A5BFB0]">
                    Won by{' '}
                    {hand.lastTrick.winnerSeat !== null
                      ? state.seats[hand.lastTrick.winnerSeat].name
                      : '—'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLastTrick(false)}
                  aria-label="Close last trick"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[#B8CCC0] hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-2">
                {hand.lastTrick.plays.map((p) => (
                  <div key={p.card.id} className="flex flex-col items-center gap-1.5">
                    <PlayingCard
                      card={p.card}
                      size="sm"
                      highlighted={p.seat === hand.lastTrick?.winnerSeat}
                      isTrump={p.isTrumpPlay}
                    />
                    <span className="text-[11px] text-[#C6D8CE] truncate max-w-[84px]">
                      {state.seats[p.seat].name}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hand Summary & Match Scoreboard Overlay */}
      <AnimatePresence>
        {state.status === 'hand_summary' && hand.summary && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 backdrop-blur-xs p-3 sm:p-4"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-xl bg-[#0A2419] border border-[#D4AF37]/45 overflow-hidden shadow-2xl"
            >
              {/* Header */}
              <div className="shrink-0 px-5 sm:px-6 py-4 sm:py-5 border-b border-[#D4AF37]/20 text-center bg-[#071B12]">
                <div className="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/45 text-[#E5C45C] mb-2">
                  <Trophy className="w-5 h-5" />
                </div>
                <h2 className="font-display text-xl sm:text-3xl font-semibold text-[#FAF6EC]">
                  {hand.summary.isKot
                    ? hand.summary.winningTeam === myTeam
                      ? 'Mindi Kot! 4–0 Sweep'
                      : 'Opponents Achieved Kot'
                    : hand.summary.winningTeam === myTeam
                    ? `You Won Hand ${hand.summary.handNumber}`
                    : `Opponents Won Hand ${hand.summary.handNumber}`}
                </h2>
                <p className="text-xs sm:text-sm text-[#B8CCC0] mt-1">
                  {hand.summary.reason === 'kot'
                    ? 'All four 10s captured for a 2-point Kot bonus.'
                    : hand.summary.reason === 'tiebreaker_tricks'
                    ? `2–2 Mindi tie broken by ${Math.max(
                        hand.summary.teamTricks[0],
                        hand.summary.teamTricks[1]
                      )} tricks won.`
                    : `Won ${Math.max(
                        hand.summary.teamMindis[0].length,
                        hand.summary.teamMindis[1].length
                      )} Mindis out of 4.`}
                </p>
              </div>

              {/* Hand Breakdown */}
              <div className="flex-1 min-h-0 overflow-y-auto club-scroll p-4 sm:p-6 space-y-4 sm:space-y-5">
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  {/* Your Team Column */}
                  <div
                    className={`p-4 rounded-xl border ${
                      hand.summary.winningTeam === myTeam
                        ? 'bg-[#113928] border-[#D4AF37]/60'
                        : 'bg-[#071C13] border-white/10'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#7DD3A8]">Your Team</div>
                    <div className="mt-2 font-mono-tabular text-2xl font-semibold text-[#FAF6EC]">
                      {hand.summary.teamMindis[myTeam].length}{' '}
                      <span className="text-xs font-normal text-[#A2BCB0]">Mindis</span>
                    </div>
                    <div className="text-xs text-[#A2BCB0] font-mono-tabular mt-0.5">
                      {hand.summary.teamTricks[myTeam]} of 13 tricks
                    </div>
                    <div className="mt-3">
                      <MindiMiniStrip
                        cards={hand.summary.teamMindis[myTeam]}
                        label="Your Team Mindis"
                      />
                    </div>
                  </div>

                  {/* Opponents Column */}
                  <div
                    className={`p-4 rounded-xl border ${
                      hand.summary.winningTeam === oppTeam
                        ? 'bg-[#113928] border-[#D4AF37]/60'
                        : 'bg-[#071C13] border-white/10'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#E5C45C]">Opponents</div>
                    <div className="mt-2 font-mono-tabular text-2xl font-semibold text-[#FAF6EC]">
                      {hand.summary.teamMindis[oppTeam].length}{' '}
                      <span className="text-xs font-normal text-[#A2BCB0]">Mindis</span>
                    </div>
                    <div className="text-xs text-[#A2BCB0] font-mono-tabular mt-0.5">
                      {hand.summary.teamTricks[oppTeam]} of 13 tricks
                    </div>
                    <div className="mt-3">
                      <MindiMiniStrip
                        cards={hand.summary.teamMindis[oppTeam]}
                        label="Opponents Mindis"
                      />
                    </div>
                  </div>
                </div>

                {/* Cumulative Match Tally */}
                <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs text-[#B8CCC0]">
                  <span>Match Standings ({state.matchScore.handsPlayed} played)</span>
                  <span className="font-mono-tabular text-[#FAF6EC] font-semibold">
                    You {state.matchScore.points[myTeam]} – {state.matchScore.points[oppTeam]}{' '}
                    Opponents
                  </span>
                </div>

                {state.isOnline ? (
                  (() => {
                    const humanSeats = state.seats.filter(
                      (s) => s.playerId !== null && !s.isBot
                    );
                    const agreedCount = humanSeats.filter(
                      (s) => state.nextRoundVotes[s.seat] === 'agree'
                    ).length;
                    const declinedSeat = humanSeats.find(
                      (s) => state.nextRoundVotes[s.seat] === 'decline'
                    );
                    const myVote = state.nextRoundVotes[mySeat];

                    return (
                      <div className="space-y-3.5 pt-2 border-t border-white/10">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#FAF6EC]">
                            Vote to Continue Match
                          </span>
                          <span className="font-mono-tabular text-[#A2BCB0]">
                            {agreedCount} of {humanSeats.length} agreed
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {humanSeats.map((seat) => {
                            const v = state.nextRoundVotes[seat.seat];
                            return (
                              <div
                                key={seat.seat}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#071C13] border border-white/10 text-xs"
                              >
                                <span className="text-[#E6EFEA] truncate">
                                  {seat.seat === mySeat ? `${seat.name} (You)` : seat.name}
                                </span>
                                {v === 'agree' ? (
                                  <span className="inline-flex items-center gap-1 text-[#7DD3A8] font-medium shrink-0">
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Agreed</span>
                                  </span>
                                ) : v === 'decline' ? (
                                  <span className="inline-flex items-center gap-1 text-[#FCA5A5] font-medium shrink-0">
                                    <X className="w-3.5 h-3.5" />
                                    <span>Declined</span>
                                  </span>
                                ) : (
                                  <span className="text-[#8DA899] shrink-0">Waiting...</span>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {declinedSeat && (
                          <p className="text-xs text-[#FCA5A5]">
                            {declinedSeat.seat === mySeat ? 'You' : declinedSeat.name} declined to
                            continue. All players must agree for the next game to start.
                          </p>
                        )}

                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-2.5 pt-1">
                          {myVote === 'agree' ? (
                            <button
                              type="button"
                              disabled
                              className="w-full sm:w-auto sm:flex-1 h-11 px-4 rounded-lg bg-[#15422E] border border-[#7DD3A8]/40 text-[#9CE3BE] font-semibold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap"
                            >
                              <Check className="w-4 h-4" />
                              <span>Agreed · Waiting for All</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onVoteNextRound('agree')}
                              className="w-full sm:w-auto sm:flex-1 h-11 px-4 rounded-lg bg-[#D4AF37] text-[#081F15] font-semibold text-sm hover:bg-[#E5C45C] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                            >
                              <Check className="w-4 h-4" />
                              <span>Agree to Continue</span>
                            </button>
                          )}

                          {myVote !== 'decline' && (
                            <button
                              type="button"
                              onClick={() => onVoteNextRound('decline')}
                              className="flex-1 sm:flex-none h-11 px-4 rounded-lg bg-[#4A1A1A] border border-[#DC2626]/35 text-[#FECACA] font-medium text-sm hover:bg-[#5E2020] transition-colors whitespace-nowrap"
                            >
                              Decline
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={onLeave}
                            className="flex-1 sm:flex-none h-11 px-4 rounded-lg bg-white/8 text-[#E1ECE6] font-medium text-sm hover:bg-white/15 transition-colors whitespace-nowrap"
                          >
                            Lobby
                          </button>
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={onDealNextHand}
                      className="flex-1 h-11 px-5 rounded-lg bg-[#D4AF37] text-[#081F15] font-semibold text-sm hover:bg-[#E5C45C] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Deal Next Hand</span>
                    </button>
                    <button
                      type="button"
                      onClick={onLeave}
                      className="h-11 px-4 rounded-lg bg-white/8 text-[#E1ECE6] font-medium text-sm hover:bg-white/15 transition-colors whitespace-nowrap"
                    >
                      Lobby
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
