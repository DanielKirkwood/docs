# Loading & Skeletons

## The Problem With Blocking Navigation

A common pattern with React Router loaders is to `await` data before allowing navigation:

```ts
// ✗ Blocks navigation — user sees nothing while API responds
loader: async ({ params }) => {
  const order = await fetchOrder(params.orderId);
  return order;
}
```

On a fast network this feels fine. On a slow network or with multiple API calls, the user clicks a link and nothing happens for several seconds. There is no feedback. The app feels broken.

This also means skeleton loading states are impossible — the page does not render until all data is ready.

## The Solution: Non-Blocking Loaders + Skeletons

Our approach:

1. **Loaders start fetches but do not await them.** Navigation is instant.
2. **Components use `useSuspenseQuery`.** If data is not yet in cache, the component suspends.
3. **Suspense boundaries show skeleton components** as fallbacks while data arrives.

The user sees the new page layout with skeletons **immediately** after clicking — the navigation feels instant even on slow networks.

## Non-Blocking Loaders

Use `prefetchQuery` (not `ensureQueryData`) in slice loaders. It starts the fetch and returns immediately:

```ts
// features/orders/routes.tsx
{
  path: ':orderId',
  loader: ({ params }: LoaderFunctionArgs) => {
    // Starts the fetch. Does not await. Navigation proceeds immediately.
    queryClient.prefetchQuery(orderQueries.detail(params.orderId!));
    return null;
  },
  element: <OrderDetailPage />,
}
```

**Why keep loaders at all?** The loader starts the fetch before the component tree mounts. On fast networks, the data may already be in cache by the time the component renders — meaning the skeleton never flashes. On slow networks, the skeleton shows. Either way, the user experience is better than waiting with a blank screen.

:::info The exception: root-level blocking
Feature flags are the one case where blocking in a loader is acceptable. They are a single fast request needed by every page. See [Feature Flags](../feature-flags/index.md).
:::

## Skeleton Components

Every component that fetches data gets a paired skeleton. The skeleton visually represents the layout of the real component using placeholder shapes.

```tsx
// features/orders/components/OrderHeader.skeleton.tsx
export function OrderHeaderSkeleton() {
  return (
    <div className="order-header">
      <div className="skeleton h-8 w-48 rounded" />   {/* order number */}
      <div className="skeleton h-5 w-24 rounded" />   {/* status badge */}
      <div className="skeleton h-4 w-32 rounded" />   {/* date */}
    </div>
  );
}
```

The real component fetches and renders data:

```tsx
// features/orders/components/OrderHeader.tsx
import { useSuspenseQuery } from '@tanstack/react-query';
import { orderQueries } from '../api/ordersQueries';

export function OrderHeader({ orderId }: { orderId: string }) {
  const { data: order } = useSuspenseQuery(orderQueries.detail(orderId));
  return (
    <div className="order-header">
      <h1>Order #{order.number}</h1>
      <StatusBadge status={order.status} />
      <span>{formatDate(order.createdAt)}</span>
    </div>
  );
}
```

File naming: the skeleton always sits next to its component:

```
components/
├── OrderHeader.tsx
└── OrderHeader.skeleton.tsx
```

## Granular Suspense Boundaries

The page component wraps each independently-loading section in its own Suspense boundary. This means sections load and render as their data arrives — not all at once.

```tsx
// features/orders/pages/OrderDetailPage.tsx
import { Suspense } from 'react';
import { useParams } from 'react-router-dom';
import { OrderHeader } from '../components/OrderHeader';
import { OrderHeaderSkeleton } from '../components/OrderHeader.skeleton';
import { OrderItems } from '../components/OrderItems';
import { OrderItemsSkeleton } from '../components/OrderItems.skeleton';
import { OrderTimeline } from '../components/OrderTimeline';
import { OrderTimelineSkeleton } from '../components/OrderTimeline.skeleton';

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();

  return (
    <div className="order-detail">
      <Suspense fallback={<OrderHeaderSkeleton />}>
        <OrderHeader orderId={orderId!} />
      </Suspense>

      <div className="order-detail-body">
        <Suspense fallback={<OrderItemsSkeleton />}>
          <OrderItems orderId={orderId!} />
        </Suspense>

        <Suspense fallback={<OrderTimelineSkeleton />}>
          <OrderTimeline orderId={orderId!} />
        </Suspense>
      </div>
    </div>
  );
}
```

If the loader prefetched all three queries, they may all resolve before the component renders — in which case no skeletons are shown. If some arrive later, only those sections show their skeleton.

## The AppShell Boundary

The root `AppShell` has a minimal Suspense fallback as a safety net. Individual pages own their granular skeletons.

```tsx
// app/AppShell.tsx
import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';

export function AppShell() {
  return (
    // Minimal fallback — individual pages manage their own skeletons
    <Suspense fallback={<div className="page-loading-bar" />}>
      <Outlet />
    </Suspense>
  );
}
```

## How It Flows

```mermaid
sequenceDiagram
    participant User
    participant Router as React Router
    participant Cache as Query Cache
    participant API
    participant Page as OrderDetailPage

    User->>Router: navigate to /orders/123
    Router->>Cache: prefetchQuery(detail)
    Router->>Cache: prefetchQuery(orderItems)
    Router->>Cache: prefetchQuery(timeline)
    Note over Router: returns null immediately — navigation unblocked
    Router->>Page: mount component
    Page->>Page: OrderHeaderSkeleton shown
    Page->>Page: OrderItemsSkeleton shown
    Page->>Page: OrderTimelineSkeleton shown
    Cache->>API: fetch order detail
    Cache->>API: fetch order items
    Cache->>API: fetch timeline
    API-->>Cache: order detail arrives
    Cache-->>Page: OrderHeader renders with data
    API-->>Cache: order items arrive
    Cache-->>Page: OrderItems renders with data
    API-->>Cache: timeline arrives
    Cache-->>Page: OrderTimeline renders with data
```

## Writing Good Skeletons

- **Match the layout** — the skeleton should occupy the same space as the real component. A skeleton that is much smaller or larger than the real content causes layout shift when data arrives.
- **Avoid animation overload** — subtle shimmer or pulse animations are fine. Do not animate every element independently.
- **Do not show fake data** — placeholder shapes only, never fake text content.
- **Keep them simple** — skeletons do not need pixel-perfect accuracy. A box in the right area is enough.
