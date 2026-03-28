import { Test, TestingModule } from '@nestjs/testing';
import { BulkDataService } from './bulk-data.service';
import { TagGraphService } from '../tag-graph/tag-graph.service';
import { getBulkDataObject } from '@mtg-apps/scryfall';
import * as fs from 'fs';
import * as streamPromises from 'stream/promises';
import { Readable } from 'stream';

// ── Module mocks ──────────────────────────────────────────────────────────────

jest.mock('@mtg-apps/scryfall', () => ({
  getBulkDataObject: jest.fn(),
}));

jest.mock('fs', () => ({
  ...jest.requireActual<typeof import('fs')>('fs'),
  createWriteStream: jest.fn(),
  existsSync: jest.fn(),
  mkdirSync: jest.fn(),
  renameSync: jest.fn(),
  statSync: jest.fn(),
  unlinkSync: jest.fn(),
}));

jest.mock('stream/promises', () => ({
  pipeline: jest.fn(),
}));

jest.mock('stream', () => ({
  ...jest.requireActual<typeof import('stream')>('stream'),
  Readable: {
    ...jest.requireActual<typeof import('stream')>('stream').Readable,
    fromWeb: jest.fn().mockReturnValue({}),
  },
}));

// ── Typed mock aliases ────────────────────────────────────────────────────────

const mockGetBulkDataObject = getBulkDataObject as jest.MockedFunction<typeof getBulkDataObject>;
const mockExistsSync = fs.existsSync as jest.MockedFunction<typeof fs.existsSync>;
const mockStatSync = fs.statSync as jest.MockedFunction<typeof fs.statSync>;
const mockUnlinkSync = fs.unlinkSync as jest.MockedFunction<typeof fs.unlinkSync>;
const mockPipeline = streamPromises.pipeline as jest.MockedFunction<typeof streamPromises.pipeline>;

// ── Fixtures ──────────────────────────────────────────────────────────────────

const BULK_META = {
  id: 'bulk-oracle',
  type: 'oracle_cards' as const,
  updated_at: '2024-01-01T00:00:00Z',
  uri: 'https://api.scryfall.com/bulk-data/oracle-cards',
  name: 'Oracle Cards',
  description: '',
  size: 60_000_000,
  download_uri: 'https://data.scryfall.io/oracle-cards.json',
  content_type: 'application/json',
  content_encoding: 'gzip',
};

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('BulkDataService', () => {
  let service: BulkDataService;

  beforeEach(async () => {
    jest.clearAllMocks();

    // Default happy-path mocks
    mockGetBulkDataObject.mockResolvedValue(BULK_META);
    (fs.mkdirSync as jest.Mock).mockReturnValue(undefined);
    (fs.createWriteStream as jest.Mock).mockReturnValue({});
    (fs.renameSync as jest.Mock).mockReturnValue(undefined);
    mockStatSync.mockReturnValue({ size: 60_000_000 } as ReturnType<typeof fs.statSync>);
    mockExistsSync.mockReturnValue(false);
    mockPipeline.mockResolvedValue(undefined);
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      body: {},
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BulkDataService,
        { provide: TagGraphService, useValue: { rebuildIndex: jest.fn().mockResolvedValue(undefined) } },
      ],
    }).compile();

    service = module.get(BulkDataService);
  });

  // ── download() ─────────────────────────────────────────────────────────────

  describe('download()', () => {
    it('transitions to done and returns correct status on success', async () => {
      const status = await service.download();

      expect(status.state).toBe('done');
      expect(status.type).toBe('oracle_cards');
      expect(status.fileSizeBytes).toBe(60_000_000);
      expect(status.error).toBeNull();
      expect(status.updatedAt).not.toBeNull();
    });

    it('calls getBulkDataObject with oracle_cards by default', async () => {
      await service.download();
      expect(mockGetBulkDataObject).toHaveBeenCalledWith('oracle_cards');
    });

    it('downloads atomically: streams to tmp then renames', async () => {
      await service.download();

      expect(mockPipeline).toHaveBeenCalledTimes(1);
      expect(fs.renameSync as jest.Mock).toHaveBeenCalledTimes(1);

      const [, dest] = (fs.renameSync as jest.Mock).mock.calls[0] as [string, string];
      expect(dest).toMatch(/oracle_cards\.json$/);
    });

    it('returns early and does not re-fetch when already downloading', async () => {
      // Keep the first download in-flight
      let resolvePipeline!: () => void;
      mockPipeline.mockReturnValueOnce(new Promise<void>((r) => { resolvePipeline = r; }));

      const inFlight = service.download();
      const concurrent = await service.download(); // should bail immediately

      expect(concurrent.state).toBe('downloading');
      expect(mockGetBulkDataObject).toHaveBeenCalledTimes(1);

      resolvePipeline();
      await inFlight;
    });

    it('sets state=error when fetch returns a non-ok response', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        body: null,
      });

      const status = await service.download();

      expect(status.state).toBe('error');
      expect(status.error).toContain('503');
    });

    it('cleans up the tmp file when pipeline throws and the file exists', async () => {
      mockPipeline.mockRejectedValueOnce(new Error('Stream broken'));
      mockExistsSync.mockReturnValue(true);

      const status = await service.download();

      expect(status.state).toBe('error');
      expect(mockUnlinkSync).toHaveBeenCalledTimes(1);
    });

    it('does not call unlinkSync when pipeline throws but tmp file is absent', async () => {
      mockPipeline.mockRejectedValueOnce(new Error('Stream broken'));
      mockExistsSync.mockReturnValue(false);

      const status = await service.download();

      expect(status.state).toBe('error');
      expect(mockUnlinkSync).not.toHaveBeenCalled();
    });

    it('allows a new download after a previous one failed', async () => {
      mockPipeline.mockRejectedValueOnce(new Error('First attempt failed'));
      await service.download();

      mockPipeline.mockResolvedValueOnce(undefined);
      const status = await service.download();

      expect(status.state).toBe('done');
    });
  });

  // ── getStatus() ────────────────────────────────────────────────────────────

  describe('getStatus()', () => {
    it('returns idle when no file exists on disk', () => {
      mockExistsSync.mockReturnValue(false);
      expect(service.getStatus().state).toBe('idle');
    });

    it('returns done with file size when the file already exists on disk', () => {
      mockExistsSync.mockReturnValue(true);
      mockStatSync.mockReturnValue({ size: 55_000_000 } as ReturnType<typeof fs.statSync>);

      const status = service.getStatus();

      expect(status.state).toBe('done');
      expect(status.fileSizeBytes).toBe(55_000_000);
    });

    it('does not overwrite a non-idle state when checking disk', async () => {
      // Put service into error state
      mockPipeline.mockRejectedValueOnce(new Error('fail'));
      await service.download();

      // Even if file appears on disk, state should stay 'error'
      mockExistsSync.mockReturnValue(true);
      expect(service.getStatus().state).toBe('error');
    });
  });

  // ── scheduledDownload() ────────────────────────────────────────────────────

  describe('scheduledDownload()', () => {
    it('delegates to download() with oracle_cards', async () => {
      const spy = jest.spyOn(service, 'download').mockResolvedValue({} as any);
      await service.scheduledDownload();
      expect(spy).toHaveBeenCalledWith('oracle_cards');
    });
  });
});
