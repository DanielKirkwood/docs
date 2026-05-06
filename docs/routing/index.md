# Routing

We use **React Router v6** with data APIs (loaders). Routes are defined per slice and composed into a single root router.

## Router Setup

The root router lives in `app/router.tsx`. It imports route definitions from each slice via their `index.ts` and composes them under the root layout:

```tsx
// app/router.tsx
import { createBrowserRouter } from 'react-router-dom';
import { queryClient } from './queryClient';
import { featureQueries } from '@/shared/config/featureQueries';
import { AppShell } from './AppShell';
import { orderRoutes } from '@/pages/orders';
import { dashboardRoutes } from '@/pages/dashboard';
import { authRoutes } from '@/pages/auth';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    // Root loader blocks once to fetch feature flags before any child renders
    loader: async () => {
      await queryClient.ensureQueryData(featureQueries.all());
      return null;
    },
    children: [
      authRoutes,
      dashboardRoutes,
      orderRoutes,
    ],
  },
]);
```

The root `AppShell` renders the navigation, sidebar, and an `<Outlet />` where child routes render.

## Slice Route Definitions

Each slice defines its own routes in `routes.tsx`. The file exports a route config object (not a JSX component) that is composed into the root router.

```tsx
// pages/orders/routes.tsx
import type { LoaderFunctionArgs } from 'react-router-dom';
import { queryClient } from '@/app/queryClient';
import { orderQueries } from './api/ordersQueries';
import { OrderListPage } from './ui/OrderListPage';
import { OrderDetailPage } from './ui/OrderDetailPage';
import { CreateOrderPage } from './ui/CreateOrderPage';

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
        const { orderId } = orderDetailParams.parse(params);
        queryClient.prefetchQuery(orderQueries.detail(orderId));
        return null;
      },
      element: <OrderDetailPage />,
    },
    {
      path: 'create',
      element: <CreateOrderPage />,
      // No loader needed — create page starts with an empty form
    },
  ],
};
```

## The Loader Pattern

Loaders run **during navigation**, before the component renders. We use them to warm the React Query cache — not to block navigation or return data directly.

### Do not await in slice loaders

```ts
// ✓ Good — prefetch starts immediately, navigation is not blocked
loader: ({ params }: LoaderFunctionArgs) => {
  const { orderId } = orderDetailParams.parse(params);
  queryClient.prefetchQuery(orderQueries.detail(orderId));
  return null;
},

// ✗ Avoid — navigation is blocked until the fetch resolves
loader: async ({ params }: LoaderFunctionArgs) => {
  const { orderId } = orderDetailParams.parse(params);
  await queryClient.ensureQueryData(orderQueries.detail(orderId));
  return null;
},
```

### Do not return data from loaders

We do not use `useLoaderData()`. React Query owns the data — components read from the cache via `useSuspenseQuery`. Loaders return `null`.

```ts
// ✓ Correct
loader: () => {
  queryClient.prefetchQuery(orderQueries.list({}));
  return null;  // React Query owns the data
},

// ✗ Avoid — mixing loader data with React Query data
loader: async () => {
  const orders = await fetchOrders(getApi(), {});
  return orders;  // now you have two sources of truth
},
```

### Prefetch multiple queries in parallel

When a page needs multiple pieces of data, kick them all off in the loader at the same time:

```ts
loader: ({ params }: LoaderFunctionArgs) => {
  const { orderId } = orderDetailParams.parse(params);
  // All three fetches start in parallel
  queryClient.prefetchQuery(orderQueries.detail(orderId));
  queryClient.prefetchQuery(orderQueries.orderItems(orderId));
  queryClient.prefetchQuery(orderQueries.orderTimeline(orderId));
  return null;
},
```

### Feature-flag-aware loaders

When a flag determines what data to prefetch, read it synchronously from the cache (it was loaded at the root):

```ts
loader: ({ params }: LoaderFunctionArgs) => {
  const { orderId } = orderDetailParams.parse(params);
  const flags = queryClient.getQueryData(featureKeys.all);
  const useV2Timeline = flags?.['orders.enhanced-timeline']?.isEnabled ?? false;

  queryClient.prefetchQuery(orderQueries.detail(orderId));
  queryClient.prefetchQuery(
    useV2Timeline
      ? orderQueries.timelineV2(orderId)
      : orderQueries.timeline(orderId)
  );
  return null;
},
```

### Route guards via redirect

To protect a route (e.g. behind a feature flag or auth check), throw a redirect from the loader:

```ts
import { redirect } from 'react-router-dom';

loader: async ({ params }: LoaderFunctionArgs) => {
  const flags = queryClient.getQueryData(featureKeys.all);
  if (!flags?.['orders.bulk-export']?.isEnabled) {
    throw redirect('/orders');
  }
  queryClient.prefetchQuery(orderQueries.bulkExport());
  return null;
},
```

## Nested Routes and Layouts

Use nested routes for shared layouts within a slice. For example, the order wizard wraps its child pages in a provider:

```tsx
// pages/orders/routes.tsx
{
  path: 'create',
  element: (
    <OrderWizardProvider>
      <Outlet />
    </OrderWizardProvider>
  ),
  children: [
    { index: true, element: <OrderDetailsPage /> },
    { path: 'shipping', element: <ShippingPage /> },
    { path: 'review', element: <ReviewPage /> },
  ],
},
```

The `OrderWizardProvider` mounts once and stays alive as the user navigates between wizard steps. See [Multi-page Forms](../forms/multi-page-forms.md).

## Summary

| Concern | Where it lives |
|---|---|
| Route definitions | `pages/<name>/routes.tsx` |
| Route composition | `app/router.tsx` |
| Data prefetch | Loader (non-blocking, `prefetchQuery`) |
| Feature flag block | Root loader only (`ensureQueryData`) |
| Route guards | Loader (`throw redirect(...)`) |
| Data reading | Components (`useSuspenseQuery`) |

## Further Reading

- [Navigation](./navigation.md) — `<Link>`, `<NavLink>`, `useNavigate`, history replacement
- [Route Params & Search Params](./params.md) — reading route params, managing filter state in the URL
