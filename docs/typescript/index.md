# TypeScript Patterns

This page covers the TypeScript patterns used across the codebase. The goal is consistency — types should be derived from a single source of truth wherever possible, not written manually in multiple places.

## Types From Zod Schemas

Any type that has a corresponding Zod schema must be derived from it with `z.infer`. Do not write the type manually.

```ts
// features/orders/ui/CreateOrderForm/CreateOrderForm.schema.ts
import { z } from 'zod';

export const createOrderSchema = z.object({
  customerId: z.string().min(1, 'Customer is required'),
  items: z.array(
    z.object({
      productId: z.string().min(1, 'Product is required'),
      quantity: z.number().int().min(1),
    })
  ).min(1),
  notes: z.string().max(500).optional(),
});

// ✓ Good — derived from the schema
export type CreateOrderFormData = z.infer<typeof createOrderSchema>;

// ✗ Avoid — manually written, will drift from the schema
export type CreateOrderFormData = {
  customerId: string;
  items: Array<{ productId: string; quantity: number }>;
  notes?: string;
};
```

When the schema changes, the derived type updates automatically. A manually written type silently diverges.

## Slice Types

Each slice owns its domain types in a `types.ts` file at the slice root. These are the types that describe the data returned from the API.

```ts
// features/orders/model/types.ts

export type OrderStatus = 'draft' | 'pending' | 'shipped' | 'cancelled';

export type OrderItem = {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
};

export type Order = {
  id: string;
  reference: string;
  status: OrderStatus;
  customer: {
    id: string;
    name: string;
  };
  items: OrderItem[];
  notes?: string;
  createdAt: string;
};

// Payload sent when creating an order — distinct from the full Order type
export type CreateOrderPayload = {
  customerId: string;
  items: Array<{ productId: string; quantity: number }>;
  notes?: string;
};
```

Export types from `index.ts` only if other parts of the codebase need them. Internal types stay inside the slice.

## React Query Result Types

`useSuspenseQuery` infers its `data` type from the `queryFn` return type. You do not need to annotate the result:

```tsx
// data is inferred as Order — no annotation needed
const { data: order } = useSuspenseQuery(orderQueries.detail(orderId));

// order.status is typed as OrderStatus
// order.items is typed as OrderItem[]
```

If TypeScript cannot infer the type (e.g., the `queryFn` returns `unknown`), add an explicit return type to the fetch function:

```ts
// entities/order/api/ordersApi.ts
import { apiClient } from '@/shared/api/client';
import type { ApiMCA } from '@barclays/mca-api-mca';

export async function fetchOrder(api: ApiMCA, id: string): Promise<Order> {
  return apiClient<Order>(api, 'getOrder', { params: { id } });
}
```

`res.json()` returns `any`. Adding `: Promise<Order>` to the function signature narrows the type for all callers. This is the right place to assert the shape — at the boundary with the API, not scattered across components.

## Discriminated Unions

Use discriminated unions for types that can be in one of several distinct states. This is common for status fields and for state that carries different data depending on the variant.

### Status fields

```ts
export type OrderStatus = 'draft' | 'pending' | 'shipped' | 'cancelled';
```

When rendering status-dependent UI, a `switch` or lookup object on the discriminant gives exhaustiveness:

```tsx
const statusLabel: Record<OrderStatus, string> = {
  draft:     'Draft',
  pending:   'Pending',
  shipped:   'Shipped',
  cancelled: 'Cancelled',
};

// TypeScript errors if a new status is added to the union but not to this object
<Badge>{statusLabel[order.status]}</Badge>
```

### State variants with different data shapes

When a piece of state carries different data depending on its stage, encode that in the type:

```ts
type UploadState =
  | { status: 'idle' }
  | { status: 'uploading'; progress: number }
  | { status: 'done'; url: string }
  | { status: 'error'; message: string };
```

TypeScript narrows the type when you check `status`, giving you access only to the fields that exist for that variant:

```tsx
function UploadStatus({ state }: { state: UploadState }) {
  if (state.status === 'uploading') {
    return <ProgressBar value={state.progress} />; // state.progress is available here
  }
  if (state.status === 'done') {
    return <a href={state.url}>Download</a>; // state.url is available here
  }
  // ...
}
```

## Utility Types

TypeScript's built-in utility types reduce the need to write types by hand.

### `Pick` and `Omit` — subset of an existing type

When an API endpoint or form needs only some fields from a larger type:

```ts
// The summary card only needs a few fields from Order
type OrderSummary = Pick<Order, 'id' | 'reference' | 'status' | 'createdAt'>;

// The creation payload is the Order type minus the server-generated fields
type CreateOrderPayload = Omit<Order, 'id' | 'reference' | 'createdAt'>;
```

Prefer `Pick` / `Omit` over manually rewriting the fields — they stay in sync when the source type changes.

### `Partial` — all fields optional

Useful for filter types and update payloads:

```ts
// Any combination of filters is valid — none are required
type OrderFilters = Partial<{
  status: OrderStatus;
  customerId: string;
  page: number;
}>;
```

### `Required` — all fields mandatory

The inverse of `Partial`. Useful when a type has optional fields but a specific context requires them all:

```ts
// At the review step, all wizard data must be present
type CompleteWizardData = Required<OrderWizardData>;
```

## Component Prop Types

Define prop types as an `interface` inline in the component file. Export the interface only if another component needs to reference it.

```tsx
// Inline — not exported, only used here
interface OrderCardProps {
  order: Order;
  onSelect?: (id: string) => void;
}

export function OrderCard({ order, onSelect }: OrderCardProps) {
  // ...
}
```

### Extending Blueprint component props

When wrapping a Blueprint component to add behaviour or apply consistent styling, extend its prop type so consumers can still pass all native props:

```tsx
import type { ButtonProps } from '@blueprint/ui';

interface PrimaryButtonProps extends ButtonProps {
  isLoading?: boolean;
}

export function PrimaryButton({ isLoading, children, ...rest }: PrimaryButtonProps) {
  return (
    <Button intent="primary" loading={isLoading} {...rest}>
      {children}
    </Button>
  );
}
```

### Event handler types

Use React's built-in event types rather than `any`:

```ts
// Input change
function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
  setValue(event.target.value);
}

// Form submit
function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  // ...
}

// Click
function handleClick(event: React.MouseEvent<HTMLButtonElement>) {
  // ...
}
```

In practice, React Hook Form's `handleSubmit` wraps the submit handler so you rarely write `React.FormEvent` directly — but it is the right type when you need it.

## `as const` for Query Keys

Always add `as const` to the base query key array. Without it, TypeScript infers `string[]`, which loses the literal type information React Query uses for type-safe cache access:

```ts
export const orderKeys = {
  all: ['orders'] as const,             // inferred as readonly ['orders']
  lists: () => [...orderKeys.all, 'list'] as const,
  detail: (id: string) => [...orderKeys.all, 'detail', id] as const,
};
```

## Non-Null Assertion (`!`)

The `!` operator tells TypeScript a value is definitely not `null` or `undefined`. Use it only when you can guarantee the value is present from the surrounding code — not as a way to silence TypeScript warnings you do not understand.

```tsx
// ✓ Acceptable — the route guarantees orderId is present if this component renders
const { orderId } = useParams<{ orderId: string }>();
const { data } = useSuspenseQuery(orderQueries.detail(orderId!));

// ✓ Acceptable — checked on the line above
if (!order.shippedAt) return null;
const date = new Date(order.shippedAt); // shippedAt is string here, not undefined

// ✗ Avoid — asserting without knowing why it is safe
const data = someValue!.nested!.field!;
```

If you find yourself chaining multiple `!` operators, the type modelling is probably wrong. Revisit the type instead.

## Summary

| Pattern | Rule |
|---|---|
| Form data types | Always `z.infer<typeof schema>` — never write manually |
| API response types | Explicit return type on the `fetchX` function in `api/` |
| React Query result | Inferred from `queryFn` — no annotation needed in components |
| Status fields | String union (`'pending' \| 'shipped'`), not enum |
| State with variants | Discriminated union with a `status` / `type` discriminant |
| Subset of a type | `Pick` or `Omit` — not a manually rewritten type |
| Optional fields | `Partial<T>` |
| Component props | Inline `interface`, export only if shared |
| Query keys | `as const` on the base key |
| Non-null assertion | Only when you can explain why it is safe |
