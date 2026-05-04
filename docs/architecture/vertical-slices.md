# Vertical Slices

## Full Project Structure

```
project-root/
│
├── e2e/                                # Playwright E2E tests — outside src/
│   ├── playwright.config.ts
│   ├── fixtures/                       # Shared setup and Page Object Models
│   ├── financial-actions/              # Mirrors the domain group structure
│   │   ├── action-items.spec.ts
│   │   └── one-off-payment.spec.ts
│   ├── orders/
│   │   └── order-management.spec.ts
│   └── home.spec.ts
│
├── mocks/                              # MSW handlers and mock data — shared by dev server and Playwright
│   ├── browser.ts
│   ├── node.ts
│   ├── handlers/
│   └── db/
│
└── src/
    ├── app/
    │   ├── App.tsx                     # Root component — mounts providers and router
    │   ├── AppShell.tsx                # Layout shell — nav, sidebar, Outlet
    │   ├── queryClient.ts              # React Query singleton
    │   ├── router.tsx                  # Root router — composes slice routes
    │   └── pages/                      # Aggregation pages — compose widgets from slices
    │       ├── HomePage.tsx
    │       └── homePageLoader.ts
    │
    ├── features/
    │   ├── auth/                       # Simple slice
    │   ├── orders/                     # Simple slice — full breakdown below
    │   └── financial-actions/          # Domain group — multiple related slices
    │       ├── _core/                  # Shared data layer, internal to this domain
    │       │   ├── api/
    │       │   │   ├── actionItemsApi.ts
    │       │   │   └── actionItemsQueries.ts
    │       │   ├── components/
    │       │   │   └── ActionItemCard.tsx
    │       │   └── types.ts
    │       ├── action-items/           # Slice — view action items
    │       ├── one-off-payment/        # Slice — one-off payment flow
    │       ├── regular-payment/        # Slice — regular payment flow
    │       └── index.ts               # Domain public API
    │
    └── shared/
        ├── components/
        │   ├── ErrorBoundary.tsx
        │   └── SectionError.tsx
        ├── features/                   # Feature flag system
        │   ├── api/
        │   ├── flags.ts
        │   └── useFeatureFlag.ts
        ├── ui/
        │   └── form/
        │       ├── FormField.tsx
        │       ├── FormSelect.tsx
        │       └── index.ts
        └── utils/
            ├── mapServerErrors.ts
            └── mapServerErrors.test.ts # Unit test co-located with utility
```

## Anatomy of a Slice

Using the `orders` slice as a full example:

```
features/orders/
│
├── api/
│   ├── ordersApi.ts             # Raw fetch functions — no React Query here
│   └── ordersQueries.ts         # Query key factory + query option objects
│
├── components/
│   ├── OrderCard.tsx
│   ├── OrderCard.skeleton.tsx   # Skeleton paired with each data component
│   ├── OrderHeader.tsx
│   ├── OrderHeader.skeleton.tsx
│   ├── OrderList.tsx
│   └── CreateOrderForm/         # Complex components get their own folder
│       ├── CreateOrderForm.tsx
│       ├── CreateOrderForm.schema.ts
│       ├── CreateOrderForm.schema.test.ts  # Unit test — schema validation rules
│       └── index.ts
│
├── hooks/
│   ├── useCreateOrder.ts        # Mutation hooks live here
│   └── useUpdateOrder.ts
│
├── utils/
│   ├── parseOrderFilters.ts
│   └── parseOrderFilters.test.ts  # Unit test — co-located with the function
│
├── pages/
│   ├── OrderListPage.tsx        # Composes components, owns Suspense boundaries
│   ├── OrderDetailPage.tsx
│   └── CreateOrderPage.tsx
│
├── routes.tsx                   # Route definitions for this slice
├── types.ts                     # Types owned by this slice
└── index.ts                     # Public API — the only file other code imports from
```

## What Goes Where

### `api/ordersApi.ts`

Raw async functions that call your API. No React Query, no hooks. Just fetch and return typed data.

```ts
// features/orders/api/ordersApi.ts
import type { Order, CreateOrderPayload } from '../types';

export async function fetchOrders(filters: OrderFilters): Promise<Order[]> {
  const params = new URLSearchParams(filters as Record<string, string>);
  const res = await fetch(`/api/orders?${params}`);
  if (!res.ok) throw new Error('Failed to fetch orders');
  return res.json();
}

export async function fetchOrder(id: string): Promise<Order> {
  const res = await fetch(`/api/orders/${id}`);
  if (!res.ok) throw new Error('Failed to fetch order');
  return res.json();
}

export async function createOrder(payload: CreateOrderPayload): Promise<Order> {
  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create order');
  return res.json();
}
```

### `api/ordersQueries.ts`

Query key factories and reusable query option objects. These are used by both route loaders (to prefetch) and components (to read from cache). See [Query Patterns](../data-fetching/query-patterns.md) for a full explanation.

```ts
// features/orders/api/ordersQueries.ts
import { fetchOrder, fetchOrders } from './ordersApi';
import type { OrderFilters } from '../types';

export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (filters: OrderFilters) => [...orderKeys.lists(), filters] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
};

export const orderQueries = {
  list: (filters: OrderFilters) => ({
    queryKey: orderKeys.list(filters),
    queryFn: () => fetchOrders(filters),
    staleTime: 30_000,
  }),
  detail: (id: string) => ({
    queryKey: orderKeys.detail(id),
    queryFn: () => fetchOrder(id),
    staleTime: 60_000,
  }),
};
```

### `hooks/`

Mutation hooks that call API functions and manage cache updates after a write. Not query hooks — those are built inline using `orderQueries` objects.

```ts
// features/orders/hooks/useCreateOrder.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createOrder } from '../api/ordersApi';
import { orderKeys } from '../api/ordersQueries';

export function useCreateOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
  });
}
```

### `pages/`

Page components compose the slice's components together. They own Suspense boundaries so each section of the page can load independently. Pages do not contain business logic.

```tsx
// features/orders/pages/OrderDetailPage.tsx
import { Suspense } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorBoundary } from 'react-error-boundary';
import { OrderHeader } from '../components/OrderHeader';
import { OrderHeaderSkeleton } from '../components/OrderHeader.skeleton';
import { OrderItems } from '../components/OrderItems';
import { OrderItemsSkeleton } from '../components/OrderItems.skeleton';

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();

  return (
    <div>
      <ErrorBoundary fallback={<div>Could not load order header.</div>}>
        <Suspense fallback={<OrderHeaderSkeleton />}>
          <OrderHeader orderId={orderId!} />
        </Suspense>
      </ErrorBoundary>

      <ErrorBoundary fallback={<div>Could not load order items.</div>}>
        <Suspense fallback={<OrderItemsSkeleton />}>
          <OrderItems orderId={orderId!} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
```

### `routes.tsx`

Defines the routes for this slice. Loaders prefetch data into the React Query cache without blocking navigation. See [Routing](../routing/index.md) for detail.

```tsx
// features/orders/routes.tsx
import type { LoaderFunctionArgs } from 'react-router-dom';
import { queryClient } from '@/app/queryClient';
import { orderQueries } from './api/ordersQueries';
import { OrderListPage } from './pages/OrderListPage';
import { OrderDetailPage } from './pages/OrderDetailPage';

export const orderRoutes = {
  path: 'orders',
  children: [
    {
      index: true,
      loader: ({ request }: LoaderFunctionArgs) => {
        const filters = parseFilters(new URL(request.url).searchParams);
        queryClient.prefetchQuery(orderQueries.list(filters));
        return null;
      },
      element: <OrderListPage />,
    },
    {
      path: ':orderId',
      loader: ({ params }: LoaderFunctionArgs) => {
        queryClient.prefetchQuery(orderQueries.detail(params.orderId!));
        return null;
      },
      element: <OrderDetailPage />,
    },
  ],
};
```

### `index.ts` — The Public API

The only file that other parts of the codebase should import from. Anything not exported here is internal to the slice.

For a simple slice, this is minimal:

```ts
// features/orders/index.ts
export { orderRoutes } from './routes';
export type { Order, OrderStatus } from './types';
// Do NOT export internal components, hooks, or api functions
// unless another slice genuinely needs them
```

For a slice that also supplies widgets to aggregation pages, export those too:

```ts
// features/financial-actions/action-items/index.ts
export { actionItemRoutes } from './routes';

// Widgets — for use in app/pages/ only
export { ActionItemsWidget } from './components/ActionItemsWidget';
export { ActionItemsWidgetSkeleton } from './components/ActionItemsWidget.skeleton';
```

For a domain group, the top-level `index.ts` re-exports from all child slices:

```ts
// features/financial-actions/index.ts
export { actionItemRoutes } from './action-items/routes';
export { oneOffPaymentRoutes } from './one-off-payment/routes';
export { regularPaymentRoutes } from './regular-payment/routes';

export { ActionItemsWidget } from './action-items/components/ActionItemsWidget';
export { ActionItemsWidgetSkeleton } from './action-items/components/ActionItemsWidget.skeleton';

export type { ActionItem, ActionItemStatus } from './_core/types';
```

## Skeleton Components

Every component that fetches data gets a paired skeleton. The skeleton lives next to the component it replaces:

```
components/
├── OrderHeader.tsx
└── OrderHeader.skeleton.tsx   ← always paired
```

The skeleton mirrors the layout of the real component using placeholder elements. It is used as the Suspense fallback. See [Loading & Skeletons](../data-fetching/loading-and-skeletons.md).

## When to Create a New Slice

| Question | If yes |
|---|---|
| Does it have its own routes and pages? | It's a slice |
| Could a team or developer own it independently? | It's a slice |
| Does it have a distinct start-to-end user flow? | It's a slice |
| Is it purely shared data with no pages of its own? | It's `_core/` or `shared/` |
| Does it aggregate content from multiple slices? | It's an aggregation page in `app/pages/` |
| Are 2+ related slices sharing a core entity? | Group them into a domain group with `_core/` |

Do not create a slice for:

- A single component used in multiple places → `shared/`
- A sub-feature always used alongside a parent feature → sub-folder within the parent slice
- A page that shows content from many different slices → `app/pages/` aggregation page

See [Domain Groups](./domain-groups.md) for the full pattern when multiple slices share data, and [Aggregation Pages](./aggregation-pages.md) for the homepage and dashboard pattern.
