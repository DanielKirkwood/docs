# Playwright Tests

Playwright tests are our primary confidence mechanism. They test complete user flows through real pages with API calls mocked at the network layer using Playwright's built-in route interception. A passing Playwright suite means the feature works as a user experiences it.

:::tip API mocking
API requests are mocked using MSW. Read the [MSW guide](./msw) to understand how handlers are structured before reading the examples below.
:::

## Structure

```
e2e/
├── playwright.config.ts
├── fixtures/
│   ├── base.ts                        # Custom test fixture — extends Playwright's test
│   └── pages/                         # Page Object Models
│       ├── ActionItemsPage.ts
│       ├── OneOffPaymentPage.ts
│       └── HomePage.ts
├── financial-actions/
│   ├── action-items.spec.ts
│   └── one-off-payment.spec.ts
├── orders/
│   └── order-management.spec.ts
└── home.spec.ts
```

The `e2e/` folder mirrors the domain structure of `features/` — tests for the `financial-actions` domain live in `e2e/financial-actions/`. This makes tests easy to find and avoids one large, unorganised spec folder.

## Playwright Config

```ts
// e2e/playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'html',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
  },
});
```

## Mock Data and Handlers

Mock data and handler definitions live in `mocks/` at the project root — not inside `e2e/`. See the [MSW guide](./msw) for the full directory structure and handler patterns.

Domain handler files export two things:
- `*Handlers` — the happy-path defaults, registered automatically via the base fixture
- `*Variants` — named overrides that individual tests import when they need a specific scenario

## The Base Fixture

The base fixture extends Playwright's `test` to register MSW handlers and reset the database before each test. Every spec file imports `test` and `expect` from `./fixtures/base` rather than from `@playwright/test` directly.

```ts
// e2e/fixtures/base.ts
import { test as base, expect } from '@playwright/test'
import { defineNetworkFixture } from '@msw/playwright'
import { handlers } from '../../mocks/handlers'
import { resetDatabase, seedDatabase } from '../../mocks/db/seed'

const network = defineNetworkFixture(handlers)

// Infer the fixture value type from the result of defineNetworkFixture
type Fixtures = {
  network: ReturnType<typeof network>
}

export const test = base.extend<Fixtures>({
  network,
  page: async ({ page }, use) => {
    resetDatabase()
    seedDatabase()
    await use(page)
  },
})

export { expect }
```

MSW prepends runtime handlers — a `network.use()` call inside a test always takes priority over the defaults registered by the fixture.

## Page Object Models

Page Object Models (POMs) encapsulate the selectors and actions for a page. They make tests readable and insulate tests from selector changes.

Because we use Blueprint, our selectors should query by **semantic role and accessible name**, not by CSS class or test ID. Blueprint guarantees correct ARIA roles on all its components.

```ts
// e2e/fixtures/pages/ActionItemsPage.ts
import type { Page, Locator } from '@playwright/test';

export class ActionItemsPage {
  private readonly page: Page;
  readonly heading: Locator;
  readonly actionItemList: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Action Items' });
    this.actionItemList = page.getByRole('list', { name: 'Action items' });
  }

  async goto() {
    await this.page.goto('/action-items');
  }

  actionItem(title: string) {
    return this.actionItemList.getByRole('listitem').filter({ hasText: title });
  }

  async startPayment(title: string) {
    await this.actionItem(title).getByRole('button', { name: 'Pay now' }).click();
  }

  async dismiss(title: string) {
    await this.actionItem(title).getByRole('button', { name: 'Dismiss' }).click();
  }
}
```

```ts
// e2e/fixtures/pages/OneOffPaymentPage.ts
import type { Page } from '@playwright/test';

export class OneOffPaymentPage {
  constructor(private page: Page) {}

  // Step 1 — details
  async fillAmount(amount: string) {
    await this.page.getByLabel('Payment amount').fill(amount);
  }

  async proceedToConfirm() {
    await this.page.getByRole('button', { name: 'Next: Confirm' }).click();
  }

  // Step 2 — confirm
  get confirmationSummary() {
    return this.page.getByRole('region', { name: 'Payment summary' });
  }

  async confirmPayment() {
    await this.page.getByRole('button', { name: 'Confirm payment' }).click();
  }

  // Step 3 — complete
  get successMessage() {
    return this.page.getByRole('alert', { name: 'Payment submitted' });
  }
}
```

## Writing Tests

Import `test` and `expect` from the base fixture. Instantiate POMs inside the test.

### Happy path

```ts
// e2e/financial-actions/one-off-payment.spec.ts
import { test, expect } from '../fixtures/base';
import { ActionItemsPage } from '../fixtures/pages/ActionItemsPage';
import { OneOffPaymentPage } from '../fixtures/pages/OneOffPaymentPage';

test.describe('One-off payment flow', () => {
  test('completes a one-off payment from start to finish', async ({ page }) => {
    const actionItemsPage = new ActionItemsPage(page);
    const paymentPage = new OneOffPaymentPage(page);

    // Start from action items list
    await actionItemsPage.goto();
    await expect(actionItemsPage.heading).toBeVisible();
    await expect(actionItemsPage.actionItem('Make a one-off payment of £500')).toBeVisible();

    // Step 1 — start the payment
    await actionItemsPage.startPayment('Make a one-off payment of £500');
    await expect(page).toHaveURL(/\/action-items\/ai-1\/pay\/one-off/);

    // Step 2 — confirm details
    await paymentPage.proceedToConfirm();
    await expect(paymentPage.confirmationSummary).toContainText('£500.00');

    // Step 3 — submit
    await paymentPage.confirmPayment();

    // Assert success and redirect
    await expect(paymentPage.successMessage).toBeVisible();
    await expect(page).toHaveURL('/action-items');
  });
});
```

### Error states

```ts
import { http, HttpResponse } from 'msw'
```

```ts
test('shows an error when the payment API fails', async ({ page, network }) => {
  const actionItemsPage = new ActionItemsPage(page);
  const paymentPage = new OneOffPaymentPage(page);

  await network.use(
    http.post('/api/payments/one-off', () =>
      new HttpResponse(null, { status: 500 }))
  );

  await actionItemsPage.goto();
  await actionItemsPage.startPayment('Make a one-off payment of £500');
  await paymentPage.proceedToConfirm();
  await paymentPage.confirmPayment();

  // Error message should appear — the Blueprint Alert component
  await expect(page.getByRole('alert')).toContainText('Failed to submit payment');
  // User should remain on the confirm page, not redirect
  await expect(page).toHaveURL(/\/pay\/one-off\/confirm/);
});
```

### Feature flags

Override the feature flags endpoint to test flag-gated behaviour:

```ts
import { http, HttpResponse } from 'msw'
```

```ts
test('bulk export button is visible when flag is enabled', async ({ page, network }) => {
  await network.use(
    http.get('/api/features', () =>
      HttpResponse.json({
        'orders.bulk-export': { isEnabled: true, data: { maxRows: 1000, formats: ['csv'] } },
      })
    )
  );

  await page.goto('/orders');
  await expect(page.getByRole('button', { name: 'Export' })).toBeVisible();
});

test('bulk export button is hidden when flag is disabled', async ({ page }) => {
  // Default handlers have the flag disabled — no override needed
  await page.goto('/orders');
  await expect(page.getByRole('button', { name: 'Export' })).not.toBeVisible();
});
```

### Loading states

Test that skeletons appear before content by throttling the API response:

```ts
import { http, HttpResponse } from 'msw'
import { createActionItemList } from '../../mocks/handlers/action-items/fixtures'
```

```ts
test('shows skeleton while action items are loading', async ({ page, network }) => {
  await network.use(
    http.get('/api/action-items', async () => {
      await new Promise(resolve => setTimeout(resolve, 500));
      return HttpResponse.json(createActionItemList());
    })
  );

  await page.goto('/action-items');

  // Skeleton should be visible before data arrives
  await expect(page.getByTestId('action-items-skeleton')).toBeVisible();

  // Content should appear after data loads
  await expect(page.getByRole('heading', { name: 'Action Items' })).toBeVisible();
  await expect(page.getByTestId('action-items-skeleton')).not.toBeVisible();
});
```

### Wizard back navigation and data persistence

Test that navigating back in a wizard preserves data:

```ts
test('preserves form data when navigating back through the wizard', async ({ page }) => {
  await page.goto('/action-items');
  await page.getByRole('button', { name: 'Pay now' }).first().click();

  // Fill step 1
  await page.getByLabel('Reference').fill('My ISA contribution');
  await page.getByRole('button', { name: 'Next: Confirm' }).click();

  // Go back
  await page.getByRole('button', { name: 'Back' }).click();

  // Step 1 data should still be there
  await expect(page.getByLabel('Reference')).toHaveValue('My ISA contribution');
});
```

## Selector Guidelines

Because Blueprint provides semantic markup, prefer accessible selectors over CSS selectors or data-testid attributes:

```ts
// ✓ Prefer — semantic, resilient to markup changes
page.getByRole('button', { name: 'Create order' })
page.getByLabel('Customer name')
page.getByRole('alert')
page.getByRole('heading', { name: 'Order Details' })
page.getByRole('listitem').filter({ hasText: 'Order #123' })

// ✓ Acceptable — when semantic queries are not sufficient
page.getByTestId('action-items-skeleton')   // for loading states with no semantic role

// ✗ Avoid — brittle, couples tests to implementation
page.locator('.order-card')
page.locator('[class*="Button"]')
page.locator('#submit-btn')
```

Add `data-testid` attributes sparingly — only when the element has no meaningful semantic role (e.g. skeleton loaders, layout containers that need to be asserted on).

## What a Good Playwright Test Covers

Each spec file for a domain should cover:

| Scenario | Test |
|---|---|
| Happy path — full flow from start to finish | One test per main flow |
| API error — submission fails | Error message shown, user not redirected |
| Validation error — invalid form input | Field error shown, form not submitted |
| Loading state — skeleton before content | Skeleton visible, then replaced by content |
| Feature flag on — gated feature visible | Correct UI shows when flag is enabled |
| Feature flag off — gated feature hidden | Feature absent when flag is disabled |
| Navigation guard — direct URL access to step 3 | Redirects to step 1 |
| Back navigation — data persists | Wizard data still present after going back |

You do not need 100% coverage of every edge case — that is what the unit tests are for. Focus on the flows a real user would take.
