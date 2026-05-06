# Data Fetching Overview

We use **TanStack React Query v5** for all server state — fetching, caching, background revalidation, and mutations.

## What React Query Does For Us

React Query separates **server state** (data that lives on the server) from **client state** (UI state like open/closed modals, selected tabs). Before React Query, it was common to put server data in Redux or local state and manually manage loading, error, and refetch logic. React Query handles all of that.

Key benefits:

- **Automatic caching** — fetch once, reuse everywhere
- **Background revalidation** — stale data refetches automatically when the user returns to a tab or window
- **Deduplication** — if ten components request the same data simultaneously, only one network request fires
- **Optimistic updates** — update the UI before the server responds, roll back on error

## The QueryClient Singleton

One `QueryClient` instance is shared across the entire application — including React Router loaders (which run outside the React tree) and components (which run inside it).

```ts
// app/queryClient.ts
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,    // Data is fresh for 30 seconds
      gcTime: 5 * 60_000,   // Unused cache entries are removed after 5 minutes
      retry: 1,             // Retry failed requests once
    },
  },
});
```

This singleton is exported and imported directly by route loaders. It is also provided to the React tree via `QueryClientProvider`.

```tsx
// app/App.tsx
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { initApi } from '@/shared/api/client';
import { ApiContextProvider } from '@/shared/api/context';
import { queryClient } from './queryClient';
import { router } from './router';

export function App({ api }: { api: ApiMCA }) {
  initApi(api);

  return (
    <QueryClientProvider client={queryClient}>
      <ApiContextProvider api={api}>
        <RouterProvider router={router} />
      </ApiContextProvider>
    </QueryClientProvider>
  );
}
```

:::tip Why a singleton?
Route loaders run before React renders — they have no access to React context. By exporting the `queryClient` directly, loaders can prefetch data into the cache so it is ready when components mount.

The API client follows the same principle. `initApi` is called once at app startup (before the router is created), and loaders access it via `getApi()` — no React context required. See [HTTP Client](../http-client/index.md) for that pattern.
:::

## `staleTime` vs `gcTime`

These two settings are commonly confused:

| Setting | What it controls |
|---|---|
| `staleTime` | How long data is considered fresh. Fresh data is returned from cache immediately without a background refetch. |
| `gcTime` | How long unused cache entries are kept in memory after they have no subscribers. |

A common mental model: `staleTime` controls **when** React Query fetches again. `gcTime` controls **when** it cleans up.

For most data, `staleTime: 30_000` (30 seconds) is appropriate. Increase it for data that rarely changes (e.g. feature flags, reference data). Decrease it for data that needs to be very fresh (e.g. a live order status).

## `useSuspenseQuery` vs `useQuery`

We use `useSuspenseQuery` in components, not `useQuery`. The difference:

| | `useQuery` | `useSuspenseQuery` |
|---|---|---|
| Loading state | Returns `isLoading: true` | Suspends — shows the nearest `Suspense` fallback |
| Error state | Returns `isError: true` | Throws — caught by nearest `ErrorBoundary` |
| Data guarantee | `data` may be `undefined` | `data` is always defined when the component renders |

Using `useSuspenseQuery` means you never need to write `if (isLoading) return <Spinner />` in your components. The Suspense boundary handles that. This keeps components focused on their happy path.

```tsx
// ✓ Good — useSuspenseQuery, no loading/error branching needed
export function OrderHeader({ orderId }: { orderId: string }) {
  const { data: order } = useSuspenseQuery(orderQueries.detail(orderId));
  return <h1>Order #{order.number}</h1>;
}

// ✗ Avoid — useQuery with manual loading/error handling
export function OrderHeader({ orderId }: { orderId: string }) {
  const { data: order, isLoading, isError } = useQuery(orderQueries.detail(orderId));
  if (isLoading) return <Spinner />;
  if (isError) return <ErrorMessage />;
  return <h1>Order #{order!.number}</h1>;
}
```

## React Query DevTools

React Query ships with a DevTools panel that makes debugging cache problems much easier. Add it to the app:

```tsx
// app/App.tsx
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';

export function App({ api }: { api: ApiMCA }) {
  initApi(api);

  return (
    <QueryClientProvider client={queryClient}>
      <ApiContextProvider api={api}>
        <RouterProvider router={router} />
        <ReactQueryDevtools />
      </ApiContextProvider>
    </QueryClientProvider>
  );
}
```

A floating button appears in the bottom corner during development. Click it to inspect:

- Every cache entry and its current status (`fresh`, `stale`, `fetching`)
- The exact query key for each entry — useful for catching key mismatches between a loader's `prefetchQuery` and a component's `useSuspenseQuery`
- How many observers (components) are subscribed to each query
- When data was last fetched and when it will go stale

`ReactQueryDevtools` is automatically excluded from production builds.

## Further Reading

- [Query Patterns](./query-patterns.md) — query key factories and query option objects
- [Dependent Queries](./dependent-queries.md) — queries that depend on data from another query, `enabled` option
- [Loading & Skeletons](./loading-and-skeletons.md) — non-blocking navigation and the skeleton pattern
- [Error Handling](./error-handling.md) — error boundaries and per-section error states
- [Large Object Mutations](./large-object-mutations.md) — partial updates on deeply nested objects, Immer, and state-driven routing
