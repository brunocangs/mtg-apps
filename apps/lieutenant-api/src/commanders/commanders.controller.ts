import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CommandersService } from './commanders.service';

@ApiTags('commanders')
@Controller('commanders')
export class CommandersController {
  constructor(private readonly commandersService: CommandersService) {}

  @ApiOperation({
    summary: 'Search legal commanders',
    description:
      'Returns commanders matching the query, filtered to `is:commander legal:commander`. ' +
      'Results are sorted by EDHREC popularity. Supports full Scryfall query syntax.',
  })
  @ApiQuery({ name: 'q', required: false, description: 'Additional Scryfall query terms', example: 'Atraxa' })
  @ApiQuery({ name: 'page', required: false, description: 'Page number (1-based, default 1)', type: Number, example: 1 })
  @ApiOkResponse({ description: 'Paginated Scryfall card list (`ScryfallList<ScryfallCard>`)' })
  @Get()
  search(@Query('q') q?: string, @Query('page') page?: string) {
    return this.commandersService.search(q, page ? Number(page) : 1);
  }

  @ApiOperation({
    summary: 'Autocomplete commander names',
    description:
      'Returns up to 20 commander names sorted by EDHREC popularity. ' +
      'Rate-limited to 30 req/10s. Used for the landing page search input.',
  })
  @ApiQuery({ name: 'q', description: 'Partial commander name', example: 'Atra' })
  @ApiOkResponse({ description: 'Array of matching commander name strings', schema: { type: 'array', items: { type: 'string' } } })
  @Throttle({ autocomplete: { ttl: 10_000, limit: 30 } })
  @Get('autocomplete')
  autocomplete(@Query('q') q = '') {
    return this.commandersService.autocomplete(q);
  }

  @ApiOperation({ summary: 'Get a commander by Scryfall UUID' })
  @ApiParam({ name: 'id', description: 'Scryfall card UUID', example: '90e71e4c-b8e7-41bf-900a-e8e40d98aca3' })
  @ApiOkResponse({ description: 'Full `ScryfallCard` object' })
  @ApiNotFoundResponse({ description: 'Card not found' })
  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.commandersService.getById(id);
  }
}
