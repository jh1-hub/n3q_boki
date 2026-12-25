import React, { useMemo, useState } from 'react';
import { ArrowLeft, Lock, X } from 'lucide-react';
import {
  CARD_CATALOG,
  CARD_CATEGORIES,
  getMasteryLabel,
  getMasteryMarks,
  getMasteryTier,
} from '../data/cardCatalog';
import type { CardCategory, CardDefinition, CardOwnedRecord } from '../types';
import { BokiCard } from './BokiCard';

interface Props {
  cardCollection: Record<string, CardOwnedRecord>;
  onBack: () => void;
}

type OwnershipFilter = 'all' | 'owned' | 'missing';

const MINI_FRAME_CLASS: Record<ReturnType<typeof getMasteryTier>, string> = {
  none: 'boki-card-frame-first',
  first: 'boki-card-frame-first',
  steady: 'boki-card-frame-steady',
  skilled: 'boki-card-frame-skilled',
  master: 'boki-card-frame-master',
};

export const CardCollectionView: React.FC<Props> = ({ cardCollection, onBack }) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | CardCategory>('all');
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>('all');
  const [activeCard, setActiveCard] = useState<CardDefinition | null>(null);

  const totalCards = CARD_CATALOG.length;
  const ownedUniqueCount = useMemo(
    () => CARD_CATALOG.filter((c) => (cardCollection[c.id]?.count ?? 0) > 0).length,
    [cardCollection]
  );
  const overallPct = totalCards > 0 ? Math.round((ownedUniqueCount / totalCards) * 100) : 0;

  const categoryStats = useMemo(() => {
    return CARD_CATEGORIES.map((cat) => {
      const cards = CARD_CATALOG.filter((c) => c.category === cat.key);
      const owned = cards.filter((c) => (cardCollection[c.id]?.count ?? 0) > 0).length;
      return { ...cat, owned, total: cards.length };
    });
  }, [cardCollection]);

  const filteredCards = useMemo(() => {
    return CARD_CATALOG.filter((c) => {
      if (selectedCategory !== 'all' && c.category !== selectedCategory) return false;
      const isOwned = (cardCollection[c.id]?.count ?? 0) > 0;
      if (ownershipFilter === 'owned' && !isOwned) return false;
      if (ownershipFilter === 'missing' && isOwned) return false;
      return true;
    });
  }, [cardCollection, selectedCategory, ownershipFilter]);

  const activeOwnedCount = activeCard ? cardCollection[activeCard.id]?.count ?? 0 : 0;
  const activeTier = getMasteryTier(activeOwnedCount);

  return (
    <div className="-mx-3 sm:-mx-6 -mt-3 sm:-mt-5 -mb-20 px-3 sm:px-6 pt-3 sm:pt-5 pb-24 min-h-dvh boki-binder-surface text-slate-100 space-y-4 fade-in-fast">
      {/* Top navigation bar */}
      <div className="flex items-center justify-between gap-2 max-w-5xl mx-auto">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:text-amber-200 min-h-[40px] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>ホームへ戻る</span>
        </button>
        <span className="font-mono tabular-nums text-xs font-semibold text-amber-200">
          {ownedUniqueCount} / {totalCards}枚 · {overallPct}%
        </span>
      </div>

      {/* Album header & category index */}
      <section className="max-w-5xl mx-auto rounded-2xl border border-amber-300/25 bg-slate-900/45 backdrop-blur-sm p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1.5">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-amber-200/85">
              簿記3級 図鑑
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Card Collection
            </h1>
          </div>
          <p className="text-xs text-slate-300">
            今日の仕訳5題で3問以上正解すると1枚獲得
          </p>
        </div>

        {/* Rich gold-teal overall completion bar */}
        <div className="space-y-1.5">
          <div className="h-2.5 rounded-full bg-slate-800/90 border border-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-400 via-amber-300 to-amber-400 transition-all"
              style={{ width: `${overallPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-300 font-mono tabular-nums">
            <span>獲得済み {ownedUniqueCount}種</span>
            <span>残り {totalCards - ownedUniqueCount}種</span>
          </div>
        </div>

        {/* 9 tactile category filter tabs */}
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
          {categoryStats.map((cat) => {
            const isActive = selectedCategory === cat.key;
            const isComplete = cat.owned === cat.total && cat.total > 0;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() =>
                  setSelectedCategory((prev) => (prev === cat.key ? 'all' : cat.key))
                }
                className={`rounded-xl px-2 py-2 text-left border transition-all active:scale-[0.97] min-h-[48px] ${
                  isActive
                    ? 'bg-amber-300/20 border-amber-300 text-white shadow-[0_0_12px_rgba(251,191,36,0.22)]'
                    : 'bg-white/[0.06] border-white/10 text-slate-200 hover:bg-white/[0.11] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="h-1.5 w-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  {isComplete && (
                    <span className="text-[10px] text-amber-300 leading-none" aria-label="コンプリート">
                      ✦
                    </span>
                  )}
                </div>
                <span className="block text-[11px] font-semibold truncate mt-1">
                  {cat.shortLabel}
                </span>
                <span
                  className={`block font-mono tabular-nums text-[10px] mt-0.5 ${
                    isActive ? 'text-amber-200' : 'text-slate-400'
                  }`}
                >
                  {cat.owned}/{cat.total}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Ownership segmented filter */}
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-900/65 border border-white/10 p-1 text-xs">
          {(
            [
              { key: 'all', label: 'すべて' },
              { key: 'owned', label: '獲得済み' },
              { key: 'missing', label: '未発見' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setOwnershipFilter(opt.key)}
              className={`px-3.5 min-h-[36px] rounded-lg font-semibold transition-colors whitespace-nowrap ${
                ownershipFilter === opt.key
                  ? 'bg-amber-300 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {selectedCategory !== 'all' && (
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className="text-xs font-medium text-amber-200 hover:underline min-h-[36px] px-1"
          >
            全カテゴリを表示
          </button>
        )}
      </div>

      {/* 2-column mobile foil card album grid */}
      {filteredCards.length === 0 ? (
        <div className="max-w-5xl mx-auto rounded-2xl border border-white/10 bg-slate-900/45 p-10 text-center text-sm text-slate-300">
          該当するカードはありません。
        </div>
      ) : (
        <section className="max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-3.5">
          {filteredCards.map((card) => {
            const count = cardCollection[card.id]?.count ?? 0;
            const owned = count > 0;
            const tier = getMasteryTier(count);
            const marks = getMasteryMarks(tier);

            if (!owned) {
              return (
                <div
                  key={card.id}
                  className="rounded-[15px] border border-white/10 boki-pocket-empty p-3 flex flex-col justify-between min-h-[168px] select-none"
                  aria-label="未発見カード"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-400 truncate">
                      <span
                        className="w-2.5 h-1 rounded-full shrink-0 opacity-60"
                        style={{ backgroundColor: card.color }}
                      />
                      {card.categoryLabel.replace('勘定科目・', '')}
                    </span>
                    <Lock className="w-3 h-3 text-slate-500 shrink-0" />
                  </div>

                  <div className="my-2.5 flex-1 rounded-[10px] border border-dashed border-white/10 bg-slate-950/35 grid place-items-center text-2xl font-bold text-slate-500/80">
                    ？
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="h-2.5 rounded-full bg-white/10 w-3/5" />
                    <span className="text-[10px] text-slate-500 font-mono">未発見</span>
                  </div>
                </div>
              );
            }

            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setActiveCard(card)}
                className={`group text-left p-[4px] rounded-[16px] ${MINI_FRAME_CLASS[tier]} active:scale-[0.97] hover:-translate-y-0.5 transition-transform`}
              >
                <div className="relative h-full rounded-[12px] boki-card-paper overflow-hidden flex flex-col justify-between min-h-[162px]">
                  <div className="h-[4px] w-full" style={{ backgroundColor: card.color }} />

                  {(tier === 'steady' || tier === 'skilled' || tier === 'master') && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 boki-mini-sheen opacity-55"
                    />
                  )}

                  <div className="relative p-2.5 flex-1 flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between gap-1 text-[10px] leading-none">
                      <span className="font-bold truncate" style={{ color: card.color }}>
                        {card.categoryLabel.replace('勘定科目・', '')}
                      </span>
                      <span
                        className="font-mono tabular-nums text-[9px] tracking-tighter shrink-0"
                        style={{
                          color:
                            tier === 'master'
                              ? '#b45309'
                              : tier === 'skilled'
                              ? '#ca8a04'
                              : '#64748b',
                        }}
                      >
                        {marks}
                      </span>
                    </div>

                    <div
                      className="relative flex-1 min-h-[68px] rounded-[9px] border grid place-items-center select-none overflow-hidden"
                      style={{
                        background: `radial-gradient(circle at 50% 35%, #ffffff 0%, ${card.emojiBg} 70%, ${card.color}22 100%)`,
                        borderColor: `${card.color}32`,
                      }}
                      aria-hidden="true"
                    >
                      <span className="text-[36px] leading-none drop-shadow-[0_3px_4px_rgba(15,23,42,0.16)]">
                        {card.emoji}
                      </span>
                    </div>

                    <div className="flex items-end justify-between gap-1.5">
                      <p className="text-[12.5px] font-bold text-[#172230] leading-snug line-clamp-2">
                        {card.name}
                      </p>
                      {count >= 2 && (
                        <span className="font-mono tabular-nums text-[10px] font-semibold text-slate-500 shrink-0">
                          ×{count}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* Full single-card detail modal */}
      {activeCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm overflow-y-auto fade-in-fast"
          role="dialog"
          aria-modal="true"
          aria-label={activeCard.name}
          onClick={() => setActiveCard(null)}
        >
          <div
            className="w-full max-w-[380px] flex flex-col items-center gap-3.5 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <BokiCard card={activeCard} count={activeOwnedCount} />

            {/* Meta info strictly OUTSIDE the card face — no katakana rarity names */}
            <div className="w-[min(90vw,360px)] rounded-xl bg-slate-900/90 border border-amber-300/25 px-4 py-3 text-xs text-slate-200 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono tabular-nums">
                  獲得 <strong className="text-white">{activeOwnedCount}枚</strong>
                </span>
                <span className="text-amber-300 font-semibold inline-flex items-center gap-1.5">
                  <span className="tracking-tighter">{getMasteryMarks(activeTier)}</span>
                  <span>{getMasteryLabel(activeTier)}</span>
                </span>
              </div>
              {activeCard.derivedNames && activeCard.derivedNames.length > 0 && (
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  関連する派生カード候補：{activeCard.derivedNames.join('・')}
                </p>
              )}
              {activeCard.aliases && activeCard.aliases.length > 0 && (
                <p className="text-[11px] text-slate-400">
                  別名・許容科目：{activeCard.aliases.join('・')}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveCard(null)}
              className="inline-flex items-center gap-1.5 px-6 min-h-[44px] rounded-full bg-amber-300 text-slate-950 font-bold text-xs hover:bg-amber-200 shadow-lg transition-colors"
            >
              <X className="w-4 h-4" />
              <span>閉じる</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
