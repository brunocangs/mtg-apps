import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CardsService } from './cards.service';

@ApiTags('cards')
@Controller('cards')
export class CardsController {
  constructor(private readonly cardsService: CardsService) {}

  @ApiOperation({
    summary: 'Search cards',
    description:
      'Paginated full-text search using [Scryfall query syntax](https://scryfall.com/docs/syntax). ' +
      'Returns up to 175 results per page.',
  })
  @ApiQuery({ name: 'q', description: 'Scryfall query string', example: 'o:proliferate legal:commander' })
  @ApiQuery({ name: 'page', required: false, description: 'Page number (1-based, default 1)', type: Number, example: 1 })
  @ApiOkResponse({ description: 'Paginated Scryfall card list (`ScryfallList<ScryfallCard>`)' })
  @Get('search')
  search(@Query('q') q: string, @Query('page') page?: string) {
    return this.cardsService.search(q, page ? Number(page) : 1);
  }

  @ApiOperation({
    summary: 'Autocomplete card names',
    description: 'Returns up to 20 card names matching the partial query. Rate-limited to 30 req/10s.',
  })
  @ApiQuery({ name: 'q', description: 'Partial card name', example: 'Lightning B' })
  @ApiOkResponse({ description: 'Array of matching card name strings', schema: { type: 'array', items: { type: 'string' } } })
  @Throttle({ autocomplete: { ttl: 10_000, limit: 30 } })
  @Get('autocomplete')
  autocomplete(@Query('q') q: string) {
    return this.cardsService.autocomplete(q);
  }

  @ApiOperation({ summary: 'Get a card by Scryfall UUID' })
  @ApiParam({ name: 'id', description: 'Scryfall card UUID', example: '90e71e4c-b8e7-41bf-900a-e8e40d98aca3' })
  @ApiOkResponse({ description: 'Full `ScryfallCard` object' })
  @ApiNotFoundResponse({ description: 'Card not found' })
  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.cardsService.getById(id);
  }

  @ApiOperation({
    summary: 'Get Scryfall Tagger tags for a card',
    description:
      'Fetches functional, flavor, and oracle tags from the Scryfall Tagger GraphQL API. ' +
      'Pass `card.illustration_id`, not `card.id`.',
  })
  @ApiParam({ name: 'id', description: 'Scryfall illustration ID (`card.illustration_id`)', example: 'a5e1b174-...' })
  @ApiOkResponse({ description: 'Array of `ScryfallTag` objects', schema: { type: 'array', items: { type: 'object' } } })
  @Get(':id/tags')
  getTags(@Param('id') illustrationId: string) {
    return this.cardsService.getTags(illustrationId);
  }
}
