import { Injectable, Logger, OnModuleInit, Inject, Optional } from '@nestjs/common';
import { DuckDBInstance, DuckDBConnection, listValue } from '@duckdb/node-api';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import type { Archetype, ScryfallTag } from '@mtg-apps/types';
import { ARCHETYPES } from './archetypes';

export const TAG_GRAPH_DATA_DIR = 'TAG_GRAPH_DATA_DIR';

export interface ArchetypeMatch {
  archetype: Archetype;
  score: number;
}

export interface ValueEngineResult {
  oracleId: string;
  name: string;
  typeLine: string;
  oracleText: string;
  edhrecRank: number | null;
  mechanicOverlap: number;
  matchedArchetypes: string[];
}

export interface CooccurrenceResult {
  tagSlug: string;
  count: number;
  pmi: number;
  lift: number;
}

export interface CardTagScore {
  oracleId: string;
  mechanicOverlap: number;
  isValueEngine: boolean;
}

@Injectable()
export class TagGraphService implements OnModuleInit {
  private readonly logger = new Logger(TagGraphService.name);
  private readonly dataDir: string;
  private instance: DuckDBInstance | null = null;
  private conn: DuckDBConnection | null = null;
  private ready = false;

  constructor(@Optional() @Inject(TAG_GRAPH_DATA_DIR) dataDir?: string) {
    this.dataDir = dataDir ?? join(process.cwd(), 'data');
  }

  async onModuleInit() {
    this.instance = await DuckDBInstance.create(':memory:');
    this.conn = await this.instance.connect();
    await this.buildIndex();
  }

  async rebuildIndex(): Promise<void> {
    this.ready = false;
    await this.buildIndex();
  }

  isReady(): boolean {
    return this.ready;
  }

  async getTagProfile(oracleId: string): Promise<string[]> {
    if (!this.ready || !this.conn) return [];
    const reader = await this.conn.runAndReadAll(
      'SELECT tag_slug FROM card_tags WHERE oracle_id = $oracle_id',
      { oracle_id: oracleId },
    );
    return reader.getRowObjectsJS().map((r) => r['tag_slug'] as string);
  }

  detectArchetypes(tagSlugs: string[]): ArchetypeMatch[] {
    const tagSet = new Set(tagSlugs);
    return ARCHETYPES
      .map((arch) => ({
        archetype: arch,
        score: arch.mechanicTags.filter((t) => tagSet.has(t)).length,
      }))
      .filter((a) => a.score > 0)
      .sort((a, b) => b.score - a.score);
  }

  /**
   * Batch-score a set of candidate cards against the commander.
   * Returns a map of oracleId → score data for fast lookup in RecommendationsService.
   */
  async scoreCards(
    commanderOracleId: string,
    candidateOracleIds: string[],
    archetypes: Archetype[],
  ): Promise<Map<string, CardTagScore>> {
    if (!this.ready || !this.conn || candidateOracleIds.length === 0) {
      return new Map();
    }

    const valueTags = [...new Set(archetypes.flatMap((a) => a.valueTags))];

    const reader = await this.conn.runAndReadAll(
      `
      WITH commander_tags AS (
        SELECT tag_slug FROM card_tags WHERE oracle_id = $commander_id
      ),
      mechanic_overlap AS (
        SELECT ct.oracle_id, COUNT(*)::INTEGER AS overlap
        FROM card_tags ct
        JOIN commander_tags cmd ON ct.tag_slug = cmd.tag_slug
        WHERE ct.oracle_id = ANY($candidate_ids)
        GROUP BY ct.oracle_id
      ),
      value_match AS (
        SELECT DISTINCT oracle_id
        FROM card_tags
        WHERE oracle_id = ANY($candidate_ids)
          AND tag_slug = ANY($value_tags)
      )
      SELECT
        o.oracle_id,
        o.overlap,
        (vm.oracle_id IS NOT NULL) AS is_value_engine
      FROM mechanic_overlap o
      LEFT JOIN value_match vm ON o.oracle_id = vm.oracle_id
      `,
      {
        commander_id: commanderOracleId,
        candidate_ids: listValue(candidateOracleIds),
        value_tags: valueTags.length ? listValue(valueTags) : listValue(['__no_match__']),
      },
    );

    const result = new Map<string, CardTagScore>();
    for (const row of reader.getRowObjectsJS()) {
      const oracleId = row['oracle_id'] as string;
      result.set(oracleId, {
        oracleId,
        mechanicOverlap: Number(row['overlap']),
        isValueEngine: Boolean(row['is_value_engine']),
      });
    }
    return result;
  }

  /**
   * Find value engines directly from the bulk data (no live API needed).
   * Used by the dedicated /tag-graph/value-engines endpoint.
   */
  async findValueEngines(
    commanderOracleId: string,
    archetypes: Archetype[],
    limit = 50,
  ): Promise<ValueEngineResult[]> {
    if (!this.ready || !this.conn || archetypes.length === 0) return [];

    const valueTags = [...new Set(archetypes.flatMap((a) => a.valueTags))];
    const archetypeLabels = archetypes.map((a) => a.slug);

    const reader = await this.conn.runAndReadAll(
      `
      WITH commander_tags AS (
        SELECT tag_slug FROM card_tags WHERE oracle_id = $commander_id
      ),
      mechanic_overlap AS (
        SELECT ct.oracle_id, COUNT(*)::INTEGER AS overlap
        FROM card_tags ct
        JOIN commander_tags cmd ON ct.tag_slug = cmd.tag_slug
        GROUP BY ct.oracle_id
        HAVING COUNT(*) >= 1
      ),
      value_match AS (
        SELECT DISTINCT oracle_id
        FROM card_tags
        WHERE tag_slug = ANY($value_tags)
      )
      SELECT c.oracle_id, c.name, c.type_line, c.oracle_text,
             c.edhrec_rank, o.overlap
      FROM mechanic_overlap o
      JOIN value_match vm ON o.oracle_id = vm.oracle_id
      JOIN cards c ON o.oracle_id = c.oracle_id
      WHERE o.oracle_id != $commander_id
      ORDER BY o.overlap DESC, c.edhrec_rank ASC NULLS LAST
      LIMIT $limit
      `,
      {
        commander_id: commanderOracleId,
        value_tags: valueTags.length ? listValue(valueTags) : listValue(['__no_match__']),
        limit,
      },
    );

    return reader.getRowObjectsJS().map((r) => ({
      oracleId: r['oracle_id'] as string,
      name: r['name'] as string,
      typeLine: r['type_line'] as string,
      oracleText: (r['oracle_text'] as string) ?? '',
      edhrecRank: r['edhrec_rank'] != null ? Number(r['edhrec_rank']) : null,
      mechanicOverlap: Number(r['overlap']),
      matchedArchetypes: archetypeLabels,
    }));
  }

  async getCooccurring(tagSlug: string, minPmi = 0): Promise<CooccurrenceResult[]> {
    if (!this.ready || !this.conn) return [];
    const reader = await this.conn.runAndReadAll(
      `
      SELECT tag_b AS tag_slug, count, pmi, lift
      FROM tag_cooccurrence WHERE tag_a = $tag AND pmi >= $min_pmi
      UNION ALL
      SELECT tag_a AS tag_slug, count, pmi, lift
      FROM tag_cooccurrence WHERE tag_b = $tag AND pmi >= $min_pmi
      ORDER BY pmi DESC
      LIMIT 50
      `,
      { tag: tagSlug, min_pmi: minPmi },
    );
    return reader.getRowObjectsJS().map((r) => ({
      tagSlug: r['tag_slug'] as string,
      count: Number(r['count']),
      pmi: Number(r['pmi']),
      lift: Number(r['lift']),
    }));
  }

  // ── Private ────────────────────────────────────────────────────────────────

  private async buildIndex(): Promise<void> {
    const oracleCardsPath = join(this.dataDir, 'oracle_cards.json');
    const cardTagsPath = join(this.dataDir, 'card_tags.json');

    if (!existsSync(oracleCardsPath) || !existsSync(cardTagsPath)) {
      this.logger.warn(
        'Bulk data files not found; tag graph index not built. ' +
        'Trigger POST /api/bulk-data/download and POST /api/bulk-data/tagger/download.',
      );
      return;
    }

    this.logger.log('Building tag graph index...');
    const start = Date.now();

    try {
      await this.buildCardsTable(oracleCardsPath);
      await this.buildTagTables(cardTagsPath);
      await this.buildCooccurrenceTable();

      const cardCount = await this.scalarCount('cards');
      const tagCount = await this.scalarCount('tags');
      const pairCount = await this.scalarCount('tag_cooccurrence');
      const elapsed = ((Date.now() - start) / 1000).toFixed(1);

      this.logger.log(
        `Tag graph ready: ${cardCount} cards, ${tagCount} tags, ${pairCount} co-occurrence pairs (${elapsed}s)`,
      );
      this.ready = true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Tag graph build failed: ${msg}`);
    }
  }

  private async buildCardsTable(filePath: string): Promise<void> {
    const conn = this.conn!;
    await conn.run('DROP TABLE IF EXISTS cards');
    // filePath is a system-controlled path (data/oracle_cards.json), not user input
    const safePath = filePath.replace(/'/g, "''");
    await conn.run(`
      CREATE TABLE cards AS
      SELECT
        oracle_id,
        name,
        type_line,
        COALESCE(oracle_text, '') AS oracle_text,
        color_identity,
        edhrec_rank,
        (type_line LIKE '%Legendary%' AND type_line LIKE '%Creature%') AS is_commander
      FROM read_json_auto('${safePath}')
      WHERE oracle_id IS NOT NULL
    `);
  }

  private async buildTagTables(filePath: string): Promise<void> {
    const conn = this.conn!;
    await conn.run('DROP TABLE IF EXISTS card_tags');
    await conn.run('DROP TABLE IF EXISTS tags');
    await conn.run('CREATE TABLE tags (slug VARCHAR PRIMARY KEY, label VARCHAR, type VARCHAR)');
    await conn.run('CREATE TABLE card_tags (oracle_id VARCHAR, tag_slug VARCHAR)');

    const rawTags: Record<string, ScryfallTag[]> = JSON.parse(
      readFileSync(filePath, 'utf-8'),
    );

    const uniqueTags = new Map<string, ScryfallTag>();
    for (const tags of Object.values(rawTags)) {
      for (const tag of tags) {
        if (!uniqueTags.has(tag.slug)) uniqueTags.set(tag.slug, tag);
      }
    }

    const tagAppender = await conn.createAppender('tags');
    for (const tag of uniqueTags.values()) {
      tagAppender.appendVarchar(tag.slug);
      tagAppender.appendVarchar(tag.label);
      tagAppender.appendVarchar(tag.type);
      tagAppender.endRow();
    }
    tagAppender.flushSync();
    tagAppender.closeSync();

    const ctAppender = await conn.createAppender('card_tags');
    for (const [oracleId, tags] of Object.entries(rawTags)) {
      for (const tag of tags) {
        ctAppender.appendVarchar(oracleId);
        ctAppender.appendVarchar(tag.slug);
        ctAppender.endRow();
      }
    }
    ctAppender.flushSync();
    ctAppender.closeSync();

    await conn.run('CREATE INDEX idx_ct_oracle ON card_tags(oracle_id)');
    await conn.run('CREATE INDEX idx_ct_slug ON card_tags(tag_slug)');
  }

  private async buildCooccurrenceTable(): Promise<void> {
    const conn = this.conn!;
    await conn.run('DROP TABLE IF EXISTS tag_cooccurrence');
    await conn.run(`
      CREATE TABLE tag_cooccurrence AS
      WITH total AS (
        SELECT COUNT(DISTINCT oracle_id)::DOUBLE AS n FROM card_tags
      ),
      tag_counts AS (
        SELECT tag_slug, COUNT(DISTINCT oracle_id)::DOUBLE AS cnt
        FROM card_tags GROUP BY tag_slug
      ),
      pairs AS (
        SELECT a.tag_slug AS tag_a, b.tag_slug AS tag_b,
               COUNT(*)::INTEGER AS count
        FROM card_tags a
        JOIN card_tags b ON a.oracle_id = b.oracle_id AND a.tag_slug < b.tag_slug
        GROUP BY a.tag_slug, b.tag_slug
        HAVING COUNT(*) >= 3
      )
      SELECT
        p.tag_a,
        p.tag_b,
        p.count,
        ROUND((p.count / t.n), 6)::DOUBLE AS support,
        ROUND((p.count / t.n) / ((ta.cnt / t.n) * (tb.cnt / t.n)), 4)::DOUBLE AS lift,
        ROUND(LOG2((p.count / t.n) / ((ta.cnt / t.n) * (tb.cnt / t.n))), 4)::DOUBLE AS pmi
      FROM pairs p
      JOIN tag_counts ta ON p.tag_a = ta.tag_slug
      JOIN tag_counts tb ON p.tag_b = tb.tag_slug
      CROSS JOIN total t
      WHERE lift > 1.0
    `);
  }

  private async scalarCount(table: string): Promise<number> {
    const reader = await this.conn!.runAndReadAll(
      `SELECT COUNT(*) AS cnt FROM "${table}"`,
    );
    return Number(reader.getRowObjectsJS()[0]['cnt']);
  }
}
