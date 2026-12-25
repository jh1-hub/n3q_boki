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
 * Collectible single-card view following the Boki 3 card spec:
 * 1. Small category chip
 * 2. Large card name
 * 3. Centered OS Unicode emoji in a framed showcase stage
 * 4. Normal description text
 * 5. Thin divider line
 * 6. Italic flavor text with NO heading
 * Zero ID, zero rarity label text, zero「解説」/「ひとこと」headings inside the card face.
 * Visual mastery is expressed exclusively through outer metallic mat & corner craft.
 */
export const BokiCard: React.FC<Props> = ({ card, count = 1, className = '' }) => {
  const tier = getMasteryTier(count);
  const cornerTone =
    tier === 'master'
      ? 'rgba(202, 138, 4, 0.72)'
      : tier === 'skilled'
      ? 'rgba(180, 83, 9, 0.55)'
      : tier === 'steady'
      ? 'rgba(100, 116, 139, 0.45)'
      : `${card.color}55`;

  return (
    <div
      className={`relative w-[min(90vw,360px)] mx-auto p-[6px] rounded-[20px] ${FRAME_CLASS[tier]} ${className}`}
    >
      <article
        className="relative box-border w-full rounded-[15px] boki-card-paper text-[#1c2735] overflow-hidden"
        style={{
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        }}
      >
        {/* Top category lacquer bar */}
        <div className="h-[6px] w-full" style={{ backgroundColor: card.color }} />

        {/* Subtle foil sheen overlay on repeated acquisitions */}
        {(tier === 'steady' || tier === 'skilled' || tier === 'master') && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 boki-mini-sheen opacity-60"
          />
        )}

        {/* Delicate vintage-ledger corner hairlines (decorative only, no text) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-3.5 right-3.5 w-3.5 h-3.5 border-t border-r"
          style={{ borderColor: cornerTone }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-3.5 w-3.5 h-3.5 border-b border-l"
          style={{ borderColor: cornerTone }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 right-3.5 w-3.5 h-3.5 border-b border-r"
          style={{ borderColor: cornerTone }}
        />

        <div className="relative p-5 pt-4">
          {/* 1. Small category chip */}
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-block px-2.5 py-[5px] rounded-md text-white text-[11px] font-bold leading-none tracking-wide"
              style={{ backgroundColor: card.color }}
            >
              {card.categoryLabel}
            </span>
            {(tier === 'skilled' || tier === 'master') && (
              <span
                aria-hidden="true"
                className="text-xs leading-none select-none pr-1"
                style={{ color: tier === 'master' ? '#b45309' : '#ca8a04' }}
              >
                {tier === 'master' ? '✦' : '◆'}
              </span>
            )}
          </div>

          {/* 2. Large card name */}
          <h2 className="text-[24px] sm:text-[26px] font-bold leading-snug tracking-tight mt-3 mb-3 text-[#172230]">
            {card.name}
          </h2>

          {/* 3. Centered OS Unicode emoji in a mounted showcase frame */}
          <div
            className="relative grid place-items-center min-h-[126px] rounded-[12px] border overflow-hidden select-none"
            style={{
              background: `radial-gradient(circle at 50% 35%, #ffffff 0%, ${card.emojiBg} 68%, ${card.color}22 100%)`,
              borderColor: `${card.color}38`,
            }}
            aria-hidden="true"
          >
            {/* Fine inner specimen border */}
            <div
              className="pointer-events-none absolute inset-[5px] rounded-[8px] border"
              style={{ borderColor: `${card.color}20` }}
            />
            <span className="relative text-[64px] sm:text-[68px] leading-[1.2] drop-shadow-[0_4px_6px_rgba(15,23,42,0.14)]">
              {card.emoji}
            </span>
          </div>

          {/* 4. Normal description text */}
          <p className="text-[15px] leading-[1.72] my-[18px] text-[#1c2735]">
            {card.description}
          </p>

          {/* 5 & 6. Thin divider + no-heading italic flavor text */}
          <p
            className="border-t pt-3.5 m-0 text-[#4f5d70] text-[13px] leading-[1.68] italic"
            style={{ borderColor: `${card.color}35` }}
          >
            {card.flavor}
          </p>
        </div>
      </article>
    </div>
  );
};
