import { Controller, Get, Param, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CommandersService } from './commanders.service';

@Controller('commanders')
export class CommandersController {
  constructor(private readonly commandersService: CommandersService) {}

  @Get()
  search(@Query('q') q?: string, @Query('page') page?: string) {
    return this.commandersService.search(q, page ? Number(page) : 1);
  }

  @Throttle({ autocomplete: { ttl: 10_000, limit: 30 } })
  @Get('autocomplete')
  autocomplete(@Query('q') q = '') {
    return this.commandersService.autocomplete(q);
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.commandersService.getById(id);
  }
}
