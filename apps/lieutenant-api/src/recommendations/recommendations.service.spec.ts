import { Test, TestingModule } from '@nestjs/testing';
import { RecommendationsService } from './recommendations.service';
import { CommandersService } from '../commanders/commanders.service';
import { TagGraphService } from '../tag-graph/tag-graph.service';
import { searchAllCards } from '@mtg-apps/scryfall';
import type { ScryfallCard, Color } from '@mtg-apps/types';
import type { ArchetypeMatch, CardTagScore } from '../tag-graph/tag-graph.service';
import { ARCHETYPES } from '../tag-graph/archetypes';

// ── Module mocks ──────────────────────────────────────────────────────────────

jest.mock('@mtg-apps/scryfall', () => ({
  searchAllCards: jest.fn(),
}));

const mockSearchAllCards = searchAllCards as jest.MockedFunction<typeof searchAllCards>;

// ── Fixtures ──────────────────────────────────────────────────────────────────

function makeCard(overrides: Partial<ScryfallCard> & { id: string; oracle_id: string; name: string }): ScryfallCard {
  return {
    lang: 'en',
    released_at: '2020-01-01',
    uri: '',
    scryfall_uri: '',
    layout: 'normal',
    cmc: 3,
    type_line: 'Creature',
    oracle_text: '',
    color_identity: [],
    keywords: [],
    legalities: { commander: 'legal' },
    prices: {},
    related_uris: {},
    purchase_uris: {},
    set: 'tst',
    set_name: 'Test Set',
    rarity: 'rare',
    edhrec_rank: 5000,
    ...overrides,
  } as ScryfallCard;
}

const COMMANDER = makeCard({
  id: 'cmd-id',
  oracle_id: 'cmd-oracle',
  name: 'Test Commander',
  type_line: 'Legendary Creature',
  oracle_text: 'sacrifice',
  edhrec_rank: 200,
});

const CANDIDATE_VALUE_ENGINE = makeCard({
  id: 'card-a-id',
  oracle_id: 'card-a-oracle',
  name: 'Value Engine Card',
  oracle_text: 'draw a card',
  edhrec_rank: 1000,
});

const CANDIDATE_SYNERGY_ONLY = makeCard({
  id: 'card-b-id',
  oracle_id: 'card-b-oracle',
  name: 'Synergy Only Card',
  oracle_text: '',
  edhrec_rank: 3000,
});

const CANDIDATE_NO_TAGS = makeCard({
  id: 'card-c-id',
  oracle_id: 'card-c-oracle',
  name: 'Vanilla Card',
  oracle_text: '',
  edhrec_rank: 9999,
});

const CANDIDATE_PROTECTION = makeCard({
  id: 'card-d-id',
  oracle_id: 'card-d-oracle',
  name: 'Protection Card',
  oracle_text: 'hexproof',
  edhrec_rank: 2000,
});

const CANDIDATE_REMOVAL = makeCard({
  id: 'card-e-id',
  oracle_id: 'card-e-oracle',
  name: 'Removal Card',
  oracle_text: 'destroy target creature',
  edhrec_rank: 2000,
});

const ALL_CANDIDATES = [
  CANDIDATE_VALUE_ENGINE,
  CANDIDATE_SYNERGY_ONLY,
  CANDIDATE_NO_TAGS,
  CANDIDATE_PROTECTION,
  CANDIDATE_REMOVAL,
];

const aristocrats = ARCHETYPES.find((a) => a.slug === 'aristocrats')!;

// ── Setup ─────────────────────────────────────────────────────────────────────

describe('RecommendationsService', () => {
  let service: RecommendationsService;
  let commandersService: jest.Mocked<CommandersService>;
  let tagGraphService: jest.Mocked<TagGraphService>;

  beforeEach(async () => {
    jest.clearAllMocks();

    mockSearchAllCards.mockResolvedValue(ALL_CANDIDATES);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecommendationsService,
        {
          provide: CommandersService,
          useValue: {
            getById: jest.fn().mockResolvedValue(COMMANDER),
            buildColorIdentityQuery: jest.fn().mockReturnValue('id<=WB'),
            isColorLegal: jest.fn().mockReturnValue(true),
            isFormatLegal: jest.fn().mockReturnValue(true),
          },
        },
        {
          provide: TagGraphService,
          useValue: {
            getTagProfile: jest.fn().mockResolvedValue(['sacrifice', 'dies-trigger']),
            detectArchetypes: jest.fn().mockReturnValue([{ archetype: aristocrats, score: 2 }] satisfies ArchetypeMatch[]),
            scoreCards: jest.fn().mockResolvedValue(new Map<string, CardTagScore>([
              ['card-a-oracle', { oracleId: 'card-a-oracle', mechanicOverlap: 1, isValueEngine: true }],
              ['card-b-oracle', { oracleId: 'card-b-oracle', mechanicOverlap: 1, isValueEngine: false }],
            ])),
          },
        },
      ],
    }).compile();

    service = module.get(RecommendationsService);
    commandersService = module.get(CommandersService) as jest.Mocked<CommandersService>;
    tagGraphService = module.get(TagGraphService) as jest.Mocked<TagGraphService>;
  });

  // ── Core flow ──────────────────────────────────────────────────────────────

  describe('getRecommendations()', () => {
    const req = {
      commanderId: 'cmd-id',
      currentCardIds: [] as string[],
      colorIdentity: ['W', 'B'] as Color[],
    };

    it('returns recommendations sorted by score descending', async () => {
      const results = await service.getRecommendations({ ...req });
      const scores = results.map((r) => r.score);
      expect(scores).toEqual([...scores].sort((a, b) => b - a));
    });

    it('uses offline tag graph instead of live Tagger API', async () => {
      await service.getRecommendations({ ...req });
      expect(tagGraphService.getTagProfile).toHaveBeenCalledWith(COMMANDER.oracle_id);
      expect(tagGraphService.scoreCards).toHaveBeenCalledTimes(1);
    });

    it('value engine cards score higher than synergy-only cards', async () => {
      const results = await service.getRecommendations({ ...req });
      const engineResult = results.find((r) => r.card.oracle_id === 'card-a-oracle');
      const synergyResult = results.find((r) => r.card.oracle_id === 'card-b-oracle');
      expect(engineResult).toBeDefined();
      expect(synergyResult).toBeDefined();
      expect(engineResult!.score).toBeGreaterThan(synergyResult!.score);
    });

    it('includes value_engine reason for value engine cards', async () => {
      const results = await service.getRecommendations({ ...req });
      const engineResult = results.find((r) => r.card.oracle_id === 'card-a-oracle');
      expect(engineResult!.reasons).toContain('value_engine');
    });

    it('includes synergy reason for mechanic overlap cards', async () => {
      const results = await service.getRecommendations({ ...req });
      const synergyResult = results.find((r) => r.card.oracle_id === 'card-b-oracle');
      expect(synergyResult!.reasons).toContain('synergy');
    });

    it('excludes cards already in the deck', async () => {
      const results = await service.getRecommendations({
        ...req,
        currentCardIds: ['card-a-id'],
      });
      expect(results.find((r) => r.card.id === 'card-a-id')).toBeUndefined();
    });

    it('excludes the commander card from results', async () => {
      mockSearchAllCards.mockResolvedValue([...ALL_CANDIDATES, COMMANDER]);
      const results = await service.getRecommendations({ ...req });
      expect(results.find((r) => r.card.id === COMMANDER.id)).toBeUndefined();
    });

    it('returns at most 30 recommendations', async () => {
      const manyCandidates = Array.from({ length: 80 }, (_, i) =>
        makeCard({ id: `id-${i}`, oracle_id: `oracle-${i}`, name: `Card ${i}`, edhrec_rank: i * 10 }),
      );
      mockSearchAllCards.mockResolvedValue(manyCandidates);
      tagGraphService.scoreCards.mockResolvedValue(
        new Map(manyCandidates.map((c) => [c.oracle_id, { oracleId: c.oracle_id, mechanicOverlap: 1, isValueEngine: true }])),
      );
      const results = await service.getRecommendations({ ...req });
      expect(results.length).toBeLessThanOrEqual(30);
    });

    it('returns empty array when Scryfall search fails', async () => {
      mockSearchAllCards.mockRejectedValue(new Error('Network error'));
      const results = await service.getRecommendations({ ...req });
      expect(results).toEqual([]);
    });

    it('adds draw reason when oracle text contains "draw"', async () => {
      const results = await service.getRecommendations({ ...req });
      const drawCard = results.find((r) => r.card.oracle_id === 'card-a-oracle');
      expect(drawCard!.reasons).toContain('draw');
    });

    it('adds protection reason for hexproof/indestructible oracle text', async () => {
      const results = await service.getRecommendations({ ...req });
      const protCard = results.find((r) => r.card.oracle_id === 'card-d-oracle');
      expect(protCard?.reasons).toContain('protection');
    });

    it('adds removal reason for destroy/exile oracle text', async () => {
      const results = await service.getRecommendations({ ...req });
      const remCard = results.find((r) => r.card.oracle_id === 'card-e-oracle');
      expect(remCard?.reasons).toContain('removal');
    });

    it('applies strategy keyword bonus when strategy is provided', async () => {
      const withStrategy = await service.getRecommendations({ ...req, strategy: 'sacrifice' });
      const withoutStrategy = await service.getRecommendations({ ...req });

      // COMMANDER.oracle_text contains 'sacrifice'; candidates with that text should score higher
      const cmdCard = makeCard({ id: 'strat-id', oracle_id: 'strat-oracle', name: 'Strategy Card', oracle_text: 'sacrifice a creature', edhrec_rank: 5000 });
      mockSearchAllCards.mockResolvedValue([cmdCard]);
      tagGraphService.scoreCards.mockResolvedValue(new Map([
        ['strat-oracle', { oracleId: 'strat-oracle', mechanicOverlap: 0, isValueEngine: false }],
      ]));

      const stratResults = await service.getRecommendations({ ...req, strategy: 'sacrifice' });
      const noStratResults = await service.getRecommendations({ ...req });

      const stratScore = stratResults.find((r) => r.card.oracle_id === 'strat-oracle')?.score ?? 0;
      const noStratScore = noStratResults.find((r) => r.card.oracle_id === 'strat-oracle')?.score ?? 0;
      expect(stratScore).toBeGreaterThan(noStratScore);
    });

    it('all returned scores are clamped to [0, 1]', async () => {
      const results = await service.getRecommendations({ ...req });
      for (const r of results) {
        expect(r.score).toBeGreaterThanOrEqual(0);
        expect(r.score).toBeLessThanOrEqual(1);
      }
    });

    it('detects archetypes from commander tag profile', async () => {
      await service.getRecommendations({ ...req });
      expect(tagGraphService.detectArchetypes).toHaveBeenCalledWith(['sacrifice', 'dies-trigger']);
    });
  });
});
