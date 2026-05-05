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

If you are **new to the codebase**, start with [Architecture Overview](./architecture/index.md). It explains the six-layer structure, how slices and segments work, and the import rules that everything else builds on.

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

If you are **looking up a specific pattern**, use the sidebar to jump directly to the relevant section, or see the [Quick Reference](./quick-reference.md) for a one-page summary of common tasks and decisions.

## Sections

- [Architecture](./architecture/index.md) — FSD layers, project structure, segment naming, import rules
  - [App](./architecture/app.md) — routing, providers, global config
  - [Pages](./architecture/pages.md) — route-level composition, loaders, Suspense
  - [Widgets](./architecture/widgets.md) — self-contained blocks for use on pages
  - [Features](./architecture/features.md) — product functionality, forms, mutations, wizards
  - [Entities](./architecture/entities.md) — business domain objects
  - [Shared](./architecture/shared.md) — project-agnostic code
  - [Segments](./architecture/segments.md) — ui/, api/, model/, lib/, config/ reference
  - [Import Rules](./architecture/import-rules.md) — downward-only imports, slice isolation, public API
  - [Naming Conventions](./architecture/naming-conventions.md) — file, component, and hook naming
- [Component Design](./components/index.md) — Decomposing a design into components, props vs query, composition, prop drilling
- [HTTP Client](./http-client/index.md) — Base fetch layer used by entity and feature API functions
- [Data Fetching](./data-fetching/index.md) — React Query setup, query patterns, caching
  - [Query Patterns](./data-fetching/query-patterns.md) — query key factories, query option objects, mutation hooks
  - [Dependent Queries](./data-fetching/dependent-queries.md) — queries that depend on data from another query
  - [Loading & Skeletons](./data-fetching/loading-and-skeletons.md) — non-blocking navigation, skeleton UX
  - [Error Handling](./data-fetching/error-handling.md) — error boundaries, per-section errors
  - [Large Object Mutations](./data-fetching/large-object-mutations.md) — Immer, optimistic updates, state-driven routing
- [Routing](./routing/index.md) — React Router setup, loaders, route composition
  - [Route & Search Params](./routing/params.md) — route params, filter state in the URL
  - [Navigation](./routing/navigation.md) — Link, NavLink, useNavigate, history replacement
- [UI State](./ui-state/index.md) — useState, useReducer, Context, custom hooks
- [Forms](./forms/index.md) — React Hook Form, Zod schemas, mutations
  - [Single-page Forms](./forms/single-page-forms.md) — standard forms, edit forms, server errors
  - [Multi-page Forms](./forms/multi-page-forms.md) — wizard pattern across routes
  - [Dynamic Field Arrays](./forms/field-arrays.md) — useFieldArray, add/remove rows
  - [Async Validation](./forms/async-validation.md) — server-side field validation
- [Feature Flags](./feature-flags/index.md) — flag registry, typed hooks, routing guards
- [TypeScript](./typescript/index.md) — Zod-inferred types, discriminated unions, utility types
- [Performance](./performance/index.md) — code splitting, memoization, bundle analysis
  - [Code Splitting](./performance/code-splitting.md) — lazy loading route components and heavy dependencies
  - [Rendering & Lists](./performance/rendering.md) — memoization, preventing re-renders, virtualizing long lists
- [Testing](./testing/index.md) — philosophy, what to test and how
  - [Unit Tests](./testing/unit-tests.md) — Jest for utilities, `renderHook` for hooks
  - [Playwright Tests](./testing/playwright.md) — E2E flows, MSW, page object models
  - [Mock Service Worker (MSW)](./testing/msw.md) — handler structure, local dev setup, Playwright integration
- [Quick Reference](./quick-reference.md) — common tasks and decision shortcuts
- [Additional Resources](./resources.md) — external links for going deeper
