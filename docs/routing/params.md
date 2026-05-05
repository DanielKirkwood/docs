# Route Params & Search Params

React Router gives you two ways to encode state in the URL: **route params** for identity (`/orders/123`) and **search params** for filters, pagination, and view options (`/orders?status=pending&page=2`).

## Route Params

Route params are the dynamic segments in a path. They identify a specific resource.

### The Problem With `useParams`

`useParams()` returns every param as `string | undefined`, even for params that are structurally required by the route. The standard workaround — a non-null assertion (`orderId!`) — silences TypeScript but adds no runtime safety:

```tsx
// ✗ Avoid — hides the undefined case, no runtime protection
const { orderId } = useParams<{ orderId: string }>();
const { data } = useSuspenseQuery(orderQueries.detail(orderId!));
```

### Type-Safe Params with Zod

The solution is to validate params at the boundary where they enter your code, using the same Zod schemas already used for forms. Define the param schema alongside the route config, then use it in both the loader and the component.

**1. Define the schema in the route file and export it:**

```tsx
// pages/orders/routes.tsx
import { z } from 'zod';

export const orderDetailParams = z.object({
  orderId: z.string(),
});
```

**2. Parse in the loader with `.parse()`:**

```tsx
loader: ({ params }: LoaderFunctionArgs) => {
  const { orderId } = orderDetailParams.parse(params);
  queryClient.prefetchQuery(orderQueries.detail(orderId));
  return null;
},
```

**3. Create a `useTypedParams` hook in `shared/lib/`:**

```ts
// shared/lib/useTypedParams.ts
import { useParams } from 'react-router-dom';
import { type ZodSchema } from 'zod';

export function useTypedParams<T>(schema: ZodSchema<T>): T {
  const params = useParams();
  return schema.parse(params);
}
```

`schema.parse()` throws a `ZodError` if validation fails, which bubbles up to the nearest `ErrorBoundary` — consistent with how `useSuspenseQuery` errors are handled.

**4. Use it in components:**

```tsx
// pages/orders/ui/OrderDetailPage.tsx
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTypedParams } from '@/shared/lib/useTypedParams';
import { orderDetailParams } from '../routes';
import { orderQueries } from '../api/ordersQueries';

function OrderDetailLoader() {
  const { orderId } = useTypedParams(orderDetailParams);
  const { data: order } = useSuspenseQuery(orderQueries.detail(orderId));

  return <OrderDetail order={order} />;
}
```

`orderId` is now typed as `string`, not `string | undefined`. No assertions required.

### Nested Params

Params are inherited through nested routes. A child route can access params defined by any of its parent routes. Define schemas that include all the params the component needs:

```tsx
// Route config: /orders/:orderId/items/:itemId
{
  path: 'orders',
  children: [
    {
      path: ':orderId',
      children: [
        {
          path: 'items/:itemId',
          element: <OrderItemPage />,
        },
      ],
    },
  ],
}

// pages/orders/routes.tsx
export const orderItemParams = z.object({
  orderId: z.string(),
  itemId: z.string(),
});

// Component reads both params safely
function OrderItemPage() {
  const { orderId, itemId } = useTypedParams(orderItemParams);
  // ...
}
```

---

## Search Params

Search params (the query string) are the right place for transient, non-identifying state: filters, active tab, sort order, current page. Unlike route params, they are optional — the route still matches whether or not they are present.

### Reading search params

```tsx
import { useSearchParams } from 'react-router-dom';

export function OrderListPage() {
  const [searchParams] = useSearchParams();

  const status = searchParams.get('status') ?? 'all';
  const page   = Number(searchParams.get('page') ?? '1');

  // Pass to the query — the query key includes these, so different filters
  // produce different cache entries and never collide
  const { data } = useSuspenseQuery(orderQueries.list({ status, page }));

  return <OrderList orders={data.orders} />;
}
```

### Updating search params

```tsx
export function OrderFilters() {
  const [searchParams, setSearchParams] = useSearchParams();

  function handleStatusChange(status: string) {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('status', status);
      next.delete('page'); // reset to page 1 when filter changes
      return next;
    });
  }

  return (
    <select
      value={searchParams.get('status') ?? 'all'}
      onChange={e => handleStatusChange(e.target.value)}
    >
      <option value="all">All</option>
      <option value="pending">Pending</option>
      <option value="shipped">Shipped</option>
    </select>
  );
}
```

Always pass an updater function to `setSearchParams` rather than constructing the full params from scratch. This ensures you preserve any other params already in the URL.

### Syncing search params with the route loader

When a page uses search params as filters, the loader needs them too so it can prefetch the right data:

```tsx
// pages/orders/routes.tsx
{
  index: true,
  loader: ({ request }: LoaderFunctionArgs) => {
    const url     = new URL(request.url);
    const status  = url.searchParams.get('status') ?? 'all';
    const page    = Number(url.searchParams.get('page') ?? '1');

    queryClient.prefetchQuery(orderQueries.list({ status, page }));
    return null;
  },
  element: <OrderListPage />,
},
```

The loader receives the full `request` object including the URL. Extract params from `request.url` — the same way the component does with `useSearchParams`.

:::tip Use the same parsing logic in both places
If the component and loader parse params differently (e.g., different defaults), you will get cache misses. Extract the parsing into a shared helper:

```ts
// features/orders/lib/parseOrderFilters.ts
export function parseOrderFilters(params: URLSearchParams) {
  return {
    status: params.get('status') ?? 'all',
    page:   Number(params.get('page') ?? '1'),
  };
}
```
:::

### Keeping params as the source of truth

Do not mirror search params into `useState`. The URL is the source of truth — components read from it and update it directly.

```tsx
// ✗ Avoid — local state duplicates the URL
const [status, setStatus] = useState('all');

// ✓ Good — URL is the source of truth
const [searchParams, setSearchParams] = useSearchParams();
const status = searchParams.get('status') ?? 'all';
```

Benefits: bookmarkable URLs, working browser back/forward, shareable links.

## Summary

| Use case | Mechanism |
|---|---|
| Identifying a resource | Route param (`:orderId`) |
| Filter, sort, page | Search param (`?status=pending`) |
| Reading route params (type-safe) | `useTypedParams(schema)` |
| Parsing route params in loaders | `schema.parse(params)` |
| Reading search params | `useSearchParams()` |
| Updating search params | `setSearchParams(prev => ...)` |
| Prefetching filtered data | `new URL(request.url).searchParams` in loader |
