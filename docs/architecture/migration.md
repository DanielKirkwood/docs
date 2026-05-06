# Migrating to FSD

This guide covers how to move an existing codebase to the FSD architecture described in these docs. The migration is intentionally progressive — you do not need to stop shipping features. Old code and new code coexist during the transition.

## The Core Principle: Strangler Fig

Do not rewrite. Instead:

1. **New code goes straight into FSD.** From today, every new feature, page, or component is written in the right layer with the right structure.
2. **Old code migrates opportunistically.** When you touch a file for a bug fix or feature change, migrate it. Never touch a file *only* to migrate it.
3. **Entities first, always.** Shared domain data (query keys, types, fetch functions) has the highest ROI to migrate early because it fixes cache inconsistency across the app.

The codebase will look inconsistent for a while. That is expected and fine. Progress is measured by how little of the old structure remains, not by how uniform the codebase looks at any given moment.

## Phase 0 — Prepare the Environment

Do this before any code moves. It is a small amount of setup that makes everything else easier.

### 1. Add a path alias

All FSD imports use `@/` to refer to `src/`. Configure this in your bundler and TypeScript:

```ts
// tsconfig.json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}
```

```ts
// webpack.config.js
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default {
  // ...
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src/"),
    },
  },
};
```

### 2. Install the ESLint boundaries plugin

[`eslint-plugin-boundaries`](https://github.com/javierbrea/eslint-plugin-boundaries) enforces the downward-only import rule and the no-cross-slice rule. Without it, violations creep back silently.

```bash
npm install --save-dev eslint-plugin-boundaries
```

Add a config that only runs on migrated code. Use `ignore` patterns to exclude `src/legacy/` (or whatever you call your unmigrated code) until it is moved:

```js
// eslint.config.js (excerpt)
import boundaries from 'eslint-plugin-boundaries';

export default [
  {
    plugins: { boundaries },
    settings: {
      'boundaries/elements': [
        { type: 'app',      pattern: 'src/app/**' },
        { type: 'pages',    pattern: 'src/pages/**' },
        { type: 'widgets',  pattern: 'src/widgets/**' },
        { type: 'features', pattern: 'src/features/**' },
        { type: 'entities', pattern: 'src/entities/**' },
        { type: 'shared',   pattern: 'src/shared/**' },
      ],
    },
    rules: {
      'boundaries/element-types': ['error', {
        default: 'disallow',
        rules: [
          { from: 'app',      allow: ['pages', 'widgets', 'features', 'entities', 'shared'] },
          { from: 'pages',    allow: ['widgets', 'features', 'entities', 'shared'] },
          { from: 'widgets',  allow: ['features', 'entities', 'shared'] },
          { from: 'features', allow: ['entities', 'shared'] },
          { from: 'entities', allow: ['shared'] },
          { from: 'shared',   allow: ['shared'] },
        ],
      }],
    },
  },
];
```

Commit Phase 0 as its own PR before anything moves.

## Phase 1 — Create the Skeleton

Create the six layer folders. Nothing moves yet — this PR is just empty directories with a `.gitkeep`:

```
src/
├── app/
├── pages/
├── widgets/
├── features/
├── entities/
├── shared/
└── <your existing folders — components/, hooks/, services/, etc.>
```

In the same PR, move the app entry point. The router, global providers, and `main.tsx` belong in `app/`. This is typically a small, self-contained change:

```
src/app/
├── App.tsx         ← was src/App.tsx
├── router.tsx      ← was src/router.tsx or src/routes.tsx
├── queryClient.ts  ← was src/queryClient.ts
└── providers.tsx   ← global context providers
```

Update `main.tsx` to import from `@/app/App`. Done — one PR, low risk.

## Phase 2 — Move Generic Utilities to `shared/`

Before migrating any features, establish `shared/`. This is code that already has no business domain knowledge — generic utilities, the base HTTP client, design system wrappers.

**Candidate code to move:**

| Existing location | Destination |
|---|---|
| `utils/formatDate.ts`, `utils/formatCurrency.ts` | `shared/lib/` |
| `utils/mapServerErrors.ts` | `shared/lib/` |
| `api/client.ts` (base fetch wrapper) | `shared/api/client.ts` |
| `components/ErrorBoundary.tsx` | `shared/ui/ErrorBoundary.tsx` |
| `components/FormField.tsx` | `shared/ui/form/FormField.tsx` |

**The test:** a file belongs in `shared/` only if it imports nothing from the business domain. If it imports `Order` or calls `/api/orders`, it is not shared — it belongs in an entity or feature.

Update all callers to use `@/shared/...`. This is a search-and-replace — safe to do in bulk.

## Phase 3 — Extract Entities (Highest ROI)

This is the most valuable phase. Without entities, every feature that needs the same data has its own query keys. Mutations in one feature do not invalidate the cache seen by another. Extracting entities fixes this immediately.

**Pick your busiest domain object first.** If `Order` data is fetched in five places, start there.

### Finding duplicated query keys

Look for patterns like:

```ts
// features/order-list/hooks/useOrders.ts
const { data } = useQuery({ queryKey: ['orders'], queryFn: fetchOrders });

// features/order-detail/hooks/useOrder.ts
const { data } = useQuery({ queryKey: ['orders', id], queryFn: fetchOrder });

// features/create-order/hooks/useCreateOrder.ts
queryClient.invalidateQueries({ queryKey: ['orders'] });
// ↑ This only works by coincidence — a typo would silently break cache invalidation
```

### The migration

Create `entities/order/` with the canonical types, fetch functions, and query key factory:

```ts
// entities/order/model/types.ts
export type Order = { id: string; reference: string; status: OrderStatus; /* ... */ };
export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'cancelled';
```

```ts
// entities/order/api/ordersApi.ts
import { apiClient } from '@/shared/api/client';
import type { ApiMCA } from '@barclays/mca-api-mca';
import type { Order } from '../model/types';

export async function fetchOrders(api: ApiMCA): Promise<Order[]> {
  return apiClient<Order[]>(api, 'getOrders');
}

export async function fetchOrder(api: ApiMCA, id: string): Promise<Order> {
  return apiClient<Order>(api, 'getOrder', { params: { id } });
}
```

```ts
// entities/order/api/ordersQueries.ts
import { fetchOrder, fetchOrders } from './ordersApi';

export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
};

export const orderQueries = {
  list: () => ({ queryKey: orderKeys.lists(), queryFn: fetchOrders }),
  detail: (id: string) => ({ queryKey: orderKeys.detail(id), queryFn: () => fetchOrder(id) }),
};
```

```ts
// entities/order/api/ordersQueries.ts (continued)
import { queryOptions } from '@tanstack/react-query';
import { getApi } from '@/shared/api/client';

export const orderQueries = {
  list: () => queryOptions({
    queryKey: orderKeys.lists(),
    queryFn: () => fetchOrders(getApi()),
  }),
  detail: (id: string) => queryOptions({
    queryKey: orderKeys.detail(id),
    queryFn: () => fetchOrder(getApi(), id),
  }),
};
```

```ts
// entities/order/index.ts
export { orderKeys, orderQueries } from './api/ordersQueries';
export type { Order, OrderStatus } from './model/types';
```

Then update all existing callers one by one to import from `@/entities/order`. The callers themselves do not need to be in FSD yet — a file still living in `src/features/order-list/hooks/` can import from `@/entities/order`. The entity moves first; the callers migrate when you next touch them.

## Phase 4 — Extract Features

Once entities are in place, extract features from pages and monolithic components.

### Identifying feature candidates

A good feature candidate:
- Is a distinct user action (create, edit, filter, export, approve)
- Has its own form, or a mutation, or a self-contained flow
- Is currently buried inside a page component alongside unrelated logic

### Before — logic tangled in a page

```tsx
// src/pages/Orders/OrdersPage.tsx (old, pre-migration)
export function OrdersPage() {
  const [filters, setFilters] = useState({ status: '' });
  const { data: orders } = useQuery({
    queryKey: ['orders', filters],
    queryFn: () => fetchOrders(filters),
  });
  const { mutate: createOrder } = useMutation({
    mutationFn: postOrder,
    onSuccess: () => queryClient.invalidateQueries(['orders']),
  });
  const form = useForm({ /* ... */ });

  return (
    <div>
      {/* filter UI, list UI, and create form all mixed together */}
    </div>
  );
}
```

### After — page composes features

```tsx
// pages/orders/ui/OrderListPage.tsx (migrated)
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { CreateOrderForm } from '@/features/orders';
import { SectionError } from '@/shared/ui/SectionError';

export function OrderListPage() {
  return (
    <div>
      <ErrorBoundary fallback={<SectionError message="Could not load orders." />}>
        <Suspense fallback={<OrderListSkeleton />}>
          <OrderList />
        </Suspense>
      </ErrorBoundary>
      <CreateOrderForm />
    </div>
  );
}
```

```ts
// features/orders/model/useCreateOrder.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/shared/api/context';
import { orderKeys } from '@/entities/order';
import { createOrder } from '../api/ordersApi';
import type { CreateOrderPayload } from '../model/types';

export function useCreateOrder() {
  const { api } = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateOrderPayload) => createOrder(api, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.lists() }),
  });
}
```

### Migration order within a page

When migrating a complex page, do it in this order to keep each PR small and reviewable:

1. Extract mutation hooks to `features/<slice>/model/`
2. Extract form component + schema to `features/<slice>/ui/`
3. Extract display/list components to `entities/<entity>/ui/`
4. Slim the page down to composition only

## Phase 5 — Clean Up `shared/`

By this point, `shared/` may still contain domain-specific code that ended up there early on. Audit it:

- Any component that imports a domain type (`Order`, `User`) → move to the appropriate entity's `ui/`
- Any fetch function that calls a domain endpoint → move to the appropriate entity's `api/`
- Any hook that uses `useQuery` with a business domain → move to features or entities

What remains in `shared/` after the audit should be genuinely project-agnostic.

## Handling the Transition Period

### Old and new code importing each other

During migration, old-structure files will import from FSD layers and vice versa. This is fine. The import rule that matters is FSD-to-FSD: once a file is inside `src/features/`, it must only import downward. A file still in `src/components/` is outside the ruleset.

### When you cannot migrate a caller yet

If you extract a feature but five callers are not yet migrated, export from the entity or feature `index.ts` as normal. The old callers import from the new location. You have improved the architecture without touching the callers.

### Cross-page dependencies in existing code

If page A currently imports something from page B, resolve it before migrating either page:

1. **If it is shared logic** — move it to `shared/` or extract an entity/feature first.
2. **If it is page-specific** — duplicate it. Tight coupling between pages is worse than duplication.

Do not migrate a page until its external dependencies are resolved.

## Migration Checklist for a Feature

Use this when picking up a piece of the codebase to migrate:

- [ ] Identify all domain types used — do they live in `entities/`? Move them if not.
- [ ] Identify all query keys and fetch functions — do they live in `entities/<entity>/api/`? Move them if not.
- [ ] Extract mutation logic to `features/<slice>/model/`
- [ ] Extract form component + schema to `features/<slice>/ui/<FormName>/`
- [ ] Extract display/presentational components to `entities/<entity>/ui/`
- [ ] Slim the page down to composition, Suspense, and ErrorBoundary
- [ ] Add an `index.ts` to each new slice
- [ ] Verify no imports cross layer boundaries in migrated code
- [ ] Delete the old files once all callers point to the new locations

## What Not To Do

**Do not create a temporary `legacy/` folder.** It becomes a dumping ground that never empties. Leave unmigrated files in their current location and migrate them when you next touch them.

**Do not migrate for its own sake.** A file you have not touched in six months does not need to be migrated today. Migrate when you have a reason to be in the file.

**Do not over-extract into shared.** If a utility is only used by one feature, keep it in that feature's `lib/`. Premature abstraction into `shared/` creates the same coupling problem you are trying to escape.

**Do not skip the entity phase.** Migrating pages and features before establishing entities leads to new FSD code with the same duplicated query key problem as the old code. Entities always come first.
