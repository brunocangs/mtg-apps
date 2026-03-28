import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { HealthController } from './health.controller';
import { CardsModule } from './cards/cards.module';
import { DecksModule } from './decks/decks.module';
import { CommandersModule } from './commanders/commanders.module';
import { RecommendationsModule } from './recommendations/recommendations.module';
import { BulkDataModule } from './bulk-data/bulk-data.module';
import { TagGraphModule } from './tag-graph/tag-graph.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      { name: 'default',      ttl: 60_000, limit: 100 },
      { name: 'autocomplete', ttl: 10_000, limit: 30  },
    ]),
    TagGraphModule,
    CardsModule,
    DecksModule,
    CommandersModule,
    RecommendationsModule,
    BulkDataModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
