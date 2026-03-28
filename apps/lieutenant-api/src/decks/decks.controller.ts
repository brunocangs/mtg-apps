import { Controller, Get, Post, Put, Delete, Param, Body } from '@nestjs/common';
import { DecksService } from './decks.service';
import type { Deck } from '@mtg-apps/types';

@Controller('decks')
export class DecksController {
  constructor(private readonly decksService: DecksService) {}

  @Get()
  findAll() {
    return this.decksService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.decksService.findOne(id);
  }

  @Post()
  create(@Body() body: Omit<Deck, 'id' | 'createdAt' | 'updatedAt'>) {
    return this.decksService.create(body);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: Partial<Deck>) {
    return this.decksService.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    this.decksService.remove(id);
  }
}
