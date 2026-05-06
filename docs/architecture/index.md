# Architecture Overview

We follow **Feature-Sliced Design (FSD)** — a methodology that organises code by business purpose, not by technical type.

## The Problem With Technical Layers

Most React apps start like this:

```
src/
├── components/
├── hooks/
├── pages/
├── services/
└── types/
```

This feels intuitive at first, but as the app grows it becomes a problem. A developer working on Orders has to touch `components/`, `hooks/`, `pages/`, `services/`, and `types/` — jumping across the entire codebase for one feature.

## Layers, Slices, Segments

FSD organises code into three concepts:

**Layers** are the six top-level folders:

| Layer | Responsibility |
|---|---|
| `app/` | Entry point, router, global providers — no slices |
| `pages/` | Route-level page components — composition only |
| `widgets/` | Self-contained UI blocks that combine features and entities |
| `features/` | Product functionality delivering business value |
| `entities/` | Business domain objects (Order, User, Product) |
| `shared/` | Project-agnostic utilities, UI components, and config |

**Slices** are business domain divisions within a layer. In `features/` you have slices like `orders/`, `auth/`, `checkout/`. In `entities/` you have `order/`, `user/`, `product/`.

**Segments** are technical groupings within a slice: `ui/`, `api/`, `model/`, `lib/`, `config/`. See [Segments](./segments.md) for the full reference.

## Project Structure

```
src/
├── app/
│   ├── App.tsx
│   ├── AppShell.tsx
│   ├── queryClient.ts
│   └── router.tsx
│
├── pages/
│   ├── home/
│   │   ├── ui/
│   │   │   └── HomePage.tsx
│   │   ├── api/
│   │   │   └── homePageLoader.ts
│   │   ├── routes.tsx
│   │   └── index.ts
│   └── orders/
│       ├── ui/
│       │   ├── OrderListPage.tsx
│       │   ├── OrderDetailPage.tsx
│       │   └── CreateOrderPage.tsx
│       ├── api/
│       │   └── orderDetailLoader.ts
│       ├── routes.tsx
│       └── index.ts
│
├── widgets/
│   └── action-items/
│       ├── ui/
│       │   ├── ActionItemsWidget.tsx
│       │   └── ActionItemsWidget.skeleton.tsx
│       └── index.ts
│
├── features/
│   └── orders/
│       ├── ui/
│       │   └── CreateOrderForm/
│       │       ├── CreateOrderForm.tsx
│       │       ├── CreateOrderForm.schema.ts
│       │       └── index.ts
│       ├── model/
│       │   ├── useCreateOrder.ts
│       │   ├── useUpdateOrder.ts
│       │   └── types.ts
│       ├── lib/
│       │   └── parseOrderFilters.ts
│       └── index.ts
│
├── entities/
│   └── order/
│       ├── ui/
│       │   ├── OrderCard.tsx
│       │   └── OrderCard.skeleton.tsx
│       ├── api/
│       │   ├── ordersApi.ts
│       │   └── ordersQueries.ts
│       ├── model/
│       │   └── types.ts
│       └── index.ts
│
└── shared/
    ├── ui/
    │   ├── form/
    │   │   ├── FormField.tsx
    │   │   └── index.ts
    │   ├── ErrorBoundary.tsx
    │   └── SectionError.tsx
    ├── lib/
    │   ├── mapServerErrors.ts
    │   └── mapServerErrors.test.ts
    └── config/
        ├── flags.ts
        ├── featuresApi.ts
        └── featureQueries.ts
```

## The Core Rule: Imports Flow Downward

Code can only import from layers below it in the hierarchy:

```
app/ → pages/ → widgets/ → features/ → entities/ → shared/
```

A feature can import from entities and shared. An entity can import from shared only. Within a layer, slices never import from each other — if two slices need the same code, it moves to a lower layer.

See [Import Rules](./import-rules.md) for the full detail.

## Further Reading

- [App](./app.md) — routing, providers, global config
- [Pages](./pages.md) — route-level composition, loaders, Suspense
- [Widgets](./widgets.md) — self-contained blocks for use on pages
- [Features](./features.md) — product functionality, forms, mutations, wizards
- [Choosing a Layer](./layer-decisions.md) — deciding between widgets, features, entities, and page sections
- [Entities](./entities.md) — business domain objects
- [Shared](./shared.md) — project-agnostic code
- [Segments](./segments.md) — ui/, api/, model/, lib/, config/ reference
- [Import Rules](./import-rules.md) — downward-only imports, slice isolation, public API
- [Naming Conventions](./naming-conventions.md) — file, component, and hook naming
- [Migration Guide](./migration.md) — migrating an existing codebase to FSD incrementally
