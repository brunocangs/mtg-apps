import { Controller, Get, Post, Put, Delete, Param, Body, HttpCode } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { DecksService } from './decks.service';
import { CreateDeckDto } from './dto/create-deck.dto';
import { UpdateDeckDto } from './dto/update-deck.dto';

@ApiTags('decks')
@Controller('decks')
export class DecksController {
  constructor(private readonly decksService: DecksService) {}

  @ApiOperation({
    summary: 'List all decks',
    description: '**Note:** The deck store is in-memory and resets on server restart.',
  })
  @ApiOkResponse({ description: 'Array of all saved `Deck` objects' })
  @Get()
  findAll() {
    return this.decksService.findAll();
  }

  @ApiOperation({ summary: 'Get a deck by ID' })
  @ApiParam({ name: 'id', description: 'Deck UUID', example: 'a1b2c3d4-...' })
  @ApiOkResponse({ description: 'Full `Deck` object including commander and all cards' })
  @ApiNotFoundResponse({ description: 'Deck not found' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.decksService.findOne(id);
  }

  @ApiOperation({ summary: 'Create a new deck' })
  @ApiCreatedResponse({ description: 'Newly created `Deck` with auto-generated `id`, `createdAt`, and `updatedAt`' })
  @Post()
  create(@Body() body: CreateDeckDto) {
    return this.decksService.create(body);
  }

  @ApiOperation({ summary: 'Update a deck (partial)' })
  @ApiParam({ name: 'id', description: 'Deck UUID' })
  @ApiOkResponse({ description: 'Updated `Deck` object' })
  @ApiNotFoundResponse({ description: 'Deck not found' })
  @Put(':id')
  update(@Param('id') id: string, @Body() body: UpdateDeckDto) {
    return this.decksService.update(id, body);
  }

  @ApiOperation({ summary: 'Delete a deck' })
  @ApiParam({ name: 'id', description: 'Deck UUID' })
  @ApiNoContentResponse({ description: 'Deck deleted successfully' })
  @ApiNotFoundResponse({ description: 'Deck not found' })
  @HttpCode(204)
  @Delete(':id')
  remove(@Param('id') id: string) {
    this.decksService.remove(id);
  }
}
