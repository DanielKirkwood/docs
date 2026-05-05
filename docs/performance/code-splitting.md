# Code Splitting

By default, the bundler combines all JavaScript into a small number of files. A user visiting `/orders` downloads code for `/customers`, `/checkout`, and every other slice — even code they may never use.

Code splitting breaks the bundle into smaller pieces that are loaded on demand. The browser only downloads the code for the routes the user actually visits.

## How It Works

React's `lazy()` function wraps a dynamic `import()`. The component code is not included in the main bundle — it is fetched from the server the first time that component is needed.

`Suspense` is required to render a lazy component. While the component chunk is downloading, `Suspense` shows the fallback. The same Suspense boundaries you already use for data loading work for code splitting too.

## Route-Level Splitting

The most impactful place to split is at the route level. Each slice's page components are candidates for lazy loading. This fits naturally with the architecture — slices are already self-contained.

**Before: all page components load at startup**

```tsx
// features/orders/routes.tsx
import { OrderListPage }   from './pages/OrderListPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { CreateOrderPage } from './pages/CreateOrderPage';

export const orderRoutes = {
  path: 'orders',
  children: [
    { index: true,        element: <OrderListPage /> },
    { path: ':orderId',   element: <OrderDetailPage /> },
    { path: 'create',     element: <CreateOrderPage /> },
  ],
};
```

**After: page components load on first navigation**

```tsx
// features/orders/routes.tsx
import { lazy, Suspense } from 'react';

const OrderListPage   = lazy(() => import('./pages/OrderListPage'));
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage'));
const CreateOrderPage = lazy(() => import('./pages/CreateOrderPage'));

function withSuspense(Component: React.ComponentType) {
  return (
    <Suspense fallback={<div className="page-loading-bar" />}>
      <Component />
    </Suspense>
  );
}

export const orderRoutes = {
  path: 'orders',
  children: [
    { index: true,        element: withSuspense(OrderListPage) },
    { path: ':orderId',   element: withSuspense(OrderDetailPage) },
    { path: 'create',     element: withSuspense(CreateOrderPage) },
  ],
};
```

The `AppShell`'s existing `Suspense` boundary also catches lazy component loading, so you do not always need per-route wrappers — but per-route wrappers give you more control over the fallback UI.

:::tip `lazy()` requires a default export
`React.lazy` only works with modules that have a default export. All page components use default exports, so this works out of the box. If a module only has named exports, wrap it:

```ts
const OrderDetailPage = lazy(() =>
  import('./pages/OrderDetailPage').then(m => ({ default: m.OrderDetailPage }))
);
```
:::

## Lazy Loading Heavy Dependencies

Some features depend on large third-party libraries — chart libraries, PDF renderers, rich text editors. Lazy loading the component that uses them keeps those libraries out of the main bundle.

```tsx
// features/reports/ui/RevenueChart.tsx
import { lazy, Suspense } from 'react';

// The charting library loads only when RevenueChart is needed
const RevenueChartInner = lazy(() => import('./RevenueChartInner'));

export function RevenueChart(props: RevenueChartProps) {
  return (
    <Suspense fallback={<RevenueChartSkeleton />}>
      <RevenueChartInner {...props} />
    </Suspense>
  );
}
```

```tsx
// features/reports/ui/RevenueChartInner.tsx
// This file imports the heavy library — it is only downloaded when needed
import { LineChart, XAxis, YAxis, Line } from 'some-charting-library';
```

The outer `RevenueChart` component is lightweight. Callers import it as normal — the lazy loading is an implementation detail.

## Preloading on Hover

Lazy loading has a cost: the first time a route is visited, there is a short delay while the chunk downloads. On a fast connection this is imperceptible; on a slow one it is noticeable.

:::warning React Router v6 `<Link>` does not prefetch automatically
React Router v6's `<Link>` component triggers navigation — and therefore any lazy loading — only after the user clicks. It does not prefetch chunk files or run loaders on hover. The `prefetch="intent"` prop that handles this automatically is a React Router v7 / Remix feature and is not available in v6.

The manual approach below is required for v6.
:::

See [Navigation](../routing/navigation.md) for full `<Link>` and `useNavigate` documentation.

Preloading starts the chunk download before the user clicks by calling the dynamic `import()` on hover. By the time they click, the chunk is already in the browser cache.

```tsx
// Manually trigger the import on hover — the browser caches it
function prefetchOrderDetail() {
  import('./pages/OrderDetailPage');
}

<Link
  to={`/orders/${order.id}`}
  onMouseEnter={prefetchOrderDetail}
  onFocus={prefetchOrderDetail}
>
  {order.reference}
</Link>
```

Keep preloading targeted. Preloading every route on page load defeats the purpose of code splitting.

## What to Split and What Not To

| Good candidate | Reason |
|---|---|
| Route-level page components | Not needed until the user visits that route |
| Feature-flagged routes | May never be enabled for this user |
| Heavy feature components (charts, editors, PDF views) | Loads a large library that is rarely needed |

| Poor candidate | Reason |
|---|---|
| Shared utilities and types | Tiny — not worth the overhead |
| Components used on every page | Would be loaded immediately anyway |
| Small components | Split overhead outweighs the saving |

Use the bundle analyser to confirm that your splits are producing meaningfully smaller chunks. A split that saves 2 KB is not worth the added complexity.
