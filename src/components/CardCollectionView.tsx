import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Lock, X } from 'lucide-react';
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
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>('owned');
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

  const relatedLinks = useMemo(() => {
    if (!activeCard) return { cards: [] as CardDefinition[], unresolvedNames: [] as string[] };
    const matched = new Map<string, CardDefinition>();
    const unresolved: string[] = [];

    const matchByLabel = (label: string): CardDefinition[] => {
      const normalized = label.trim();
      if (!normalized) return [];
      return CARD_CATALOG.filter(
        (c) =>
          c.id !== activeCard.id &&
          (c.name === normalized ||
            c.name.includes(normalized) ||
            (c.aliases ?? []).some((a) => a === normalized))
      );
    };

    // Forward links from activeCard.derivedNames
    for (const dName of activeCard.derivedNames ?? []) {
      const hits = matchByLabel(dName);
      if (hits.length === 0) {
        unresolved.push(dName);
      } else {
        for (const h of hits) matched.set(h.id, h);
      }
    }

    // Reverse links: other cards whose derivedNames point to activeCard
    const myNames = [activeCard.name, ...(activeCard.aliases ?? [])];
    for (const c of CARD_CATALOG) {
      if (c.id === activeCard.id) continue;
      if (
        (c.derivedNames ?? []).some((dn) =>
          myNames.some((mn) => dn === mn || mn.includes(dn) || dn.includes(mn))
        )
      ) {
        matched.set(c.id, c);
      }
    }

    return {
      cards: Array.from(matched.values()),
      unresolvedNames: unresolved,
    };
  }, [activeCard]);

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

        {/* Stacked multi-category collection bar for instant at-a-glance status */}
        <div className="space-y-1.5">
          <div
            className="flex h-4 w-full rounded-full bg-slate-900/90 border border-white/15 overflow-hidden gap-[1px] p-[1px]"
            role="img"
            aria-label={`コレクション状況 ${ownedUniqueCount}/${totalCards}枚`}
          >
            {categoryStats.map((cat) => {
              const segWidth = totalCards > 0 ? (cat.total / totalCards) * 100 : 0;
              const fillPct = cat.total > 0 ? (cat.owned / cat.total) * 100 : 0;
              return (
                <div
                  key={cat.key}
                  className="h-full bg-white/[0.06] first:rounded-l-full last:rounded-r-full overflow-hidden"
                  style={{ width: `${segWidth}%` }}
                  title={`${cat.shortLabel}: ${cat.owned}/${cat.total}`}
                >
                  <div
                    className="h-full transition-all"
                    style={{ width: `${fillPct}%`, backgroundColor: cat.color }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-300 font-mono tabular-nums">
            <span>獲得済み {ownedUniqueCount} / {totalCards}枚（{overallPct}%）</span>
            <span>残り {totalCards - ownedUniqueCount}種</span>
          </div>
        </div>

        {/* 9 tactile category filter tabs with inline fill bar */}
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
          {categoryStats.map((cat) => {
            const isActive = selectedCategory === cat.key;
            const isComplete = cat.owned === cat.total && cat.total > 0;
            const pct = cat.total > 0 ? Math.round((cat.owned / cat.total) * 100) : 0;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() =>
                  setSelectedCategory((prev) => (prev === cat.key ? 'all' : cat.key))
                }
                className={`rounded-xl px-2 py-2 text-left border transition-all active:scale-[0.97] min-h-[54px] flex flex-col justify-between ${
                  isActive
                    ? 'bg-amber-300/20 border-amber-300 text-white shadow-[0_0_12px_rgba(251,191,36,0.22)]'
                    : 'bg-white/[0.06] border-white/10 text-slate-200 hover:bg-white/[0.11] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold truncate">{cat.shortLabel}</span>
                  {isComplete && (
                    <span className="text-[10px] text-amber-300 leading-none" aria-label="コンプリート">
                      ✦
                    </span>
                  )}
                </div>
                <div className="mt-1 space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-slate-950/60 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: cat.color }}
                    />
                  </div>
                  <span
                    className={`block font-mono tabular-nums text-[10px] leading-none ${
                      isActive ? 'text-amber-200' : 'text-slate-300'
                    }`}
                  >
                    {cat.owned}/{cat.total}
                  </span>
                </div>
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
        <div className="max-w-5xl mx-auto rounded-2xl border border-white/10 bg-slate-900/50 p-8 sm:p-10 text-center space-y-3.5">
          <p className="text-sm font-medium text-slate-200">
            {ownershipFilter === 'owned' && ownedUniqueCount === 0
              ? 'まだ獲得したカードがありません。「今日の仕訳5題」で3問以上正解すると1枚獲得できます。'
              : '該当するカードはありません。'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {ownershipFilter === 'owned' && (
              <button
                type="button"
                onClick={() => setOwnershipFilter('all')}
                className="min-h-[40px] px-4 rounded-xl bg-amber-300 text-slate-950 text-xs font-bold hover:bg-amber-200"
              >
                全カード枠を見る
              </button>
            )}
            <button
              type="button"
              onClick={onBack}
              className="min-h-[40px] px-4 rounded-xl border border-white/20 text-slate-100 text-xs font-semibold hover:bg-white/10"
            >
              ホームへ戻る
            </button>
          </div>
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
              {(relatedLinks.cards.length > 0 || relatedLinks.unresolvedNames.length > 0) && (
                <div className="space-y-1.5 pt-1 border-t border-white/10">
                  <p className="text-[11px] text-slate-300 font-medium">関連・派生カード</p>
                  <div className="flex flex-wrap gap-1.5">
                    {relatedLinks.cards.map((rel) => {
                      const relOwned = (cardCollection[rel.id]?.count ?? 0) > 0;
                      if (relOwned) {
                        return (
                          <button
                            key={rel.id}
                            type="button"
                            onClick={() => setActiveCard(rel)}
                            className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-amber-300/20 border border-white/20 hover:border-amber-300/60 px-2.5 py-1.5 text-[11px] font-medium text-white transition-colors"
                          >
                            <span aria-hidden="true">{rel.emoji}</span>
                            <span>{rel.name}</span>
                            <ArrowRight className="w-3 h-3 text-amber-300 shrink-0" />
                          </button>
                        );
                      }
                      return (
                        <span
                          key={rel.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-950/60 border border-white/10 px-2.5 py-1.5 text-[11px] text-slate-400"
                        >
                          <Lock className="w-3 h-3 shrink-0 opacity-70" />
                          <span>{rel.name}</span>
                          <span className="text-[10px] text-slate-500">未発見</span>
                        </span>
                      );
                    })}
                    {relatedLinks.unresolvedNames.map((label) => (
                      <span
                        key={label}
                        className="inline-flex items-center rounded-lg bg-white/[0.04] border border-white/10 px-2.5 py-1.5 text-[11px] text-slate-400"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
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
