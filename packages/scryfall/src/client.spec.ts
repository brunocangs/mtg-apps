import { getBulkDataList, getBulkDataObject, fetchAllTaggerData } from './client';
import { SCRYFALL_BASE, TAGGER_GRAPHQL } from './constants';
import type { BulkDataObject } from '@mtg-apps/types';

const mockFetch = jest.fn();
global.fetch = mockFetch;

// ── Helpers ───────────────────────────────────────────────────────────────────

function scryfallOk(body: unknown) {
  return { ok: true, status: 200, json: async () => body };
}

function scryfallError(status: number) {
  return { ok: false, status, statusText: `Error ${status}`, json: async () => ({ details: `HTTP ${status}` }) };
}

function taggerOk(body: unknown) {
  return { ok: true, status: 200, json: async () => body };
}

function taggerError(status: number) {
  return { ok: false, status, statusText: `Tagger ${status}` };
}

function makeBulkDataObject(type: BulkDataObject['type']): BulkDataObject {
  return {
    id: `bulk-${type}`,
    type,
    updated_at: '2024-01-01T00:00:00Z',
    uri: `https://api.scryfall.com/bulk-data/${type}`,
    name: type,
    description: '',
    size: 1_000_000,
    download_uri: `https://data.scryfall.io/${type}.json`,
    content_type: 'application/json',
    content_encoding: 'gzip',
  };
}

function taggerPage(
  nodes: Array<{ oracleId: string; tagId: string; slug: string }>,
  hasNextPage: boolean,
  endCursor: string | null,
) {
  return taggerOk({
    data: {
      taggings: {
        pageInfo: { hasNextPage, endCursor },
        nodes: nodes.map(({ oracleId, tagId, slug }) => ({
          tag: { id: tagId, slug, label: slug, type: 'functional', description: null },
          card: { oracleId, name: 'Test Card' },
        })),
      },
    },
  });
}

// ── getBulkDataList ───────────────────────────────────────────────────────────

describe('getBulkDataList', () => {
  beforeEach(() => mockFetch.mockReset());

  it('returns the data array from the response', async () => {
    const items = [makeBulkDataObject('oracle_cards'), makeBulkDataObject('default_cards')];
    mockFetch.mockResolvedValueOnce(scryfallOk({ data: items }));

    const result = await getBulkDataList();

    expect(result).toEqual(items);
    expect(mockFetch).toHaveBeenCalledWith(
      `${SCRYFALL_BASE}/bulk-data`,
      expect.objectContaining({ headers: expect.objectContaining({ Accept: 'application/json' }) }),
    );
  });

  it('throws when Scryfall returns a non-ok status', async () => {
    mockFetch.mockResolvedValueOnce(scryfallError(503));
    await expect(getBulkDataList()).rejects.toThrow('503');
  });
});

// ── getBulkDataObject ─────────────────────────────────────────────────────────

describe('getBulkDataObject', () => {
  beforeEach(() => mockFetch.mockReset());

  it('returns the matching bulk data entry', async () => {
    const oracle = makeBulkDataObject('oracle_cards');
    const all = makeBulkDataObject('all_cards');
    mockFetch.mockResolvedValueOnce(scryfallOk({ data: [oracle, all] }));

    const result = await getBulkDataObject('oracle_cards');
    expect(result).toEqual(oracle);
  });

  it('throws when the requested type is not in the list', async () => {
    mockFetch.mockResolvedValueOnce(scryfallOk({ data: [makeBulkDataObject('default_cards')] }));
    await expect(getBulkDataObject('oracle_cards')).rejects.toThrow('"oracle_cards" not found');
  });
});

// ── fetchAllTaggerData ────────────────────────────────────────────────────────

describe('fetchAllTaggerData', () => {
  beforeEach(() => mockFetch.mockReset());

  it('returns a map of oracleId → tags for a single page', async () => {
    mockFetch.mockResolvedValueOnce(
      taggerPage([{ oracleId: 'c1', tagId: 't1', slug: 'draw' }], false, null),
    );

    const result = await fetchAllTaggerData();

    expect(result['c1']).toHaveLength(1);
    expect(result['c1'][0]).toMatchObject({ id: 't1', slug: 'draw' });
  });

  it('paginates: sends cursor from first page on second request', async () => {
    mockFetch
      .mockResolvedValueOnce(taggerPage([{ oracleId: 'c1', tagId: 't1', slug: 'draw' }], true, 'cursor-abc'))
      .mockResolvedValueOnce(taggerPage([{ oracleId: 'c2', tagId: 't2', slug: 'ramp' }], false, null));

    const result = await fetchAllTaggerData();

    expect(Object.keys(result)).toEqual(expect.arrayContaining(['c1', 'c2']));

    const secondCall = mockFetch.mock.calls[1];
    const body = JSON.parse(secondCall[1].body as string);
    expect(body.variables.after).toBe('cursor-abc');
  });

  it('deduplicates the same tag id appearing on multiple pages for the same card', async () => {
    const duplicate = { oracleId: 'c1', tagId: 't1', slug: 'draw' };
    mockFetch
      .mockResolvedValueOnce(taggerPage([duplicate], true, 'cursor-xyz'))
      .mockResolvedValueOnce(taggerPage([duplicate], false, null));

    const result = await fetchAllTaggerData();

    expect(result['c1']).toHaveLength(1);
  });

  it('calls the progress callback with a running total', async () => {
    mockFetch
      .mockResolvedValueOnce(
        taggerPage(
          [{ oracleId: 'c1', tagId: 't1', slug: 'draw' }, { oracleId: 'c2', tagId: 't2', slug: 'ramp' }],
          true,
          'cur',
        ),
      )
      .mockResolvedValueOnce(
        taggerPage([{ oracleId: 'c3', tagId: 't3', slug: 'removal' }], false, null),
      );

    const totals: number[] = [];
    await fetchAllTaggerData((n) => totals.push(n));

    expect(totals).toEqual([2, 3]);
  });

  it('throws when the tagger responds with a non-ok status', async () => {
    mockFetch.mockResolvedValueOnce(taggerError(429));
    await expect(fetchAllTaggerData()).rejects.toThrow('429');
  });

  it('throws when the tagger response has an unexpected shape', async () => {
    mockFetch.mockResolvedValueOnce(taggerOk({ data: {} }));
    await expect(fetchAllTaggerData()).rejects.toThrow('Unexpected tagger response shape');
  });
});
