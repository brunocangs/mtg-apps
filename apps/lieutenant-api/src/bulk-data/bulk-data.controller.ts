import { Controller, Get, Post, Query } from '@nestjs/common';
import { BulkDataService } from './bulk-data.service';
import { TaggerBulkService } from './tagger-bulk.service';
import type { BulkDataType } from '@mtg-apps/types';

@Controller('bulk-data')
export class BulkDataController {
  constructor(
    private readonly bulkDataService: BulkDataService,
    private readonly taggerBulkService: TaggerBulkService,
  ) {}

  @Get('status')
  getStatus() {
    return {
      cards: this.bulkDataService.getStatus(),
      tagger: this.taggerBulkService.getStatus(),
    };
  }

  @Post('trigger/cards')
  triggerCards(@Query('type') type?: BulkDataType) {
    return this.bulkDataService.download(type);
  }

  @Post('trigger/tagger')
  triggerTagger() {
    return this.taggerBulkService.download();
  }
}
