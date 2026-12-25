import React, { useMemo, useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import {
  CARD_CATALOG,
  CARD_CATEGORIES,
  getMasteryTier,
} from '../data/cardCatalog';
import type { CardCategory, CardDefinition, CardOwnedRecord } from '../types';
import { BokiCard } from './BokiCard';

interface Props {
  cardCollection: Record<string, CardOwnedRecord>;
  onBack: () => void;
}

type OwnershipFilter = 'all' | 'owned' | 'missing';

const TIER_BADGE_LABEL: Record<ReturnType<typeof getMasteryTier>, string> = {
  none: '未発見',
  bronze: 'ブロンズ',
  silver: 'シルバー',
  gold: 'ゴールド',
  master: 'マスター',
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

  return (
    <div className="space-y-4 fade-in-fast pb-6">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 min-h-[38px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>ホームへ戻る</span>
        </button>
        <span className="font-mono tabular-nums text-xs font-bold text-slate-700">
          {ownedUniqueCount} / {totalCards}枚（{overallPct}%）
        </span>
      </div>

      {/* Title & overall progress */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            Card Collection
          </h1>
          <span className="text-xs text-slate-500">
            今日の仕訳5題で3問以上正解すると獲得
          </span>
        </div>

        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#0F766E] transition-all"
            style={{ width: `${overallPct}%` }}
          />
        </div>

        {/* 9 category progress chips (also act as quick filter) */}
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
          {categoryStats.map((cat) => {
            const isActive = selectedCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() =>
                  setSelectedCategory((prev) => (prev === cat.key ? 'all' : cat.key))
                }
                className={`rounded-xl px-2 py-2 text-left border transition-all ${
                  isActive
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-slate-50 border-slate-200/80 text-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="text-[11px] font-semibold truncate">{cat.shortLabel}</span>
                </div>
                <div
                  className={`font-mono tabular-nums text-[11px] mt-0.5 pl-3.5 ${
                    isActive ? 'text-slate-200' : 'text-slate-500'
                  }`}
                >
                  {cat.owned}/{cat.total}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs">
          {(
            [
              { key: 'all', label: 'すべて' },
              { key: 'owned', label: '獲得済み' },
              { key: 'missing', label: '未所持' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setOwnershipFilter(opt.key)}
              className={`px-3 min-h-[34px] rounded-[10px] font-medium transition-colors ${
                ownershipFilter === opt.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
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
            className="text-xs font-medium text-[#0F766E] hover:underline min-h-[34px] px-1"
          >
            全カテゴリを表示
          </button>
        )}
      </div>

      {/* 2-column mobile thumbnail grid */}
      {filteredCards.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          該当するカードはありません。
        </div>
      ) : (
        <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3">
          {filteredCards.map((card) => {
            const count = cardCollection[card.id]?.count ?? 0;
            const owned = count > 0;
            const tier = getMasteryTier(count);

            if (!owned) {
              return (
                <div
                  key={card.id}
                  className="rounded-[14px] border-2 border-dashed border-slate-300 bg-slate-100/70 p-3 flex flex-col justify-between min-h-[144px] select-none"
                  aria-label="未発見カード"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-300 text-slate-600">
                      {card.categoryLabel.replace('勘定科目・', '')}
                    </span>
                  </div>
                  <div className="my-2 flex-1 rounded-[10px] bg-slate-200/70 grid place-items-center text-3xl font-bold text-slate-400">
                    ？
                  </div>
                  <div className="h-4 rounded bg-slate-200 w-2/3 mx-auto" />
                </div>
              );
            }

            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setActiveCard(card)}
                className={`text-left rounded-[14px] border-2 bg-[#fffdf8] p-3 flex flex-col justify-between min-h-[144px] active:scale-[0.98] transition-transform ${
                  tier === 'master'
                    ? 'boki-card-tier-master'
                    : tier === 'gold'
                    ? 'boki-card-tier-gold'
                    : tier === 'silver'
                    ? 'boki-card-tier-silver'
                    : 'boki-card-tier-bronze'
                }`}
                style={{
                  borderColor:
                    tier === 'master'
                      ? '#d9a424'
                      : tier === 'gold'
                      ? '#c89b2b'
                      : card.color,
                }}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold text-white truncate max-w-full"
                    style={{ backgroundColor: card.color }}
                  >
                    {card.categoryLabel.replace('勘定科目・', '')}
                  </span>
                  {count >= 2 && (
                    <span className="font-mono tabular-nums text-[10px] font-bold text-slate-500 shrink-0">
                      ×{count}
                    </span>
                  )}
                </div>

                <div
                  className="my-2 min-h-[62px] rounded-[10px] grid place-items-center text-[34px] leading-none select-none"
                  style={{ backgroundColor: card.emojiBg }}
                  aria-hidden="true"
                >
                  {card.emoji}
                </div>

                <p className="text-[13px] font-bold text-[#1c2735] leading-snug line-clamp-2">
                  {card.name}
                </p>
              </button>
            );
          })}
        </section>
      )}

      {/* Full Single-Card Detail Modal */}
      {activeCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 overflow-y-auto fade-in-fast"
          role="dialog"
          aria-modal="true"
          aria-label={activeCard.name}
          onClick={() => setActiveCard(null)}
        >
          <div
            className="w-full max-w-[380px] flex flex-col items-center gap-3 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <BokiCard card={activeCard} count={activeOwnedCount} />

            {/* Meta info strictly OUTSIDE the card face */}
            <div className="w-[min(90vw,360px)] rounded-xl bg-slate-900/90 border border-slate-700/80 px-3.5 py-2.5 text-xs text-slate-200 space-y-1.5">
              <div className="flex items-center justify-between">
                <span>
                  獲得回数：<strong className="font-mono">{activeOwnedCount}枚</strong>
                </span>
                <span className="text-amber-300 font-semibold">
                  {TIER_BADGE_LABEL[getMasteryTier(activeOwnedCount)]}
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
              className="inline-flex items-center gap-1.5 px-5 min-h-[42px] rounded-full bg-white text-slate-900 font-semibold text-xs hover:bg-slate-100 shadow"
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
