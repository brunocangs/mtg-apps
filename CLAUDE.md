# mtg-apps

Commander deck-builder suite for Magic: The Gathering. pnpm workspaces monorepo with a Next.js 15 frontend (`lieutenant`) and NestJS 10 backend (`lieutenant-api`), sharing types and a Scryfall client via internal packages.

## Repository layout

```
mtg-apps/
├── apps/
│   ├── lieutenant/          # Next.js 15, React 19, Tailwind CSS 3, port 3000
│   └── lieutenant-api/      # NestJS 10, REST API, port 3001
├── packages/
│   ├── types/               # @mtg-apps/types — shared TypeScript interfaces
│   └── scryfall/            # @mtg-apps/scryfall — Scryfall + Tagger API client
├── package.json             # pnpm workspaces root
└── tsconfig.base.json       # strict, ES2022, CommonJS
```

## Dev workflow

```bash
pnpm install

# Build shared packages first (required before running apps)
pnpm --filter @mtg-apps/types build
pnpm --filter @mtg-apps/scryfall build

# Run everything in parallel
pnpm dev

# Individual apps
pnpm --filter lieutenant dev        # :3000
pnpm --filter lieutenant-api dev    # :3001

# Build all
pnpm build
```

## Shared packages

### @mtg-apps/types
Pure TypeScript interfaces — no runtime code. Key exports:
- Scryfall: `ScryfallCard`, `ScryfallList<T>`, `CardFace`, `ImageUris`, `BulkDataObject`
- Tagger: `ScryfallTag`, `CardTags`
- Domain: `Deck`, `DeckCard`, `Commander`, `CardCategory`
- Recommendations: `CardRecommendation`, `RecommendationRequest`, `RecommendationReason`
- Primitives: `Color` (`'W'|'U'|'B'|'R'|'G'`), `Legality`

### @mtg-apps/scryfall
Fetch-based Scryfall REST client + Tagger GraphQL client. Key exports:
- `searchCards(query, page)`, `searchAllCards(query)` — paginated Scryfall search
- `getCard(id)`, `getCardByName(exact)`, `autocompleteCards(q)`
- `searchCommanders(q)` — filtered to `is:commander legal:commander`
- `getCardTags(illustrationId)` — Scryfall Tagger GraphQL (undocumented endpoint)
- `fetchAllTaggerData(onProgress?)` — bulk GraphQL pagination with deduplication
- `getBulkDataObject(type)` — Scryfall bulk data metadata

## API (lieutenant-api, port 3001, prefix `/api`)

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/cards/search?q=&page= | Search Scryfall |
| GET | /api/cards/autocomplete?q= | Card name autocomplete |
| GET | /api/cards/:id | Get card by Scryfall ID |
| GET | /api/cards/:id/tags | Tagger tags by illustration ID |
| GET | /api/commanders?q=&page= | Search legal commanders |
| GET | /api/commanders/:id | Get commander by ID |
| GET | /api/decks | List all decks |
| GET | /api/decks/:id | Get deck by ID |
| POST | /api/decks | Create deck |
| PUT | /api/decks/:id | Update deck |
| DELETE | /api/decks/:id | Delete deck |
| POST | /api/recommendations | Get card recommendations |
| GET | /api/bulk-data/status | BulkDataService download status |
| POST | /api/bulk-data/download | Trigger manual download |
| GET | /api/bulk-data/tagger/status | TaggerBulkService status |
| POST | /api/bulk-data/tagger/download | Trigger manual tagger download |

## Frontend routes (lieutenant, port 3000)

- `/` — landing page with commander search hero
- `/builder?commander=<name>` — three-panel deck builder (scaffold, not yet wired)
- `/commanders` — commander browser (placeholder)

## NestJS module graph

```
AppModule
  ├── CardsModule (exports CardsService)
  ├── DecksModule
  ├── CommandersModule (exports CommandersService)
  ├── RecommendationsModule
  │     ├── imports CardsModule
  │     └── imports CommandersModule
  └── BulkDataModule
        ├── BulkDataService   — daily cron, 05:00 UTC
        └── TaggerBulkService — weekly cron, Sundays 06:00 UTC
```

Global rate limiting: 100 req/min (default), 30 req/10s (autocomplete). Applied via `ThrottlerGuard`.

## Architecture decisions

- **In-memory deck store**: `DecksService` uses a `Map<string, Deck>`. Intended replacement: Prisma + PostgreSQL.
- **Bulk data**: Downloaded to `process.cwd()/data/` (i.e. `apps/lieutenant-api/data/`). Writes are atomic (tmp file → rename).
- **CORS**: Configured via `FRONTEND_URL` env var (default: `http://localhost:3000`).
- **Tagger GraphQL**: Undocumented endpoint at `https://tagger.scryfall.com/graphql`. May require auth headers in production.
- **Next.js image domains**: `cards.scryfall.io` and `c1.scryfall.com` whitelisted in `next.config.ts`.
- **API proxy**: Frontend rewrites `/api/*` → `http://localhost:3001/api/*` via `next.config.ts`.

## Known TODOs

- Replace in-memory `DecksService` with a real database (Prisma + PostgreSQL)
- Wire up the builder page: connect card search, deck state, and recommendations panel
- Implement commanders browser (`/commanders` is a stub)
- `deck-store` holds `commanderName: string` — upgrade to full `Commander` object once builder is wired (requires a lookup-by-name endpoint or changing autocomplete to return typed objects)
- No tests for `RecommendationsService` scoring algorithm
- Tagger auth headers may be needed in production
