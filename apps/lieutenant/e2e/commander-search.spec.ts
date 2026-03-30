import { test, expect, type Page } from '@playwright/test';

// ── Mock helpers ──────────────────────────────────────────────────────────────

const SUGGESTIONS = [
  "Atraxa, Praetors' Voice",
  'Breya, Etherium Shaper',
  'Thrasios, Triton Hero',
];

async function mockSuggestions(page: Page, names: string[] = SUGGESTIONS) {
  await page.route('/api/commanders/autocomplete*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(names) }),
  );
}

async function mock429(page: Page) {
  await page.route('/api/commanders/autocomplete*', (route) =>
    route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ statusCode: 429 }) }),
  );
}

async function mockNetworkError(page: Page) {
  await page.route('/api/commanders/autocomplete*', (route) => route.abort('failed'));
}

const searchInput = (page: Page) => page.getByRole('combobox', { name: /commander/i });
const listbox = (page: Page) => page.getByRole('listbox');

// ── Suggestions ───────────────────────────────────────────────────────────────

test.describe('suggestions', () => {
  test('appear after typing 2+ characters', async ({ page }) => {
    await mockSuggestions(page);
    await page.goto('/');

    await searchInput(page).fill('At');

    await expect(listbox(page)).toBeVisible();
    await expect(page.getByRole('option', { name: SUGGESTIONS[0] })).toBeVisible();
    await expect(page.getByRole('option', { name: SUGGESTIONS[1] })).toBeVisible();
  });

  test('do not appear for a single character', async ({ page }) => {
    let requestCount = 0;
    await page.route('/api/commanders/autocomplete*', (route) => {
      requestCount++;
      route.fulfill({ json: SUGGESTIONS });
    });
    await page.goto('/');

    await searchInput(page).fill('A');
    await page.waitForTimeout(400);

    await expect(listbox(page)).not.toBeVisible();
    expect(requestCount).toBe(0);
  });

  test('disappear when query is cleared', async ({ page }) => {
    await mockSuggestions(page);
    await page.goto('/');

    await searchInput(page).fill('At');
    await expect(listbox(page)).toBeVisible();

    await searchInput(page).clear();
    await expect(listbox(page)).not.toBeVisible();
  });
});

// ── Debounce ──────────────────────────────────────────────────────────────────

test.describe('debounce', () => {
  test('fires exactly one request per keystroke burst', async ({ page }) => {
    let requestCount = 0;
    await page.route('/api/commanders/autocomplete*', (route) => {
      requestCount++;
      route.fulfill({ json: SUGGESTIONS });
    });
    await page.goto('/');

    const input = searchInput(page);
    // Type without waiting between keystrokes
    await input.pressSequentially('Atraxa', { delay: 30 });
    // Wait beyond debounce window
    await page.waitForTimeout(450);

    expect(requestCount).toBe(1);
  });
});

// ── Keyboard navigation ───────────────────────────────────────────────────────

test.describe('keyboard navigation', () => {
  test.beforeEach(async ({ page }) => {
    await mockSuggestions(page);
    await page.goto('/');
    await searchInput(page).fill('At');
    await expect(listbox(page)).toBeVisible();
  });

  test('ArrowDown highlights the first option', async ({ page }) => {
    await searchInput(page).press('ArrowDown');
    await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
  });

  test('ArrowDown wraps from last to first', async ({ page }) => {
    // Press ArrowDown 4 times with 3 items → wraps to index 0
    for (let i = 0; i < 4; i++) await searchInput(page).press('ArrowDown');
    await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
  });

  test('ArrowUp from no selection wraps to last item', async ({ page }) => {
    await searchInput(page).press('ArrowUp');
    await expect(page.getByRole('option').last()).toHaveAttribute('aria-selected', 'true');
  });

  test('Enter selects highlighted option and navigates to builder', async ({ page }) => {
    await searchInput(page).press('ArrowDown');
    await searchInput(page).press('Enter');

    await expect(page).toHaveURL(/\/builder\?commander=/);
    const url1 = new URL(page.url());
    expect(decodeURIComponent(url1.searchParams.get('commander') ?? '')).toBe(SUGGESTIONS[0]);
  });

  test('Enter with no highlight selects the first option', async ({ page }) => {
    await searchInput(page).press('Enter');

    await expect(page).toHaveURL(/\/builder\?commander=/);
    const url2 = new URL(page.url());
    expect(decodeURIComponent(url2.searchParams.get('commander') ?? '')).toBe(SUGGESTIONS[0]);
  });

  test('Escape closes dropdown without navigating', async ({ page }) => {
    await searchInput(page).press('Escape');

    await expect(listbox(page)).not.toBeVisible();
    await expect(page).toHaveURL('/');
  });
});

// ── Click selection ───────────────────────────────────────────────────────────

test.describe('click selection', () => {
  test('clicking a suggestion navigates to the builder', async ({ page }) => {
    await mockSuggestions(page);
    await page.goto('/');

    await searchInput(page).fill('At');
    await expect(listbox(page)).toBeVisible();

    await page.getByRole('option', { name: SUGGESTIONS[0] }).click();

    await expect(page).toHaveURL(/\/builder\?commander=/);
    const url3 = new URL(page.url());
    expect(decodeURIComponent(url3.searchParams.get('commander') ?? '')).toBe(SUGGESTIONS[0]);
  });
});

// ── Error states ──────────────────────────────────────────────────────────────

test.describe('error states', () => {
  test('shows rate-limit message on 429', async ({ page }) => {
    await mock429(page);
    await page.goto('/');

    await searchInput(page).fill('At');
    await expect(page.getByText(/too many searches/i)).toBeVisible();
    await expect(listbox(page)).not.toBeVisible();
  });

  test('shows error message on network failure', async ({ page }) => {
    await mockNetworkError(page);
    await page.goto('/');

    await searchInput(page).fill('At');
    await expect(page.getByText(/search unavailable/i)).toBeVisible();
  });
});

// ── Builder page ──────────────────────────────────────────────────────────────

test.describe('builder page', () => {
  test('shows commander name from URL param', async ({ page }) => {
    // Builder resolves commander name via API — mock the search endpoint
    await page.route(
      (url) => url.pathname === '/api/commanders',
      (route) =>
        route.fulfill({
          json: {
            object: 'list',
            has_more: false,
            data: [
              {
                id: 'atraxa-001',
                oracle_id: 'atraxa-oracle',
                name: "Atraxa, Praetors' Voice",
                lang: 'en',
                released_at: '2016-11-11',
                uri: '',
                scryfall_uri: '',
                layout: 'normal',
                mana_cost: '{G}{W}{U}{B}',
                cmc: 4,
                type_line: 'Legendary Creature — Phyrexian Angel Horror',
                color_identity: ['W', 'U', 'B', 'G'],
                keywords: [],
                legalities: { commander: 'legal' },
                image_uris: {
                  small: 'https://cards.scryfall.io/small/atraxa.jpg',
                  normal: 'https://cards.scryfall.io/normal/atraxa.jpg',
                  large: 'https://cards.scryfall.io/large/atraxa.jpg',
                  png: 'https://cards.scryfall.io/png/atraxa.png',
                  art_crop: 'https://cards.scryfall.io/art_crop/atraxa.jpg',
                  border_crop: 'https://cards.scryfall.io/border_crop/atraxa.jpg',
                },
                prices: {},
                related_uris: {},
                purchase_uris: {},
                set: 'cm2',
                set_name: 'Test',
                rarity: 'mythic',
              },
            ],
          },
        }),
    );
    await page.route('/api/recommendations', (route) => route.fulfill({ json: [] }));

    await page.goto("/builder?commander=Atraxa%2C+Praetors'+Voice");
    await expect(page.getByText(/Atraxa, Praetors' Voice/)).toBeVisible();
  });
});
