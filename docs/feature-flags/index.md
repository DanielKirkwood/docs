# Feature Flags

Feature flags let us ship code that is hidden behind a toggle. We can deploy a feature to production and enable it for specific users, teams, or gradually roll it out — without a new deployment.

Our feature flags are served from `/api/features`, which returns an object of flags. Each flag has an `isEnabled` boolean and an optional `data` object for additional configuration.

## The Flag Registry

All feature flags and their `data` shapes are defined in one central file. This is the single source of truth for what flags exist and what shape their data takes:

```ts
// shared/features/flags.ts

export type FeatureFlagRegistry = {
  // orders slice flags
  'orders.bulk-export':        { maxRows: number; formats: ('csv' | 'xlsx')[] };
  'orders.enhanced-timeline':  Record<string, never>;
  // checkout slice flags
  'checkout.new-flow':         { variant: 'a' | 'b' };
  // auth slice flags
  'auth.sso':                  { provider: string; loginUrl: string };
};

export type FeatureFlagName = keyof FeatureFlagRegistry;
```

**Naming convention:** `<slice>.<feature>` in kebab-case. This makes ownership clear — `orders.bulk-export` belongs to the `orders` slice.

**Adding a flag:** Add one line to this file. That is the only configuration needed.

**Removing a flag:** Delete the line from this file, then remove all usages. TypeScript will surface every usage as a compile error.

## Fetching Flags

Flags are fetched once at app startup and cached by React Query. They are available everywhere in the application from that point on.

```ts
// shared/features/api/featuresApi.ts
import type { FeatureFlagName, FeatureFlagRegistry } from '../flags';

type RawFlag = { isEnabled: boolean; data: Record<string, unknown> };

export async function fetchFeatureFlags(): Promise<
  Partial<Record<FeatureFlagName, RawFlag>>
> {
  const res = await fetch('/api/features');
  if (!res.ok) throw new Error('Failed to fetch feature flags');
  return res.json();
}
```

```ts
// shared/features/api/featuresQueries.ts
import { fetchFeatureFlags } from './featuresApi';

export const featureKeys = {
  all: ['features'] as const,
};

export const featureQueries = {
  all: () => ({
    queryKey: featureKeys.all,
    queryFn: fetchFeatureFlags,
    staleTime: 5 * 60_000,   // flags are cached for 5 minutes
    gcTime: 10 * 60_000,
  }),
};
```

## Blocking at the Root Loader

Feature flags are the one case where blocking navigation in a loader is correct. They are a single fast request and must be available before any page renders.

```tsx
// app/router.tsx
export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    loader: async () => {
      // Block once at app start — all child routes get flags from cache
      await queryClient.ensureQueryData(featureQueries.all());
      return null;
    },
    children: [
      // all slice routes
    ],
  },
]);
```

Show a simple loading state while the root loader runs:

```tsx
// app/App.tsx
<RouterProvider router={router} fallbackElement={<AppLoadingSpinner />} />
```

After the root loader resolves, every component and every slice loader can read flags synchronously from the cache.

## The `useFeatureFlag` Hook

A typed hook provides safe access to any flag. TypeScript ensures you can only request flags that exist in the registry, and the `data` type is inferred from the registry automatically.

```ts
// shared/features/useFeatureFlag.ts
import { useSuspenseQuery } from '@tanstack/react-query';
import { featureQueries } from './api/featuresQueries';
import type { FeatureFlagName, FeatureFlagRegistry } from './flags';

export function useFeatureFlag<T extends FeatureFlagName>(name: T): {
  isEnabled: boolean;
  data: FeatureFlagRegistry[T];
} {
  const { data: flags } = useSuspenseQuery(featureQueries.all());
  const flag = flags[name];

  return {
    isEnabled: flag?.isEnabled ?? false,
    data: (flag?.data ?? {}) as FeatureFlagRegistry[T],
  };
}
```

Because flags are in the cache (loaded by the root loader), `useSuspenseQuery` here never suspends — it is an instant synchronous read.

## Usage Patterns

### Component-level: conditional rendering

Show or hide UI based on a flag:

```tsx
// features/orders/components/OrderActions.tsx
import { useFeatureFlag } from '@/shared/features/useFeatureFlag';

export function OrderActions({ orderId }: { orderId: string }) {
  const bulkExport = useFeatureFlag('orders.bulk-export');

  return (
    <div>
      <button>Edit Order</button>

      {bulkExport.isEnabled && (
        // bulkExport.data is fully typed: { maxRows: number; formats: ... }
        <ExportButton
          orderId={orderId}
          maxRows={bulkExport.data.maxRows}
          formats={bulkExport.data.formats}
        />
      )}
    </div>
  );
}
```

### Component-level: variant selection

Use the `data` field to drive A/B variants or configuration:

```tsx
// features/checkout/pages/CheckoutPage.tsx
import { useFeatureFlag } from '@/shared/features/useFeatureFlag';

export function CheckoutPage() {
  const { isEnabled, data } = useFeatureFlag('checkout.new-flow');

  if (isEnabled && data.variant === 'b') {
    return <CheckoutFlowV2 />;
  }
  return <CheckoutFlowV1 />;
}
```

### Route-level: redirect if flag is off

Protect an entire route behind a flag. The loader reads from the cache synchronously (flags are already loaded):

```ts
// features/orders/routes.tsx
import { redirect } from 'react-router-dom';
import { featureKeys } from '@/shared/features/api/featuresQueries';

{
  path: 'bulk-export',
  loader: ({ params }: LoaderFunctionArgs) => {
    const flags = queryClient.getQueryData(featureKeys.all);

    if (!flags?.['orders.bulk-export']?.isEnabled) {
      throw redirect('/orders');
    }

    queryClient.prefetchQuery(orderQueries.bulkExport());
    return null;
  },
  element: <BulkExportPage />,
},
```

### Loader-level: fetch different data based on a flag

```ts
loader: ({ params }: LoaderFunctionArgs) => {
  const flags = queryClient.getQueryData(featureKeys.all);
  const useV2 = flags?.['orders.enhanced-timeline']?.isEnabled ?? false;

  queryClient.prefetchQuery(orderQueries.detail(params.orderId!));
  queryClient.prefetchQuery(
    useV2
      ? orderQueries.timelineV2(params.orderId!)
      : orderQueries.timeline(params.orderId!)
  );
  return null;
},
```

## Refreshing Flags

Flags are cached for 5 minutes. To force an immediate refresh — for example, after a WebSocket event signals a flag change — invalidate the cache:

```ts
queryClient.invalidateQueries({ queryKey: featureKeys.all });
```

React Query will refetch in the background and all components using `useFeatureFlag` will re-render with the updated values.

## Flag Lifecycle

Every flag moves through the same stages. Understanding the full lifecycle helps you plan work and avoid leaving dead flags in the codebase.

```
Create → Deploy (off) → Enable for testers → Gradual rollout → Full rollout → Cleanup
```

### Stage 1 — Create and deploy (flag off)

Add the flag to `flags.ts` and ship the code. The flag is off for everyone. This is safe — you can deploy and test the implementation in production without anyone seeing it.

```ts
// Ship this first — flag off by default
'orders.bulk-export': { maxRows: number; formats: ('csv' | 'xlsx')[] };
```

### Stage 2 — Enable for testers

Turn the flag on in the backend flag management system for a test group (QA, internal users, or a specific organisation). Verify the feature works end-to-end in production.

The code path that runs when the flag is **off** must also still work. Do not remove the old path yet.

### Stage 3 — Gradual rollout

Enable the flag for a percentage of users or for specific segments. Monitor for errors. If something goes wrong, turn the flag off in the backend — the old code path is still live and will take over.

### Stage 4 — Full rollout

Enable the flag for 100% of users. At this point the old code path is still present but never runs.

### Stage 5 — Cleanup

Once the flag has been fully live for long enough that you are confident there is no rollback, remove it. See [Removing a Flag](#removing-a-flag-cleanup) below.

**How long to wait before cleaning up:** there is no universal rule, but a common baseline is two release cycles or two weeks of full rollout with no incidents — whichever is longer. Co-ordinate with QA and product to confirm the old path is no longer needed before you delete it.

:::warning Do not skip cleanup
Flags that are never removed accumulate in the registry, making it harder to understand what is actually live. After full rollout, schedule cleanup in the same sprint or the next one.
:::

## Adding a New Flag — Checklist

1. Add the flag name and `data` type to `shared/features/flags.ts`
2. Enable the flag in the flag management system (backend)
3. Use `useFeatureFlag('your-flag-name')` in your component or loader
4. When removing the flag, delete it from `flags.ts` — TypeScript will find all usages

## Removing a Flag (Cleanup)

When a flag has been fully rolled out and the old code path is no longer needed:

1. Delete the flag from `shared/features/flags.ts`
2. Fix all TypeScript errors — these are every place the flag was used
3. Remove the old code path (the `else` branch / old component)
4. Remove the flag from the backend flag management system

:::warning Do not leave dead flags in the registry
Flags that are permanently enabled with no off-path are technical debt. Once a rollout is complete, clean up the flag and the old code.
:::

## Summary

| Concern | Location |
|---|---|
| Flag registry (names + data shapes) | `shared/features/flags.ts` |
| API fetch function | `shared/features/api/featuresApi.ts` |
| Query options | `shared/features/api/featuresQueries.ts` |
| Consumer hook | `shared/features/useFeatureFlag.ts` |
| Initial fetch (blocking) | Root loader in `app/router.tsx` |
| Reading in slice loaders | `queryClient.getQueryData(featureKeys.all)` |
| Reading in components | `useFeatureFlag('flag-name')` |
