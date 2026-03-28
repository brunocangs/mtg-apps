import { Test, TestingModule } from '@nestjs/testing';
import { TaggerBulkService } from './tagger-bulk.service';
import { TagGraphService } from '../tag-graph/tag-graph.service';
import { fetchAllTaggerData } from '@mtg-apps/scryfall';
import * as fs from 'fs';
import * as fsPromises from 'fs/promises';
import type { ScryfallTag } from '@mtg-apps/types';

// ── Module mocks ──────────────────────────────────────────────────────────────

jest.mock('@mtg-apps/scryfall', () => ({
  fetchAllTaggerData: jest.fn(),
}));

jest.mock('fs', () => ({
  ...jest.requireActual<typeof import('fs')>('fs'),
  existsSync: jest.fn(),
  mkdirSync: jest.fn(),
  renameSync: jest.fn(),
  statSync: jest.fn(),
  unlinkSync: jest.fn(),
}));

jest.mock('fs/promises', () => ({
  writeFile: jest.fn(),
}));

// ── Typed mock aliases ────────────────────────────────────────────────────────

const mockFetchAllTaggerData = fetchAllTaggerData as jest.MockedFunction<typeof fetchAllTaggerData>;
const mockExistsSync = fs.existsSync as jest.MockedFunction<typeof fs.existsSync>;
const mockStatSync = fs.statSync as jest.MockedFunction<typeof fs.statSync>;
const mockUnlinkSync = fs.unlinkSync as jest.MockedFunction<typeof fs.unlinkSync>;
const mockWriteFile = fsPromises.writeFile as jest.MockedFunction<typeof fsPromises.writeFile>;

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeTag(id: string, slug: string): ScryfallTag {
  return { id, slug, label: slug, type: 'functional' };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('TaggerBulkService', () => {
  let service: TaggerBulkService;

  beforeEach(async () => {
    jest.clearAllMocks();

    mockExistsSync.mockReturnValue(false);
    mockStatSync.mockReturnValue({ size: 2_000_000 } as ReturnType<typeof fs.statSync>);
    (fs.mkdirSync as jest.Mock).mockReturnValue(undefined);
    (fs.renameSync as jest.Mock).mockReturnValue(undefined);
    mockWriteFile.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TaggerBulkService,
        { provide: TagGraphService, useValue: { rebuildIndex: jest.fn().mockResolvedValue(undefined) } },
      ],
    }).compile();

    service = module.get(TaggerBulkService);
  });

  // ── download() ─────────────────────────────────────────────────────────────

  describe('download()', () => {
    it('transitions to done with correct status on success', async () => {
      mockFetchAllTaggerData.mockResolvedValue({
        'oracle-1': [makeTag('t1', 'draw'), makeTag('t2', 'ramp')],
        'oracle-2': [makeTag('t3', 'removal')],
      });

      const status = await service.download();

      expect(status.state).toBe('done');
      expect(status.totalTaggings).toBe(3);
      expect(status.fileSizeBytes).toBe(2_000_000);
      expect(status.error).toBeNull();
      expect(status.updatedAt).not.toBeNull();
    });

    it('writes atomically: creates tmp file then renames to dest', async () => {
      mockFetchAllTaggerData.mockResolvedValue({ 'oracle-1': [makeTag('t1', 'draw')] });

      await service.download();

      expect(mockWriteFile).toHaveBeenCalledTimes(1);
      expect(fs.renameSync as jest.Mock).toHaveBeenCalledTimes(1);

      const [tmp, dest] = (fs.renameSync as jest.Mock).mock.calls[0] as [string, string];
      expect(tmp).toMatch(/card_tags\.json\.tmp$/);
      expect(dest).toMatch(/card_tags\.json$/);
    });

    it('serializes the tagger data to the file', async () => {
      const data = { 'oracle-1': [makeTag('t1', 'draw')] };
      mockFetchAllTaggerData.mockResolvedValue(data);

      await service.download();

      const [filePath, content] = mockWriteFile.mock.calls[0] as [string, string];
      expect(filePath).toMatch(/card_tags\.json\.tmp$/);
      expect(content).toBe(JSON.stringify(data));
    });

    it('returns early when already downloading', async () => {
      // Keep fetchAllTaggerData hanging to simulate in-flight download
      let resolveData!: (v: Record<string, ScryfallTag[]>) => void;
      mockFetchAllTaggerData.mockReturnValueOnce(
        new Promise<Record<string, ScryfallTag[]>>((r) => { resolveData = r; }),
      );

      const inFlight = service.download();
      const concurrent = await service.download();

      expect(concurrent.state).toBe('downloading');
      expect(mockFetchAllTaggerData).toHaveBeenCalledTimes(1);

      resolveData({});
      await inFlight;
    });

    it('sets state=error when fetchAllTaggerData throws', async () => {
      mockFetchAllTaggerData.mockRejectedValue(new Error('GraphQL error'));

      const status = await service.download();

      expect(status.state).toBe('error');
      expect(status.error).toBe('GraphQL error');
    });

    it('sets state=error and cleans up tmp file when writeFile fails', async () => {
      mockFetchAllTaggerData.mockResolvedValue({ 'oracle-1': [makeTag('t1', 'draw')] });
      mockWriteFile.mockRejectedValueOnce(new Error('write failed'));
      mockExistsSync.mockReturnValue(true);

      const status = await service.download();

      expect(status.state).toBe('error');
      expect(status.error).toContain('write failed');
      expect(mockUnlinkSync).toHaveBeenCalledTimes(1);
    });

    it('allows a new download after a previous one errored', async () => {
      mockFetchAllTaggerData.mockRejectedValueOnce(new Error('first fail'));
      await service.download();

      mockFetchAllTaggerData.mockResolvedValueOnce({});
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

    it('returns done with file size when data file already exists on disk', () => {
      mockExistsSync.mockReturnValue(true);
      mockStatSync.mockReturnValue({ size: 3_500_000 } as ReturnType<typeof fs.statSync>);

      const status = service.getStatus();

      expect(status.state).toBe('done');
      expect(status.fileSizeBytes).toBe(3_500_000);
    });

    it('does not overwrite a non-idle state when checking disk', async () => {
      mockFetchAllTaggerData.mockRejectedValueOnce(new Error('fail'));
      await service.download();

      mockExistsSync.mockReturnValue(true);
      expect(service.getStatus().state).toBe('error');
    });
  });

  // ── scheduledDownload() ────────────────────────────────────────────────────

  describe('scheduledDownload()', () => {
    it('delegates to download()', async () => {
      const spy = jest.spyOn(service, 'download').mockResolvedValue({} as any);
      await service.scheduledDownload();
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });
});
