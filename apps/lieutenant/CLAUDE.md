# lieutenant (Next.js frontend)

Next.js 15 app router frontend for the Commander deck builder.

## Stack

- **Framework**: Next.js 15.2, React 19, TypeScript 5.4
- **Styling**: Tailwind CSS 3.4 with MTG color identity palette (see `tailwind.config.ts`)
- **State**: Zustand (`deck-store`) for deck state; React Query for server/async state
- **Package manager**: pnpm (workspace package `lieutenant`)

## Project structure

```
src/
├── app/
│   ├── layout.tsx              # Root layout: nav header, dark theme
│   ├── page.tsx                # Landing page with commander search hero
│   ├── providers.tsx           # ReactQueryProvider setup
│   ├── _components/
│   │   └── HomeSearch.tsx      # Wires CommanderSearch → deck store → /builder
│   ├── builder/
│   │   └── page.tsx            # Three-panel scaffold (not yet wired)
│   └── commanders/
│       └── page.tsx            # Stub — "coming soon"
├── components/
│   └── CommanderSearch.tsx     # Full autocomplete: keyboard nav, a11y, rate-limit feedback
├── hooks/
│   ├── useCommanderAutocomplete.ts  # React Query hook with debounce + 429 handling
│   └── useDebounce.ts              # Generic debounce hook
└── stores/
    └── deck-store.ts           # Zustand store: commanderName, deck cards (future)
```

## API

All `/api/*` requests are proxied to `http://localhost:3001/api` via rewrites in `next.config.ts`. No separate API client — fetch calls live in hooks.

## State management conventions

| Concern | Tool | Location |
|---------|------|----------|
| Deck composition (commander, cards) | Zustand `useDeckStore` | `stores/deck-store.ts` |
| Search/autocomplete results | React Query | hooks |
| UI state (dropdowns, focus) | `useState` | component-local |

## Completed features

- Commander autocomplete search with keyboard navigation and accessibility
- Landing page with CTA to builder
- React Query setup with 30s stale time

## Incomplete / stub

- **Builder page** (`/builder`): three-column layout exists but panels are not wired — no card search, no deck state, no recommendations
- **Commanders browser** (`/commanders`): placeholder text only
- **deck-store**: currently stores only `commanderName: string`. When wiring the builder, upgrade to a full `Commander` object (needs a lookup-by-name API endpoint) and add `cards`, `deckId`, etc.

## Types

Use `@mtg-apps/types` for all shared domain types (`Commander`, `Deck`, `ScryfallCard`, etc.). Avoid defining inline interfaces that duplicate shared types.

## Dev

```bash
pnpm --filter lieutenant dev    # http://localhost:3000
pnpm --filter lieutenant build
pnpm --filter lieutenant lint
```
