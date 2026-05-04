# Route Params & Search Params

React Router gives you two ways to encode state in the URL: **route params** for identity (`/orders/123`) and **search params** for filters, pagination, and view options (`/orders?status=pending&page=2`).

## Route Params

Route params are the dynamic segments in a path. They identify a specific resource.

### Defining params in route config

```tsx
// features/orders/routes.tsx
{
  path: ':orderId',
  loader: ({ params }: LoaderFunctionArgs) => {
    queryClient.prefetchQuery(orderQueries.detail(params.orderId!));
    return null;
  },
  element: <OrderDetailPage />,
},
```

### Reading params in components

Use `useParams` with a type argument to get typed access to the params for the current route:

```tsx
// features/orders/pages/OrderDetailPage.tsx
import { useParams } from 'react-router-dom';
import { useSuspenseQuery } from '@tanstack/react-query';
import { orderQueries } from '../api/ordersQueries';

function OrderDetailLoader() {
  const { orderId } = useParams<{ orderId: string }>();
  const { data: order } = useSuspenseQuery(orderQueries.detail(orderId!));

  return <OrderDetail order={order} />;
}
```

:::tip Always assert the param is defined
`useParams` returns `string | undefined` for each param. Inside a route that requires the param, assert it with `!` — if the route matched, the param is guaranteed to be present.
:::

### Nested params

Params are inherited through nested routes. A child route can access params defined by any of its parent routes:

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

// Component can read both params
function OrderItemPage() {
  const { orderId, itemId } = useParams<{ orderId: string; itemId: string }>();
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
// features/orders/routes.tsx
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
// features/orders/utils/parseOrderFilters.ts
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
| Reading route params | `useParams<{ orderId: string }>()` |
| Reading search params | `useSearchParams()` |
| Updating search params | `setSearchParams(prev => ...)` |
| Prefetching filtered data | `new URL(request.url).searchParams` in loader |
