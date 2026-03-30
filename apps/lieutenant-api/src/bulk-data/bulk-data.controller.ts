import { Controller, Get, Post, Query, HttpCode } from '@nestjs/common';
import { ApiAcceptedResponse, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { BulkDataService } from './bulk-data.service';
import { TaggerBulkService } from './tagger-bulk.service';
import type { BulkDataType } from '@mtg-apps/types';

@ApiTags('bulk-data')
@Controller('bulk-data')
export class BulkDataController {
  constructor(
    private readonly bulkDataService: BulkDataService,
    private readonly taggerBulkService: TaggerBulkService,
  ) {}

  @ApiOperation({
    summary: 'Get bulk data download status',
    description:
      'Returns the current state of both background download jobs. ' +
      'State values: `idle` | `downloading` | `done` | `error`. ' +
      'Cards download runs daily at 05:00 UTC; Tagger download runs Sundays at 06:00 UTC.',
  })
  @ApiOkResponse({
    description: 'Status for both the Scryfall cards and Tagger tag downloads',
    schema: {
      type: 'object',
      properties: {
        cards: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['idle', 'downloading', 'done', 'error'] },
            lastUpdated: { type: 'string', format: 'date-time', nullable: true },
            error: { type: 'string', nullable: true },
          },
        },
        tagger: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['idle', 'downloading', 'done', 'error'] },
            lastUpdated: { type: 'string', format: 'date-time', nullable: true },
            error: { type: 'string', nullable: true },
          },
        },
      },
    },
  })
  @Get('status')
  getStatus() {
    return {
      cards: this.bulkDataService.getStatus(),
      tagger: this.taggerBulkService.getStatus(),
    };
  }

  @ApiOperation({
    summary: 'Trigger Scryfall card bulk download',
    description:
      'Manually starts a download of the Scryfall bulk data JSON. ' +
      'The default type is `oracle_cards`. The job runs in the background — ' +
      'poll `GET /api/bulk-data/status` to track progress. ' +
      'Triggers a tag-graph rebuild when complete.',
  })
  @ApiQuery({
    name: 'type',
    required: false,
    description: 'Scryfall bulk data type',
    enum: ['oracle_cards', 'unique_artwork', 'default_cards', 'all_cards', 'rulings', 'all_illustrations'],
    example: 'oracle_cards',
  })
  @ApiAcceptedResponse({ description: 'Download started (or already in progress)' })
  @HttpCode(202)
  @Post('trigger/cards')
  triggerCards(@Query('type') type?: BulkDataType) {
    return this.bulkDataService.download(type);
  }

  @ApiOperation({
    summary: 'Trigger Scryfall Tagger bulk download',
    description:
      'Manually starts a paginated GraphQL download from Scryfall Tagger. ' +
      'This can take several minutes for a full refresh. ' +
      'Poll `GET /api/bulk-data/status` for progress. ' +
      'Triggers a tag-graph rebuild when complete.',
  })
  @ApiAcceptedResponse({ description: 'Download started (or already in progress)' })
  @HttpCode(202)
  @Post('trigger/tagger')
  triggerTagger() {
    return this.taggerBulkService.download();
  }
}
