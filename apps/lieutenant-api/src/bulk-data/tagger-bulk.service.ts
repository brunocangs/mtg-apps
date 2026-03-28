import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { fetchAllTaggerData } from '@mtg-apps/scryfall';
import type { ScryfallTag } from '@mtg-apps/types';
import { existsSync, mkdirSync, renameSync, statSync, unlinkSync } from 'fs';
import { writeFile } from 'fs/promises';
import { join } from 'path';
import { TagGraphService } from '../tag-graph/tag-graph.service';

export interface TaggerStatus {
  state: 'idle' | 'downloading' | 'done' | 'error';
  updatedAt: string | null;
  filePath: string | null;
  fileSizeBytes: number | null;
  totalTaggings: number | null;
  error: string | null;
}

const DATA_DIR = join(process.cwd(), 'data');
const DEST = join(DATA_DIR, 'card_tags.json');
const TMP = join(DATA_DIR, 'card_tags.json.tmp');

@Injectable()
export class TaggerBulkService {
  private readonly logger = new Logger(TaggerBulkService.name);

  constructor(private readonly tagGraphService: TagGraphService) {}

  private status: TaggerStatus = {
    state: 'idle',
    updatedAt: null,
    filePath: null,
    fileSizeBytes: null,
    totalTaggings: null,
    error: null,
  };

  // Weekly on Sundays at 06:00 UTC — tagger data changes less frequently than card data
  @Cron('0 6 * * 0', { name: 'tagger-bulk-download', timeZone: 'UTC' })
  async scheduledDownload() {
    await this.download();
  }

  async download(): Promise<TaggerStatus> {
    if (this.status.state === 'downloading') {
      this.logger.warn('Tagger download already in progress, skipping');
      return this.status;
    }

    this.status = { ...this.status, state: 'downloading', error: null };
    this.logger.log('Starting Scryfall Tagger bulk download');

    try {
      mkdirSync(DATA_DIR, { recursive: true });

      let fetched = 0;
      const data = await fetchAllTaggerData((n) => {
        fetched = n;
        if (n % 1000 === 0) this.logger.log(`Tagger: fetched ${n} taggings…`);
      });

      const totalTaggings = Object.values(data).reduce(
        (sum, tags) => sum + tags.length,
        0,
      );

      this.logger.log(
        `Tagger fetch complete: ${Object.keys(data).length} cards, ${totalTaggings} taggings`,
      );

      await this.writeAtomic(data);

      this.status = {
        state: 'done',
        updatedAt: new Date().toISOString(),
        filePath: DEST,
        fileSizeBytes: statSync(DEST).size,
        totalTaggings,
        error: null,
      };

      this.logger.log(`Saved tagger data to ${DEST}`);
      this.tagGraphService.rebuildIndex().catch((err) =>
        this.logger.error(`Tag graph rebuild failed after tagger download: ${err}`),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.status = { ...this.status, state: 'error', error: message };
      this.logger.error(`Tagger bulk download failed: ${message}`);
    }

    return this.status;
  }

  getStatus(): TaggerStatus {
    if (this.status.state === 'idle' && existsSync(DEST)) {
      this.status = {
        ...this.status,
        state: 'done',
        filePath: DEST,
        fileSizeBytes: statSync(DEST).size,
      };
    }
    return this.status;
  }

  // ── Private ──────────────────────────────────────────────────────────────

  private async writeAtomic(
    data: Record<string, ScryfallTag[]>,
  ): Promise<void> {
    try {
      await writeFile(TMP, JSON.stringify(data));
    } catch (err) {
      if (existsSync(TMP)) unlinkSync(TMP);
      throw err;
    }
    renameSync(TMP, DEST);
  }
}
