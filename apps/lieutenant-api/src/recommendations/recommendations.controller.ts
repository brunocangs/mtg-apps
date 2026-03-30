import { Controller, Post, Body } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RecommendationsService } from './recommendations.service';
import { RecommendationRequestDto } from './dto/recommendation-request.dto';

@ApiTags('recommendations')
@Controller('recommendations')
export class RecommendationsController {
  constructor(private readonly recommendationsService: RecommendationsService) {}

  @ApiOperation({
    summary: 'Get card recommendations for a commander',
    description:
      'Scores up to 175 candidate cards (one Scryfall page matching the color identity) ' +
      'against the commander using a multi-signal algorithm:\n\n' +
      '| Signal | Max weight |\n' +
      '|--------|------------|\n' +
      '| EDHREC popularity rank | 0.40 |\n' +
      '| Tag-graph mechanic overlap (offline) | 0.30 |\n' +
      '| Value-engine tag | 0.20 |\n' +
      '| Strategy keyword in oracle text | 0.15 |\n' +
      '| Oracle text signals (draw/ramp/removal) | 0.10 |\n\n' +
      'Returns the top 30 results with `score > 0`, sorted descending.',
  })
  @ApiOkResponse({
    description:
      'Array of up to 30 `CardRecommendation` objects, each containing: ' +
      '`card` (ScryfallCard), `score` (0–1), `reasons` (string[]), `relatedTags` (string[])',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          score: { type: 'number', minimum: 0, maximum: 1, example: 0.72 },
          reasons: {
            type: 'array',
            items: { type: 'string', enum: ['synergy', 'value_engine', 'ramp', 'draw', 'removal', 'protection', 'combo', 'staple'] },
            example: ['ramp', 'staple'],
          },
          relatedTags: { type: 'array', items: { type: 'string' }, example: ['mana-rock', 'ramp'] },
          card: { type: 'object', description: 'Full ScryfallCard object' },
        },
      },
    },
  })
  @Post()
  getRecommendations(@Body() body: RecommendationRequestDto) {
    return this.recommendationsService.getRecommendations(body);
  }
}
