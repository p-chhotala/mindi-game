import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Cpu,
  Maximize2,
  Minimize2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BotDifficulty, GameMode, RoomConfig } from '../game/types';
import { PlayingCard } from './PlayingCard';

const SHOWCASE_IMAGE = '/src/assets/images/club_lobby_showcase_1796576231656.jpg';

interface LobbyViewProps {
  initialPlayerName: string;
  initialRoomCode: string;
  connecting: boolean;
  error: string | null;
  muted: boolean;
  isFullscreen: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onOpenRules: () => void;
  onStartSolo: (playerName: string, config: RoomConfig) => void;
  onCreateOnline: (playerName: string, config: RoomConfig) => void;
  onJoinOnline: (roomCode: string, playerName: string) => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  initialPlayerName,
  initialRoomCode,
  connecting,
  error,
  muted,
  isFullscreen,
  onToggleMute,
  onToggleFullscreen,
  onOpenRules,
  onStartSolo,
  onCreateOnline,
  onJoinOnline,
}) => {
  const [playerName, setPlayerName] = useState(initialPlayerName || '');
  const [mode, setMode] = useState<GameMode>('hide');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('pro');
  const [roomCodeInput, setRoomCodeInput] = useState(initialRoomCode);
  const [activeTab, setActiveTab] = useState<'solo' | 'online'>(
    initialRoomCode ? 'online' : 'solo'
  );
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const config: RoomConfig = { mode, botDifficulty };
  const resolvedName = playerName.trim() || 'Player';

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onJoinOnline(roomCodeInput, resolvedName);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#061C13] text-[#F4EFE4]">
      {/* Desktop Brand Header Bar (removed on phones & tablets for maximum play area) */}
      <header className="hidden lg:block compact-h:hidden w-full border-b border-[#D4AF37]/15 bg-[#071F15]/95">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="/"
            className="font-display text-xl font-semibold tracking-tight text-[#FAF6EC] whitespace-nowrap shrink-0"
          >
            Mindi Club
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#B8CCC0]">
            <button
              type="button"
              onClick={() => setActiveTab('solo')}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b ${
                activeTab === 'solo'
                  ? 'text-[#FAF6EC] border-[#D4AF37]'
                  : 'border-transparent hover:text-[#FAF6EC]'
              }`}
            >
              Play vs Computer
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('online')}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b ${
                activeTab === 'online'
                  ? 'text-[#FAF6EC] border-[#D4AF37]'
                  : 'border-transparent hover:text-[#FAF6EC]'
              }`}
            >
              Online with Friends
            </button>
            <button
              type="button"
              onClick={onOpenRules}
              className="hover:text-[#FAF6EC] transition-colors whitespace-nowrap shrink-0"
            >
              How to Play
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="hover:text-[#FAF6EC] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{muted ? 'Sound Off' : 'Sound On'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="hover:text-[#FAF6EC] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              <span>{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onStartSolo(resolvedName, config)}
            className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#081F15] text-sm font-semibold hover:bg-[#E5C45C] transition-colors whitespace-nowrap shrink-0"
          >
            Quick Deal
          </button>
        </div>
      </header>

      {/* Main Editorial Split Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 lg:py-12 flex flex-col justify-center">
        <div className="grid lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-stretch">
          {/* Left Column: Setup & Table Controls */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-5 sm:gap-6">
            <div>
              <p className="text-xs font-medium text-[#D4AF37] tracking-wide">
                Classic 4-Player Partnership · Dehla Pakad
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#FAF6EC] leading-[1.08] mt-2.5 sm:mt-3 [text-wrap:balance]">
                Gather the tens, read the table, claim the Kot.
              </h1>
              <p className="text-sm sm:text-base text-[#BDD0C5] mt-3 sm:mt-4 max-w-xl leading-relaxed">
                Play authentic Indian Mindi immediately against partner-aware computer opponents, or
                open a private online table and invite friends with a 6-character code.
              </p>
            </div>

            {/* Interactive Play Mode Switcher + Config Panel */}
            <div className="rounded-xl bg-[#0B261B] border border-[#D4AF37]/22 p-4 sm:p-6 space-y-4 sm:space-y-5">
              {/* Segmented Play Mode Control */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#061911] border border-white/8">
                <button
                  type="button"
                  onClick={() => setActiveTab('solo')}
                  className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    activeTab === 'solo'
                      ? 'bg-[#133D2B] text-[#FAF6EC] shadow-xs border border-[#D4AF37]/30'
                      : 'text-[#9CB3A6] hover:text-[#E7F0EA]'
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span>vs Computer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('online')}
                  className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    activeTab === 'online'
                      ? 'bg-[#133D2B] text-[#FAF6EC] shadow-xs border border-[#D4AF37]/30'
                      : 'text-[#9CB3A6] hover:text-[#E7F0EA]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span>Online Table</span>
                </button>
              </div>

              {/* Player Name Field */}
              <div>
                <label
                  htmlFor="player-name-input"
                  className="block text-xs font-medium text-[#BDD0C5] mb-1.5"
                >
                  Your Seat Name
                </label>
                <input
                  id="player-name-input"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#061911] border border-white/15 text-[#FAF6EC] placeholder:text-[#6E8A7B] text-sm focus:border-[#D4AF37] focus:outline-hidden transition-colors"
                />
              </div>

              {/* Inline Error Feedback */}
              {error && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-lg bg-[#3A1414] border border-[#DC2626]/45 text-xs text-[#FECACA]"
                >
                  {error}
                </div>
              )}

              {/* Mode-Specific Setup & Actions */}
              {activeTab === 'solo' ? (
                <div className="space-y-4">
                  {/* Rules & Difficulty Selectors */}
                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div>
                      <span className="block text-xs font-medium text-[#BDD0C5] mb-1.5">
                        Trump Mode (Hukum)
                      </span>
                      <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#061911] border border-white/10">
                        <button
                          type="button"
                          onClick={() => setMode('hide')}
                          className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                            mode === 'hide'
                              ? 'bg-[#D4AF37] text-[#081F15]'
                              : 'text-[#B2C7BC] hover:text-white'
                          }`}
                        >
                          Hide Mode
                        </button>
                        <button
                          type="button"
                          onClick={() => setMode('katte')}
                          className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                            mode === 'katte'
                              ? 'bg-[#D4AF37] text-[#081F15]'
                              : 'text-[#B2C7BC] hover:text-white'
                          }`}
                        >
                          Katte Mode
                        </button>
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-[#BDD0C5] mb-1.5">
                        Computer Skill
                      </span>
                      <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#061911] border border-white/10">
                        <button
                          type="button"
                          onClick={() => setBotDifficulty('casual')}
                          className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                            botDifficulty === 'casual'
                              ? 'bg-[#1B523B] text-[#FAF6EC] border border-[#D4AF37]/35'
                              : 'text-[#B2C7BC] hover:text-white'
                          }`}
                        >
                          Casual
                        </button>
                        <button
                          type="button"
                          onClick={() => setBotDifficulty('pro')}
                          className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                            botDifficulty === 'pro'
                              ? 'bg-[#1B523B] text-[#FAF6EC] border border-[#D4AF37]/35'
                              : 'text-[#B2C7BC] hover:text-white'
                          }`}
                        >
                          Club Pro
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#9CB3A6]">
                    {mode === 'hide'
                      ? 'Bandh Hukum: Choose 1 face-down trump card from your opening 5 cards; reveal when void.'
                      : 'Open Cut: All 13 cards dealt upfront; the first off-suit card played sets trump.'}
                  </p>

                  <button
                    type="button"
                    onClick={() => onStartSolo(resolvedName, config)}
                    className="w-full h-12 px-6 rounded-lg bg-[#D4AF37] text-[#081F15] font-semibold text-sm hover:bg-[#E5C45C] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <span>Deal Solo Table</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Section 1: Join an existing friend's room */}
                  <div className="rounded-lg bg-[#071D14] border border-white/10 p-3.5 space-y-2.5">
                    <span className="block text-xs font-semibold text-[#E5C45C]">
                      Join a Friend&apos;s Table
                    </span>
                    <form onSubmit={handleJoinSubmit} className="flex gap-2">
                      <input
                        type="text"
                        maxLength={8}
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                        placeholder="6-LETTER CODE"
                        aria-label="Room code"
                        className="flex-1 min-w-0 h-11 px-3 sm:px-3.5 rounded-lg bg-[#05140E] border border-white/15 text-[#FAF6EC] placeholder:text-[#6E8A7B] font-mono-tabular tracking-widest text-sm uppercase focus:border-[#D4AF37] focus:outline-hidden"
                      />
                      <button
                        type="submit"
                        disabled={connecting || roomCodeInput.trim().length < 4}
                        className="h-11 px-4 sm:px-5 rounded-lg bg-[#164230] border border-[#D4AF37]/35 text-[#FAF6EC] font-semibold text-sm hover:bg-[#1D543D] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
                      >
                        Join Table
                      </button>
                    </form>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-[#7E9A8B]">
                    <div className="h-px flex-1 bg-white/10" />
                    <span>or host a new private table</span>
                    <div className="h-px flex-1 bg-white/10" />
                  </div>

                  {/* Section 2: Host a new private room with mode & bot settings */}
                  <div className="rounded-lg bg-[#071D14] border border-white/10 p-3.5 space-y-3.5">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <span className="block text-xs font-medium text-[#BDD0C5] mb-1.5">
                          Trump Mode (Hukum)
                        </span>
                        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#05140E] border border-white/10">
                          <button
                            type="button"
                            onClick={() => setMode('hide')}
                            className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                              mode === 'hide'
                                ? 'bg-[#D4AF37] text-[#081F15]'
                                : 'text-[#B2C7BC] hover:text-white'
                            }`}
                          >
                            Hide Mode
                          </button>
                          <button
                            type="button"
                            onClick={() => setMode('katte')}
                            className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                              mode === 'katte'
                                ? 'bg-[#D4AF37] text-[#081F15]'
                                : 'text-[#B2C7BC] hover:text-white'
                            }`}
                          >
                            Katte Mode
                          </button>
                        </div>
                      </div>

                      <div>
                        <span className="block text-xs font-medium text-[#BDD0C5] mb-1.5">
                          Bot Backfill Skill
                        </span>
                        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#05140E] border border-white/10">
                          <button
                            type="button"
                            onClick={() => setBotDifficulty('casual')}
                            className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                              botDifficulty === 'casual'
                                ? 'bg-[#1B523B] text-[#FAF6EC] border border-[#D4AF37]/35'
                                : 'text-[#B2C7BC] hover:text-white'
                            }`}
                          >
                            Casual
                          </button>
                          <button
                            type="button"
                            onClick={() => setBotDifficulty('pro')}
                            className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                              botDifficulty === 'pro'
                                ? 'bg-[#1B523B] text-[#FAF6EC] border border-[#D4AF37]/35'
                                : 'text-[#B2C7BC] hover:text-white'
                            }`}
                          >
                            Club Pro
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={connecting}
                      onClick={() => onCreateOnline(resolvedName, config)}
                      className="w-full h-11 px-5 rounded-lg bg-[#D4AF37] text-[#081F15] font-semibold text-sm hover:bg-[#E5C45C] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <span>{connecting ? 'Opening Table...' : 'Create Private Online Table'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile & tablet quick rules, sound & fullscreen links */}
            <div className="flex lg:hidden compact-h:flex items-center justify-between gap-2 text-xs text-[#A5BDB0] pt-1">
              <button
                type="button"
                onClick={onOpenRules}
                className="inline-flex items-center gap-1.5 hover:text-white"
              >
                <BookOpen className="w-4 h-4" />
                <span>Rules</span>
              </button>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="inline-flex items-center gap-1.5 hover:text-white"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  <span>{muted ? 'Muted' : 'Sound'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  className="inline-flex items-center gap-1.5 hover:text-white"
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                  <span>{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Heritage Emerald Club Visual Showcase */}
          <div className="lg:col-span-6 flex">
            <div className="relative w-full min-h-[250px] sm:min-h-[340px] lg:h-full rounded-xl overflow-hidden border border-[#D4AF37]/25 bg-[#0A2C1E] flex flex-col justify-end">
              {!heroImgFailed ? (
                <img
                  src={SHOWCASE_IMAGE}
                  alt="Heritage Emerald Club playing cards on green felt table"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 club-felt-bg flex items-center justify-center">
                  <div className="flex items-center -space-x-4">
                    <PlayingCard card={{ id: 'spades-10', suit: 'spades', rank: 10 }} size="lg" />
                    <PlayingCard card={{ id: 'hearts-10', suit: 'hearts', rank: 10 }} size="lg" />
                    <PlayingCard card={{ id: 'clubs-10', suit: 'clubs', rank: 10 }} size="lg" />
                    <PlayingCard card={{ id: 'diamonds-10', suit: 'diamonds', rank: 10 }} size="lg" />
                  </div>
                </div>
              )}

              {/* Measured readability scrim */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#05160F] via-[#05160F]/45 to-transparent pointer-events-none" />

              {/* Bottom editorial caption with four Mindi miniature preview */}
              <div className="relative z-10 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
                <div className="max-w-sm">
                  <p className="font-display text-2xl font-semibold text-[#FAF6EC] leading-snug">
                    Four Tens Decide the Round
                  </p>
                  <p className="text-xs sm:text-sm text-[#D0DFD6] mt-1.5 leading-relaxed">
                    Capture 3 Mindis to win, sweep all 4 for a double-point Kot, or take 7 hands to
                    break a 2–2 tie. Empty online seats backfill with bots automatically.
                  </p>
                </div>

                <div className="flex items-center -space-x-2 shrink-0" aria-hidden="true">
                  <PlayingCard card={{ id: 'spades-10', suit: 'spades', rank: 10 }} size="xs" />
                  <PlayingCard card={{ id: 'hearts-10', suit: 'hearts', rank: 10 }} size="xs" />
                  <PlayingCard card={{ id: 'clubs-10', suit: 'clubs', rank: 10 }} size="xs" />
                  <PlayingCard card={{ id: 'diamonds-10', suit: 'diamonds', rank: 10 }} size="xs" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
