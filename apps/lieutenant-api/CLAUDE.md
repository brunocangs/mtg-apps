# lieutenant-api (NestJS backend)

NestJS 10 REST API for the Commander deck builder. Runs on port 3001 with prefix `/api`.

## Stack

- **Framework**: NestJS 10, TypeScript 5.4
- **Rate limiting**: `@nestjs/throttler` — 100 req/min (default), 30 req/10s (autocomplete)
- **Scheduling**: `@nestjs/schedule` for bulk data cron jobs
- **Storage**: In-memory `Map` for decks (no database yet)

## Module structure

```
src/
├── app.module.ts              # Root: imports all modules, global ThrottlerGuard
├── cards/                     # Thin proxy to @mtg-apps/scryfall search + tags
├── commanders/                # Commander search + color-identity utilities
├── decks/                     # CRUD, in-memory Map store
├── recommendations/           # Scoring algorithm: EDHREC + keywords + Tagger tags
└── bulk-data/
    ├── bulk-data.service.ts   # HTTP stream download (Scryfall bulk JSON)
    └── tagger-bulk.service.ts # GraphQL pagination download (Scryfall Tagger tags)
```

## Key services

### CardsService
Thin wrapper over `@mtg-apps/scryfall`: `search()`, `getById()`, `autocomplete()`, `getTags()`. No domain logic — exists to allow future caching/validation without touching the controller.

### CommandersService
Wraps commander-specific search + provides color-identity utilities used by `RecommendationsService`:
- `buildColorIdentityQuery(colors)` — builds Scryfall `id<=WUBRG legal:commander` query
- `isColorLegal(card, commander)` — checks color identity subset
- `isFormatLegal(card)` — checks `legalities.commander === 'legal'`

### DecksService
In-memory CRUD. `Map<string, Deck>` — **data is lost on restart**. Replace with Prisma + PostgreSQL when persistence is needed.

### RecommendationsService
Scores up to 60 candidates against a commander on a 0–1 scale:

| Signal | Weight | Notes |
|--------|--------|-------|
| EDHREC rank | 0–0.4 | `max(0, 1 - rank/20000) * 0.4` |
| Oracle text keywords | +0.1 each | draw, ramp, removal, protection, combo, staple, value_engine |
| Tagger tag overlap | +0.15 | Commander tags fetched once; candidate tags fetched per card |
| Strategy keyword | +0.2 | Substring match in oracle text or type line |
| Final clamp | `Math.min(1, score)` | |

Commander tags are fetched **once** before scoring (not per candidate). Candidate tags still require one API call each (up to 60 calls per request). Returns top 30 results.

### BulkDataService
Downloads Scryfall oracle_cards JSON bulk export. Cron: daily at **05:00 UTC**.
- Atomic writes: stream to `.tmp`, rename on success, delete `.tmp` on failure
- State machine: `idle | downloading | done | error`
- Recovers state from disk on startup (`getStatus()`)

### TaggerBulkService
Downloads Scryfall Tagger tag data via GraphQL pagination. Cron: weekly on **Sundays 06:00 UTC**.
- Same state machine pattern as BulkDataService
- Data stored at `data/card_tags.json`

Both services write to `process.cwd()/data/` (i.e. `apps/lieutenant-api/data/`).

## Environment variables

| Var | Default | Description |
|-----|---------|-------------|
| `FRONTEND_URL` | `http://localhost:3000` | CORS allowed origin |
| `PORT` | `3001` | Server port |

## Dev

```bash
pnpm --filter lieutenant-api dev    # http://localhost:3001
pnpm --filter lieutenant-api build
pnpm --filter lieutenant-api test
pnpm --filter lieutenant-api test:e2e
```

## Known TODOs

- Replace `DecksService` in-memory store with Prisma + PostgreSQL
- Cache `CardsService.getTags()` results — currently 1 HTTP call per candidate card per recommendation request
- Add tests for `RecommendationsService` scoring algorithm
- Tagger GraphQL endpoint is undocumented; may require auth headers in production
