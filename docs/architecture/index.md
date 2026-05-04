# Architecture Overview

## The Core Idea

Our application is organised by **feature**, not by technical layer.

Most React apps start with a folder structure like this:

```
src/
├── components/
├── hooks/
├── pages/
├── services/
└── types/
```

This feels intuitive at first, but as the app grows it creates problems. A developer working on the Orders feature has to touch `components/`, `hooks/`, `pages/`, `services/`, and `types/` — jumping across the entire codebase to work on one thing.

We use **vertical slice architecture** instead. A vertical slice owns everything related to a feature:

```
src/
└── features/
    └── orders/
        ├── api/          # data fetching for orders
        ├── components/   # UI components for orders
        ├── hooks/        # hooks for orders
        ├── pages/        # pages for orders
        ├── routes.tsx    # routes for orders
        └── types.ts      # types for orders
```

A developer working on Orders stays inside `features/orders/` for most of their work. The feature is self-contained.

## Why This Matters

**For juniors:** You always know where to look. If something is broken on the Orders page, start in `features/orders/`. Everything related to that feature is there.

**For seniors:** Features can be understood, modified, tested, and even deleted in isolation. A slice can be reasoned about without needing to understand the whole application.

**For tech leads:** Ownership is clear. Teams can own slices. Onboarding is faster. Feature flags can wrap slices cleanly.

## The Four Zones

Code in our application lives in one of four zones:

```
src/
├── app/        # App shell, root router, aggregation pages — the composition layer
├── features/     # Feature code — this is where most work happens
│   └── <domain>/
│       └── _core/  # Shared data layer within a domain group
└── shared/     # Truly cross-cutting code — utilities, design system, auth guards
```

**`app/`** — The entry point and composition layer. Sets up routing, providers, the application shell, and aggregation pages (like the homepage) that compose content from multiple slices. `app/` is the one place allowed to import from multiple slices.

**`features/`** — Where features live. Each slice is independent. Slices do not import from each other. When multiple related slices share a core data entity, they are grouped into a **domain group** with a `_core/` shared layer.

**`shared/`** — Code that multiple unrelated slices genuinely need and that does not belong to any one domain. Be conservative about what goes here.

**`_core/`** — A shared data layer *within* a domain group. Not a slice — no routes or pages. Just the API functions, query keys, types, and shared components that sibling slices in the domain all depend on.

The arrows below show which zones are allowed to import from which. The one hard rule: slices never import from each other.

```mermaid
graph LR
    app["app/"]
    orders["features/orders/"]
    auth["features/auth/"]
    core["domain/_core/"]
    shared["shared/"]

    app -->|allowed| orders
    app -->|allowed| auth
    app -->|allowed| shared
    orders -->|allowed| core
    orders -->|allowed| shared
    auth -->|allowed| shared
    orders -. "not allowed" .-> auth
```

## Is It a Slice?

Not everything with pages and components deserves to be a slice. Use this decision table:

| Question | If yes |
|---|---|
| Does it have its own routes and pages? | It's a slice |
| Could a team own it independently? | It's a slice |
| Does it have a distinct start-to-end user flow? | It's a slice |
| Is it purely shared data with no pages? | It's `_core/` or `shared/` |
| Does it aggregate content from multiple slices? | It's an aggregation page in `app/pages/` |
| Is it a collection of related slices sharing one entity? | It's a domain group |

See [Domain Groups](./domain-groups.md) and [Aggregation Pages](./aggregation-pages.md) for full detail.

## Key Rules

These rules make the architecture work. They are covered in detail in [Slice Rules](./slice-rules.md), but the short version is:

1. **Slices do not import from other slices** — even within a domain group
2. **Each slice has an `index.ts` that defines its public API**
3. **`app/` is the only layer allowed to import from multiple slices**
4. **Routes are thin — they wire things up, they do not contain business logic**
5. **`shared/` is for code genuinely used across unrelated domains**

## Further Reading

- [Vertical Slices](./vertical-slices.md) — full structure with annotated examples
- [Domain Groups](./domain-groups.md) — grouping related slices with a shared `_core/` layer
- [Aggregation Pages](./aggregation-pages.md) — homepage and dashboard patterns using widgets
- [Naming Conventions](./naming-conventions.md) — file, component, and hook naming
- [Slice Rules](./slice-rules.md) — the rules in detail with anti-patterns
