import { Controller, Post, Body } from '@nestjs/common';
import { RecommendationsService } from './recommendations.service';
import type { RecommendationRequest } from '@mtg-apps/types';

@Controller('recommendations')
export class RecommendationsController {
  constructor(private readonly recommendationsService: RecommendationsService) {}

  @Post()
  getRecommendations(@Body() body: RecommendationRequest) {
    return this.recommendationsService.getRecommendations(body);
  }
}
