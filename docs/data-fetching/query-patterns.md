# Query Patterns

## The Problem With Inline Queries

The simplest way to use React Query is to define the query inline:

```tsx
// ✗ Avoid — query defined inline in a component
export function OrderDetailPage({ orderId }: { orderId: string }) {
  const { api } = useApi();
  const { data } = useSuspenseQuery({
    queryKey: ['orders', 'detail', orderId],
    queryFn: () => fetchOrder(api, orderId),
  });
}
```

This works, but it has two problems: the query key is a string literal that must be duplicated anywhere the same data is needed (e.g. a route loader prefetching it), and `api` has to be pulled from context and threaded into every `queryFn` manually. Both lead to inconsistency as the codebase grows.

We solve this with two patterns: **query key factories** and **query option objects**.

## Query Key Factories

A query key factory is an object that generates consistent, structured cache keys for a slice's data.

```ts
// entities/order/api/ordersQueries.ts
export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (filters: OrderFilters) => [...orderKeys.lists(), filters] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
};
```

This creates a hierarchy:

```
['orders']                           — all orders data
['orders', 'list']                   — all list queries
['orders', 'list', { status: 'pending' }]  — a specific filtered list
['orders', 'detail']                 — all detail queries
['orders', 'detail', '123']          — a specific order
```

The hierarchy lets you invalidate at any level:

```ts
// Invalidate one specific order
queryClient.invalidateQueries({ queryKey: orderKeys.detail('123') });

// Invalidate all order lists (e.g. after creating an order)
queryClient.invalidateQueries({ queryKey: orderKeys.lists() });

// Invalidate everything in the orders cache
queryClient.invalidateQueries({ queryKey: orderKeys.all });
```

:::tip Always use `as const`
Adding `as const` to the base key ensures TypeScript infers the literal type `['orders']` instead of `string[]`. This is required for React Query's type inference to work correctly.
:::

## Query Option Objects

A query option object bundles the key, function, and options together so they can be shared between loaders and components:

```ts
// entities/order/api/ordersQueries.ts
import { queryOptions } from '@tanstack/react-query';
import { getApi } from '@/shared/api/client';
import { fetchOrder, fetchOrders } from './ordersApi';

export const orderQueries = {
  list: (filters: OrderFilters) => queryOptions({
    queryKey: orderKeys.list(filters),
    queryFn: () => fetchOrders(getApi(), filters),
    staleTime: 30_000,
  }),
  detail: (id: string) => queryOptions({
    queryKey: orderKeys.detail(id),
    queryFn: () => fetchOrder(getApi(), id),
    staleTime: 60_000,
  }),
};
```

`getApi()` is called lazily inside the `queryFn` closure — at the time the function is defined, `api` may not yet be initialised, but by the time any query actually runs, `initApi` will have been called. See [HTTP Client](../http-client/index.md) for the `initApi`/`getApi` pattern.

Wrapping with `queryOptions` is a no-op at runtime but gives React Query's TypeScript generics the information they need to infer return types correctly through `useSuspenseQuery`, `prefetchQuery`, and `setQueryData`. `orderKeys` is still needed alongside it — `queryOptions` does not help with partial-prefix invalidation, so `invalidateQueries({ queryKey: orderKeys.lists() })` still relies on the key factory.

Now, both the route loader and the component reference the same definition:

```ts
// In a route loader (outside React)
queryClient.prefetchQuery(orderQueries.detail(params.orderId));

// In a component (inside React)
const { data } = useSuspenseQuery(orderQueries.detail(orderId));
```

Both use the same `queryKey` and `queryFn`. The loader warms the cache; the component reads from it. This is the core of our data fetching architecture.

## `staleTime` Per Query

Set `staleTime` on individual query option objects rather than globally when data has different freshness requirements:

```ts
export const orderQueries = {
  // Order lists change often — 30 second freshness
  list: (filters: OrderFilters) => queryOptions({
    queryKey: orderKeys.list(filters),
    queryFn: () => fetchOrders(getApi(), filters),
    staleTime: 30_000,
  }),

  // Individual orders are read often but rarely updated — 60 second freshness
  detail: (id: string) => queryOptions({
    queryKey: orderKeys.detail(id),
    queryFn: () => fetchOrder(getApi(), id),
    staleTime: 60_000,
  }),
};
```

For reference data that barely changes (e.g. product catalogue, user roles), use a much longer `staleTime`:

```ts
staleTime: 10 * 60_000  // 10 minutes
```

## Mutation Hooks

Mutations are defined in `model/` within the feature slice. They call API functions and update the cache on success. Since mutation hooks are always inside the React tree, they get `api` from `useApi()`:

```ts
import { useApi } from '@/shared/api/context';
```

There are two ways to update the cache after a mutation:

### Option A — Invalidate (refetch)

Simple and safe. After a write, tell React Query that the related data is stale. It will refetch automatically.

```ts
// features/orders/model/useCreateOrder.ts
export function useCreateOrder() {
  const { api } = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateOrderPayload) => createOrder(api, payload),
    onSuccess: () => {
      // Any cached order list will refetch on next access
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
  });
}
```

### Option B — Set query data (optimistic / immediate)

After an update, the server returns the updated record. Write it directly into the cache so the UI updates without a refetch. Then invalidate lists so they stay consistent.

```ts
// features/orders/model/useUpdateOrder.ts
export function useUpdateOrder() {
  const { api } = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateOrderPayload) => updateOrder(api, payload),
    onSuccess: (updatedOrder) => {
      // Immediately update the detail cache — no network round-trip
      queryClient.setQueryData(
        orderQueries.detail(updatedOrder.id).queryKey,
        updatedOrder
      );
      // Invalidate lists so they refetch with the updated data
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
  });
}
```

Use Option B when the API returns the updated entity and you want the UI to feel instant. Use Option A when you are not sure what the server will return or when the operation is complex.

:::tip Working with deeply nested objects?
If your mutation targets a complex nested object (e.g. a save-and-resume plan with many nested action items), see [Large Object Mutations](./large-object-mutations.md) for an Immer-based pattern that avoids spread operator chains and includes optimistic updates with rollback.
:::

## Putting It All Together

A full slice data layer follows this structure:

```
entities/order/api/
├── ordersApi.ts        # fetchOrders, fetchOrder — reads only
└── ordersQueries.ts    # orderKeys, orderQueries

features/orders/api/
└── ordersApi.ts        # createOrder, updateOrder — writes specific to this feature

features/orders/model/
├── useCreateOrder.ts   # useMutation → createOrder(api, ...) → invalidate entity lists
└── useUpdateOrder.ts   # useMutation → updateOrder(api, ...) → setQueryData + invalidate lists
```

Components import from the entity's `api/` segment (`entities/order/api/ordersQueries`) for reads, and from the feature's `model/` segment for writes. The raw API functions in either `api/` file are never imported by components directly.
