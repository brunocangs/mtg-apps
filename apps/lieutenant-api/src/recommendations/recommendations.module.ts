import { Module } from '@nestjs/common';
import { RecommendationsController } from './recommendations.controller';
import { RecommendationsService } from './recommendations.service';
import { CommandersModule } from '../commanders/commanders.module';
import { TagGraphModule } from '../tag-graph/tag-graph.module';

@Module({
  imports: [CommandersModule, TagGraphModule],
  controllers: [RecommendationsController],
  providers: [RecommendationsService],
})
export class RecommendationsModule {}
