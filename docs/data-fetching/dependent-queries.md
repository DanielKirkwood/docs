# Dependent Queries

A dependent query is one that cannot run until it has data from a previous query. The classic example: you need to load a user's profile before you can fetch their team's details, because the team ID lives on the profile.

:::tip This is the one case where `useQuery` is correct
The [Data Fetching Overview](./index.md) recommends `useSuspenseQuery` for all data-fetching components. Dependent queries are the exception. `useSuspenseQuery` always suspends until data is available — if both queries suspended at the same time, the second could never start while the first was still in flight. Using `useQuery` for the dependent query lets the first query suspend normally, and the second starts only once its prerequisite data is available.
:::

## The `enabled` Option

React Query's `enabled` option controls whether a query is allowed to run. Setting it to `false` keeps the query idle — it will not fetch until `enabled` becomes `true`.

```ts
// features/orders/api/ordersQueries.ts
import { queryOptions } from '@tanstack/react-query';
import { getApi } from '@/shared/api/client';

export const orderQueries = {
  detail: (id: string) => queryOptions({
    queryKey: orderKeys.detail(id),
    queryFn:  () => fetchOrder(getApi(), id),
    staleTime: 60_000,
  }),
  // This query depends on the order being loaded first
  items: (orderId: string | undefined) => queryOptions({
    queryKey: orderKeys.items(orderId ?? ''),
    queryFn:  () => fetchOrderItems(getApi(), orderId!),
    staleTime: 60_000,
    enabled: !!orderId,   // only runs when orderId is defined
  }),
};
```

:::tip Define the query regardless — just gate it with `enabled`
Do not conditionally call `useSuspenseQuery`. Always call the hook, and let `enabled` decide whether it runs. Conditional hook calls violate the rules of hooks.
:::

## Using `useQuery` for Dependent Queries

`useSuspenseQuery` always suspends until data is available. For dependent queries, that means the component would never be done suspending — the second query can't start until the first resolves, but both are suspending at the same time.

The solution is to use `useQuery` (non-suspending) for the dependent query:

```tsx
// pages/team/ui/TeamPage.tsx
import { useSuspenseQuery, useQuery } from '@tanstack/react-query';
import { userQueries } from '../api/userQueries';
import { teamQueries } from '../api/teamQueries';

function TeamPageContent() {
  // First query — suspends until the user profile is loaded
  const { data: user } = useSuspenseQuery(userQueries.me());

  // Second query — only starts once teamId is known; does not suspend
  const { data: team, isLoading } = useQuery(
    teamQueries.detail(user.teamId)
  );

  if (isLoading) return <TeamDetailSkeleton />;

  return <TeamDetail team={team} />;
}
```

The parent page wraps `TeamPageContent` in a `Suspense` boundary. When the first query (`userQueries.me()`) resolves, the component renders. The second query then starts and `isLoading` covers its pending state.

## Handling the Dependent Query Result

When the dependent query has not yet loaded, its `data` is `undefined`. Guard against this before rendering:

```tsx
function TeamPageContent() {
  const { data: user } = useSuspenseQuery(userQueries.me());
  const { data: team, isLoading, isError } = useQuery(teamQueries.detail(user.teamId));

  if (isLoading) return <TeamDetailSkeleton />;
  if (isError)   return <SectionError message="Could not load team details" />;

  return <TeamDetail team={team} />;
}
```

## A More Common Pattern: Prefetch Both in the Loader

In many cases the first query's result is already known from the route param, not from another query. For example, you have an `orderId` in the URL and need both the order and its items:

```ts
// features/orders/routes.tsx
{
  path: ':orderId',
  loader: ({ params }: LoaderFunctionArgs) => {
    const { orderId } = orderDetailParams.parse(params);
    // Both start in parallel — no dependency between them
    queryClient.prefetchQuery(orderQueries.detail(orderId));
    queryClient.prefetchQuery(orderQueries.items(orderId));
    return null;
  },
  element: <OrderDetailPage />,
},
```

When the ID is available at navigation time, always prefetch all related queries in the loader. This avoids the waterfall entirely — both fetches run in parallel before the component even mounts.

:::tip Avoid waterfalls where possible
A true dependent query (where you must wait for query A to get the ID for query B) causes a network waterfall. If the ID is available from the URL, use the loader to prefetch both queries simultaneously.
:::

## Summary

| Scenario | Approach |
|---|---|
| ID available in route param | Prefetch both in the loader, use `useSuspenseQuery` for both |
| ID comes from another query's result | `useSuspenseQuery` for first, `useQuery` + `enabled` for second |
| Rendering while dependent query loads | `isLoading` guard → render skeleton |
| Rendering if dependent query errors | `isError` guard → render `SectionError` |
