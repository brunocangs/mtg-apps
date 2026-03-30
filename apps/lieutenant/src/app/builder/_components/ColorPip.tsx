import type { Color } from '@mtg-apps/types';

const COLOR_CLASSES: Record<Color, string> = {
  W: 'bg-white text-black',
  U: 'bg-blue text-white',
  B: 'bg-black text-white border border-white/20',
  R: 'bg-red text-white',
  G: 'bg-green text-white',
};

export function ColorPip({ color }: { color: Color }) {
  return (
    <span
      className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold shrink-0 ${COLOR_CLASSES[color]}`}
      title={color}
    >
      {color}
    </span>
  );
}
