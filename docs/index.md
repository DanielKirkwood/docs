# Frontend Engineering Docs

Welcome to the frontend engineering documentation. This covers the patterns, conventions, and decisions that shape how we build our enterprise React application.

These docs are written for developers at all levels — from juniors picking up patterns for the first time to tech leads making architectural decisions. Each section explains not just **what** to do but **why**, so you can apply good judgement in new situations rather than just copying examples.

## Tech Stack

| Concern | Library |
|---|---|
| Language | TypeScript |
| UI | React 18 |
| Routing | React Router v6 |
| Data fetching & caching | TanStack React Query v5 |
| Forms | React Hook Form + Zod |
| Feature flags | Internal API + React Query |
| Unit tests | Jest |
| E2E tests | Playwright + MSW |

## How to Use These Docs

If you are **new to the codebase**, start with [Architecture Overview](./architecture/index.md) and then [Vertical Slices](./architecture/vertical-slices.md). These two pages give you the mental model that everything else builds on.

If you are **converting a design into React code**, read [Component Design](./components/index.md) first. It walks through how to decompose a screen into components and answers the most common questions: what should be a component, when to split, whether to fetch or use props, and how to avoid prop drilling.

If you are **adding a new feature**, the checklist is:
1. Decide what it is: which layer does it belong to?
2. Identify or create the correct slice in the correct layer
3. Define your query keys and query options in the entity's `api/` segment if shared, or the feature's `api/` segment if feature-specific
4. Wire up a non-blocking loader
5. Build your component with a paired skeleton
6. Wrap each data-fetching component in `<ErrorBoundary>` + `<Suspense>`
7. Add forms if needed
8. Gate behind a feature flag if needed

If you are **looking up a specific pattern**, use the sidebar to jump directly to the relevant section.

## Sections

- [Component Design](./components/index.md) — Decomposing a design into components, props vs query, composition, prop drilling
- [Architecture](./architecture/index.md) — Vertical slices, project structure, naming, rules
  - [App](./architecture/app.md) — everything that makes the app run — routing, entrypoints, global styles, providers
  - [Pages](./architecture/pages.md) — full pages or large parts of a page in nested routing.
  - [Widgets](./architecture/widgets.md) — large self-contained chunks of functionality or UI, usually delivering an entire use case.
  - [Features](./architecture/features.md) — reused implementations of entire product features, i.e. actions that bring business value to the user.
  - [Entities](./architecture/entities.md) — business entities that the project works with, like user or product.
  - [Shared](./architecture/shared.md) — reusable functionality, especially when it’s detached from the specifics of the project/business, though not necessarily.
  - [Naming Conventions](./architecture/naming-conventions.md) — Files, components, hooks, keys
- [Data Fetching](./data-fetching/index.md) — React Query setup, query patterns, caching
- [Loading & Skeletons](./data-fetching/loading-and-skeletons.md) — Non-blocking navigation, skeleton UX
- [Error Handling](./data-fetching/error-handling.md) — Error boundaries, per-section errors
- [Routing](./routing/index.md) — React Router setup, loaders, route composition
- [Forms](./forms/index.md) — React Hook Form, Zod schemas, mutations
- [Multi-page Forms](./forms/multi-page-forms.md) — Wizard pattern across routes
- [Feature Flags](./feature-flags/index.md) — Flag registry, typed hooks, routing guards
- [UI State](./ui-state/index.md) — useState, useReducer, Context, custom hooks
- [TypeScript](./typescript/index.md) — Zod-inferred types, discriminated unions, utility types
- [Performance](./performance/index.md) — Code splitting, memoization, bundle analysis
- [Testing](./testing/index.md) — Philosophy, what to test and how
  - [Unit Tests](./testing/unit-tests.md) — Jest for utilities, `renderHook` for hooks
  - [Playwright Tests](./testing/playwright.md) — E2E flows, MSW, page object models
- [Quick Reference](./quick-reference.md) — Common tasks and decision shortcuts
