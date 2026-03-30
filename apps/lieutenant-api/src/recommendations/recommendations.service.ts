import { Injectable, Logger } from '@nestjs/common';
import { CommandersService } from '../commanders/commanders.service';
import { TagGraphService } from '../tag-graph/tag-graph.service';
import { searchCards } from '@mtg-apps/scryfall';
import type {
  CardRecommendation,
  RecommendationRequest,
  RecommendationReason,
  ScryfallCard,
} from '@mtg-apps/types';

@Injectable()
export class RecommendationsService {
  private readonly logger = new Logger(RecommendationsService.name);

  constructor(
    private readonly commandersService: CommandersService,
    private readonly tagGraphService: TagGraphService,
  ) {}

  async getRecommendations(
    req: RecommendationRequest,
  ): Promise<CardRecommendation[]> {
    const commander = await this.commandersService.getById(req.commanderId);
    const colorQuery = this.commandersService.buildColorIdentityQuery(
      req.colorIdentity,
    );

    const strategyQuery = req.strategy ? ` ${req.strategy}` : '';
    const query = `${colorQuery}${strategyQuery} -banned:commander`;

    this.logger.log(`Fetching candidates: ${query}`);
    const result = await searchCards(query, 1);
    const candidates = result.data;

    const currentSet = new Set(req.currentCardIds);
    const filtered = candidates
      .filter((c) => !currentSet.has(c.id) && c.id !== req.commanderId)
      .slice(0, 60);

    const commanderTags = await this.tagGraphService.getTagProfile(commander.oracle_id);
    const archetypes = this.tagGraphService.detectArchetypes(commanderTags);

    // Batch-score all candidates against the commander via offline tag graph
    const tagScores = await this.tagGraphService.scoreCards(
      commander.oracle_id,
      filtered.map((c) => c.oracle_id),
      archetypes.map((m) => m.archetype),
    );

    const recommendations = filtered.map((card) =>
      this.scoreCard(card, commanderTags, req, tagScores.get(card.oracle_id)),
    );

    return recommendations
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 30);
  }

  private scoreCard(
    card: ScryfallCard,
    commanderTagSlugs: string[],
    req: RecommendationRequest,
    tagScore: { mechanicOverlap: number; isValueEngine: boolean } | undefined,
  ): CardRecommendation {
    const reasons: RecommendationReason[] = [];
    const relatedTags: string[] = [];
    let score = 0;

    // EDHREC rank signal (lower = more popular in EDH)
    if (card.edhrec_rank !== undefined) {
      score += Math.max(0, 1 - card.edhrec_rank / 20000) * 0.4;
    }

    // Archetype-aware tag synergy (replaces live per-card API calls)
    if (tagScore) {
      if (tagScore.mechanicOverlap > 0) {
        reasons.push('synergy');
        score += Math.min(0.3, tagScore.mechanicOverlap * 0.1);
      }
      if (tagScore.isValueEngine) {
        reasons.push('value_engine');
        score += 0.2;
      }
    }

    // Oracle text signals (commander strategy keyword)
    const oracleText = (card.oracle_text ?? '').toLowerCase();
    if (req.strategy) {
      const strategy = req.strategy.toLowerCase();
      if (oracleText.includes(strategy) || card.type_line.toLowerCase().includes(strategy)) {
        score += 0.15;
      }
    }

    // Explicit reason tagging from oracle text keywords
    if (oracleText.includes('draw')) { reasons.push('draw'); score += 0.05; }
    if (oracleText.includes('ramp') || oracleText.includes('mana rock')) { reasons.push('ramp'); score += 0.05; }
    if (oracleText.includes('hexproof') || oracleText.includes('indestructible')) { reasons.push('protection'); }
    if (oracleText.includes('destroy') || oracleText.includes('exile')) { reasons.push('removal'); }

    return {
      card,
      score: Math.min(1, score),
      reasons: [...new Set(reasons)],
      relatedTags: [...new Set(relatedTags)].slice(0, 5),
    };
  }
}
