import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
    credentials: true,
  });

  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.setGlobalPrefix('api');

  const config = new DocumentBuilder()
    .setTitle('Lieutenant API')
    .setDescription(
      'Commander deck-builder REST API.\n\n' +
      'Proxies Scryfall card data, manages decks (in-memory), and scores card recommendations ' +
      'using a tag-graph synergy engine built from Scryfall Tagger data.\n\n' +
      '**Rate limits:** most endpoints 100 req/min; `/autocomplete` endpoints 30 req/10s.',
    )
    .setVersion('1.0')
    .addTag('cards', 'Scryfall card search, lookup, and Tagger tags')
    .addTag('commanders', 'Commander search and name autocomplete')
    .addTag('decks', 'Deck CRUD — in-memory store, data lost on restart')
    .addTag('recommendations', 'Tag-aware card recommendations scored against a commander')
    .addTag('bulk-data', 'Scryfall bulk data download jobs (cards + Tagger tags)')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: { persistAuthorization: true, defaultModelsExpandDepth: 2 },
    customSiteTitle: 'Lieutenant API Docs',
  });

  const port = process.env.PORT ?? 3001;
  await app.listen(port);
  console.log(`Lieutenant API running on http://localhost:${port}/api`);
  console.log(`Swagger docs:        http://localhost:${port}/docs`);
}

bootstrap();
