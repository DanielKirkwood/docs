# Aggregation Pages

## The Problem

Not every page in an application is a feature. A homepage or dashboard typically shows:

- A summary of action items
- Charts and analytics
- Quick links to common flows
- Recent activity from multiple areas

None of this content is owned by a single slice. The homepage does not *do* one thing — it *shows* many things. Forcing it into a slice creates an artificial owner, and that slice would end up importing from every other slice, breaking the entire dependency model.

## The Solution: `app/pages/`

Aggregation pages are an **application-level concern**, not a feature. They live in `app/pages/` — the one part of the codebase that is explicitly allowed to import from multiple slices.

```
app/
├── App.tsx
├── AppShell.tsx
├── queryClient.ts
├── router.tsx
└── pages/
    ├── HomePage.tsx          # ← aggregation page, not in any slice
    └── homePageLoader.ts
```

The import direction is one-way:

```
app/pages/HomePage.tsx  →  features/*/index.ts  (via public APIs only)
```

Slices never import from `app/pages/`. The page knows about slices; slices do not know about the page.

## The Widget Pattern

An aggregation page cannot know how to fetch data from every slice — that logic belongs in the slices. The solution is that **each slice exports self-contained widgets**.

A widget is a component that:
- Owns its own data fetching via `useSuspenseQuery`
- Has a paired skeleton
- Handles its own error state internally, or lets the page wrap it in an `ErrorBoundary`
- Accepts minimal props — usually none, or just a small config value

```
features/financial-actions/action-items/components/
├── ActionItemsWidget.tsx           # self-contained, exports data fetching
└── ActionItemsWidget.skeleton.tsx  # paired skeleton
```

```tsx
// features/financial-actions/action-items/components/ActionItemsWidget.tsx
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { actionItemQueries } from '../../_core/api/actionItemsQueries';
import { ActionItemCard } from '../../_core/components/ActionItemCard';

export function ActionItemsWidget() {
  const { data: actionItems } = useSuspenseQuery(actionItemQueries.list());
  const pending = actionItems.filter(i => i.status === 'pending').slice(0, 5);

  return (
    <section className="widget">
      <header className="widget-header">
        <h2>Action Items</h2>
        <Link to="/action-items">View all</Link>
      </header>
      {pending.length === 0 ? (
        <p>You're all caught up.</p>
      ) : (
        pending.map(item => <ActionItemCard key={item.id} item={item} />)
      )}
    </section>
  );
}
```

```tsx
// features/financial-actions/action-items/components/ActionItemsWidget.skeleton.tsx
export function ActionItemsWidgetSkeleton() {
  return (
    <section className="widget">
      <header className="widget-header">
        <div className="skeleton h-6 w-32 rounded" />
        <div className="skeleton h-4 w-16 rounded" />
      </header>
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="skeleton h-16 w-full rounded mb-2" />
      ))}
    </section>
  );
}
```

Widgets are exported from the slice's `index.ts`. Query option objects needed for prefetching are exported alongside them:

```ts
// features/financial-actions/index.ts
export { ActionItemsWidget } from './action-items/components/ActionItemsWidget';
export { ActionItemsWidgetSkeleton } from './action-items/components/ActionItemsWidget.skeleton';

// Query options exported so app/ loaders can prefetch without importing slice internals
export { actionItemQueries } from './_core/api/actionItemsQueries';
```

## Building the Aggregation Page

The homepage imports widgets from slice public APIs and arranges them. It contains no data fetching logic or business logic of its own.

```tsx
// app/pages/HomePage.tsx
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { ActionItemsWidget, ActionItemsWidgetSkeleton } from '@/features/financial-actions';
import { RevenueGraphWidget, RevenueGraphWidgetSkeleton } from '@/features/analytics';
import { UpcomingPaymentsWidget, UpcomingPaymentsWidgetSkeleton } from '@/features/payments';
import { QuickLinksWidget } from '@/features/navigation';
import { SectionError } from '@/shared/components/SectionError';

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

      <ErrorBoundary fallback={<SectionError message="Could not load upcoming payments." />}>
        <Suspense fallback={<UpcomingPaymentsWidgetSkeleton />}>
          <UpcomingPaymentsWidget />
        </Suspense>
      </ErrorBoundary>

      {/* No data fetching — renders immediately */}
      <QuickLinksWidget />

    </div>
  );
}
```

Each widget fails independently. A broken analytics widget does not prevent action items from rendering.

## The Homepage Loader

The homepage loader follows the same non-blocking prefetch pattern as slice loaders, but prefetches for all widgets simultaneously:

```ts
// app/pages/homePageLoader.ts
import { queryClient } from '../queryClient';
import { actionItemQueries } from '@/features/financial-actions';
import { analyticsQueries } from '@/features/analytics';
import { paymentQueries } from '@/features/payments';

export function homePageLoader() {
  // All widget fetches fire in parallel — navigation is not blocked
  queryClient.prefetchQuery(actionItemQueries.list());
  queryClient.prefetchQuery(analyticsQueries.revenueSummary());
  queryClient.prefetchQuery(paymentQueries.upcoming());
  return null;
}
```

The homepage route is defined directly in `app/router.tsx`, not composed from a slice:

```tsx
// app/router.tsx
import { HomePage } from './pages/HomePage';
import { homePageLoader } from './pages/homePageLoader';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    loader: async () => {
      await queryClient.ensureQueryData(featureQueries.all());
      return null;
    },
    children: [
      {
        index: true,
        loader: homePageLoader,
        element: <HomePage />,
      },
      // slice routes...
    ],
  },
]);
```

## How It Flows

```
User navigates to /
        │
        ▼
homePageLoader fires (non-blocking)
  → prefetchQuery(actionItemQueries.list())    ─┐
  → prefetchQuery(analyticsQueries.revenue())   ├─ all start in parallel
  → prefetchQuery(paymentQueries.upcoming())   ─┘
        │
        ▼ immediately
HomePage mounts
  ├── <ActionItemsWidgetSkeleton />   (widget is suspending)
  ├── <RevenueGraphWidgetSkeleton />  (widget is suspending)
  ├── <UpcomingPaymentsWidgetSkeleton /> (widget is suspending)
  └── <QuickLinksWidget />            (no fetch — renders immediately)
        │
        ▼ as each fetch resolves
  ├── ActionItemsWidget renders
  ├── RevenueGraphWidget renders
  └── UpcomingPaymentsWidget renders
```

## When a Hub Page Warrants Its Own Slice

Occasionally, what starts as an aggregation page grows into something more complex. Create a dedicated slice for a hub page when it has **at least two** of the following:

- Its own sub-routes (`/dashboard/performance`, `/dashboard/alerts`)
- Its own server data that belongs to no other slice (e.g. saved dashboard layouts, pinned widgets)
- Significant configuration or business logic of its own
- A team that would naturally own it independently

In that case, create a `dashboard` slice that explicitly exists for orchestration:

```
features/dashboard/
├── api/
│   └── dashboardPreferencesApi.ts    # own data — layout config, pinned widgets
├── components/
│   └── DashboardGrid.tsx
├── pages/
│   ├── DashboardPage.tsx             # imports widgets from other slices
│   └── DashboardSettingsPage.tsx
├── routes.tsx
└── index.ts
```

This slice imports from other slices' `index.ts` public APIs. This is acceptable because orchestration is its explicit, documented purpose — it is not a slice that accidentally accumulated cross-slice dependencies.

## Summary

| Page type | Lives in | May import from |
|---|---|---|
| Feature page | `features/<name>/pages/` | Own slice internals |
| Aggregation page (simple) | `app/pages/` | Slice `index.ts` public APIs |
| Aggregation page (complex, owns data) | `features/dashboard/pages/` | Slice `index.ts` public APIs |

The key rule: **pages that aggregate content from multiple slices never live inside a slice**. They live in `app/pages/` or in an explicit orchestration slice.
