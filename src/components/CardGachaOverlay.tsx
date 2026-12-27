import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { drawRandomCard, hasDerivedRelation } from '../data/cardCatalog';
import type { CardDefinition, CardOwnedRecord } from '../types';
import {
  playCardRevealSound,
  playPackOpenSound,
  playRerollSound,
} from '../utils/sound';
import { BokiCard } from './BokiCard';

interface Props {
  correctCount: number;
  totalQuestions: number;
  cardCollection: Record<string, CardOwnedRecord>;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  badgeText?: string;
  onAcceptCard: (cardId: string) => void;
}

type GachaPhase = 'sealed' | 'opening' | 'revealed';

const SPARKLE_POSITIONS = [
  { top: '-12%', left: '10%', delay: '0s', char: '✦' },
  { top: '8%', right: '-8%', delay: '0.35s', char: '✧' },
  { bottom: '18%', left: '-10%', delay: '0.6s', char: '◆' },
  { bottom: '-6%', right: '14%', delay: '0.2s', char: '✦' },
  { top: '42%', right: '-12%', delay: '0.85s', char: '✦' },
  { top: '-8%', right: '26%', delay: '1.1s', char: '✧' },
];

export const CardGachaOverlay: React.FC<Props> = ({
  correctCount,
  totalQuestions,
  cardCollection,
  soundEnabled = true,
  onToggleSound,
  badgeText,
  onAcceptCard,
}) => {
  const [drawnCard, setDrawnCard] = useState<CardDefinition>(() => drawRandomCard());
  const [phase, setPhase] = useState<GachaPhase>('sealed');
  const [hasRerolled, setHasRerolled] = useState(false);
  const [revealNonce, setRevealNonce] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const existingRecord = cardCollection[drawnCard.id];
  const isDuplicate = Boolean(existingRecord && existingRecord.count > 0);
  const derivedRelation = useMemo(() => hasDerivedRelation(drawnCard), [drawnCard]);
  // Exact rule: reroll 1 time only if already owned AND has no derived card relationship
  const canReroll = isDuplicate && !derivedRelation && !hasRerolled;
  const previewCount = (existingRecord?.count ?? 0) + 1;

  const triggerOpenSequence = () => {
    setPhase('opening');
    playPackOpenSound(soundEnabled);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setPhase('revealed');
      setRevealNonce((n) => n + 1);
      playCardRevealSound(soundEnabled, !isDuplicate);
    }, 390);
  };

  const handleReroll = () => {
    if (!canReroll) return;
    const nextCard = drawRandomCard(drawnCard.id);
    const nextIsNew = !((cardCollection[nextCard.id]?.count ?? 0) > 0);
    setDrawnCard(nextCard);
    setHasRerolled(true);
    setPhase('revealed');
    setRevealNonce((n) => n + 1);
    playRerollSound(soundEnabled);
    window.setTimeout(() => playCardRevealSound(soundEnabled, nextIsNew), 120);
  };

  const handleAccept = () => {
    onAcceptCard(drawnCard.id);
  };

  const auraColor = !isDuplicate ? '#fbbf24' : drawnCard.color;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 overflow-y-auto bg-[radial-gradient(circle_at_50%_35%,#16324a_0%,#091624_56%,#030712_100%)] text-white"
      role="dialog"
      aria-modal="true"
      aria-label="カード獲得演出"
    >
      {/* Full-screen white/gold flash burst on reveal */}
      {phase === 'revealed' && (
        <div
          key={`flash-${revealNonce}`}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 card-flash-burst"
          style={{
            background: `radial-gradient(circle at 50% 48%, rgba(255,255,255,0.92) 0%, ${auraColor}55 38%, transparent 72%)`,
          }}
        />
      )}

      {onToggleSound && (
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundEnabled ? '効果音をオフにする' : '効果音をオンにする'}
          title={soundEnabled ? '効果音ON' : '効果音OFF'}
          className="fixed top-4 right-4 z-30 inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-900/70 border border-white/20 text-slate-100 hover:bg-slate-800/90 transition-colors"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
        </button>
      )}

      <div className="relative z-20 w-full max-w-sm flex flex-col items-center gap-5 my-auto py-4">
        {/* Header banner */}
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-bold tracking-wider">
            <Sparkles className="w-4 h-4" />
            <span>
              {badgeText ?? `${totalQuestions}問中${correctCount}問正解`}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            {phase === 'revealed' ? 'カード獲得' : '封印カードを1枚獲得'}
          </h2>
        </div>

        {/* Sealed / Opening Sleeve Phase */}
        {(phase === 'sealed' || phase === 'opening') && (
          <div className="flex flex-col items-center gap-6 py-5">
            <div className="relative flex items-center justify-center">
              {/* Outer ambient glow halo */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-72 h-72 rounded-full blur-3xl opacity-35 bg-gradient-to-tr from-teal-400 via-amber-300 to-indigo-500"
              />
              <button
                type="button"
                disabled={phase === 'opening'}
                onClick={triggerOpenSequence}
                className={`relative w-[244px] h-[342px] rounded-[22px] p-[6px] bg-gradient-to-br from-amber-200 via-yellow-500 to-teal-400 active:scale-95 transition-transform focus:outline-none focus:ring-4 focus:ring-amber-300/60 overflow-hidden ${
                  phase === 'opening' ? 'card-pack-charge' : 'card-pack-float'
                }`}
              >
                <div className="relative h-full w-full rounded-[17px] bg-gradient-to-br from-[#0e2236] via-[#13334c] to-[#08131f] flex flex-col items-center justify-center gap-6 p-6 overflow-hidden">
                  {/* Subtle geometric ledger grid inside sleeve */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-3 rounded-[12px] border border-amber-300/40"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-5 rounded-[9px] border border-teal-300/20"
                  />
                  {/* Moving diagonal holographic glint */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 -left-20 w-24 bg-gradient-to-r from-transparent via-amber-100/40 to-transparent card-pack-glint"
                  />

                  <span
                    className="relative text-6xl select-none drop-shadow-[0_6px_14px_rgba(251,191,36,0.35)]"
                    aria-hidden="true"
                  >
                    📒
                  </span>
                  <div className="relative text-center space-y-1.5">
                    <p className="text-[11px] font-bold tracking-[0.28em] text-amber-200/90">
                      BOKI 3 ARCHIVE
                    </p>
                    <p className="text-lg font-extrabold text-white tracking-wide">
                      タップして開封
                    </p>
                  </div>
                  <div className="relative w-16 h-[2px] rounded-full bg-gradient-to-r from-transparent via-amber-300 to-transparent" />
                </div>
              </button>
            </div>

            <p className="text-xs text-slate-300 text-center">
              タップすると封印が解除されます
            </p>
          </div>
        )}

        {/* Revealed Card Phase */}
        {phase === 'revealed' && (
          <div className="w-full flex flex-col items-center gap-4">
            {/* Status label strictly OUTSIDE the card face */}
            <div className="min-h-[30px] flex items-center justify-center">
              {!isDuplicate ? (
                <span className="px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-300 to-yellow-400 text-slate-950 text-xs font-extrabold tracking-wide shadow-[0_0_20px_rgba(251,191,36,0.45)]">
                  初獲得
                </span>
              ) : derivedRelation ? (
                <span className="px-3.5 py-1 rounded-full bg-indigo-500 text-white text-xs font-bold shadow">
                  所持済み・派生関係あり（習熟度UP）
                </span>
              ) : (
                <span className="px-3.5 py-1 rounded-full bg-slate-800/90 text-slate-100 text-xs font-semibold border border-slate-500/70">
                  所持済み（{existingRecord.count}枚目 → {previewCount}枚目）
                </span>
              )}
            </div>

            {/* Starburst Rays + Double Shockwave + Floating Sparkles + 3D Flip */}
            <div key={revealNonce} className="relative flex items-center justify-center w-full py-2">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-[360px] h-[360px] rounded-full boki-starburst-rays card-rays-spin opacity-80"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-56 h-56 rounded-full border-4 card-burst-ring"
                style={{ borderColor: auraColor }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-56 h-56 rounded-full border-2 card-burst-ring-delay"
                style={{ borderColor: '#ffffff' }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-56 h-56 rounded-full blur-3xl opacity-45"
                style={{ backgroundColor: auraColor }}
              />

              {/* Floating diamond sparkles */}
              {SPARKLE_POSITIONS.map((sp, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className="pointer-events-none absolute text-amber-200 text-sm sm:text-base card-sparkle select-none"
                  style={{
                    top: sp.top,
                    bottom: sp.bottom,
                    left: sp.left,
                    right: sp.right,
                    animationDelay: sp.delay,
                  }}
                >
                  {sp.char}
                </span>
              ))}

              <div className="relative card-reveal-flip rounded-[24px] overflow-hidden">
                <BokiCard card={drawnCard} count={previewCount} />
                {/* Diagonal light sweep across revealed card */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 -left-20 w-24 bg-gradient-to-r from-transparent via-white/80 to-transparent card-shine-sweep"
                />
              </div>
            </div>

            {/* Subtle explanatory note outside the card */}
            {isDuplicate && derivedRelation && drawnCard.derivedNames && (
              <p className="text-[11px] text-indigo-100/90 text-center leading-relaxed max-w-xs">
                派生カード（{drawnCard.derivedNames.join('・')}）と関係があるため再抽選対象外です。習熟度カウントが増えます。
              </p>
            )}
            {isDuplicate && !derivedRelation && !hasRerolled && (
              <p className="text-[11px] text-amber-100/90 text-center leading-relaxed max-w-xs">
                すでに獲得済みで派生カード関係もないため、1度だけ再抽選できます。
              </p>
            )}
            {hasRerolled && (
              <p className="text-[11px] text-slate-300 text-center">
                再抽選済み（残り0回）
              </p>
            )}

            {/* Actions */}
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
                className="w-full min-h-[50px] rounded-xl bg-gradient-to-r from-[#0F766E] to-[#0D9488] text-white font-bold text-sm hover:brightness-110 active:scale-[0.98] transition-all shadow-lg"
              >
                {!isDuplicate ? '図鑑に登録して結果を見る' : '受け取って結果を見る'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
