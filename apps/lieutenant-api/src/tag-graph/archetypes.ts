import type { Archetype } from '@mtg-apps/types';

export const ARCHETYPES: Archetype[] = [
  {
    slug: 'aristocrats',
    label: 'Aristocrats',
    mechanicTags: ['sacrifice', 'dies-trigger', 'death', 'blood-artist', 'aristocrats'],
    valueTags: ['drain', 'draw', 'token-generation', 'recur', 'blood-artist'],
  },
  {
    slug: 'spellslinger',
    label: 'Spellslinger',
    mechanicTags: ['prowess', 'magecraft', 'spellslinger', 'storm', 'instant', 'sorcery'],
    valueTags: ['draw', 'copy', 'reduce-cost', 'storm', 'cantrip'],
    oraclePatterns: ['draw a card', 'copy target'],
  },
  {
    slug: 'mono-blue-control',
    label: 'Mono-Blue Control',
    mechanicTags: ['counterspell', 'tempo', 'bounce', 'control', 'blue'],
    valueTags: ['cantrip', 'draw', 'scry', 'loot'],
    oraclePatterns: ['draw a card', 'scry'],
  },
  {
    slug: 'tokens',
    label: 'Tokens',
    mechanicTags: ['token-generation', 'go-wide', 'populate', 'tokens', 'convoke'],
    valueTags: ['anthem', 'draw', 'sacrifice', 'token-generation'],
  },
  {
    slug: 'reanimator',
    label: 'Reanimator',
    mechanicTags: ['graveyard', 'self-mill', 'reanimate', 'flashback', 'dredge'],
    valueTags: ['recur', 'draw', 'mana-ritual', 'reanimate', 'loot'],
    oraclePatterns: ['return target creature card', 'from your graveyard'],
  },
  {
    slug: 'ramp',
    label: 'Ramp',
    mechanicTags: ['land-fetch', 'mana-ability', 'ritual', 'ramp', 'treasure'],
    valueTags: ['draw', 'ramp', 'treasure', 'land-fetch'],
  },
  {
    slug: 'voltron',
    label: 'Voltron',
    mechanicTags: ['equipment', 'aura', 'attach', 'voltron', 'commander-damage'],
    valueTags: ['protection', 'combat-trick', 'draw', 'equipment'],
  },
  {
    slug: 'combo',
    label: 'Combo',
    mechanicTags: ['infinite-combo', 'combo', 'tutor', 'untap'],
    valueTags: ['tutor', 'draw', 'untap', 'reduce-cost', 'combo'],
  },
  {
    slug: 'stax',
    label: 'Stax / Prison',
    mechanicTags: ['stax', 'prison', 'tax', 'resource-denial', 'lock'],
    valueTags: ['draw', 'mana-ability', 'ramp', 'asymmetric'],
  },
  {
    slug: 'enchantress',
    label: 'Enchantress',
    mechanicTags: ['enchantress', 'constellation', 'aura', 'enchantment'],
    valueTags: ['draw', 'enchantress', 'token-generation', 'ramp'],
    oraclePatterns: ['whenever you cast an enchantment', 'whenever an enchantment'],
  },
];
