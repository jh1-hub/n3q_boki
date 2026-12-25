import React from 'react';
import { getMasteryTier } from '../data/cardCatalog';
import type { CardDefinition } from '../types';

interface Props {
  card: CardDefinition;
  count?: number;
  className?: string;
}

const TIER_CLASS: Record<ReturnType<typeof getMasteryTier>, string> = {
  none: 'boki-card-tier-bronze',
  bronze: 'boki-card-tier-bronze',
  silver: 'boki-card-tier-silver',
  gold: 'boki-card-tier-gold',
  master: 'boki-card-tier-master',
};

/**
 * Single self-contained card following the Boki 3 card design spec:
 * 1. Small category chip
 * 2. Large card name
 * 3. Centered OS Unicode emoji inside tinted rounded box
 * 4. Normal description text
 * 5. Thin divider line
 * 6. Italic flavor text with NO heading
 * Strictly NO ID, NO rarity label text, NO「解説」or「ひとこと」headings inside the card.
 */
export const BokiCard: React.FC<Props> = ({ card, count = 1, className = '' }) => {
  const tier = getMasteryTier(count);
  const borderWidthClass =
    tier === 'master' ? 'border-[3px]' : tier === 'gold' ? 'border-[3px]' : 'border-2';

  return (
    <article
      className={`relative box-border w-[min(90vw,360px)] mx-auto p-5 ${borderWidthClass} rounded-[16px] bg-[#fffdf8] text-[#1c2735] overflow-hidden ${TIER_CLASS[tier]} ${className}`}
      style={{
        borderColor: tier === 'master' ? '#d9a424' : tier === 'gold' ? '#c89b2b' : card.color,
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
      }}
    >
      {/* Subtle corner accent for higher mastery tiers (decorative only, no text) */}
      {(tier === 'gold' || tier === 'master') && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 right-3 text-sm select-none"
          style={{ color: tier === 'master' ? '#d97706' : '#ca8a04' }}
        >
          {tier === 'master' ? '✦' : '◆'}
        </span>
      )}

      {/* 1. Small category chip */}
      <div
        className="inline-block px-2.5 py-[5px] rounded-full text-white text-[12px] font-bold leading-none"
        style={{ backgroundColor: card.color }}
      >
        {card.categoryLabel}
      </div>

      {/* 2. Large card name */}
      <h2 className="text-[24px] sm:text-[26px] font-bold leading-snug tracking-tight mt-3.5 mb-2.5 text-[#1c2735]">
        {card.name}
      </h2>

      {/* 3. Large centered OS Unicode emoji */}
      <div
        className="grid place-items-center min-h-[112px] rounded-[12px] text-[60px] sm:text-[64px] leading-[1.25] select-none"
        style={{ backgroundColor: card.emojiBg }}
        aria-hidden="true"
      >
        {card.emoji}
      </div>

      {/* 4. Normal description text */}
      <p className="text-[15px] leading-[1.7] my-[18px] text-[#1c2735]">
        {card.description}
      </p>

      {/* 5 & 6. Thin divider + no-heading italic flavor text */}
      <p className="border-t border-[#c8d1db] pt-3.5 m-0 text-[#566174] text-[13px] leading-[1.65] italic">
        {card.flavor}
      </p>
    </article>
  );
};
