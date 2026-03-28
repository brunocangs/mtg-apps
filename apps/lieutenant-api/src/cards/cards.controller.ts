import { Controller, Get, Param, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CardsService } from './cards.service';

@Controller('cards')
export class CardsController {
  constructor(private readonly cardsService: CardsService) {}

  @Get('search')
  search(@Query('q') q: string, @Query('page') page?: string) {
    return this.cardsService.search(q, page ? Number(page) : 1);
  }

  @Throttle({ autocomplete: { ttl: 10_000, limit: 30 } })
  @Get('autocomplete')
  autocomplete(@Query('q') q: string) {
    return this.cardsService.autocomplete(q);
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.cardsService.getById(id);
  }

  @Get(':id/tags')
  getTags(@Param('id') illustrationId: string) {
    return this.cardsService.getTags(illustrationId);
  }
}
