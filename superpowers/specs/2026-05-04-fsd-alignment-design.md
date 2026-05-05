# Design: Align Documentation with Feature-Sliced Design

**Date:** 2026-05-04
**Status:** Approved

## Background

The current documentation describes a custom 3-zone architecture (`app/`, `features/`, `shared/`) with non-standard segment names (`components/`, `hooks/`, `utils/`), a custom `_core/` domain groups pattern, and informal widget exports. The goal is to rewrite the docs to prescribe canonical Feature-Sliced Design (FSD) as the team standard. The codebase migration will follow separately — these docs are the forward-looking spec.

## Scope

- **Full rewrite:** `docs/architecture/` section
- **Targeted updates:** All other docs — terminology and file path examples only, no structural changes
- **Preserved:** Skeleton convention, non-blocking prefetch loader pattern, wizard/multi-page form pattern, Playwright + MSW testing patterns

## Architecture Section: New File Structure

```
docs/architecture/
├── index.md          # Overview: 6 layers, full folder tree, why FSD, links to layers
├── app.md            # App layer: routing, providers, global config
├── pages.md          # Pages layer: route-level composition, loaders, Suspense
├── widgets.md        # Widgets layer: self-contained blocks, data fetching, skeletons
├── features.md       # Features layer: product functionality, forms, mutations, wizards
├── entities.md       # Entities layer: business domain objects (replaces _core/ and domain-groups.md)
├── shared.md         # Shared layer: project-agnostic ui/, api/, lib/, config/
├── segments.md       # Segment reference: ui/, api/, model/, lib/, config/
└── import-rules.md   # Import direction, slice isolation, index.ts public API
```

**Deleted files:**
- `docs/architecture/vertical-slices.md` — content absorbed into `index.md` and per-layer pages
- `docs/architecture/domain-groups.md` — concept replaced by `entities.md`
- `docs/architecture/aggregation-pages.md` — content absorbed into `pages.md` and `widgets.md`
- `docs/architecture/slice-rules.md` — replaced by `import-rules.md`

**Rewritten in place:**
- `docs/architecture/index.md`
- `docs/architecture/naming-conventions.md`

## Layer Content

### `index.md`
The mental model and full picture. Covers:
- FSD core principle: code organised by business purpose, not technical type
- The six-layer hierarchy with one-line descriptions of each
- Full annotated folder tree showing all six top-level layers with example slices
- The strict downward-only import rule stated upfront
- Links to each layer page and to segments + import rules

### `app.md`
- No slices — unique layer
- Root component, React Router setup, global providers, React Query singleton
- Owns the route tree that composes all page-layer routes
- Nothing here except wiring

### `pages.md`
- Route-level composition — each page is a slice
- Segments used: `ui/` (page component), `api/` (route loader with non-blocking prefetch)
- Pages own Suspense + ErrorBoundary placement
- Pages import widgets, features, entities — no business logic
- Absorbs aggregation pages concept: a page composing multiple widgets is just a page, no special concept needed

### `widgets.md`
- Self-contained UI blocks — each widget is a slice
- Widgets own their data fetching via `useSuspenseQuery`
- Every widget has a paired skeleton in `ui/`
- Widgets import from features, entities, shared
- Formalises the current informal widget export pattern as a proper layer

### `features.md`
- Product functionality — each feature is a slice
- Full segment set: `ui/`, `api/`, `model/`, `lib/`, `config/`
- `model/` consolidates mutation hooks, form logic, wizard state + context (currently split across `hooks/`, wizard folders, context files)
- Examples: a form feature, a multi-step wizard feature
- Public API via `index.ts`

### `entities.md`
- Business domain objects — each entity is a slice (`user`, `order`, `product`)
- Typical segments: `ui/` (display components), `api/` (fetch functions + query options), `model/` (types, store if needed)
- Imported by features, widgets, pages
- Replaces `_core/` — any data layer previously shared via `_core/` becomes an entity slice
- Decision guide: if multiple features share a data object, that object is an entity

### `shared.md`
- No slices — segments directly at top level
- `ui/` — design system wrappers, generic components (ErrorBoundary, etc.)
- `api/` — base fetch client, shared API utilities
- `lib/` — pure utilities (mapServerErrors, formatDate, etc.)
- `config/` — feature flag definitions, constants (replaces `shared/features/`)
- Rule: only truly project-agnostic code; nothing domain-specific

## Segments Reference (`segments.md`)

| Segment | Contains | Notes |
|---|---|---|
| `ui/` | React components, skeletons | No data fetching |
| `api/` | Fetch functions, query key factories, query option objects, route loaders | |
| `model/` | Mutation hooks, form schemas + logic, wizard state + context, useReducer, business logic | |
| `lib/` | Pure utility functions — formatting, parsing, mapping | |
| `config/` | Feature flag definitions, constants | |

Not every slice needs all five segments. The page documents which segments are typical per layer.

**Slice root files** — two files live at the slice root, not inside any segment:
- `index.ts` — the public API, the only file external layers import from
- `routes.tsx` — route definitions for this slice (consumed by `app/` router); not a segment concern

**Types** — `types.ts` at the slice root moves into `model/`. Types are part of the domain model.

## Import Rules (`import-rules.md`)

Three rules with good/bad examples and anti-patterns:

**Rule 1 — Imports flow strictly downward.**
`app/` → `pages/` → `widgets/` → `features/` → `entities/` → `shared/`
A lower layer never imports from a higher one.

**Rule 2 — No cross-slice imports within a layer.**
A feature slice never imports from another feature slice. If two slices need the same thing, it moves to the layer below.

**Rule 3 — `index.ts` is the public API.**
The only file any other layer imports from is the slice's `index.ts`. Internal segments are private.

Includes: import direction diagram, good/bad example per rule, decision guide ("if you need something from a sibling slice, it belongs one layer down").

## Naming Conventions (`naming-conventions.md`)

Full rewrite. Updated file naming table using FSD segment names. Key changes:

| Old | New |
|---|---|
| `components/` | `ui/` |
| `hooks/use<Action>.ts` | `model/use<Action>.ts` |
| `utils/<name>.ts` | `lib/<name>.ts` |
| `shared/features/` | `shared/config/` |

Feature flag dot-notation namespacing rule stays unchanged.

## Terminology Updates: All Other Docs

Targeted substitutions applied consistently across all non-architecture docs:

| Old term | New term |
|---|---|
| `components/` | `ui/` |
| `hooks/` | `model/` |
| `utils/` | `lib/` |
| `shared/features/` | `shared/config/` |
| `_core/` | entity slice in `entities/` |
| "vertical slice" / "zone" / "four zones" | "layer" / "slice" |
| "domain group" | removed — entity slices handle this |
| `features/<name>/` | `features/<name>/`, `entities/<name>/`, or `widgets/<name>/` — use import-rules decision guide |

File path examples in code blocks are updated throughout. Custom patterns (skeletons, loaders, wizards, Playwright + MSW) retain their descriptions; only folder paths and segment references change.

## What Does Not Change

- React Query patterns (query keys, query options, prefetch loaders)
- React Hook Form + Zod patterns
- Wizard / multi-page form pattern
- Skeleton component convention
- Playwright + MSW testing patterns
- Feature flag dot-notation naming
- Sidebar structure (architecture remains one section among several)
