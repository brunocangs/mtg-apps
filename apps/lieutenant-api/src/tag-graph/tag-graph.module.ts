import { Module } from '@nestjs/common';
import { join } from 'path';
import { TagGraphService, TAG_GRAPH_DATA_DIR } from './tag-graph.service';
import { TagGraphController } from './tag-graph.controller';

@Module({
  providers: [
    { provide: TAG_GRAPH_DATA_DIR, useValue: join(process.cwd(), 'data') },
    TagGraphService,
  ],
  controllers: [TagGraphController],
  exports: [TagGraphService],
})
export class TagGraphModule {}
