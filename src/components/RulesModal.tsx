import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { PlayingCard } from './PlayingCard';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mindi-rules-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden rounded-xl bg-[#0B261B] border border-[#D4AF37]/30 text-[#F4EFE4] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-4 px-6 py-5 border-b border-[#D4AF37]/20">
          <div className="min-w-0">
            <h2 id="mindi-rules-title" className="font-display text-2xl font-semibold text-[#FAF6EC]">
              How to Play Mindi
            </h2>
            <p className="text-xs text-[#B5C9BE] mt-1">
              Classic 4-Player Partnership · 52-Card Deck · 13 Hands
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="shrink-0 w-10 h-10 rounded-lg flex items-center justify-center text-[#C9D8CF] hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden club-scroll p-6 space-y-6 text-sm leading-relaxed text-[#D8E5DD]">
          <div className="flex flex-col md:flex-row md:items-center gap-5 pb-5 border-b border-white/10">
            <div className="flex items-center justify-center md:justify-start gap-2.5 flex-wrap shrink-0 py-1">
              <PlayingCard card={{ id: 'spades-10', suit: 'spades', rank: 10 }} size="sm" />
              <PlayingCard card={{ id: 'hearts-10', suit: 'hearts', rank: 10 }} size="sm" />
              <PlayingCard card={{ id: 'clubs-10', suit: 'clubs', rank: 10 }} size="sm" />
              <PlayingCard card={{ id: 'diamonds-10', suit: 'diamonds', rank: 10 }} size="sm" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-lg font-semibold text-[#E5C45C]">
                The Objective: Capture the Four 10s (Mindis)
              </h3>
              <p className="mt-1 text-[#CBDAD1]">
                Players seated across from each other form a team (South &amp; North vs West &amp; East).
                Cards rank highest to lowest from Ace down to 2. The goal is to capture as many of the
                four <strong>10 cards (Mindis)</strong> as possible across 13 hands.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6">
            <div>
              <h3 className="font-display text-base font-semibold text-[#FAF6EC]">
                Hide Mode (Bandh Hukum)
              </h3>
              <p className="mt-1.5 text-[#C3D5CA]">
                Five cards are dealt first. The Trump Chooser places one card face-down as the secret{' '}
                <strong>Hukum (Trump)</strong>, then the remaining 8 cards are dealt. When any player
                cannot follow the led suit, they may click <strong>Reveal Hukum</strong> to flip the
                trump card (returning it to the chooser&apos;s cards) and cut with trump, or keep it
                hidden and discard.
              </p>
            </div>

            <div>
              <h3 className="font-display text-base font-semibold text-[#FAF6EC]">
                Katte Mode (Open Cut)
              </h3>
              <p className="mt-1.5 text-[#C3D5CA]">
                All 13 cards are dealt at once with no trump suit set. Play follows suit normally. The
                very first time a player cannot follow the led suit, the suit of the card they play
                immediately becomes <strong>Hukum (Trump)</strong> for the rest of the round and cuts
                that hand.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 space-y-2.5">
            <h3 className="font-display text-base font-semibold text-[#FAF6EC]">
              Scoring &amp; Kot Victory
            </h3>
            <ul className="space-y-1.5 text-[#C3D5CA]">
              <li>
                <strong className="text-[#FAF6EC]">3 Mindis (3–1):</strong> Wins the round for 1 match
                point.
              </li>
              <li>
                <strong className="text-[#E5C45C]">Mindi Kot (4–0 Sweep):</strong> Capturing all four
                10s achieves a Kot worth 2 match points.
              </li>
              <li>
                <strong className="text-[#FAF6EC]">2–2 Mindi Tie:</strong> Decided by total hands —
                the team with <strong>7 or more hands</strong> wins the round (1 match point).
              </li>
              <li>
                <strong className="text-[#FAF6EC]">Follow-Suit Rule:</strong> You must follow the led
                suit whenever holding one. Highest trump wins the hand; otherwise highest card of the
                led suit wins.
              </li>
            </ul>
          </div>
        </div>

        <div className="shrink-0 flex justify-end px-6 py-4 border-t border-[#D4AF37]/20 bg-[#081D14]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#091F16] font-semibold text-sm hover:bg-[#E5C45C] transition-colors whitespace-nowrap"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
