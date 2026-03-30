'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import type { CardRecommendation, RecommendationReason, ScryfallCard } from '@mtg-apps/types';
import { formatManaCost, getCardImage } from '@/lib/card-utils';

const REASON_STYLES: Record<RecommendationReason, string> = {
  synergy: 'bg-blue/20 text-blue',
  draw: 'bg-blue/20 text-blue',
  ramp: 'bg-green/20 text-green',
  removal: 'bg-red/20 text-red',
  combo: 'bg-gold/20 text-gold',
  value_engine: 'bg-gold/20 text-gold',
  protection: 'bg-white/10 text-white/60',
  staple: 'bg-white/10 text-white/60',
};

const REASON_LABELS: Record<RecommendationReason, string> = {
  synergy: 'Synergy',
  draw: 'Card Draw',
  ramp: 'Ramp',
  removal: 'Removal',
  combo: 'Combo',
  value_engine: 'Value Engine',
  protection: 'Protection',
  staple: 'Staple',
};

interface Props {
  card: ScryfallCard;
  recommendation?: Pick<CardRecommendation, 'score' | 'reasons'>;
  onAdd?: () => void;
  onClose: () => void;
}

export function CardDetailDialog({ card, recommendation, onAdd, onClose }: Props) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!mounted) return null;

  const imageUrl = getCardImage(card, 'normal');
  const pct = recommendation ? Math.round(recommendation.score * 100) : undefined;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label={card.name}
      data-testid="card-detail-dialog"
    >
      <div
        className="relative w-[480px] max-h-[90vh] overflow-y-auto bg-[#1a1a2e] rounded-2xl p-6 shadow-2xl border border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white/60 hover:text-white text-sm flex items-center justify-center transition-colors"
          aria-label="Close dialog"
        >
          ×
        </button>

        {/* Header: image + name + add button */}
        <div className="flex gap-4 mb-5">
          <div className="relative shrink-0 w-28 rounded-lg overflow-hidden bg-white/10" style={{ aspectRatio: '5/7' }}>
            <Image src={imageUrl} alt={card.name} fill className="object-cover" sizes="112px" />
          </div>
          <div className="flex-1 min-w-0 pt-1">
            <h2 className="text-base font-semibold text-white leading-tight mb-1">{card.name}</h2>
            <p className="text-xs text-white/50 mb-1">{card.type_line}</p>
            {card.mana_cost && (
              <p className="text-xs text-white/40 mb-4 font-mono tracking-wide">
                {formatManaCost(card.mana_cost)}
              </p>
            )}
            {onAdd && (
              <button
                onClick={onAdd}
                className="px-3 py-1.5 rounded-lg bg-gold/20 hover:bg-gold/30 text-gold text-xs font-semibold transition-colors"
              >
                Add to deck
              </button>
            )}
          </div>
        </div>

        {/* Oracle text */}
        <div className="mb-5">
          <p className="text-[10px] font-semibold text-white/30 uppercase tracking-wider mb-2">
            Oracle Text
          </p>
          <p className="text-sm text-white/70 leading-relaxed whitespace-pre-line">
            {card.oracle_text ?? 'No oracle text available.'}
          </p>
          {card.keywords && card.keywords.length > 0 && (
            <p className="text-xs text-white/40 mt-3">
              <span className="text-white/25">Keywords: </span>
              {card.keywords.join(', ')}
            </p>
          )}
        </div>

        {/* Score + reasons (only for recommendations) */}
        {recommendation && pct !== undefined && (
          <div className="border-t border-white/10 pt-4">
            <p className="text-[10px] font-semibold text-white/30 uppercase tracking-wider mb-2">
              Synergy Score
            </p>
            <div className="flex items-center gap-3 mb-3">
              <div className="flex-1 bg-white/10 rounded-full h-2">
                <div
                  className="bg-gold h-2 rounded-full transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-xs text-white/60 shrink-0 tabular-nums">{pct}%</span>
            </div>
            {recommendation.reasons.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {recommendation.reasons.map((r) => (
                  <span
                    key={r}
                    className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${REASON_STYLES[r]}`}
                  >
                    {REASON_LABELS[r]}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/40">
                ★ Popular
              </span>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
