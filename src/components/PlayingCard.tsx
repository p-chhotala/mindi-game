import React, { useState } from 'react';
import { Card, Suit } from '../game/types';
import { formatRank, formatSuitName, isMindi, isRedSuit } from '../game/engine';

const CARD_BACK_IMAGE = '/src/assets/images/royal_crimson_card_back_1796577714513.jpg';

export function SuitIcon({
  suit,
  className = 'w-4 h-4',
}: {
  suit: Suit;
  className?: string;
}) {
  const fill = isRedSuit(suit) ? '#B91C1C' : '#181C20';
  switch (suit) {
    case 'spades':
      return (
        <svg viewBox="0 0 24 24" className={className} fill={fill} aria-hidden="true">
          <path d="M12 2C9.5 6.2 4 10.2 4 14.3c0 2.5 1.9 4.2 4.2 4.2 1.4 0 2.5-.6 3.1-1.5-.1 1.6-.7 3.1-2.1 4.2h5.6c-1.4-1.1-2-2.6-2.1-4.2.6.9 1.7 1.5 3.1 1.5 2.3 0 4.2-1.7 4.2-4.2C20 10.2 14.5 6.2 12 2z" />
        </svg>
      );
    case 'hearts':
      return (
        <svg viewBox="0 0 24 24" className={className} fill={fill} aria-hidden="true">
          <path d="M12 21.2C10.8 20.1 3.5 14.3 3.5 8.7 3.5 5.6 5.9 3.3 8.8 3.3c1.6 0 2.7.7 3.2 1.7.5-1 1.6-1.7 3.2-1.7 2.9 0 5.3 2.3 5.3 5.4 0 5.6-7.3 11.4-8.5 12.5z" />
        </svg>
      );
    case 'diamonds':
      return (
        <svg viewBox="0 0 24 24" className={className} fill={fill} aria-hidden="true">
          <path d="M12 2.2 20.2 12 12 21.8 3.8 12 12 2.2z" />
        </svg>
      );
    case 'clubs':
      return (
        <svg viewBox="0 0 24 24" className={className} fill={fill} aria-hidden="true">
          <path d="M12 3a3.7 3.7 0 0 0-3.7 3.7c0 1.2.6 2.2 1.4 2.9-.5-.2-1.1-.3-1.7-.3a3.7 3.7 0 0 0-3.7 3.7 3.7 3.7 0 0 0 3.7 3.7c1.4 0 2.6-.7 3.3-1.8-.1 2-.8 3.9-2.2 5.1h5.8c-1.4-1.2-2.1-3.1-2.2-5.1.7 1.1 1.9 1.8 3.3 1.8a3.7 3.7 0 0 0 3.7-3.7 3.7 3.7 0 0 0-3.7-3.7c-.6 0-1.2.1-1.7.3.8-.7 1.4-1.7 1.4-2.9A3.7 3.7 0 0 0 12 3z" />
        </svg>
      );
  }
}

export function SuitBadgeGlyph({
  suit,
  className = 'w-4 h-4',
  light = false,
}: {
  suit: Suit;
  className?: string;
  light?: boolean;
}) {
  const fill = isRedSuit(suit) ? (light ? '#EF4444' : '#B91C1C') : light ? '#F4EFE4' : '#181C20';
  switch (suit) {
    case 'spades':
      return (
        <svg viewBox="0 0 24 24" className={className} fill={fill} aria-hidden="true">
          <path d="M12 2C9.5 6.2 4 10.2 4 14.3c0 2.5 1.9 4.2 4.2 4.2 1.4 0 2.5-.6 3.1-1.5-.1 1.6-.7 3.1-2.1 4.2h5.6c-1.4-1.1-2-2.6-2.1-4.2.6.9 1.7 1.5 3.1 1.5 2.3 0 4.2-1.7 4.2-4.2C20 10.2 14.5 6.2 12 2z" />
        </svg>
      );
    case 'hearts':
      return (
        <svg viewBox="0 0 24 24" className={className} fill={fill} aria-hidden="true">
          <path d="M12 21.2C10.8 20.1 3.5 14.3 3.5 8.7 3.5 5.6 5.9 3.3 8.8 3.3c1.6 0 2.7.7 3.2 1.7.5-1 1.6-1.7 3.2-1.7 2.9 0 5.3 2.3 5.3 5.4 0 5.6-7.3 11.4-8.5 12.5z" />
        </svg>
      );
    case 'diamonds':
      return (
        <svg viewBox="0 0 24 24" className={className} fill={fill} aria-hidden="true">
          <path d="M12 2.2 20.2 12 12 21.8 3.8 12 12 2.2z" />
        </svg>
      );
    case 'clubs':
      return (
        <svg viewBox="0 0 24 24" className={className} fill={fill} aria-hidden="true">
          <path d="M12 3a3.7 3.7 0 0 0-3.7 3.7c0 1.2.6 2.2 1.4 2.9-.5-.2-1.1-.3-1.7-.3a3.7 3.7 0 0 0-3.7 3.7 3.7 3.7 0 0 0 3.7 3.7c1.4 0 2.6-.7 3.3-1.8-.1 2-.8 3.9-2.2 5.1h5.8c-1.4-1.2-2.1-3.1-2.2-5.1.7 1.1 1.9 1.8 3.3 1.8a3.7 3.7 0 0 0 3.7-3.7 3.7 3.7 0 0 0-3.7-3.7c-.6 0-1.2.1-1.7.3.8-.7 1.4-1.7 1.4-2.9A3.7 3.7 0 0 0 12 3z" />
        </svg>
      );
  }
}

export type CardSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<
  CardSize,
  {
    box: string;
    rank: string;
    pip: string;
    centerPip: string;
    courtRank: string;
    courtPip: string;
    cornerOffset: string;
    radius: string;
  }
> = {
  xs: {
    box: 'w-9 h-12',
    rank: 'text-[9px] leading-none',
    pip: 'w-2 h-2',
    centerPip: 'w-3 h-3',
    courtRank: 'text-[11px]',
    courtPip: 'w-2 h-2',
    cornerOffset: 'top-1 left-1',
    radius: 'rounded-[5px]',
  },
  sm: {
    box: 'w-14 h-20',
    rank: 'text-[10px] leading-none',
    pip: 'w-2 h-2',
    centerPip: 'w-4 h-4',
    courtRank: 'text-xs leading-none',
    courtPip: 'w-2 h-2',
    cornerOffset: 'top-1.5 left-1.5',
    radius: 'rounded-md',
  },
  md: {
    box: 'w-[48px] h-[68px] sm:w-[78px] sm:h-[112px] compact-h:w-[44px] compact-h:h-[62px]',
    rank: 'text-[9px] sm:text-sm compact-h:text-[9px] leading-none',
    pip: 'w-2 h-2 sm:w-3 sm:h-3 compact-h:w-1.5 compact-h:h-1.5',
    centerPip: 'w-3.5 h-3.5 sm:w-8 sm:h-8 compact-h:w-3.5 compact-h:h-3.5',
    courtRank: 'text-[11px] sm:text-lg compact-h:text-[10px] leading-none',
    courtPip: 'w-2 h-2 sm:w-3.5 sm:h-3.5 compact-h:w-1.5 compact-h:h-1.5',
    cornerOffset: 'top-1 left-1 sm:top-1.5 sm:left-1.5 compact-h:top-1 compact-h:left-1',
    radius: 'rounded-[5px] sm:rounded-lg compact-h:rounded-[5px]',
  },
  lg: {
    box: 'w-[50px] h-[72px] min-[400px]:w-[54px] min-[400px]:h-[78px] sm:w-[76px] sm:h-[110px] lg:w-[92px] lg:h-[132px] compact-h:w-[48px] compact-h:h-[70px] min-[800px]:compact-h:w-[54px] min-[800px]:compact-h:h-[76px]',
    rank: 'text-[10px] min-[400px]:text-[11px] sm:text-sm lg:text-base compact-h:text-[10px] leading-none',
    pip: 'w-2 h-2 sm:w-3 sm:h-3 lg:w-3.5 lg:h-3.5 compact-h:w-2 compact-h:h-2',
    centerPip: 'w-4 h-4 min-[400px]:w-5 min-[400px]:h-5 sm:w-7 sm:h-7 lg:w-9 lg:h-9 compact-h:w-4 compact-h:h-4',
    courtRank: 'text-[11px] sm:text-lg lg:text-xl compact-h:text-[11px] leading-none',
    courtPip: 'w-2 h-2 sm:w-3.5 sm:h-3.5 lg:w-4 lg:h-4 compact-h:w-2 compact-h:h-2',
    cornerOffset: 'top-1 left-1 sm:top-1.5 sm:left-2 compact-h:top-1 compact-h:left-1',
    radius: 'rounded-[5px] sm:rounded-lg compact-h:rounded-[5px]',
  },
};

const BOTTOM_CORNER_OFFSET: Record<CardSize, string> = {
  xs: 'bottom-1 right-1',
  sm: 'bottom-1.5 right-1.5',
  md: 'bottom-1 right-1 sm:bottom-1.5 sm:right-1.5 compact-h:bottom-1 compact-h:right-1',
  lg: 'bottom-1 right-1 sm:bottom-1.5 sm:right-2 compact-h:bottom-1 compact-h:right-1',
};

interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  size?: CardSize;
  playable?: boolean;
  dimmed?: boolean;
  highlighted?: boolean;
  isTrump?: boolean;
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  faceDown = false,
  size = 'md',
  playable = false,
  dimmed = false,
  highlighted = false,
  isTrump = false,
  onClick,
  className = '',
  style,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const sz = SIZE_CLASSES[size];

  if (faceDown || !card) {
    return (
      <div
        style={style}
        className={`relative shrink-0 select-none overflow-hidden border border-[#F5EBD4]/90 bg-[#4A0D1C] club-card-shadow ${sz.box} ${sz.radius} ${
          highlighted ? 'ring-2 ring-[#E5C45C]' : ''
        } ${className}`}
        aria-label="Face-down card"
      >
        {!imgFailed ? (
          <img
            src={CARD_BACK_IMAGE}
            alt="Royal burgundy card back"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover scale-[1.12] pointer-events-none"
          />
        ) : (
          <div className="w-full h-full p-1 bg-[#591122]">
            <div className="w-full h-full rounded-[4px] border border-[#E5C45C]/75 flex items-center justify-center bg-[radial-gradient(circle_at_center,rgba(229,196,92,0.22),transparent_70%)]">
              <div className="w-3.5 h-3.5 rotate-45 border border-[#E5C45C]/80" />
            </div>
          </div>
        )}
      </div>
    );
  }

  const red = isRedSuit(card.suit);
  const mindi = isMindi(card);
  const rankStr = formatRank(card.rank);
  const isCourt = card.rank >= 11;
  const textColor = red ? 'text-[#B91C1C]' : 'text-[#181C20]';

  const interactiveClasses = playable
    ? 'cursor-pointer touch-manipulation transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] lg:hover:-translate-y-4 lg:hover:z-30 compact-h:hover:-translate-y-1.5 active:-translate-y-2 focus-visible:-translate-y-2'
    : dimmed
    ? 'opacity-50 saturate-[0.72] cursor-not-allowed transition-opacity duration-150'
    : '';

  const outerRing = highlighted
    ? 'ring-2 ring-[#E5C45C] shadow-[0_0_24px_rgba(229,196,92,0.42)]'
    : mindi
    ? 'club-mindi-glow'
    : 'club-card-shadow';

  const Tag = onClick && playable ? 'button' : 'div';
  const showFullMindiTag = mindi && (size === 'md' || size === 'lg');

  return (
    <Tag
      type={Tag === 'button' ? 'button' : undefined}
      onClick={playable ? onClick : undefined}
      style={style}
      aria-label={`${rankStr} of ${formatSuitName(card.suit)}${mindi ? ' (Mindi)' : ''}${
        isTrump ? ' (Trump)' : ''
      }`}
      className={`relative shrink-0 overflow-hidden select-none bg-[#FAF6EC] text-left border ${
        mindi ? 'border-[#D4AF37]' : 'border-[#DDD4BC]'
      } ${sz.box} ${sz.radius} ${outerRing} ${interactiveClasses} ${className}`}
    >
      {/* Subtle antique paper gradient */}
      <div
        className={`absolute inset-0 pointer-events-none ${sz.radius} ${
          mindi
            ? 'bg-[radial-gradient(circle_at_50%_48%,rgba(212,175,55,0.18),transparent_72%)]'
            : 'bg-[linear-gradient(155deg,rgba(255,255,255,0.6)_0%,rgba(235,227,207,0.28)_100%)]'
        }`}
      />

      {/* Fine inner Mindi brass frame */}
      {mindi && size !== 'xs' && (
        <div
          className="absolute inset-[3px] rounded-[4px] border border-[#D4AF37]/55 pointer-events-none"
          aria-hidden="true"
        />
      )}

      {/* Top-left corner index (locked inside bounds) */}
      <div
        className={`absolute z-10 flex flex-col items-center leading-none pointer-events-none ${sz.cornerOffset}`}
      >
        <span className={`font-bold tracking-tighter font-sans ${sz.rank} ${textColor}`}>
          {rankStr}
        </span>
        <SuitIcon suit={card.suit} className={`${sz.pip} mt-0.5`} />
      </div>

      {/* Centered card emblem (mathematically centered, never pushes corners) */}
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center pointer-events-none">
        {showFullMindiTag ? (
          <div className="flex flex-col items-center">
            <span className="hidden lg:block compact-h:hidden text-[8px] font-semibold tracking-[0.14em] text-[#9A7516] uppercase leading-none mb-0.5">
              Mindi
            </span>
            <SuitIcon suit={card.suit} className={sz.centerPip} />
          </div>
        ) : isCourt && size !== 'xs' ? (
          <div
            className={`flex flex-col items-center justify-center border border-[#D9CEB2] rounded bg-[#F4EFE1]/75 ${
              size === 'sm' ? 'px-1 py-0.5' : 'px-1.5 py-0.5'
            }`}
          >
            <span className={`font-display font-bold ${sz.courtRank} ${textColor}`}>
              {rankStr}
            </span>
            <SuitIcon suit={card.suit} className={`${sz.courtPip} mt-0.5`} />
          </div>
        ) : (
          <SuitIcon suit={card.suit} className={sz.centerPip} />
        )}
      </div>

      {/* Bottom-right mirrored corner index (locked inside bounds) */}
      {size !== 'xs' && (
        <div
          className={`absolute z-10 flex flex-col items-center leading-none rotate-180 pointer-events-none ${BOTTOM_CORNER_OFFSET[size]}`}
        >
          <span className={`font-bold tracking-tighter font-sans ${sz.rank} ${textColor}`}>
            {rankStr}
          </span>
          <SuitIcon suit={card.suit} className={`${sz.pip} mt-0.5`} />
        </div>
      )}

      {/* Subtle trump indicator in top-right when suit is active Hukum */}
      {isTrump && size !== 'xs' && (
        <span
          title="Trump (Hukum)"
          className="absolute top-1 right-1.5 z-10 text-[9px] font-bold text-[#9A7516] leading-none pointer-events-none"
        >
          ★
        </span>
      )}
    </Tag>
  );
};
