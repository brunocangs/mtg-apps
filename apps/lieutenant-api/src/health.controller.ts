import { Controller, Get } from '@nestjs/common';
import { TagGraphService } from './tag-graph/tag-graph.service';

@Controller('health')
export class HealthController {
  constructor(private readonly tagGraphService: TagGraphService) {}

  @Get()
  check() {
    return {
      status: 'ok',
      tagGraphReady: this.tagGraphService.isReady(),
    };
  }
}
