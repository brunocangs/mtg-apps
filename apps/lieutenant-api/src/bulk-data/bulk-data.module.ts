import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { BulkDataService } from './bulk-data.service';
import { TaggerBulkService } from './tagger-bulk.service';
import { BulkDataController } from './bulk-data.controller';
import { TagGraphModule } from '../tag-graph/tag-graph.module';

@Module({
  imports: [ScheduleModule, TagGraphModule],
  providers: [BulkDataService, TaggerBulkService],
  controllers: [BulkDataController],
  exports: [BulkDataService, TaggerBulkService],
})
export class BulkDataModule {}
