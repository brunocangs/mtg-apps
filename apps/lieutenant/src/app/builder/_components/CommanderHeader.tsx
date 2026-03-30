import Image from 'next/image';
import type { Commander } from '@mtg-apps/types';
import { getCardImage } from '@/lib/card-utils';
import { ColorPip } from './ColorPip';

export function CommanderHeader({ commander }: { commander: Commander }) {
  const artUrl = getCardImage(commander.card, 'art_crop');

  return (
    <div className="relative rounded-xl overflow-hidden mb-4 h-28 bg-white/5">
      <Image
        src={artUrl}
        alt={commander.card.name}
        fill
        className="object-cover object-top opacity-60"
        sizes="600px"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0f1117] via-[#0f1117]/60 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 p-3 flex items-end justify-between">
        <div className="min-w-0">
          <p className="font-bold text-base leading-tight truncate">{commander.card.name}</p>
          <p className="text-white/50 text-xs truncate">{commander.card.type_line}</p>
        </div>
        <div className="flex gap-1 shrink-0 ml-2">
          {commander.colorIdentity.map((c) => (
            <ColorPip key={c} color={c} />
          ))}
        </div>
      </div>
    </div>
  );
}
