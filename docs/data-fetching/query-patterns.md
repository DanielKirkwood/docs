# Query Patterns

## The Problem With Inline Queries

The simplest way to use React Query is to define the query inline:

```tsx
// ✗ Avoid — query defined inline in a component
export function OrderDetailPage({ orderId }: { orderId: string }) {
  const { data } = useSuspenseQuery({
    queryKey: ['orders', 'detail', orderId],
    queryFn: () => fetchOrder(orderId),
  });
}
```

This works, but it has a problem: the query key is a string literal in one place, and if a route loader needs to prefetch the same data, it has to duplicate that key. Duplication leads to cache misses and inconsistency.

We solve this with two patterns: **query key factories** and **query option objects**.

## Query Key Factories

A query key factory is an object that generates consistent, structured cache keys for a slice's data.

```ts
// features/orders/api/ordersQueries.ts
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
// features/orders/api/ordersQueries.ts
import { fetchOrder, fetchOrders } from './ordersApi';

export const orderQueries = {
  list: (filters: OrderFilters) => ({
    queryKey: orderKeys.list(filters),
    queryFn: () => fetchOrders(filters),
    staleTime: 30_000,
  }),
  detail: (id: string) => ({
    queryKey: orderKeys.detail(id),
    queryFn: () => fetchOrder(id),
    staleTime: 60_000,
  }),
};
```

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
  list: (filters: OrderFilters) => ({
    queryKey: orderKeys.list(filters),
    queryFn: () => fetchOrders(filters),
    staleTime: 30_000,
  }),

  // Individual orders are read often but rarely updated — 60 second freshness
  detail: (id: string) => ({
    queryKey: orderKeys.detail(id),
    queryFn: () => fetchOrder(id),
    staleTime: 60_000,
  }),
};
```

For reference data that barely changes (e.g. product catalogue, user roles), use a much longer `staleTime`:

```ts
staleTime: 10 * 60_000  // 10 minutes
```

## Mutation Hooks

Mutations are defined in `hooks/` within the slice. They call API functions and update the cache on success.

There are two ways to update the cache after a mutation:

### Option A — Invalidate (refetch)

Simple and safe. After a write, tell React Query that the related data is stale. It will refetch automatically.

```ts
// features/orders/hooks/useCreateOrder.ts
export function useCreateOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createOrder,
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
// features/orders/hooks/useUpdateOrder.ts
export function useUpdateOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateOrder,
    onSuccess: (updatedOrder) => {
      // Immediately update the detail cache — no network round-trip
      queryClient.setQueryData(
        orderKeys.detail(updatedOrder.id),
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
features/orders/api/
├── ordersApi.ts        # fetchOrders, fetchOrder, createOrder, updateOrder
└── ordersQueries.ts    # orderKeys, orderQueries

features/orders/hooks/
├── useCreateOrder.ts   # useMutation → createOrder → invalidate lists
└── useUpdateOrder.ts   # useMutation → updateOrder → setQueryData + invalidate lists
```

Components and pages import from `ordersQueries` for reads, and from `hooks/` for writes. The raw API functions in `ordersApi.ts` are never imported by components directly.
