# Pages Layer

The `pages/` layer contains route-level page components. A page's job is composition: it arranges widgets and feature components into a full page, places Suspense and ErrorBoundary boundaries, and runs a route loader to prefetch data. Pages contain no business logic.

## Slice Structure

```
pages/orders/
├── ui/
│   ├── OrderListPage.tsx      # page component
│   ├── OrderDetailPage.tsx
│   └── CreateOrderPage.tsx
├── api/
│   ├── orderListLoader.ts     # route loaders — one per route that prefetches data
│   └── orderDetailLoader.ts
├── routes.tsx                 # route definitions consumed by app/router.tsx
└── index.ts                   # public API — exports routes
```

A page slice groups related routes by domain. Each route gets its own page component — never a single component that internally manages which step of a flow to render. Routing is the router's concern.

For a multi-step flow like a payment journey, all three steps belong in the same slice (`pages/one-off-payment/`) because they share a domain. The shared logic — wizard state, mutation hooks, form schemas — lives in a `features/` slice, not in the page slice. See [Choosing a Layer](./layer-decisions.md) for the full walkthrough.

## The `ui/` Segment

Page components compose feature and entity components into a full layout. They own all Suspense and ErrorBoundary placement so each section loads independently.

```tsx
// pages/orders/ui/OrderDetailPage.tsx
import { Suspense } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorBoundary } from 'react-error-boundary';
import { OrderHeader } from '@/features/orders/ui/OrderHeader';
import { OrderHeaderSkeleton } from '@/features/orders/ui/OrderHeader.skeleton';
import { OrderItems } from '@/features/orders/ui/OrderItems';
import { OrderItemsSkeleton } from '@/features/orders/ui/OrderItems.skeleton';
import { SectionError } from '@/shared/ui/SectionError';

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();

  return (
    <div>
      <ErrorBoundary fallback={<SectionError message="Could not load order details." />}>
        <Suspense fallback={<OrderHeaderSkeleton />}>
          <OrderHeader orderId={orderId!} />
        </Suspense>
      </ErrorBoundary>

      <ErrorBoundary fallback={<SectionError message="Could not load order items." />}>
        <Suspense fallback={<OrderItemsSkeleton />}>
          <OrderItems orderId={orderId!} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
```

## The `api/` Segment

Route loaders live in `api/`. They warm the React Query cache during navigation without blocking it.

```ts
// pages/orders/api/orderDetailLoader.ts
import type { LoaderFunctionArgs } from 'react-router-dom';
import { queryClient } from '@/app/queryClient';
import { orderQueries } from '@/entities/order/api/ordersQueries';

export function orderDetailLoader({ params }: LoaderFunctionArgs) {
  queryClient.prefetchQuery(orderQueries.detail(params.orderId!));
  return null;
}
```

Never `await` in a loader — navigation should not block. See [Routing](../routing/index.md) for the full loader pattern.

## `routes.tsx`

Defines the routes for this page group. Consumed by `app/router.tsx`.

```tsx
// pages/orders/routes.tsx
import { orderDetailLoader } from './api/orderDetailLoader';
import { OrderListPage } from './ui/OrderListPage';
import { OrderDetailPage } from './ui/OrderDetailPage';
import { CreateOrderPage } from './ui/CreateOrderPage';

export const orderRoutes = {
  path: 'orders',
  children: [
    {
      index: true,
      element: <OrderListPage />,
    },
    {
      path: ':orderId',
      loader: orderDetailLoader,
      element: <OrderDetailPage />,
    },
    {
      path: 'create',
      element: <CreateOrderPage />,
    },
  ],
};
```

## `index.ts` — Public API

```ts
// pages/orders/index.ts
export { orderRoutes } from './routes';
```

Pages expose their route config. `app/router.tsx` imports from here.

## Pages That Compose Multiple Widgets

A page that shows content from many sources — a homepage or dashboard — is just a page. It imports self-contained widgets from the `widgets/` layer and arranges them. No special concept is needed.

```tsx
// pages/home/ui/HomePage.tsx
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { ActionItemsWidget, ActionItemsWidgetSkeleton } from '@/widgets/action-items';
import { RevenueGraphWidget, RevenueGraphWidgetSkeleton } from '@/widgets/revenue-graph';
import { SectionError } from '@/shared/ui/SectionError';

export function HomePage() {
  return (
    <div className="home-grid">
      <ErrorBoundary fallback={<SectionError message="Could not load action items." />}>
        <Suspense fallback={<ActionItemsWidgetSkeleton />}>
          <ActionItemsWidget />
        </Suspense>
      </ErrorBoundary>

      <ErrorBoundary fallback={<SectionError message="Could not load revenue data." />}>
        <Suspense fallback={<RevenueGraphWidgetSkeleton />}>
          <RevenueGraphWidget />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
```

Each widget fails independently. A broken widget does not prevent others from rendering.

## What Pages Do Not Do

- Fetch data in their render — data fetching happens in route loaders (which warm the cache via `prefetchQuery`) and in feature/entity components (which read from the cache via `useSuspenseQuery`)
- Contain business logic — that belongs in `features/`
- Import from other page slices — pages are isolated from each other
