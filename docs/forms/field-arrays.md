# Dynamic Field Arrays

Some forms have a variable number of inputs — for example, an order form where the user can add or remove line items. React Hook Form's `useFieldArray` hook manages these lists: it handles adding, removing, and reordering fields while keeping validation and error tracking working correctly for each row.

## The Schema

Define the repeating item as a nested object inside an array. All validation is declared on the schema — no special treatment needed for arrays:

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
          .min(1, 'Minimum quantity is 1'),
      })
    )
    .min(1, 'Add at least one item'),
});

export type CreateOrderFormData = z.infer<typeof createOrderSchema>;
```

## Using `useFieldArray`

Call `useFieldArray` with the form's `control` and the name of the array field. It returns:
- `fields` — the current list, each item with a stable `id` (use this as the React `key`)
- `append` — add a new item to the end
- `remove` — remove an item by index

```tsx
// features/orders/components/CreateOrderForm/CreateOrderForm.tsx
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createOrderSchema, type CreateOrderFormData } from './CreateOrderForm.schema';
import { FormField } from '@/shared/ui/form/FormField';

export function CreateOrderForm() {
  const form = useForm<CreateOrderFormData>({
    resolver: zodResolver(createOrderSchema),
    mode: 'onTouched',
    defaultValues: {
      customerId: '',
      items: [{ productId: '', quantity: 1 }],  // start with one empty row
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'items',
  });

  const { mutate: createOrder, isPending } = useCreateOrder();

  const onSubmit = form.handleSubmit((data) => {
    createOrder(data, {
      onSuccess: (order) => navigate(`/orders/${order.id}`),
      onError: (error) => {
        if (error.fieldErrors) mapServerErrors(form.setError, error.fieldErrors);
      },
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <FormField name="customerId" label="Customer" control={form.control} />

      <section>
        <h2>Order items</h2>

        {fields.map((field, index) => (
          // Use field.id — not index — as the React key.
          // This keeps inputs stable when rows are removed.
          <div key={field.id}>
            <FormField
              name={`items.${index}.productId`}
              label="Product"
              control={form.control}
            />
            <FormField
              name={`items.${index}.quantity`}
              label="Quantity"
              control={form.control}
              type="number"
            />
            <button
              type="button"
              onClick={() => remove(index)}
              disabled={fields.length === 1}  // keep at least one row
            >
              Remove
            </button>
          </div>
        ))}

        {/* Array-level error (e.g., "Add at least one item") */}
        {form.formState.errors.items?.root?.message && (
          <p role="alert" className="form-error">
            {form.formState.errors.items.root.message}
          </p>
        )}

        <button
          type="button"
          onClick={() => append({ productId: '', quantity: 1 })}
        >
          Add item
        </button>
      </section>

      <button type="submit" disabled={isPending}>
        {isPending ? 'Creating order...' : 'Create order'}
      </button>
    </form>
  );
}
```

## Accessing Field-Level Errors

Errors for each field in the array are indexed. Access them through `form.formState.errors.items[index]`:

```tsx
{form.formState.errors.items?.[index]?.productId && (
  <p role="alert" className="form-error">
    {form.formState.errors.items[index].productId?.message}
  </p>
)}
```

In practice the `FormField` shared component should handle rendering its own error — the `name` prop (`items.${index}.productId`) is enough for it to look up the correct error automatically.

## Default Values for New Rows

When calling `append`, pass a complete default value matching the item's schema shape. Every field must be present — missing fields will cause validation errors on the new row immediately:

```tsx
// ✓ Good — all fields have defaults
append({ productId: '', quantity: 1 });

// ✗ Avoid — missing quantity will fail validation on render
append({ productId: '' });
```

## Field Arrays in Wizard Steps

If the field array spans a wizard step, the same rules apply as for single-page forms. The context stores the accumulated items, and `defaultValues` restores them when the user navigates back:

```tsx
const form = useForm<OrderDetailsFormData>({
  resolver: zodResolver(orderDetailsSchema),
  defaultValues: wizardData.orderDetails ?? {
    customerId: '',
    items: [{ productId: '', quantity: 1 }],
  },
});
```

## Summary

| Task | API |
|---|---|
| Set up the array | `useFieldArray({ control, name: 'items' })` |
| Render rows | `fields.map((field, index) => ...)` |
| React key for rows | `field.id` (not `index`) |
| Add a row | `append({ ...defaults })` |
| Remove a row | `remove(index)` |
| Field name for nested inputs | `items.${index}.fieldName` |
| Array-level error | `form.formState.errors.items?.root?.message` |
| Per-field error | `form.formState.errors.items?.[index]?.fieldName?.message` |
