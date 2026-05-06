# Features Layer

The `features/` layer contains product functionality that delivers business value. A feature is a reusable piece of behaviour: a form that creates something, a mutation that changes something, a flow that achieves a user goal. Features are imported by widgets and pages.

## What a Feature Is

A feature:
- Delivers a distinct piece of business value to the user
- Has no routes or pages of its own — those belong in `pages/`
- Imports from `entities/` and `shared/` only — never from `pages/` or `widgets/`

## Slice Structure

```
features/orders/
├── ui/
│   ├── CreateOrderForm/
│   │   ├── CreateOrderForm.tsx
│   │   ├── CreateOrderForm.schema.ts
│   │   └── index.ts
│   ├── OrderActions.tsx
│   └── OrderHeader.tsx
├── api/
│   ├── ordersApi.ts           # raw fetch functions specific to this feature
│   └── ordersQueries.ts       # query options for feature-specific data
├── model/
│   ├── useCreateOrder.ts      # mutation hook
│   ├── useUpdateOrder.ts
│   └── types.ts               # types owned by this feature
├── lib/
│   ├── parseOrderFilters.ts
│   └── parseOrderFilters.test.ts
└── index.ts
```

:::tip Entity data vs feature data
If the API functions and query options are for the core domain entity (the `Order` object itself), they belong in `entities/order/api/`. If they are for feature-specific derived data or actions, they belong in `features/orders/api/`. When in doubt, put data that multiple features share in the entity layer.
:::

## Segment Contents

### `ui/`

React components for this feature. Components receive data as props or call `useSuspenseQuery` for their own scoped data. They do not contain mutation logic — that is in `model/`.

```tsx
// features/orders/ui/CreateOrderForm/CreateOrderForm.tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/shared/ui/form/FormField';
import { createOrderSchema, type CreateOrderFormData } from './CreateOrderForm.schema';
import { useCreateOrder } from '../../model/useCreateOrder';

export function CreateOrderForm() {
  const { mutate: createOrder, isPending } = useCreateOrder();
  const form = useForm<CreateOrderFormData>({
    resolver: zodResolver(createOrderSchema),
  });

  return (
    <form onSubmit={form.handleSubmit(data => createOrder(data))}>
      <FormField name="reference" label="Order reference" control={form.control} />
      <button type="submit" disabled={isPending}>
        {isPending ? 'Creating...' : 'Create order'}
      </button>
    </form>
  );
}
```

Zod schemas co-locate with the form component they belong to:

```ts
// features/orders/ui/CreateOrderForm/CreateOrderForm.schema.ts
import { z } from 'zod';

export const createOrderSchema = z.object({
  reference: z.string().min(1, 'Reference is required'),
  customerId: z.string().min(1, 'Customer is required'),
});

export type CreateOrderFormData = z.infer<typeof createOrderSchema>;
```

### `api/`

Raw fetch functions and React Query option objects that are specific to this feature (as opposed to the core entity, which lives in `entities/`).

```ts
// features/orders/api/ordersApi.ts
import { apiClient } from '@/shared/api/client';
import type { ApiMCA } from '@barclays/mca-api-mca';
import type { CreateOrderPayload, Order } from '../model/types';

export async function createOrder(api: ApiMCA, payload: CreateOrderPayload): Promise<Order> {
  return apiClient<Order>(api, 'createOrder', { body: payload });
}
```

### `model/`

Mutation hooks, wizard state and context, business logic, and types. This is everything that does not belong in `ui/` or `api/`.

```ts
// features/orders/model/useCreateOrder.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/shared/api/context';
import { createOrder } from '../api/ordersApi';
import { orderKeys } from '@/entities/order/api/ordersQueries';
import type { CreateOrderPayload } from '../model/types';

export function useCreateOrder() {
  const { api } = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateOrderPayload) => createOrder(api, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
  });
}
```

Types for the feature live in `model/types.ts`:

```ts
// features/orders/model/types.ts
export type CreateOrderPayload = {
  reference: string;
  customerId: string;
};
```

Wizard context and hook also live in `model/`:

```tsx
// features/orders/model/OrderWizardContext.tsx
import { createContext, useContext, useState } from 'react';

type WizardData = {
  orderDetails?: { reference: string; customerId: string };
  shipping?: { address: string };
};

const OrderWizardContext = createContext<{
  data: WizardData;
  save: (step: Partial<WizardData>) => void;
  reset: () => void;
} | null>(null);

export function OrderWizardProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<WizardData>({});
  const save = (step: Partial<WizardData>) => setData(prev => ({ ...prev, ...step }));
  const reset = () => setData({});
  return (
    <OrderWizardContext.Provider value={{ data, save, reset }}>
      {children}
    </OrderWizardContext.Provider>
  );
}

export function useOrderWizard() {
  const ctx = useContext(OrderWizardContext);
  if (!ctx) throw new Error('useOrderWizard must be used within OrderWizardProvider');
  return ctx;
}
```

### `lib/`

Pure utility functions used within this feature.

```ts
// features/orders/lib/parseOrderFilters.ts
import type { OrderFilters } from '../model/types';

export function parseOrderFilters(params: URLSearchParams): OrderFilters {
  return {
    status: params.get('status') ?? undefined,
    search: params.get('search') ?? undefined,
  };
}
```

## `index.ts` — Public API

Export only what pages and widgets need:

```ts
// features/orders/index.ts
export { CreateOrderForm } from './ui/CreateOrderForm';
export { OrderHeader } from './ui/OrderHeader';
export { OrderActions } from './ui/OrderActions';
export { useCreateOrder } from './model/useCreateOrder';
export type { CreateOrderPayload } from './model/types';
```

## When to Create a Feature Slice

Create a feature slice when:
- It represents a distinct user capability (create, edit, filter, export)
- It could be understood and worked on independently
- It is reused across more than one page, or is complex enough to warrant isolation

Do not put page components in a feature slice — those belong in `pages/`. Do not put entity data (query keys, types for the core domain object) in a feature slice — those belong in `entities/`.
