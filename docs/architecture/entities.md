# Entities Layer

The `entities/` layer contains business domain objects — the core concepts the application is built around (Order, User, Product, ActionItem). An entity slice owns the data structure, API calls, query options, and display components for one domain concept.

## What an Entity Is

An entity:
- Represents a real business domain concept
- Is used by multiple features, widgets, or pages
- Owns its own query keys and API functions so they are never duplicated
- Imports from `shared/` only

## Why Entities Matter

Without an entities layer, when multiple features need the same domain data they either duplicate it or use a custom shared layer (like a `_core/` folder). Duplication leads to cache inconsistency — if `features/action-items/` and `features/one-off-payment/` define different query keys for the same data, invalidating one does not update the other.

Entity slices solve this: every feature that needs `ActionItem` data imports from `entities/action-item/`. There is one set of query keys, one set of fetch functions. Cache invalidation is always consistent.

## Slice Structure

```
entities/order/
├── ui/
│   ├── OrderCard.tsx          # display component for an Order
│   └── OrderCard.skeleton.tsx
├── api/
│   ├── ordersApi.ts           # raw fetch functions
│   └── ordersQueries.ts       # query key factory + query option objects
├── model/
│   └── types.ts               # Order, OrderStatus, etc.
└── index.ts
```

## The `api/` Segment

Query keys and fetch functions for this entity. All features that need this data import from here.

```ts
// entities/order/api/ordersApi.ts
import { apiClient } from '@/shared/api/client';
import type { ApiMCA } from '@barclays/mca-api-mca';
import type { Order, OrderFilters } from '../model/types';

export async function fetchOrders(api: ApiMCA, filters: OrderFilters): Promise<Order[]> {
  return apiClient<Order[]>(api, 'getOrders', { params: filters });
}

export async function fetchOrder(api: ApiMCA, id: string): Promise<Order> {
  return apiClient<Order>(api, 'getOrder', { params: { id } });
}
```

```ts
// entities/order/api/ordersQueries.ts
import { queryOptions } from '@tanstack/react-query';
import { getApi } from '@/shared/api/client';
import { fetchOrder, fetchOrders } from './ordersApi';
import type { OrderFilters } from '../model/types';

export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (filters: OrderFilters) => [...orderKeys.lists(), filters] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
};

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

## The `model/` Segment

Types for the entity. These are the canonical type definitions — features import from here rather than defining their own.

```ts
// entities/order/model/types.ts
export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'cancelled';

export type Order = {
  id: string;
  reference: string;
  status: OrderStatus;
  customerId: string;
  createdAt: string;
};

export type OrderFilters = {
  status?: OrderStatus;
  search?: string;
};
```

## The `ui/` Segment

Display components for rendering instances of this entity. These are presentational — they receive entity data as props and do not fetch.

```tsx
// entities/order/ui/OrderCard.tsx
import type { Order } from '../model/types';

export function OrderCard({ order }: { order: Order }) {
  return (
    <div className="order-card">
      <span className="order-reference">{order.reference}</span>
      <span className="order-status">{order.status}</span>
    </div>
  );
}
```

```tsx
// entities/order/ui/OrderCard.skeleton.tsx
export function OrderCardSkeleton() {
  return (
    <div className="order-card">
      <div className="skeleton h-4 w-24 rounded" />
      <div className="skeleton h-4 w-16 rounded" />
    </div>
  );
}
```

## `index.ts` — Public API

```ts
// entities/order/index.ts
export { OrderCard } from './ui/OrderCard';
export { OrderCardSkeleton } from './ui/OrderCard.skeleton';
export { orderKeys, orderQueries } from './api/ordersQueries';
export type { Order, OrderStatus, OrderFilters } from './model/types';
```

## Cache Invalidation Across Features

Because all features use the same entity query keys, a mutation in one feature correctly updates the cache seen by all other features.

```ts
// features/orders/model/useCreateOrder.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/shared/api/context';
import { createOrder } from '../api/ordersApi';
import { orderKeys } from '@/entities/order/api/ordersQueries';
import type { CreateOrderPayload } from '../api/ordersApi';

export function useCreateOrder() {
  const { api } = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateOrderPayload) => createOrder(api, payload),
    onSuccess: () => {
      // Uses entity keys — invalidates for ALL features using order lists
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
  });
}
```

## Is It an Entity?

See [Choosing a Layer — Feature vs Entity vs Shared](./layer-decisions.md#feature-vs-entity-vs-shared) for the full decision guide, including the `shared/` distinction and grey area cases.
