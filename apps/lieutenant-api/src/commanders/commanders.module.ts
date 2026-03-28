import { Module } from '@nestjs/common';
import { CommandersController } from './commanders.controller';
import { CommandersService } from './commanders.service';

@Module({
  controllers: [CommandersController],
  providers: [CommandersService],
  exports: [CommandersService],
})
export class CommandersModule {}
