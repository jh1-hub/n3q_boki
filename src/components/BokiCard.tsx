import React from 'react';
import { getMasteryTier } from '../data/cardCatalog';
import type { CardDefinition } from '../types';

interface Props {
  card: CardDefinition;
  count?: number;
  className?: string;
}

const FRAME_CLASS: Record<ReturnType<typeof getMasteryTier>, string> = {
  none: 'boki-card-frame-first',
  first: 'boki-card-frame-first',
  steady: 'boki-card-frame-steady',
  skilled: 'boki-card-frame-skilled',
  master: 'boki-card-frame-master',
};

/**
 * Upgraded collectible single-card view following the Boki 3 card spec:
 * 1. Small category chip
 * 2. Large card name
 * 3. Centered OS Unicode emoji in a framed showcase stage
 * 4. Normal description text
 * 5. Thin divider line
 * 6. Italic flavor text with NO heading
 * Zero ID, zero rarity label text, zero「解説」/「ひとこと」headings inside the card face.
 */
export const BokiCard: React.FC<Props> = ({ card, count = 1, className = '' }) => {
  const tier = getMasteryTier(count);
  const cornerTone =
    tier === 'master'
      ? 'rgba(202, 138, 4, 0.85)'
      : tier === 'skilled'
      ? 'rgba(180, 83, 9, 0.65)'
      : tier === 'steady'
      ? 'rgba(71, 85, 105, 0.5)'
      : `${card.color}66`;

  return (
    <div
      className={`relative w-[min(90vw,360px)] mx-auto p-[7px] rounded-[22px] ${FRAME_CLASS[tier]} ${className}`}
    >
      <article
        className="relative box-border w-full rounded-[15px] boki-card-paper text-[#1c2735] overflow-hidden ring-1 ring-black/5"
        style={{
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        }}
      >
        {/* Top dark-accented color foil band */}
        <div
          className="h-[8px] w-full"
          style={{
            background: `linear-gradient(90deg, #0f172a 0%, ${card.color} 32%, ${card.color} 68%, #0f172a 100%)`,
          }}
        />

        {/* Foil sheen overlay across repeated tiers */}
        {(tier === 'steady' || tier === 'skilled' || tier === 'master') && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 boki-mini-sheen opacity-65"
          />
        )}

        {/* Fine corner L-brackets */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-4 right-3.5 w-3.5 h-3.5 border-t-[1.5px] border-r-[1.5px]"
          style={{ borderColor: cornerTone }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-3.5 w-3.5 h-3.5 border-b-[1.5px] border-l-[1.5px]"
          style={{ borderColor: cornerTone }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 right-3.5 w-3.5 h-3.5 border-b-[1.5px] border-r-[1.5px]"
          style={{ borderColor: cornerTone }}
        />

        <div className="relative p-5 pt-4">
          {/* 1. Small category chip */}
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-block px-2.5 py-[5px] rounded text-white text-[11px] font-bold leading-none tracking-wide shadow-xs"
              style={{ backgroundColor: card.color }}
            >
              {card.categoryLabel}
            </span>
            {(tier === 'skilled' || tier === 'master') && (
              <span
                aria-hidden="true"
                className="text-sm leading-none select-none pr-1.5"
                style={{ color: tier === 'master' ? '#b45309' : '#ca8a04' }}
              >
                {tier === 'master' ? '✦' : '◆'}
              </span>
            )}
          </div>

          {/* 2. Large card name + crisp accent underline */}
          <div className="mt-3 mb-3.5">
            <h2 className="text-[24px] sm:text-[26px] font-extrabold leading-snug tracking-tight text-[#111c29]">
              {card.name}
            </h2>
            <div
              className="h-[2.5px] w-12 rounded-full mt-1.5"
              style={{ backgroundColor: card.color }}
            />
          </div>

          {/* 3. Dramatic spotlight showcase for OS Unicode emoji */}
          <div
            className="relative grid place-items-center min-h-[136px] rounded-[13px] border overflow-hidden select-none shadow-inner"
            style={{
              background: `radial-gradient(circle at 50% 42%, #ffffff 0%, ${card.emojiBg} 52%, ${card.color}36 100%)`,
              borderColor: `${card.color}50`,
            }}
            aria-hidden="true"
          >
            {/* Dark subtle vignette rim for crisp contrast */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: 'radial-gradient(circle at 50% 50%, transparent 56%, rgba(15, 23, 42, 0.14) 100%)',
              }}
            />
            {/* Engraved inner double-frame */}
            <div
              className="pointer-events-none absolute inset-[6px] rounded-[8px] border"
              style={{ borderColor: `${card.color}2e` }}
            />
            {/* Soft circular halo behind emoji */}
            <div
              className="pointer-events-none absolute w-24 h-24 rounded-full blur-2xl opacity-55"
              style={{ backgroundColor: '#ffffff' }}
            />
            <span className="relative card-emoji-hover text-[66px] sm:text-[72px] leading-[1.18] drop-shadow-[0_6px_10px_rgba(15,23,42,0.22)]">
              {card.emoji}
            </span>
          </div>

          {/* 4. Normal description text */}
          <p className="text-[15px] leading-[1.7] my-[17px] text-[#1a2533] font-medium">
            {card.description}
          </p>

          {/* 5 & 6. Thin engraved divider + no-heading italic flavor text */}
          <p
            className="border-t pt-3.5 m-0 text-[#455366] text-[13px] leading-[1.7] italic"
            style={{ borderColor: `${card.color}42` }}
          >
            {card.flavor}
          </p>
        </div>
      </article>
    </div>
  );
};
