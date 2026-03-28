import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { getBulkDataObject } from '@mtg-apps/scryfall';
import type { BulkDataObject, BulkDataType } from '@mtg-apps/types';
import { createWriteStream, existsSync, mkdirSync, renameSync, statSync, unlinkSync } from 'fs';
import { join } from 'path';
import { pipeline } from 'stream/promises';
import { Readable } from 'stream';
import { TagGraphService } from '../tag-graph/tag-graph.service';

export interface DownloadStatus {
  type: BulkDataType;
  state: 'idle' | 'downloading' | 'done' | 'error';
  updatedAt: string | null;
  filePath: string | null;
  fileSizeBytes: number | null;
  error: string | null;
}

const DATA_DIR = join(process.cwd(), 'data');
const DEFAULT_TYPE: BulkDataType = 'oracle_cards';

@Injectable()
export class BulkDataService {
  private readonly logger = new Logger(BulkDataService.name);

  constructor(private readonly tagGraphService: TagGraphService) {}

  private status: DownloadStatus = {
    type: DEFAULT_TYPE,
    state: 'idle',
    updatedAt: null,
    filePath: null,
    fileSizeBytes: null,
    error: null,
  };

  // Run daily at 05:00 UTC — Scryfall regenerates dumps around midnight UTC
  @Cron('0 5 * * *', { name: 'bulk-data-download', timeZone: 'UTC' })
  async scheduledDownload() {
    await this.download(DEFAULT_TYPE);
  }

  async download(type: BulkDataType = DEFAULT_TYPE): Promise<DownloadStatus> {
    if (this.status.state === 'downloading') {
      this.logger.warn('Download already in progress, skipping');
      return this.status;
    }

    this.status = { ...this.status, type, state: 'downloading', error: null };
    this.logger.log(`Starting bulk data download: ${type}`);

    try {
      const bulkData = await this.fetchBulkDataMeta(type);
      await this.streamToFile(bulkData);

      this.status = {
        type,
        state: 'done',
        updatedAt: new Date().toISOString(),
        filePath: this.filePath(type),
        fileSizeBytes: statSync(this.filePath(type)).size,
        error: null,
      };
      this.logger.log(
        `Bulk data download complete: ${type} (${this.status.fileSizeBytes} bytes)`,
      );
      this.tagGraphService.rebuildIndex().catch((err) =>
        this.logger.error(`Tag graph rebuild failed after bulk download: ${err}`),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.status = { ...this.status, state: 'error', error: message };
      this.logger.error(`Bulk data download failed: ${message}`);
    }

    return this.status;
  }

  getStatus(): DownloadStatus {
    // Reflect file presence on disk even across restarts
    if (this.status.state === 'idle') {
      const path = this.filePath(DEFAULT_TYPE);
      if (existsSync(path)) {
        this.status = {
          ...this.status,
          state: 'done',
          filePath: path,
          fileSizeBytes: statSync(path).size,
        };
      }
    }
    return this.status;
  }

  // ── Private ────────────────────────────────────────────────────────────────

  private filePath(type: BulkDataType): string {
    return join(DATA_DIR, `${type}.json`);
  }

  private tempPath(type: BulkDataType): string {
    return join(DATA_DIR, `${type}.json.tmp`);
  }

  private async fetchBulkDataMeta(type: BulkDataType): Promise<BulkDataObject> {
    this.logger.log(`Fetching bulk data metadata for: ${type}`);
    return getBulkDataObject(type);
  }

  private async streamToFile(bulkData: BulkDataObject): Promise<void> {
    mkdirSync(DATA_DIR, { recursive: true });

    const dest = this.filePath(bulkData.type as BulkDataType);
    const tmp = this.tempPath(bulkData.type as BulkDataType);

    this.logger.log(
      `Downloading ${bulkData.name} (${(bulkData.size / 1_000_000).toFixed(1)} MB) → ${tmp}`,
    );

    const response = await fetch(bulkData.download_uri);
    if (!response.ok || !response.body) {
      throw new Error(`Download failed: ${response.status} ${response.statusText}`);
    }

    const fileStream = createWriteStream(tmp);

    try {
      await pipeline(Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]), fileStream);
    } catch (err) {
      // Clean up partial file on failure
      if (existsSync(tmp)) unlinkSync(tmp);
      throw err;
    }

    // Atomic replace
    renameSync(tmp, dest);
    this.logger.log(`Saved to ${dest}`);
  }
}
