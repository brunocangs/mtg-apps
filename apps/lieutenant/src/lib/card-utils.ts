import type { CardCategory, ImageUris, ScryfallCard } from '@mtg-apps/types';

export function detectCategory(typeLine: string): CardCategory {
  if (typeLine.includes('Land')) return 'land';
  if (typeLine.includes('Creature')) return 'creature';
  if (typeLine.includes('Planeswalker')) return 'planeswalker';
  if (typeLine.includes('Battle')) return 'battle';
  if (typeLine.includes('Instant')) return 'instant';
  if (typeLine.includes('Sorcery')) return 'sorcery';
  if (typeLine.includes('Enchantment')) return 'enchantment';
  if (typeLine.includes('Artifact')) return 'artifact';
  return 'creature';
}

export function getCardImage(card: ScryfallCard, size: keyof ImageUris = 'small'): string {
  return (
    card.image_uris?.[size] ??
    card.card_faces?.[0]?.image_uris?.[size] ??
    '/card-placeholder.png'
  );
}

export function formatManaCost(cost: string | undefined): string {
  if (!cost) return '';
  return cost.replace(/[{}]/g, '').replace(/\//g, '');
}
