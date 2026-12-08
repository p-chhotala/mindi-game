import React, { useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  Copy,
  Link2,
  LogOut,
  Maximize2,
  Minimize2,
  Play,
  User,
} from 'lucide-react';
import { BotDifficulty, GameMode, RoomConfig, SeatIndex, TableViewState } from '../game/types';

interface WaitingRoomViewProps {
  state: TableViewState;
  error: string | null;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onSwitchSeat: (seat: SeatIndex) => void;
  onUpdateConfig: (config: RoomConfig) => void;
  onStartMatch: () => void;
  onLeave: () => void;
  onOpenRules: () => void;
}

const SEAT_COMPASS: Record<SeatIndex, string> = {
  0: 'South',
  1: 'West',
  2: 'North',
  3: 'East',
};

export const WaitingRoomView: React.FC<WaitingRoomViewProps> = ({
  state,
  error,
  isFullscreen,
  onToggleFullscreen,
  onSwitchSeat,
  onUpdateConfig,
  onStartMatch,
  onLeave,
  onOpenRules,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const isHost = state.hostPlayerId === state.myPlayerId;
  const hostSeat = state.seats.find((s) => s.playerId === state.hostPlayerId);
  const humanCount = state.seats.filter((s) => s.playerId !== null).length;
  const botFillCount = 4 - humanCount;

  const copyCode = async () => {
    if (!state.roomCode) return;
    try {
      await navigator.clipboard.writeText(state.roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  const copyInviteLink = async () => {
    if (!state.roomCode) return;
    try {
      const url = `${window.location.origin}${window.location.pathname}?room=${state.roomCode}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleModeChange = (mode: GameMode) => {
    if (!isHost) return;
    onUpdateConfig({ ...state.config, mode });
  };

  const handleDifficultyChange = (botDifficulty: BotDifficulty) => {
    if (!isHost) return;
    onUpdateConfig({ ...state.config, botDifficulty });
  };

  const renderSeatCard = (seatIdx: SeatIndex) => {
    const info = state.seats[seatIdx];
    const compass = SEAT_COMPASS[seatIdx];
    const isMe = state.mySeat === seatIdx;
    const isOccupied = info.playerId !== null;
    const isSeatHost = info.playerId !== null && info.playerId === state.hostPlayerId;

    return (
      <button
        key={seatIdx}
        type="button"
        disabled={isOccupied}
        onClick={() => !isOccupied && onSwitchSeat(seatIdx)}
        className={`w-full text-left p-3 sm:p-3.5 rounded-xl border transition-colors ${
          isMe
            ? 'bg-[#123D2B] border-[#D4AF37] shadow-md'
            : isOccupied
            ? 'bg-[#0C2B1E] border-white/12 cursor-default'
            : 'bg-[#061A12]/80 border-dashed border-[#D4AF37]/35 hover:border-[#D4AF37] hover:bg-[#0D2E20]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-[#A4BEB0]">{compass} Seat</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {isSeatHost && <span className="text-[#D4AF37] font-semibold">Host</span>}
            {isMe && <span className="text-[#7DD3A8] font-semibold">You</span>}
          </div>
        </div>

        <div className="mt-2 flex items-center gap-2.5">
          <div
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center shrink-0 ${
              isOccupied ? 'bg-[#184B35] text-[#FAF6EC]' : 'bg-white/6 text-[#88A596]'
            }`}
          >
            {isOccupied ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-[#FAF6EC] truncate">
              {isOccupied ? info.name : 'Open Seat'}
            </div>
            <div className="text-[11px] text-[#8AA798] truncate">
              {isOccupied
                ? info.connected
                  ? 'Seated and ready'
                  : 'Reconnecting...'
                : 'Tap to sit here · Bot fills if empty'}
            </div>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="min-h-dvh flex flex-col club-felt-bg text-[#F4EFE4]">
      {/* Desktop Brand Header Bar (removed on phones & tablets) */}
      <header className="hidden lg:block compact-h:hidden w-full border-b border-[#D4AF37]/20 bg-[#071C13]/90 backdrop-blur-xs">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between gap-6">
          <span className="font-display text-xl font-semibold text-[#FAF6EC] whitespace-nowrap">
            Mindi Club
          </span>

          <div className="flex items-center gap-3 text-xs text-[#B8CCC0]">
            <span>Private Online Table</span>
            <span aria-hidden="true">·</span>
            <span>{humanCount} of 4 Humans Seated</span>
            <span aria-hidden="true">·</span>
            <span>{state.config.mode === 'hide' ? 'Hide Mode' : 'Katte Mode'}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenRules}
              className="px-3 py-2 rounded-lg text-xs font-medium text-[#C8DBD0] hover:text-white hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              <span>Rules</span>
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#C8DBD0] hover:text-white hover:bg-white/10 transition-colors"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onLeave}
              className="px-3 py-2 rounded-lg text-xs font-medium text-[#E5B7B7] hover:text-white hover:bg-[#5E1D1D]/50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>Leave</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Waiting Table Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 py-3 sm:py-6 lg:py-8 flex flex-col justify-center gap-4 sm:gap-5">
        {/* Compact Phone/Tablet Utility Bar (no brand header) */}
        <div className="flex lg:hidden compact-h:flex items-center justify-between gap-2 text-xs text-[#B8CCC0]">
          <span className="truncate font-medium">
            {humanCount}/4 Humans · {state.config.mode === 'hide' ? 'Hide Mode' : 'Katte Mode'}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenRules}
              className="px-2.5 py-1.5 rounded-lg bg-[#071C13]/85 border border-white/10 text-xs font-medium text-[#C8DBD0] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Rules</span>
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="w-8 h-8 rounded-lg bg-[#071C13]/85 border border-white/10 text-[#C8DBD0] hover:text-white inline-flex items-center justify-center"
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
              className="px-2.5 py-1.5 rounded-lg bg-[#071C13]/85 border border-white/10 text-xs font-medium text-[#E5B7B7] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Leave</span>
            </button>
          </div>
        </div>

        {/* Room Code & Invite Strip */}
        <section className="rounded-xl bg-[#092117]/92 border border-[#D4AF37]/25 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#A5BFB0]">Shareable Table Code</p>
            <div className="mt-1 flex items-center gap-3">
              <span className="font-mono-tabular text-2xl sm:text-4xl font-semibold tracking-[0.18em] sm:tracking-[0.22em] text-[#E5C45C]">
                {state.roomCode}
              </span>
            </div>
            <p className="text-xs text-[#9BB4A6] mt-1">
              Share this code or invite link so friends can join live. Tap any open seat to choose
              your partner.
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={copyCode}
              className="flex-1 sm:flex-none justify-center h-10 px-4 rounded-lg bg-[#113727] border border-white/15 text-sm font-medium text-[#FAF6EC] hover:bg-[#174834] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              {copiedCode ? (
                <Check className="w-4 h-4 text-[#7DD3A8]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{copiedCode ? 'Code Copied' : 'Copy Code'}</span>
            </button>
            <button
              type="button"
              onClick={copyInviteLink}
              className="flex-1 sm:flex-none justify-center h-10 px-4 rounded-lg bg-[#D4AF37] text-[#081F15] text-sm font-semibold hover:bg-[#E5C45C] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
              <span>{copiedLink ? 'Link Copied' : 'Copy Invite Link'}</span>
            </button>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-lg bg-[#3A1414] border border-[#DC2626]/50 text-sm text-[#FECACA]"
          >
            {error}
          </div>
        )}

        {/* Structured Two-Zone Body: Partnerships Grid + Match Controls Panel */}
        <div className="grid lg:grid-cols-12 gap-4 sm:gap-5 items-start">
          {/* Left: Clear 2-Team Partnership Seating */}
          <section className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            {/* Emerald Partnership: South & North */}
            <div className="rounded-xl bg-[#071C13]/90 border border-[#7DD3A8]/25 p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                <h2 className="text-xs font-semibold tracking-wide text-[#7DD3A8] uppercase">
                  Emerald Team
                </h2>
                <span className="text-[11px] text-[#9BB4A6]">South &amp; North</span>
              </div>
              <div className="space-y-2.5">
                {renderSeatCard(0)}
                {renderSeatCard(2)}
              </div>
            </div>

            {/* Brass Partnership: West & East */}
            <div className="rounded-xl bg-[#071C13]/90 border border-[#D4AF37]/25 p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                <h2 className="text-xs font-semibold tracking-wide text-[#E5C45C] uppercase">
                  Brass Team
                </h2>
                <span className="text-[11px] text-[#9BB4A6]">West &amp; East</span>
              </div>
              <div className="space-y-2.5">
                {renderSeatCard(1)}
                {renderSeatCard(3)}
              </div>
            </div>
          </section>

          {/* Right: Dedicated Table Settings & Start Match Panel */}
          <section className="lg:col-span-5 rounded-xl bg-[#071C13]/92 border border-[#D4AF37]/25 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#FAF6EC]">
                Match Setup
              </h2>
              <span className="text-xs font-mono-tabular text-[#A5BFB0]">
                {humanCount}/4 Humans
                {botFillCount > 0 ? ` · ${botFillCount} Bot${botFillCount > 1 ? 's' : ''}` : ''}
              </span>
            </div>

            {isHost ? (
              <div className="space-y-4">
                <div>
                  <span className="block text-xs font-medium text-[#BDD0C5] mb-1.5">
                    Trump Mode (Hukum)
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#05140E] border border-white/10">
                    <button
                      type="button"
                      onClick={() => handleModeChange('hide')}
                      className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                        state.config.mode === 'hide'
                          ? 'bg-[#D4AF37] text-[#081F15]'
                          : 'text-[#A5BFB0] hover:text-white'
                      }`}
                    >
                      Hide Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeChange('katte')}
                      className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                        state.config.mode === 'katte'
                          ? 'bg-[#D4AF37] text-[#081F15]'
                          : 'text-[#A5BFB0] hover:text-white'
                      }`}
                    >
                      Katte Mode
                    </button>
                  </div>
                  <p className="text-[11px] text-[#92AEA0] mt-1.5 leading-relaxed">
                    {state.config.mode === 'hide'
                      ? 'Bandh Hukum: Chooser hides 1 trump card from opening 5 cards; reveal when void.'
                      : 'Open Cut: All 13 cards dealt upfront; first off-suit card sets trump.'}
                  </p>
                </div>

                {botFillCount > 0 && (
                  <div>
                    <span className="block text-xs font-medium text-[#BDD0C5] mb-1.5">
                      Bot Backfill Skill
                    </span>
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#05140E] border border-white/10">
                      <button
                        type="button"
                        onClick={() => handleDifficultyChange('casual')}
                        className={`py-2 rounded-md text-xs font-medium transition-colors ${
                          state.config.botDifficulty === 'casual'
                            ? 'bg-[#184B35] text-[#FAF6EC] border border-[#D4AF37]/30'
                            : 'text-[#92AEA0] hover:text-white'
                        }`}
                      >
                        Casual Bots
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDifficultyChange('pro')}
                        className={`py-2 rounded-md text-xs font-medium transition-colors ${
                          state.config.botDifficulty === 'pro'
                            ? 'bg-[#184B35] text-[#FAF6EC] border border-[#D4AF37]/30'
                            : 'text-[#92AEA0] hover:text-white'
                        }`}
                      >
                        Club Pro Bots
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onStartMatch}
                  className="w-full h-11 px-5 rounded-lg bg-[#D4AF37] text-[#081F15] font-semibold text-sm hover:bg-[#E5C45C] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {botFillCount > 0
                      ? `Deal Cards (${botFillCount} Bot${botFillCount > 1 ? 's' : ''})`
                      : 'Deal Cards'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="space-y-3 py-1">
                <div className="p-3.5 rounded-lg bg-[#05140E] border border-white/10 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#92AEA0]">Table Host</span>
                    <span className="text-[#FAF6EC] font-medium truncate">
                      {hostSeat?.name || 'Host'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#92AEA0]">Trump Mode</span>
                    <span className="text-[#E5C45C] font-medium">
                      {state.config.mode === 'hide' ? 'Hide Mode (Bandh)' : 'Katte Mode (Cut)'}
                    </span>
                  </div>
                  {botFillCount > 0 && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#92AEA0]">Bot Skill</span>
                      <span className="text-[#FAF6EC] font-medium">
                        {state.config.botDifficulty === 'pro' ? 'Club Pro' : 'Casual'}
                      </span>
                    </div>
                  )}
                </div>
                <p className="text-xs text-[#A5BFB0] text-center">
                  Waiting for {hostSeat?.name || 'Host'} to deal cards...
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
