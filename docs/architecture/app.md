# App Layer

The `app/` layer is the entry point and composition root of the application. It is the only layer with no slices — everything here is singular and global.

## What Goes in `app/`

```
src/app/
├── App.tsx          # Root component — mounts providers and router
├── AppShell.tsx     # Layout shell — navigation, sidebar, Outlet
├── queryClient.ts   # React Query singleton
└── router.tsx       # Root router — composes routes from all page slices
```

## `App.tsx`

Sets up global providers and the router. Nothing else.

```tsx
// app/App.tsx
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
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
        <RouterProvider router={router} fallbackElement={<AppLoadingSpinner />} />
        <ReactQueryDevtools />
      </ApiContextProvider>
    </QueryClientProvider>
  );
}
```

## `queryClient.ts`

One `QueryClient` instance shared across the entire application — both the React tree and route loaders (which run outside the React tree).

```ts
// app/queryClient.ts
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: 1,
    },
  },
});
```

Loaders import this singleton directly to prefetch into the cache before components mount. See [Data Fetching](../data-fetching/index.md) for detail.

## `router.tsx`

Imports route definitions from each page slice via their `index.ts` and composes them under the root layout. The root loader blocks once at startup to fetch feature flags before any page renders.

```tsx
// app/router.tsx
import { createBrowserRouter } from 'react-router-dom';
import { queryClient } from './queryClient';
import { featureQueries } from '@/shared/config/featureQueries';
import { AppShell } from './AppShell';
import { homeRoutes } from '@/pages/home';
import { orderRoutes } from '@/pages/orders';
import { authRoutes } from '@/pages/auth';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    loader: async () => {
      await queryClient.ensureQueryData(featureQueries.all());
      return null;
    },
    children: [
      homeRoutes,
      orderRoutes,
      authRoutes,
    ],
  },
]);
```

## `AppShell.tsx`

The persistent layout wrapper — navigation, sidebar, and the `<Outlet />` where page content renders.

```tsx
// app/AppShell.tsx
import { Outlet } from 'react-router-dom';
import { Nav } from '@/shared/ui/Nav';

export function AppShell() {
  return (
    <div className="app-shell">
      <Nav />
      <main>
        <Outlet />
      </main>
    </div>
  );
}
```

## What Does Not Go in `app/`

- Page components → [`pages/` layer](./pages.md)
- Feature logic → [`features/` layer](./features.md)
- Shared utilities → [`shared/` layer](./shared.md)

The `app/` layer is wiring only. If you find yourself adding business logic or page content here, it belongs elsewhere.
