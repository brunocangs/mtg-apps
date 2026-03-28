// ── Scryfall Bulk Data ────────────────────────────────────────────────────────

export type BulkDataType =
  | 'oracle_cards'
  | 'unique_artwork'
  | 'default_cards'
  | 'all_cards'
  | 'rulings';

export interface BulkDataObject {
  id: string;
  type: BulkDataType;
  updated_at: string;
  uri: string;
  name: string;
  description: string;
  size: number;
  download_uri: string;
  content_type: string;
  content_encoding: string;
}

// ── Scryfall primitives ───────────────────────────────────────────────────────

export type Color = 'W' | 'U' | 'B' | 'R' | 'G';

export type Legality = 'legal' | 'not_legal' | 'banned' | 'restricted';

export interface ImageUris {
  small: string;
  normal: string;
  large: string;
  png: string;
  art_crop: string;
  border_crop: string;
}

export interface CardFace {
  name: string;
  mana_cost?: string;
  type_line: string;
  oracle_text?: string;
  colors?: Color[];
  image_uris?: ImageUris;
}

export interface ScryfallCard {
  id: string;
  oracle_id: string;
  name: string;
  lang: string;
  released_at: string;
  uri: string;
  scryfall_uri: string;
  layout: string;
  mana_cost?: string;
  cmc: number;
  type_line: string;
  oracle_text?: string;
  colors?: Color[];
  color_identity: Color[];
  keywords: string[];
  legalities: Record<string, Legality>;
  image_uris?: ImageUris;
  card_faces?: CardFace[];
  edhrec_rank?: number;
  penny_rank?: number;
  prices: {
    usd?: string;
    usd_foil?: string;
    eur?: string;
  };
  related_uris: Record<string, string>;
  purchase_uris: Record<string, string>;
  set: string;
  set_name: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'mythic' | 'special' | 'bonus';
  power?: string;
  toughness?: string;
  loyalty?: string;
}

export interface ScryfallList<T> {
  object: 'list';
  total_cards?: number;
  has_more: boolean;
  next_page?: string;
  data: T[];
}

// ── Scryfall Tagger ──────────────────────────────────────────────────────────

export interface ScryfallTag {
  id: string;
  label: string;
  slug: string;
  type: 'functional' | 'flavor' | 'oracle' | 'art';
  description?: string;
}

export interface CardTags {
  cardId: string;
  tags: ScryfallTag[];
}

// ── Commander / Deck ─────────────────────────────────────────────────────────

export type CardCategory =
  | 'commander'
  | 'creature'
  | 'instant'
  | 'sorcery'
  | 'enchantment'
  | 'artifact'
  | 'planeswalker'
  | 'land'
  | 'battle';

export interface DeckCard {
  card: ScryfallCard;
  quantity: number;
  category: CardCategory;
  tags?: string[];
}

export interface Commander {
  card: ScryfallCard;
  colorIdentity: Color[];
  partner?: ScryfallCard;         // partner commander if applicable
  backgroundPartner?: ScryfallCard;
}

export interface Deck {
  id: string;
  name: string;
  description?: string;
  commander: Commander;
  cards: DeckCard[];
  createdAt: string;
  updatedAt: string;
}

// ── Tag Graph / Archetypes ───────────────────────────────────────────────────

export interface Archetype {
  slug: string;
  label: string;
  /** Tags that define the archetype's core mechanic (used for commander matching) */
  mechanicTags: string[];
  /** Tags that define "value" in this archetype's context */
  valueTags: string[];
  /** Fallback oracle-text substring patterns for value detection */
  oraclePatterns?: string[];
}

// ── Recommendations ──────────────────────────────────────────────────────────

export type RecommendationReason =
  | 'synergy'
  | 'value_engine'
  | 'ramp'
  | 'draw'
  | 'removal'
  | 'protection'
  | 'combo'
  | 'staple';

export interface CardRecommendation {
  card: ScryfallCard;
  score: number;           // 0–1
  reasons: RecommendationReason[];
  relatedTags: string[];
}

export interface RecommendationRequest {
  commanderId: string;
  currentCardIds: string[];
  colorIdentity: Color[];
  strategy?: string;       // e.g. "aristocrats", "tokens", "spellslinger"
}
