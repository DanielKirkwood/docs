# Single-Page Forms

This covers the standard form pattern: a form on one page that validates client-side with Zod, submits via a React Query mutation, and handles server-side errors.

## Step 1 — Define the Schema

The schema lives next to the form component. It defines the shape of the form data and all validation rules. TypeScript types are inferred from the schema — do not write them manually.

```ts
// features/orders/components/CreateOrderForm/CreateOrderForm.schema.ts
import { z } from 'zod';

export const createOrderSchema = z.object({
  customerId: z.string().min(1, 'Customer is required'),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, 'Product is required'),
        quantity: z
          .number({ invalid_type_error: 'Quantity must be a number' })
          .int('Quantity must be a whole number')
          .min(1, 'Minimum quantity is 1')
          .max(999, 'Maximum quantity is 999'),
      })
    )
    .min(1, 'Add at least one item'),
  notes: z.string().max(500, 'Notes cannot exceed 500 characters').optional(),
});

// Type is derived from the schema — never write this manually
export type CreateOrderFormData = z.infer<typeof createOrderSchema>;
```

Write validation messages as part of the schema, not in the component. The schema is the single source of truth for what is and is not valid.

## Step 2 — Define the Mutation Hook

The mutation hook handles the API call and cache update. It lives in `hooks/` and is independent of any specific form.

```ts
// features/orders/hooks/useCreateOrder.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { createOrder } from '../api/ordersApi';
import { orderKeys } from '../api/ordersQueries';

export function useCreateOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createOrder,
    onSuccess: (newOrder) => {
      // Invalidate order lists so they refetch with the new order
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
  });
}
```

## Step 3 — Build the Form Component

The form component wires RHF to the mutation. It uses `zodResolver` to connect the Zod schema to RHF's validation.

```tsx
// features/orders/components/CreateOrderForm/CreateOrderForm.tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { createOrderSchema, type CreateOrderFormData } from './CreateOrderForm.schema';
import { useCreateOrder } from '../../hooks/useCreateOrder';
import { mapServerErrors } from '@/shared/utils/mapServerErrors';
import { FormField } from '@/shared/ui/form/FormField';

export function CreateOrderForm() {
  const navigate = useNavigate();
  const { mutate: createOrder, isPending } = useCreateOrder();

  const form = useForm<CreateOrderFormData>({
    resolver: zodResolver(createOrderSchema),
    defaultValues: {
      customerId: '',
      items: [{ productId: '', quantity: 1 }],
      notes: '',
    },
  });

  const onSubmit = form.handleSubmit((data) => {
    createOrder(data, {
      onSuccess: (order) => {
        navigate(`/orders/${order.id}`);
      },
      onError: (error) => {
        if (error.fieldErrors) {
          // Map API field errors back onto the form so they appear next to fields
          mapServerErrors(form.setError, error.fieldErrors);
        }
      },
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <FormField
        name="customerId"
        label="Customer"
        control={form.control}
      />

      <FormField
        name="notes"
        label="Notes (optional)"
        control={form.control}
      />

      {form.formState.errors.root && (
        <p role="alert" className="form-error">
          {form.formState.errors.root.message}
        </p>
      )}

      <button type="submit" disabled={isPending}>
        {isPending ? 'Creating order...' : 'Create order'}
      </button>
    </form>
  );
}
```

## Server Errors {#server-errors}

When the API returns field-level validation errors, map them back to the form fields using the shared `mapServerErrors` utility. This ensures server validation errors appear next to the correct fields, just like client validation errors.

```ts
// shared/utils/mapServerErrors.ts
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

export function mapServerErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fieldErrors: Record<string, string>
) {
  Object.entries(fieldErrors).forEach(([field, message]) => {
    setError(field as Path<T>, { type: 'server', message });
  });
}
```

For generic errors that do not map to a specific field, set an error on the root:

```ts
onError: (error) => {
  if (error.fieldErrors) {
    mapServerErrors(form.setError, error.fieldErrors);
  } else {
    form.setError('root', {
      message: error.message ?? 'Something went wrong. Please try again.',
    });
  }
},
```

Display root errors separately from field errors:

```tsx
{form.formState.errors.root && (
  <p role="alert" className="form-error">
    {form.formState.errors.root.message}
  </p>
)}
```

## Edit Forms (Pre-populated)

Edit forms follow the same pattern as create forms. The difference is that `defaultValues` come from server data fetched by the page.

The page fetches the entity and passes it as `defaultValues` to the form. This keeps the form component reusable — it does not care whether it is creating or editing.

```tsx
// features/orders/pages/EditOrderPage.tsx
import { Suspense } from 'react';
import { useParams } from 'react-router-dom';
import { useSuspenseQuery } from '@tanstack/react-query';
import { orderQueries } from '../api/ordersQueries';
import { EditOrderForm } from '../components/EditOrderForm';

function EditOrderFormLoader() {
  const { orderId } = useParams<{ orderId: string }>();
  const { data: order } = useSuspenseQuery(orderQueries.detail(orderId!));

  return (
    <EditOrderForm
      orderId={orderId!}
      defaultValues={{
        customerId: order.customer.id,
        items: order.items.map(i => ({
          productId: i.product.id,
          quantity: i.quantity,
        })),
        notes: order.notes ?? '',
      }}
    />
  );
}

export function EditOrderPage() {
  return (
    <Suspense fallback={<EditOrderFormSkeleton />}>
      <EditOrderFormLoader />
    </Suspense>
  );
}
```

```tsx
// features/orders/components/EditOrderForm/EditOrderForm.tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createOrderSchema, type CreateOrderFormData } from '../CreateOrderForm/CreateOrderForm.schema';
import { useUpdateOrder } from '../../hooks/useUpdateOrder';

interface EditOrderFormProps {
  orderId: string;
  defaultValues: CreateOrderFormData;
}

export function EditOrderForm({ orderId, defaultValues }: EditOrderFormProps) {
  const { mutate: updateOrder, isPending } = useUpdateOrder();

  const form = useForm<CreateOrderFormData>({
    resolver: zodResolver(createOrderSchema),
    defaultValues, // pre-populated from the page
  });

  const onSubmit = form.handleSubmit((data) => {
    updateOrder(
      { id: orderId, ...data },
      {
        onSuccess: () => navigate(`/orders/${orderId}`),
        onError: (error) => {
          if (error.fieldErrors) mapServerErrors(form.setError, error.fieldErrors);
        },
      }
    );
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      {/* same fields as CreateOrderForm */}
      <button type="submit" disabled={isPending}>
        {isPending ? 'Saving...' : 'Save changes'}
      </button>
    </form>
  );
}
```

:::tip Reuse schemas between create and edit
Create and edit forms usually share the same schema. The `orderId` is not part of the form schema — it is passed as a prop and included in the mutation payload, not as a form field.
:::

## Validation Mode

The default validation mode (`onSubmit`) validates only when the user submits. For a better UX, use `onTouched` to validate fields after the user has interacted with them and moved away:

```ts
const form = useForm<CreateOrderFormData>({
  resolver: zodResolver(createOrderSchema),
  mode: 'onTouched',
  defaultValues: { ... },
});
```

Avoid `onChange` mode — it fires on every keystroke and can feel aggressive, especially for fields with complex validation.
