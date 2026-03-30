import Image from 'next/image';
import type { ScryfallCard } from '@mtg-apps/types';
import { formatManaCost, getCardImage } from '@/lib/card-utils';

interface Props {
  card: ScryfallCard;
  onAdd: () => void;
  onView?: () => void;
}

export function CardSearchResult({ card, onAdd, onView }: Props) {
  const imageUrl = getCardImage(card, 'small');

  return (
    <div
      className="flex items-center gap-2 py-2 px-2 rounded-lg hover:bg-white/5 group cursor-pointer"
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
        <p className="text-sm font-medium text-white/90 truncate">{card.name}</p>
        <p className="text-xs text-white/40 truncate">{card.type_line}</p>
      </div>
      {card.mana_cost && (
        <span className="text-xs text-white/50 shrink-0">{formatManaCost(card.mana_cost)}</span>
      )}
      <button
        onClick={(e) => { e.stopPropagation(); onAdd(); }}
        className="shrink-0 w-6 h-6 rounded bg-white/10 hover:bg-white/20 text-white/70 hover:text-white text-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label={`Add ${card.name}`}
      >
        +
      </button>
    </div>
  );
}
