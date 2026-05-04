# Widgets Layer

The `widgets/` layer contains self-contained UI blocks that combine features and entities to deliver a complete section of the UI. Widgets are designed to be dropped into pages without the page needing to know about their data dependencies.

## What a Widget Is

A widget:
- Owns its own data fetching via `useSuspenseQuery`
- Has a paired skeleton component in `ui/`
- Accepts minimal props — usually none, or a small config value
- Imports from `features/`, `entities/`, and `shared/` — never from `pages/`

## Slice Structure

```
widgets/action-items/
├── ui/
│   ├── ActionItemsWidget.tsx
│   └── ActionItemsWidget.skeleton.tsx
└── index.ts
```

## The `ui/` Segment

The widget component fetches its own data. It renders immediately when data is available and is wrapped in `Suspense` + `ErrorBoundary` by whichever page uses it.

```tsx
// widgets/action-items/ui/ActionItemsWidget.tsx
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { actionItemQueries } from '@/entities/action-item/api/actionItemQueries';
import { ActionItemCard } from '@/entities/action-item/ui/ActionItemCard';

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

## Skeleton Components

Every widget has a paired skeleton. The skeleton mirrors the widget's layout using placeholder elements and is used as the `Suspense` fallback by the page.

```tsx
// widgets/action-items/ui/ActionItemsWidget.skeleton.tsx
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

Skeleton files use the naming convention `<Name>.skeleton.tsx` and sit next to the component they replace.

## `index.ts` — Public API

```ts
// widgets/action-items/index.ts
export { ActionItemsWidget } from './ui/ActionItemsWidget';
export { ActionItemsWidgetSkeleton } from './ui/ActionItemsWidget.skeleton';
```

## Using a Widget in a Page

```tsx
// pages/home/ui/HomePage.tsx
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { ActionItemsWidget, ActionItemsWidgetSkeleton } from '@/widgets/action-items';
import { SectionError } from '@/shared/ui/SectionError';

export function HomePage() {
  return (
    <ErrorBoundary fallback={<SectionError message="Could not load action items." />}>
      <Suspense fallback={<ActionItemsWidgetSkeleton />}>
        <ActionItemsWidget />
      </Suspense>
    </ErrorBoundary>
  );
}
```

## Prefetching Widget Data

To prefetch widget data during navigation, export the query options from the widget's `index.ts` so the page loader can use them without importing entity internals:

```ts
// widgets/action-items/index.ts
export { ActionItemsWidget } from './ui/ActionItemsWidget';
export { ActionItemsWidgetSkeleton } from './ui/ActionItemsWidget.skeleton';
export { actionItemQueries } from '@/entities/action-item/api/actionItemQueries';
```

```ts
// pages/home/api/homePageLoader.ts
import { queryClient } from '@/app/queryClient';
import { actionItemQueries } from '@/widgets/action-items';

export function homePageLoader() {
  queryClient.prefetchQuery(actionItemQueries.list());
  return null;
}
```

## When to Create a Widget

Create a widget when:
- A UI section is self-contained with its own data fetching
- The same section is used on more than one page
- A page section is complex enough to deserve its own isolation boundary

If a component is only ever used inside a single feature and does not fetch data independently, it belongs in that feature's `ui/` segment — not the widgets layer.
