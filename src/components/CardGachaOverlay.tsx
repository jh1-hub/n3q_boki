import React, { useMemo, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { drawRandomCard, hasDerivedRelation } from '../data/cardCatalog';
import type { CardDefinition, CardOwnedRecord } from '../types';
import { BokiCard } from './BokiCard';

interface Props {
  correctCount: number;
  totalQuestions: number;
  cardCollection: Record<string, CardOwnedRecord>;
  onAcceptCard: (cardId: string) => void;
}

type GachaPhase = 'sealed' | 'revealed';

export const CardGachaOverlay: React.FC<Props> = ({
  correctCount,
  totalQuestions,
  cardCollection,
  onAcceptCard,
}) => {
  const [drawnCard, setDrawnCard] = useState<CardDefinition>(() => drawRandomCard());
  const [phase, setPhase] = useState<GachaPhase>('sealed');
  const [hasRerolled, setHasRerolled] = useState(false);
  const [revealNonce, setRevealNonce] = useState(0);

  const existingRecord = cardCollection[drawnCard.id];
  const isDuplicate = Boolean(existingRecord && existingRecord.count > 0);
  const derivedRelation = useMemo(() => hasDerivedRelation(drawnCard), [drawnCard]);
  // Exact user rule: reroll 1 time only if already owned AND has no derived card relationship
  const canReroll = isDuplicate && !derivedRelation && !hasRerolled;
  const previewCount = (existingRecord?.count ?? 0) + 1;

  const handleOpenPack = () => {
    setPhase('revealed');
    setRevealNonce((n) => n + 1);
  };

  const handleReroll = () => {
    if (!canReroll) return;
    const nextCard = drawRandomCard(drawnCard.id);
    setDrawnCard(nextCard);
    setHasRerolled(true);
    setPhase('revealed');
    setRevealNonce((n) => n + 1);
  };

  const handleAccept = () => {
    onAcceptCard(drawnCard.id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 overflow-y-auto bg-gradient-to-b from-slate-950/95 via-[#0b1f29]/95 to-slate-950/95 text-white"
      role="dialog"
      aria-modal="true"
      aria-label="カード獲得演出"
    >
      <div className="w-full max-w-sm flex flex-col items-center gap-5 my-auto py-4">
        {/* Top clear banner */}
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-bold tracking-wider uppercase">
            <Sparkles className="w-4 h-4" />
            <span>
              {totalQuestions}問中{correctCount}問正解・獲得チャンス
            </span>
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            {phase === 'sealed' ? 'カードを1枚獲得しました！' : '獲得カード'}
          </h2>
        </div>

        {/* Sealed Pack Phase */}
        {phase === 'sealed' && (
          <div className="flex flex-col items-center gap-6 py-4">
            <button
              type="button"
              onClick={handleOpenPack}
              className="group relative w-[240px] h-[332px] rounded-[20px] border-2 border-teal-300/80 bg-gradient-to-br from-[#0F766E] via-[#134E4A] to-[#0f172a] card-pack-float flex flex-col items-center justify-center gap-5 p-6 active:scale-95 transition-transform focus:outline-none focus:ring-4 focus:ring-teal-400/50"
            >
              <div className="absolute inset-3 rounded-[14px] border border-amber-200/35 pointer-events-none" />
              <span className="text-6xl select-none" aria-hidden="true">
                📒
              </span>
              <div className="text-center space-y-1">
                <p className="text-xs font-bold tracking-[0.2em] text-amber-200/90">
                  BOKI 3 CARD
                </p>
                <p className="text-base font-bold text-white">
                  タップして開封
                </p>
              </div>
              <div className="w-16 h-1 rounded-full bg-gradient-to-r from-transparent via-amber-300/80 to-transparent" />
            </button>

            <p className="text-xs text-teal-100/80 text-center">
              カードをタップして中身を確認しましょう
            </p>
          </div>
        )}

        {/* Revealed Card Phase */}
        {phase === 'revealed' && (
          <div className="w-full flex flex-col items-center gap-4">
            {/* Status badge OUTSIDE the card face */}
            <div className="min-h-[28px] flex items-center justify-center">
              {!isDuplicate ? (
                <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold tracking-wide shadow">
                  NEW! 初獲得
                </span>
              ) : derivedRelation ? (
                <span className="px-3 py-1 rounded-full bg-indigo-500 text-white text-xs font-bold shadow">
                  所持済み・派生カード関係あり（習熟度UP）
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-slate-700 text-slate-100 text-xs font-bold border border-slate-500">
                  所持済み（{existingRecord.count}枚所持 → {previewCount}枚目）
                </span>
              )}
            </div>

            {/* Burst Ring + Card Flip Reveal */}
            <div key={revealNonce} className="relative flex items-center justify-center w-full">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-56 h-56 rounded-full border-4 card-burst-ring"
                style={{ borderColor: !isDuplicate ? '#fbbf24' : drawnCard.color }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-48 h-48 rounded-full blur-3xl opacity-35"
                style={{ backgroundColor: !isDuplicate ? '#f59e0b' : drawnCard.color }}
              />

              <div className="relative card-reveal-flip rounded-[22px] overflow-hidden">
                <BokiCard card={drawnCard} count={previewCount} />
                {/* Diagonal light sweep across card on reveal */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 -left-16 w-20 bg-gradient-to-r from-transparent via-white/70 to-transparent card-shine-sweep"
                />
              </div>
            </div>

            {/* Subtle explanatory note outside the card */}
            {isDuplicate && derivedRelation && drawnCard.derivedNames && (
              <p className="text-[11px] text-indigo-100/90 text-center leading-relaxed max-w-xs">
                このカードは派生カード（{drawnCard.derivedNames.join('・')}）と関係があるため、再抽選対象外です。習熟度カウントが増えます。
              </p>
            )}
            {isDuplicate && !derivedRelation && !hasRerolled && (
              <p className="text-[11px] text-teal-100/90 text-center leading-relaxed max-w-xs">
                すでに獲得済みで派生カード関係もないため、1度だけ再抽選できます。
              </p>
            )}
            {hasRerolled && (
              <p className="text-[11px] text-slate-300 text-center">
                再抽選済み（残り0回）
              </p>
            )}

            {/* Action buttons */}
            <div className="w-full space-y-2.5 pt-1">
              {canReroll && (
                <button
                  type="button"
                  onClick={handleReroll}
                  className="w-full min-h-[48px] rounded-xl border-2 border-amber-300 bg-amber-400/15 text-amber-200 font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-amber-400/25 active:scale-[0.98] transition-all"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>再抽選する（残り1回）</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleAccept}
                className="w-full min-h-[50px] rounded-xl bg-[#0F766E] text-white font-bold text-sm hover:bg-teal-600 active:scale-[0.98] transition-all shadow-lg"
              >
                {!isDuplicate ? 'コレクションに追加して結果を見る' : '受け取って結果を見る'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
