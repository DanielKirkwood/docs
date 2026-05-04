# Testing

## Philosophy

Our testing strategy is shaped by one core fact: we build on top of **Blueprint**, our internal UI library. Blueprint ships accessible, pre-tested components. When we use a `Button`, `Alert`, or `Section` from Blueprint, we are not responsible for testing that those components render or behave correctly — Blueprint's own test suite does that.

What we are responsible for testing is the **behaviour our code adds**: the business logic, the user flows, the data transformations, and the state transitions that are ours.

This leads to a deliberately different testing pyramid from a typical React application.

## Our Testing Pyramid

```
          ┌─────────────────────┐
          │   Playwright (E2E)  │  ← Primary confidence mechanism
          │   + MSW API mocks   │
          ├─────────────────────┤
          │   renderHook        │  ← Custom hooks (wizard, form state)
          ├─────────────────────┤
          │   Jest (unit)       │  ← Pure TypeScript: utils, helpers, schemas
          └─────────────────────┘
          (No component unit tests)
```

**Playwright tests** are our primary confidence mechanism. They test complete user flows through real pages, with API calls mocked at the network level using MSW. A passing Playwright suite gives us confidence the feature works end-to-end.

**Jest unit tests** cover pure TypeScript — functions that transform data, validate inputs, parse parameters, or format output. These have no React dependency and are fast and reliable.

**`renderHook` tests** cover custom hooks that contain non-trivial logic: wizard context hooks, form helpers, anything where the state transitions inside the hook matter.

## What We Do Not Test

| What | Why |
|---|---|
| Blueprint components (`Button`, `Alert`, etc.) | Blueprint's own test suite covers this |
| Component rendering output | Brittle, low confidence, tests implementation not behaviour |
| Whether a CSS class is applied | Implementation detail — use Playwright visual assertions if appearance matters |
| React Query internals | Tested by the library |
| `useSuspenseQuery` calls directly | Covered by Playwright — the component either shows data or a skeleton |
| Snapshot tests | Couple tests to markup structure, break on every Blueprint upgrade |

## What We Do Test

| What | How |
|---|---|
| User flows (navigation, form submission, wizard steps) | Playwright + MSW |
| Error states (API failures, validation errors) | Playwright + MSW error handlers |
| Loading states (skeleton → content) | Playwright |
| Feature flag behaviour (flag on vs off) | Playwright + MSW flag handlers |
| Pure utility functions | Jest |
| Date and number formatters | Jest |
| URL/search-param parsers | Jest |
| Zod schema validation logic | Jest |
| Wizard context state transitions | `renderHook` |
| Custom hook logic with complex state | `renderHook` |

## Where Tests Live

Unit tests are **co-located** with the code they test. E2E tests live in a top-level `e2e/` directory with their own infrastructure.

```
src/
└── features/orders/
    ├── hooks/
    │   ├── useCreateOrder.ts
    │   └── useCreateOrder.test.ts     ← co-located unit test
    └── utils/
        ├── parseOrderFilters.ts
        └── parseOrderFilters.test.ts  ← co-located unit test

e2e/                                   ← top-level, separate from src/
├── playwright.config.ts
├── fixtures/                          ← shared Playwright setup
├── mocks/                             ← MSW handlers + mock data
├── financial-actions/                 ← mirrors domain structure
│   ├── action-items.spec.ts
│   └── one-off-payment.spec.ts
├── orders/
│   └── order-management.spec.ts
└── home.spec.ts
```

The separation exists because E2E tests need their own config, browser management, and infrastructure. Unit tests live with their source so they are easy to find and update together.

## Further Reading

- [Unit Tests](./unit-tests.md) — Jest for utilities, `renderHook` for hooks
- [Playwright Tests](./playwright.md) — E2E flows, page object models, per-test overrides
- [MSW](./msw.md) — handler structure, local dev setup, `@msw/data`, Playwright integration
