import { test, expect, type Page } from '@playwright/test';

// ── 1×1 transparent PNG (prevents external image requests) ──────────────────
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

// ── Card factory ────────────────────────────────────────────────────────────

function makeCard(overrides: { id: string; name: string; type_line: string; [k: string]: unknown }) {
  return {
    oracle_id: `oracle-${overrides.id}`,
    lang: 'en',
    released_at: '2024-01-01',
    uri: '',
    scryfall_uri: '',
    layout: 'normal',
    cmc: 0,
    color_identity: [] as string[],
    keywords: [] as string[],
    legalities: { commander: 'legal' },
    image_uris: {
      small: `https://cards.scryfall.io/small/${overrides.id}.jpg`,
      normal: `https://cards.scryfall.io/normal/${overrides.id}.jpg`,
      large: `https://cards.scryfall.io/large/${overrides.id}.jpg`,
      png: `https://cards.scryfall.io/png/${overrides.id}.png`,
      art_crop: `https://cards.scryfall.io/art_crop/${overrides.id}.jpg`,
      border_crop: `https://cards.scryfall.io/border_crop/${overrides.id}.jpg`,
    },
    prices: {},
    related_uris: {},
    purchase_uris: {},
    set: 'test',
    set_name: 'Test Set',
    rarity: 'rare',
    ...overrides,
  };
}

// ── Mock data ───────────────────────────────────────────────────────────────

const ATRAXA = makeCard({
  id: 'atraxa-001',
  name: "Atraxa, Praetors' Voice",
  type_line: 'Legendary Creature — Phyrexian Angel Horror',
  mana_cost: '{G}{W}{U}{B}',
  cmc: 4,
  color_identity: ['W', 'U', 'B', 'G'],
  colors: ['W', 'U', 'B', 'G'],
  rarity: 'mythic',
});

const SOL_RING = makeCard({
  id: 'sol-ring-001',
  name: 'Sol Ring',
  type_line: 'Artifact',
  mana_cost: '{1}',
  cmc: 1,
  oracle_text: '{T}: Add {C}{C}.',
});

const SWORDS = makeCard({
  id: 'swords-001',
  name: 'Swords to Plowshares',
  type_line: 'Instant',
  mana_cost: '{W}',
  cmc: 1,
  color_identity: ['W'],
  oracle_text: 'Exile target creature. Its controller gains life equal to its power.',
});

const DEEPGLOW_SKATE = makeCard({
  id: 'deepglow-001',
  name: 'Deepglow Skate',
  type_line: 'Creature — Fish',
  mana_cost: '{4}{U}',
  cmc: 5,
  color_identity: ['U'],
  oracle_text: 'When Deepglow Skate enters the battlefield, double the number of each kind of counter on any number of permanents.',
});

const FOREST = makeCard({
  id: 'forest-001',
  name: 'Forest',
  type_line: 'Basic Land — Forest',
  color_identity: ['G'],
});

const RECOMMENDATIONS = [
  { card: DEEPGLOW_SKATE, score: 0.85, reasons: ['synergy', 'value_engine'], relatedTags: [] },
  { card: SOL_RING, score: 0.72, reasons: ['staple', 'ramp'], relatedTags: [] },
  { card: SWORDS, score: 0.65, reasons: ['removal', 'staple'], relatedTags: [] },
];

// ── Helpers ─────────────────────────────────────────────────────────────────

function scryfallList(cards: unknown[]) {
  return { object: 'list', total_cards: cards.length, has_more: false, data: cards };
}

async function mockAll(page: Page) {
  await page.route('/_next/image*', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }),
  );
  await page.route(
    (url) => url.pathname === '/api/commanders',
    (route) => route.fulfill({ json: scryfallList([ATRAXA]) }),
  );
  await page.route('/api/cards/search*', (route) =>
    route.fulfill({ json: scryfallList([SOL_RING, SWORDS, FOREST]) }),
  );
  await page.route('/api/recommendations', (route) =>
    route.fulfill({ json: RECOMMENDATIONS }),
  );
}

const BUILDER_URL = "/builder?commander=Atraxa%2C+Praetors'+Voice";

async function setupBuilder(page: Page) {
  await mockAll(page);
  await page.goto(BUILDER_URL);
  await expect(deckPanel(page).getByText("Atraxa, Praetors' Voice")).toBeVisible();
}

// Panel scoped locators
const searchPanel = (page: Page) =>
  page.locator('aside').filter({ has: page.locator('h2', { hasText: 'Card Search' }) });
const deckPanel = (page: Page) => page.locator('section');
const recsPanel = (page: Page) =>
  page.locator('aside').filter({ has: page.locator('h2', { hasText: 'Recommendations' }) });

// ── Commander resolution ────────────────────────────────────────────────────

test.describe('commander resolution', () => {
  test('resolves commander and shows header with name and type', async ({ page }) => {
    await mockAll(page);
    await page.goto(BUILDER_URL);

    const deck = deckPanel(page);
    await expect(deck.getByText("Atraxa, Praetors' Voice")).toBeVisible();
    await expect(deck.getByText('Legendary Creature — Phyrexian Angel Horror')).toBeVisible();
  });

  test('shows placeholder when no commander param', async ({ page }) => {
    await mockAll(page);
    await page.goto('/builder');

    await expect(page.getByText('Select a commander to get started.')).toBeVisible();
    await expect(page.getByText('Synergy suggestions will appear here.')).toBeVisible();
  });
});

// ── Recommendations panel ───────────────────────────────────────────────────

test.describe('recommendations', () => {
  test('loads and displays recommendations after commander resolves', async ({ page }) => {
    await setupBuilder(page);

    const panel = recsPanel(page);
    await expect(panel.getByText('Deepglow Skate')).toBeVisible();
    await expect(panel.getByText('Sol Ring')).toBeVisible();
    await expect(panel.getByText('Swords to Plowshares')).toBeVisible();
  });

  test('shows score percentage and reason chips', async ({ page }) => {
    await setupBuilder(page);

    const panel = recsPanel(page);
    await expect(panel.getByText('85%')).toBeVisible();
    // "Value" only appears as chip label (section header is "Value Engine")
    await expect(panel.getByText('Value')).toBeVisible();
    // Synergy section header is visible
    await expect(panel.getByRole('button', { name: /Synergy/i })).toBeVisible();
  });

  test('adding a recommendation adds it to the deck list', async ({ page }) => {
    await setupBuilder(page);

    await expect(recsPanel(page).getByText('Deepglow Skate')).toBeVisible();
    await recsPanel(page).getByLabel('Add Deepglow Skate').click({ force: true });

    await expect(deckPanel(page).getByText('Deck (1/99)')).toBeVisible();
    await expect(deckPanel(page).getByText('Creatures (1)')).toBeVisible();
  });

  test('strategy filter sends keyword to API', async ({ page }) => {
    const recBodies: string[] = [];

    await page.route('/_next/image*', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }),
    );
    await page.route(
      (url) => url.pathname === '/api/commanders',
      (route) => route.fulfill({ json: scryfallList([ATRAXA]) }),
    );
    await page.route('/api/cards/search*', (route) =>
      route.fulfill({ json: scryfallList([SOL_RING]) }),
    );
    await page.route('/api/recommendations', async (route) => {
      recBodies.push(route.request().postData() ?? '');
      await route.fulfill({ json: RECOMMENDATIONS });
    });

    await page.goto(BUILDER_URL);
    await expect(recsPanel(page).getByText('Deepglow Skate')).toBeVisible();
    const prevCount = recBodies.length;

    // Open the filter input first
    await recsPanel(page).getByLabel('Toggle strategy filter').click();
    await recsPanel(page).getByPlaceholder('Filter by strategy…').fill('proliferate');

    // Wait for debounce (600ms) + request round-trip
    await page.waitForTimeout(900);

    expect(recBodies.length).toBeGreaterThan(prevCount);
    const lastBody = JSON.parse(recBodies[recBodies.length - 1]);
    expect(lastBody.strategy).toBe('proliferate');
  });
});

// ── Recommendation sections ─────────────────────────────────────────────────

test.describe('sections', () => {
  test('groups recommendations into labeled sections', async ({ page }) => {
    await setupBuilder(page);
    const panel = recsPanel(page);

    // Deepglow Skate primary reason = 'synergy' → Synergy section
    await expect(panel.getByRole('button', { name: /Synergy/i })).toBeVisible();
    // Sol Ring primary reason = 'staple' → Staples section
    await expect(panel.getByRole('button', { name: /Staples/i })).toBeVisible();
    // Swords primary reason = 'removal' → Removal section
    await expect(panel.getByRole('button', { name: /Removal/i })).toBeVisible();
  });

  test('collapsing a section hides its cards', async ({ page }) => {
    await setupBuilder(page);
    const panel = recsPanel(page);

    await expect(panel.getByText('Deepglow Skate')).toBeVisible();

    // Click the Synergy section header to collapse it
    await panel.getByRole('button', { name: /Synergy/i }).click();
    await expect(panel.getByText('Deepglow Skate')).not.toBeVisible();

    // Other sections still visible
    await expect(panel.getByText('Sol Ring')).toBeVisible();
  });

  test('expanding a collapsed section reveals its cards', async ({ page }) => {
    await setupBuilder(page);
    const panel = recsPanel(page);

    await panel.getByRole('button', { name: /Synergy/i }).click();
    await expect(panel.getByText('Deepglow Skate')).not.toBeVisible();

    await panel.getByRole('button', { name: /Synergy/i }).click();
    await expect(panel.getByText('Deepglow Skate')).toBeVisible();
  });
});

// ── Card detail dialog ──────────────────────────────────────────────────────

test.describe('card detail dialog', () => {
  test('clicking a recommendation card opens the detail dialog', async ({ page }) => {
    await setupBuilder(page);

    await recsPanel(page).getByLabel('View Deepglow Skate').click();

    await expect(page.getByTestId('card-detail-dialog')).toBeVisible();
    await expect(page.getByText(/When Deepglow Skate enters the battlefield/)).toBeVisible();
  });

  test('dialog shows card name, type line, and score', async ({ page }) => {
    await setupBuilder(page);

    await recsPanel(page).getByLabel('View Deepglow Skate').click();

    const dialog = page.getByTestId('card-detail-dialog');
    await expect(dialog.getByRole('heading', { name: 'Deepglow Skate' })).toBeVisible();
    await expect(dialog.getByText('Creature — Fish')).toBeVisible();
    await expect(dialog.getByText('85%')).toBeVisible();
  });

  test('pressing Escape closes the dialog', async ({ page }) => {
    await setupBuilder(page);

    await recsPanel(page).getByLabel('View Deepglow Skate').click();
    await expect(page.getByTestId('card-detail-dialog')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('card-detail-dialog')).not.toBeVisible();
  });

  test('clicking the backdrop closes the dialog', async ({ page }) => {
    await setupBuilder(page);

    await recsPanel(page).getByLabel('View Deepglow Skate').click();
    await expect(page.getByTestId('card-detail-dialog')).toBeVisible();

    // Click the backdrop (the dialog container itself, outside the inner panel)
    await page.getByTestId('card-detail-dialog').click({ position: { x: 10, y: 10 } });
    await expect(page.getByTestId('card-detail-dialog')).not.toBeVisible();
  });

  test('clicking a card search result opens the detail dialog', async ({ page }) => {
    await setupBuilder(page);

    await searchPanel(page).getByPlaceholder('Search cards…').fill('sol');
    await expect(searchPanel(page).getByText('Sol Ring')).toBeVisible();

    await searchPanel(page).getByLabel('View Sol Ring').click();

    const dialog = page.getByTestId('card-detail-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Sol Ring' })).toBeVisible();
    await expect(dialog.getByText('{T}: Add {C}{C}.')).toBeVisible();
  });

  test('dialog "Add to deck" button adds card and closes dialog', async ({ page }) => {
    await setupBuilder(page);

    await recsPanel(page).getByLabel('View Deepglow Skate').click();
    await expect(page.getByTestId('card-detail-dialog')).toBeVisible();

    await page.getByTestId('card-detail-dialog').getByRole('button', { name: 'Add to deck' }).click();

    await expect(page.getByTestId('card-detail-dialog')).not.toBeVisible();
    await expect(deckPanel(page).getByText('Deck (1/99)')).toBeVisible();
  });
});

// ── Card search panel ───────────────────────────────────────────────────────

test.describe('card search', () => {
  test('shows results after typing', async ({ page }) => {
    await setupBuilder(page);

    const panel = searchPanel(page);
    await panel.getByPlaceholder('Search cards…').fill('sol');

    await expect(panel.getByText('Sol Ring')).toBeVisible();
    await expect(panel.getByText('Swords to Plowshares')).toBeVisible();
  });

  test('adding a card updates deck list', async ({ page }) => {
    await setupBuilder(page);

    const search = searchPanel(page);
    await search.getByPlaceholder('Search cards…').fill('sol');
    await expect(search.getByText('Sol Ring')).toBeVisible();

    await search.getByLabel('Add Sol Ring').click({ force: true });

    await expect(deckPanel(page).getByText('Deck (1/99)')).toBeVisible();
    await expect(deckPanel(page).getByText('Artifacts (1)')).toBeVisible();
  });

  test('shows no-results message for empty response', async ({ page }) => {
    await mockAll(page);
    // Override card search to return empty
    await page.route('/api/cards/search*', (route) =>
      route.fulfill({ json: scryfallList([]) }),
    );

    await page.goto(BUILDER_URL);
    await expect(deckPanel(page).getByText("Atraxa, Praetors' Voice")).toBeVisible();

    await searchPanel(page).getByPlaceholder('Search cards…').fill('zzzzzzz');
    await expect(searchPanel(page).getByText(/no results/i)).toBeVisible();
  });
});

// ── Deck list ───────────────────────────────────────────────────────────────

test.describe('deck list', () => {
  test('groups cards by category', async ({ page }) => {
    await setupBuilder(page);

    const search = searchPanel(page);
    await search.getByPlaceholder('Search cards…').fill('sol');
    await expect(search.getByText('Sol Ring')).toBeVisible();

    // Add an artifact and an instant
    await search.getByLabel('Add Sol Ring').click({ force: true });
    await search.getByLabel('Add Swords to Plowshares').click({ force: true });

    const deck = deckPanel(page);
    await expect(deck.getByText('Deck (2/99)')).toBeVisible();
    await expect(deck.getByText('Artifacts (1)')).toBeVisible();
    await expect(deck.getByText('Instants (1)')).toBeVisible();
  });

  test('removing a card decrements count', async ({ page }) => {
    await setupBuilder(page);

    const search = searchPanel(page);
    await search.getByPlaceholder('Search cards…').fill('sol');
    await expect(search.getByText('Sol Ring')).toBeVisible();

    await search.getByLabel('Add Sol Ring').click({ force: true });
    await expect(deckPanel(page).getByText('Deck (1/99)')).toBeVisible();

    await deckPanel(page).getByLabel('Remove Sol Ring').click({ force: true });
    await expect(deckPanel(page).getByText('Deck (0/99)')).toBeVisible();
  });

  test('prevents duplicate non-basic cards', async ({ page }) => {
    await setupBuilder(page);

    const search = searchPanel(page);
    await search.getByPlaceholder('Search cards…').fill('sol');
    await expect(search.getByText('Sol Ring')).toBeVisible();

    await search.getByLabel('Add Sol Ring').click({ force: true });
    await search.getByLabel('Add Sol Ring').click({ force: true });

    // Count should still be 1 — duplicates rejected
    await expect(deckPanel(page).getByText('Deck (1/99)')).toBeVisible();
  });
});

// ── Integration ─────────────────────────────────────────────────────────────

test.describe('integration', () => {
  test('added cards appear in currentCardIds for recommendation requests', async ({ page }) => {
    const recBodies: string[] = [];

    await page.route('/_next/image*', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }),
    );
    await page.route(
      (url) => url.pathname === '/api/commanders',
      (route) => route.fulfill({ json: scryfallList([ATRAXA]) }),
    );
    await page.route('/api/cards/search*', (route) =>
      route.fulfill({ json: scryfallList([SOL_RING, SWORDS]) }),
    );
    await page.route('/api/recommendations', async (route) => {
      recBodies.push(route.request().postData() ?? '');
      await route.fulfill({ json: RECOMMENDATIONS });
    });

    await page.goto(BUILDER_URL);
    await expect(deckPanel(page).getByText("Atraxa, Praetors' Voice")).toBeVisible();
    await expect(recsPanel(page).getByText('Deepglow Skate')).toBeVisible();

    // Initial request should have empty currentCardIds
    const initialBody = JSON.parse(recBodies[0]);
    expect(initialBody.currentCardIds).toEqual([]);

    // Add a card from search
    const search = searchPanel(page);
    await search.getByPlaceholder('Search cards…').fill('sol');
    await expect(search.getByText('Sol Ring')).toBeVisible();
    await search.getByLabel('Add Sol Ring').click({ force: true });

    // Wait for debounce (500ms) + network round-trip
    await page.waitForTimeout(800);

    // New request should include the added card's ID
    const lastBody = JSON.parse(recBodies[recBodies.length - 1]);
    expect(lastBody.currentCardIds).toContain('sol-ring-001');
  });
});
