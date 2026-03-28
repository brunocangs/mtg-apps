import { Test, TestingModule } from '@nestjs/testing';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { TagGraphService, TAG_GRAPH_DATA_DIR } from './tag-graph.service';
import { ARCHETYPES } from './archetypes';
import type { ScryfallCard, ScryfallTag } from '@mtg-apps/types';

// ── Fixtures ──────────────────────────────────────────────────────────────────

function makeCard(overrides: Partial<ScryfallCard> & { oracle_id: string; name: string }): Partial<ScryfallCard> {
  return {
    id: overrides.oracle_id,
    type_line: 'Creature',
    oracle_text: '',
    color_identity: [],
    edhrec_rank: 5000,
    ...overrides,
  };
}

function makeTag(slug: string, type: ScryfallTag['type'] = 'functional'): ScryfallTag {
  return { id: `tag-${slug}`, slug, label: slug, type };
}

// ── Fixture data ──────────────────────────────────────────────────────────────

const ORACLE_CARDS = [
  makeCard({ oracle_id: 'commander-1', name: 'Teysa Karlov', type_line: 'Legendary Creature — Human Advisor', oracle_text: 'If a creature dying causes a triggered ability of a creature you control to trigger, that ability triggers an additional time.', edhrec_rank: 200 }),
  makeCard({ oracle_id: 'card-draw-sac',  name: 'Midnight Reaper',  type_line: 'Creature',  oracle_text: 'Whenever a nontoken creature you control dies, you lose 1 life and draw a card.', edhrec_rank: 800 }),
  makeCard({ oracle_id: 'card-ramp-only', name: 'Cultivate',        type_line: 'Sorcery',   oracle_text: 'Search your library for up to two basic land cards.', edhrec_rank: 300 }),
  makeCard({ oracle_id: 'card-no-tags',   name: 'Vanilla 3/3',      type_line: 'Creature',  oracle_text: '', edhrec_rank: 9000 }),
  makeCard({ oracle_id: 'card-overlap-2', name: 'Zulaport Cutthroat', type_line: 'Creature', oracle_text: 'Whenever Zulaport Cutthroat or another creature you control dies, each opponent loses 1 life and you gain 1 life.', edhrec_rank: 1000 }),
];

// card_tags.json shape: Record<oracleId, ScryfallTag[]>
const CARD_TAGS: Record<string, ScryfallTag[]> = {
  'commander-1':   [makeTag('sacrifice'), makeTag('dies-trigger'), makeTag('death')],
  'card-draw-sac': [makeTag('sacrifice'), makeTag('dies-trigger'), makeTag('draw')],
  'card-ramp-only':[makeTag('ramp'), makeTag('land-fetch')],
  'card-overlap-2':[makeTag('sacrifice'), makeTag('dies-trigger'), makeTag('drain')],
};

// ── Helpers ───────────────────────────────────────────────────────────────────

let tmpDir: string;
let service: TagGraphService;

async function buildService(tags = CARD_TAGS, cards = ORACLE_CARDS): Promise<TagGraphService> {
  fs.writeFileSync(path.join(tmpDir, 'oracle_cards.json'), JSON.stringify(cards));
  fs.writeFileSync(path.join(tmpDir, 'card_tags.json'), JSON.stringify(tags));

  const module: TestingModule = await Test.createTestingModule({
    providers: [
      { provide: TAG_GRAPH_DATA_DIR, useValue: tmpDir },
      TagGraphService,
    ],
  }).compile();

  const svc = module.get(TagGraphService);
  await svc.onModuleInit();
  return svc;
}

// ── Setup / teardown ──────────────────────────────────────────────────────────

beforeAll(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tag-graph-test-'));
});

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

beforeEach(async () => {
  service = await buildService();
});

// ── isReady / index build ──────────────────────────────────────────────────────

describe('onModuleInit()', () => {
  it('is ready after loading valid fixture files', () => {
    expect(service.isReady()).toBe(true);
  });

  it('is not ready when data files are missing', async () => {
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tag-graph-empty-'));
    try {
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          { provide: TAG_GRAPH_DATA_DIR, useValue: emptyDir },
          TagGraphService,
        ],
      }).compile();
      const svc = module.get(TagGraphService);
      await svc.onModuleInit();
      expect(svc.isReady()).toBe(false);
    } finally {
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  });

  it('is not ready when only oracle_cards.json is present', async () => {
    const partialDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tag-graph-partial-'));
    try {
      fs.writeFileSync(path.join(partialDir, 'oracle_cards.json'), JSON.stringify(ORACLE_CARDS));

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          { provide: TAG_GRAPH_DATA_DIR, useValue: partialDir },
          TagGraphService,
        ],
      }).compile();
      const svc = module.get(TagGraphService);
      await svc.onModuleInit();
      expect(svc.isReady()).toBe(false);
    } finally {
      fs.rmSync(partialDir, { recursive: true, force: true });
    }
  });

  it('rebuildIndex() refreshes the index and stays ready', async () => {
    expect(service.isReady()).toBe(true);
    await service.rebuildIndex();
    expect(service.isReady()).toBe(true);
  });
});

// ── getTagProfile ─────────────────────────────────────────────────────────────

describe('getTagProfile()', () => {
  it('returns tag slugs for a known oracle_id', async () => {
    const tags = await service.getTagProfile('commander-1');
    expect(tags).toEqual(expect.arrayContaining(['sacrifice', 'dies-trigger', 'death']));
    expect(tags).toHaveLength(3);
  });

  it('returns empty array for an unknown oracle_id', async () => {
    expect(await service.getTagProfile('nonexistent-card')).toEqual([]);
  });

  it('returns empty array when service is not ready', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        { provide: TAG_GRAPH_DATA_DIR, useValue: '/nonexistent/path' },
        TagGraphService,
      ],
    }).compile();
    const notReady = module.get(TagGraphService);
    await notReady.onModuleInit();
    expect(await notReady.getTagProfile('commander-1')).toEqual([]);
  });
});

// ── detectArchetypes ──────────────────────────────────────────────────────────

describe('detectArchetypes()', () => {
  it('detects aristocrats when sacrifice + dies-trigger tags are present', () => {
    const matches = service.detectArchetypes(['sacrifice', 'dies-trigger', 'death']);
    expect(matches[0].archetype.slug).toBe('aristocrats');
    expect(matches[0].score).toBe(3);
  });

  it('returns matches sorted by score descending', () => {
    const matches = service.detectArchetypes(['sacrifice', 'dies-trigger', 'graveyard', 'self-mill', 'reanimate']);
    const scores = matches.map((m) => m.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('returns empty array when no tags match any archetype', () => {
    expect(service.detectArchetypes(['totally-unknown-tag'])).toEqual([]);
  });

  it('filters out archetypes with zero overlap', () => {
    const matches = service.detectArchetypes(['prowess', 'magecraft']);
    expect(matches.every((m) => m.score > 0)).toBe(true);
  });

  it('each seed archetype can be detected by its own mechanic tags', () => {
    for (const arch of ARCHETYPES) {
      const matches = service.detectArchetypes(arch.mechanicTags);
      expect(matches.find((m) => m.archetype.slug === arch.slug)).toBeDefined();
    }
  });
});

// ── scoreCards ────────────────────────────────────────────────────────────────

describe('scoreCards()', () => {
  const aristocrats = ARCHETYPES.find((a) => a.slug === 'aristocrats')!;

  it('returns empty map when service is not ready', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        { provide: TAG_GRAPH_DATA_DIR, useValue: '/nonexistent/path' },
        TagGraphService,
      ],
    }).compile();
    const notReady = module.get(TagGraphService);
    await notReady.onModuleInit();
    const result = await notReady.scoreCards('commander-1', ['card-draw-sac'], [aristocrats]);
    expect(result.size).toBe(0);
  });

  it('returns empty map for empty candidate list', async () => {
    const result = await service.scoreCards('commander-1', [], [aristocrats]);
    expect(result.size).toBe(0);
  });

  it('marks a card as value engine when it has archetype value tags', async () => {
    // card-draw-sac has: sacrifice, dies-trigger (mechanic) + draw (value for aristocrats)
    const result = await service.scoreCards('commander-1', ['card-draw-sac'], [aristocrats]);
    const score = result.get('card-draw-sac');
    expect(score).toBeDefined();
    expect(score!.isValueEngine).toBe(true);
    expect(score!.mechanicOverlap).toBeGreaterThan(0);
  });

  it('does not mark a pure ramp card as a value engine for aristocrats archetype', async () => {
    // card-ramp-only has ramp/land-fetch — not in aristocrats.valueTags
    const result = await service.scoreCards('commander-1', ['card-ramp-only'], [aristocrats]);
    // ramp card shares no mechanic tags with the aristocrats commander
    // so it won't appear in mechanic_overlap and result should be empty
    expect(result.has('card-ramp-only')).toBe(false);
  });

  it('counts mechanic overlap correctly for multi-tag match', async () => {
    // card-overlap-2 shares 'sacrifice' and 'dies-trigger' with commander-1
    const result = await service.scoreCards('commander-1', ['card-overlap-2'], [aristocrats]);
    const score = result.get('card-overlap-2');
    expect(score).toBeDefined();
    expect(score!.mechanicOverlap).toBe(2);
  });

  it('handles batch scoring of multiple candidates in a single call', async () => {
    const candidates = ['card-draw-sac', 'card-overlap-2', 'card-no-tags'];
    const result = await service.scoreCards('commander-1', candidates, [aristocrats]);
    // card-no-tags has no tags → no mechanic overlap → not in result
    expect(result.has('card-draw-sac')).toBe(true);
    expect(result.has('card-overlap-2')).toBe(true);
    expect(result.has('card-no-tags')).toBe(false);
  });
});

// ── findValueEngines ──────────────────────────────────────────────────────────

describe('findValueEngines()', () => {
  const aristocrats = ARCHETYPES.find((a) => a.slug === 'aristocrats')!;

  it('returns empty array when no archetypes provided', async () => {
    const result = await service.findValueEngines('commander-1', []);
    expect(result).toEqual([]);
  });

  it('excludes the commander itself from results', async () => {
    const result = await service.findValueEngines('commander-1', [aristocrats]);
    expect(result.find((r) => r.oracleId === 'commander-1')).toBeUndefined();
  });

  it('returns cards with mechanic overlap AND value tags', async () => {
    const result = await service.findValueEngines('commander-1', [aristocrats]);
    // card-draw-sac: sacrifice+dies-trigger (overlap) + draw (value for aristocrats)
    // card-overlap-2: sacrifice+dies-trigger (overlap) + drain (value for aristocrats)
    const ids = result.map((r) => r.oracleId);
    expect(ids).toContain('card-draw-sac');
    expect(ids).toContain('card-overlap-2');
  });

  it('does not return cards with no mechanic overlap', async () => {
    const result = await service.findValueEngines('commander-1', [aristocrats]);
    expect(result.find((r) => r.oracleId === 'card-ramp-only')).toBeUndefined();
  });

  it('respects the limit parameter', async () => {
    const result = await service.findValueEngines('commander-1', [aristocrats], 1);
    expect(result.length).toBeLessThanOrEqual(1);
  });

  it('includes archetype slugs in each result', async () => {
    const result = await service.findValueEngines('commander-1', [aristocrats]);
    for (const r of result) {
      expect(r.matchedArchetypes).toContain('aristocrats');
    }
  });

  it('orders results by mechanic overlap descending', async () => {
    const result = await service.findValueEngines('commander-1', [aristocrats]);
    const overlaps = result.map((r) => r.mechanicOverlap);
    expect(overlaps).toEqual([...overlaps].sort((a, b) => b - a));
  });
});

// ── getCooccurring ────────────────────────────────────────────────────────────

describe('getCooccurring()', () => {
  it('returns empty array when service is not ready', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        { provide: TAG_GRAPH_DATA_DIR, useValue: '/nonexistent/path' },
        TagGraphService,
      ],
    }).compile();
    const notReady = module.get(TagGraphService);
    await notReady.onModuleInit();
    expect(await notReady.getCooccurring('sacrifice')).toEqual([]);
  });

  it('returns tag pairs co-occurring with the given tag', async () => {
    // 'sacrifice' and 'dies-trigger' both appear on commander-1, card-draw-sac, card-overlap-2
    const pairs = await service.getCooccurring('sacrifice', 0);
    const slugs = pairs.map((p) => p.tagSlug);
    expect(slugs).toContain('dies-trigger');
  });

  it('filters by minPmi threshold', async () => {
    const allPairs = await service.getCooccurring('sacrifice', 0);
    const filteredPairs = await service.getCooccurring('sacrifice', 999);
    expect(filteredPairs.length).toBeLessThanOrEqual(allPairs.length);
    expect(filteredPairs.every((p) => p.pmi >= 999)).toBe(true);
  });

  it('all returned pairs have pmi and lift as numbers', async () => {
    const pairs = await service.getCooccurring('sacrifice', 0);
    for (const p of pairs) {
      expect(typeof p.pmi).toBe('number');
      expect(typeof p.lift).toBe('number');
      expect(typeof p.count).toBe('number');
    }
  });
});
