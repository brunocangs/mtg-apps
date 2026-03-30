import type {
  ScryfallCard,
  ScryfallList,
  CardTags,
  ScryfallTag,
  BulkDataObject,
  BulkDataType,
} from '@mtg-apps/types';
import { SCRYFALL_BASE, TAGGER_GRAPHQL, RATE_LIMIT_MS } from './constants';

const MAX_RETRIES = 2;
const DEFAULT_RETRY_DELAY_MS = 1000;

async function fetchScryfall<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${SCRYFALL_BASE}${path}`;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const res = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...init?.headers,
      },
    });

    if (res.status === 429 && attempt < MAX_RETRIES) {
      const retryAfter = res.headers.get('Retry-After');
      const delayMs = retryAfter
        ? parseInt(retryAfter, 10) * 1000
        : DEFAULT_RETRY_DELAY_MS;
      await sleep(delayMs);
      continue;
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({ details: res.statusText })) as { details?: string };
      throw new Error(`Scryfall ${res.status}: ${err.details ?? res.statusText}`);
    }

    return res.json() as Promise<T>;
  }

  // Unreachable, but TypeScript needs a return
  throw new Error(`Scryfall: max retries exhausted for ${path}`);
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

// ── Cards ────────────────────────────────────────────────────────────────────

export async function searchCards(
  query: string,
  page = 1,
): Promise<ScryfallList<ScryfallCard>> {
  const params = new URLSearchParams({ q: query, page: String(page) });
  return fetchScryfall<ScryfallList<ScryfallCard>>(`/cards/search?${params}`);
}

export async function getCard(id: string): Promise<ScryfallCard> {
  return fetchScryfall<ScryfallCard>(`/cards/${id}`);
}

export async function getCardByName(
  exact: string,
): Promise<ScryfallCard> {
  const params = new URLSearchParams({ exact });
  return fetchScryfall<ScryfallCard>(`/cards/named?${params}`);
}

export async function autocompleteCards(q: string): Promise<string[]> {
  const params = new URLSearchParams({ q });
  const res = await fetchScryfall<{ data: string[] }>(
    `/cards/autocomplete?${params}`,
  );
  return res.data;
}

/** Fetch all pages of a search query */
export async function searchAllCards(
  query: string,
): Promise<ScryfallCard[]> {
  const cards: ScryfallCard[] = [];
  let page = 1;
  let hasMore = true;

  while (hasMore) {
    const result = await searchCards(query, page);
    cards.push(...result.data);
    hasMore = result.has_more;
    page++;
    if (hasMore) await sleep(RATE_LIMIT_MS);
  }

  return cards;
}

/** Search for legal commanders (legendary creatures + planeswalkers that can be commanders) */
export async function searchCommanders(q = ''): Promise<ScryfallList<ScryfallCard>> {
  const baseQuery = `is:commander legal:commander ${q}`.trim();
  return searchCards(baseQuery);
}

/** Return up to 20 commander names matching q, sorted by EDHREC popularity */
export async function autocompleteCommanders(q: string): Promise<string[]> {
  const result = await searchCards(`is:commander ${q} order:edhrec`, 1);
  return result.data.slice(0, 20).map((c) => c.name);
}

// ── Bulk Data ────────────────────────────────────────────────────────────────

export async function getBulkDataList(): Promise<BulkDataObject[]> {
  const res = await fetchScryfall<{ data: BulkDataObject[] }>('/bulk-data');
  return res.data;
}

export async function getBulkDataObject(
  type: BulkDataType,
): Promise<BulkDataObject> {
  const list = await getBulkDataList();
  const obj = list.find((b) => b.type === type);
  if (!obj) throw new Error(`Bulk data type "${type}" not found`);
  return obj;
}

// ── Tagger ───────────────────────────────────────────────────────────────────

const CARD_TAGS_QUERY = `
  query CardTags($illustrationId: ID!) {
    card: cardByIllustrationId(illustrationId: $illustrationId) {
      taggings {
        tag {
          id
          label
          slug
          type
          description
        }
      }
    }
  }
`;

export async function getCardTags(
  illustrationId: string,
): Promise<ScryfallTag[]> {
  const res = await fetch(TAGGER_GRAPHQL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: CARD_TAGS_QUERY,
      variables: { illustrationId },
    }),
  });
  if (!res.ok) return [];
  const json = await res.json() as { data?: { card?: { taggings?: { tag: ScryfallTag }[] } } };
  const taggings = json?.data?.card?.taggings ?? [];
  return taggings.map((t: { tag: ScryfallTag }) => t.tag);
}

// ── Tagger bulk ───────────────────────────────────────────────────────────────

/**
 * A single tagging record from the bulk tagger GraphQL response.
 * Each represents one tag applied to one card.
 */
export interface TaggerBulkNode {
  tag: ScryfallTag;
  card: { oracleId: string; name: string };
}

const BULK_TAGGINGS_QUERY = `
  query BulkTaggings($after: String) {
    taggings(first: 250, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        tag {
          id
          slug
          label
          type
          description
        }
        card {
          oracleId
          name
        }
      }
    }
  }
`;

async function fetchTaggerPage(
  after: string | null,
): Promise<{ nodes: TaggerBulkNode[]; hasNextPage: boolean; endCursor: string | null }> {
  const res = await fetch(TAGGER_GRAPHQL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: BULK_TAGGINGS_QUERY,
      variables: { after },
    }),
  });

  if (!res.ok) throw new Error(`Tagger ${res.status}: ${res.statusText}`);

  type TaggerPage = { data?: { taggings?: { nodes: TaggerBulkNode[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } } } };
  const json = await res.json() as TaggerPage;
  const taggings = json?.data?.taggings;
  if (!taggings) throw new Error('Unexpected tagger response shape');

  return {
    nodes: taggings.nodes ?? [],
    hasNextPage: taggings.pageInfo?.hasNextPage ?? false,
    endCursor: taggings.pageInfo?.endCursor ?? null,
  };
}

/**
 * Fetch all taggings from Scryfall Tagger.
 * Returns a map of oracleId → ScryfallTag[].
 * Paginates automatically; respects RATE_LIMIT_MS between pages.
 */
export async function fetchAllTaggerData(
  onProgress?: (fetched: number) => void,
): Promise<Record<string, ScryfallTag[]>> {
  const result: Record<string, ScryfallTag[]> = {};
  let after: string | null = null;
  let total = 0;

  do {
    const page = await fetchTaggerPage(after);

    for (const node of page.nodes) {
      const { oracleId } = node.card;
      if (!result[oracleId]) result[oracleId] = [];
      // Deduplicate by tag id
      if (!result[oracleId].some((t) => t.id === node.tag.id)) {
        result[oracleId].push(node.tag);
      }
    }

    total += page.nodes.length;
    onProgress?.(total);
    after = page.endCursor;

    if (page.hasNextPage) await sleep(RATE_LIMIT_MS);
  } while (after);

  return result;
}
