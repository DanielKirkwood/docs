# Segments

Segments are the technical groupings within a slice. FSD defines five canonical segments. Using standard names means any developer familiar with FSD can navigate any slice without learning custom conventions.

## The Five Segments

| Segment | Contains |
|---|---|
| `ui/` | React components, skeletons, JSX — no data fetching or business logic |
| `api/` | Fetch functions, query key factories, query option objects, route loaders |
| `model/` | Mutation hooks, wizard state and context, `useReducer`, business logic, types |
| `lib/` | Pure utility functions — formatting, parsing, mapping |
| `config/` | Module-level constants |

Not every slice needs all five. Use only what the slice needs.

## `ui/`

Presentational and data-fetching React components. A component in `ui/` either:
- Receives data as props and renders it (presentational), or
- Calls `useSuspenseQuery` to fetch its own scoped data

`ui/` components never call mutations directly — that logic is in `model/`.

Skeleton components live in `ui/` alongside the component they replace:

```
features/orders/ui/
├── OrderHeader.tsx
├── OrderHeader.skeleton.tsx    ← always paired
├── OrderActions.tsx
└── CreateOrderForm/
    ├── CreateOrderForm.tsx
    ├── CreateOrderForm.schema.ts  ← schema co-locates with its form, not in model/
    └── index.ts
```

## `api/`

All data fetching infrastructure: raw fetch functions, React Query key factories, and query option objects. No React, no hooks.

```ts
// entities/order/api/ordersQueries.ts
export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (filters: OrderFilters) => [...orderKeys.lists(), filters] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
};
```

Route loaders also belong in `api/` when they live within a page slice.

## `model/`

Business logic and state. This is the segment where:

- **Mutation hooks** live — they call API functions and update the cache
- **Types** live — the TypeScript types for this slice's domain objects
- **Wizard context and hooks** live — accumulated form state across routes
- **UI state logic** lives — `useReducer` extracting complex state transitions
- **Business rules** live — functions that derive or validate domain state

```ts
// features/orders/model/useCreateOrder.ts
export function useCreateOrder() { ... }

// features/orders/model/types.ts
export type CreateOrderPayload = { ... }

// features/orders/model/OrderWizardContext.tsx
export function OrderWizardProvider() { ... }
export function useOrderWizard() { ... }
```

## `lib/`

Pure utility functions — they take inputs and return outputs with no side effects, no React, no API calls.

```ts
// features/orders/lib/parseOrderFilters.ts
export function parseOrderFilters(params: URLSearchParams): OrderFilters { ... }

// shared/lib/mapServerErrors.ts
export function mapServerErrors(...) { ... }
```

Test files are co-located: `parseOrderFilters.test.ts` sits next to `parseOrderFilters.ts`.

## `config/`

Module-level constants — values that are fixed at module load time and used across the slice.

```ts
// features/orders/config/constants.ts
export const ORDER_PAGE_SIZE = 25;
export const MAX_BULK_SELECTION = 500;
```

Feature flag names and data shapes are **not** defined here. They belong in `shared/config/flags.ts`, which is the central registry required for typed access via `useFeatureFlag`. See [Feature Flags](../feature-flags/index.md).

## Slice Root Files

Two files live at the slice root, outside any segment:

**`index.ts`** — the public API. The only file any other slice or layer imports from. Internal segments are private.

```ts
// features/orders/index.ts
export { CreateOrderForm } from './ui/CreateOrderForm';
export { useCreateOrder } from './model/useCreateOrder';
export type { CreateOrderPayload } from './model/types';
```

**`routes.tsx`** — route definitions for this page slice. Only page-layer slices have this file. It is consumed by `app/router.tsx`. See [Routing](../routing/index.md) for the full route definition and loader pattern.

## Which Layers Use Which Segments

| Layer | Typical segments |
|---|---|
| `pages/` | `ui/`, `api/` (loaders), `routes.tsx`, `index.ts` |
| `widgets/` | `ui/`, `index.ts` |
| `features/` | `ui/`, `api/`, `model/`, `lib/`, `config/`, `index.ts` |
| `entities/` | `ui/`, `api/`, `model/`, `index.ts` |
| `shared/` | `ui/`, `api/`, `lib/`, `config/` (no slices — segments at top level) |
