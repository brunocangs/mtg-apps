import Image from 'next/image';
import type { CardRecommendation, RecommendationReason } from '@mtg-apps/types';
import { getCardImage } from '@/lib/card-utils';

export const REASON_STYLES: Record<RecommendationReason, string> = {
  synergy: 'bg-blue/20 text-blue',
  draw: 'bg-blue/20 text-blue',
  ramp: 'bg-green/20 text-green',
  removal: 'bg-red/20 text-red',
  combo: 'bg-gold/20 text-gold',
  value_engine: 'bg-gold/20 text-gold',
  protection: 'bg-white/10 text-white/60',
  staple: 'bg-white/10 text-white/60',
};

export const REASON_LABELS: Record<RecommendationReason, string> = {
  synergy: 'Synergy',
  draw: 'Draw',
  ramp: 'Ramp',
  removal: 'Removal',
  combo: 'Combo',
  value_engine: 'Value',
  protection: 'Protection',
  staple: 'Staple',
};

interface Props {
  recommendation: CardRecommendation;
  onAdd: () => void;
  onView?: () => void;
}

export function RecommendationCard({ recommendation, onAdd, onView }: Props) {
  const { card, score, reasons } = recommendation;
  const imageUrl = getCardImage(card, 'small');
  const pct = Math.round(score * 100);

  return (
    <div
      className="flex gap-2 py-2 px-2 rounded-lg hover:bg-white/5 group cursor-pointer"
      onClick={onView}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onView?.(); } }}
      aria-label={`View ${card.name}`}
    >
      <div className="relative shrink-0 w-8 h-11 rounded overflow-hidden bg-white/10">
        <Image src={imageUrl} alt={card.name} fill className="object-cover" sizes="32px" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1 mb-1">
          <p className="text-sm font-medium text-white/90 truncate">{card.name}</p>
          <button
            onClick={(e) => { e.stopPropagation(); onAdd(); }}
            className="shrink-0 w-5 h-5 rounded bg-white/10 hover:bg-white/20 text-white/70 hover:text-white text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
            aria-label={`Add ${card.name}`}
          >
            +
          </button>
        </div>
        {/* Score bar */}
        <div className="bg-white/10 rounded-full h-1 mb-1.5">
          <div className="bg-gold h-1 rounded-full" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-[10px] text-white/40 mr-0.5">{pct}%</span>
          {reasons.length > 0 ? (
            reasons.slice(0, 3).map((r) => (
              <span
                key={r}
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${REASON_STYLES[r]}`}
              >
                {REASON_LABELS[r]}
              </span>
            ))
          ) : (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/10 text-white/30">
              ★ Popular
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
