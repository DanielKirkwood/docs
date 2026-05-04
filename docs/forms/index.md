# Forms Overview

We use **React Hook Form (RHF)** for form state management and **Zod** for schema validation. These two libraries work together: Zod defines the shape and rules, RHF manages field state and submission, and a mutation hook handles the API call.

## The Three Parts of Every Form

Every form in the application has three distinct parts:

```
1. Schema (Zod)          — defines the shape and validation rules
2. Form component (RHF)  — manages field state, validation, and submission
3. Mutation hook (RQ)    — handles the API call and cache update
```

These are kept separate because they have different responsibilities and different reasons to change. The schema changes when business rules change. The form component changes when the UI changes. The mutation hook changes when the API changes.

## Where Forms Live

Forms are components within their slice, with schemas co-located alongside them:

```
features/orders/
├── components/
│   └── CreateOrderForm/
│       ├── CreateOrderForm.tsx          # form component
│       ├── CreateOrderForm.schema.ts    # Zod schema + inferred types
│       └── index.ts
└── hooks/
    └── useCreateOrder.ts                # mutation hook
```

The schema lives next to the form — not in `types.ts`. Form shape and validation rules change together, so they belong together.

## Shared Form Field Components

Reusable field wrappers live in `shared/ui/form/`. These wrap React Hook Form's `useController` and connect to your design system's input components, handling error display consistently:

```tsx
// shared/ui/form/FormField.tsx
import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';

interface FormFieldProps<T extends FieldValues> {
  name: Path<T>;
  label: string;
  control: Control<T>;
  type?: 'text' | 'email' | 'number' | 'password';
  placeholder?: string;
}

export function FormField<T extends FieldValues>({
  name,
  label,
  control,
  type = 'text',
  placeholder,
}: FormFieldProps<T>) {
  const { field, fieldState } = useController({ name, control });

  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input
        {...field}
        id={name}
        type={type}
        placeholder={placeholder}
        aria-invalid={!!fieldState.error}
        aria-describedby={fieldState.error ? `${name}-error` : undefined}
      />
      {fieldState.error && (
        <span id={`${name}-error`} role="alert" className="field-error">
          {fieldState.error.message}
        </span>
      )}
    </div>
  );
}
```

Using the shared component means error display, accessibility attributes, and label association are handled once — not repeated in every form.

## Form Patterns

There are two form patterns, depending on whether the form spans one page or multiple:

- [Single-page Forms](./single-page-forms.md) — standard forms on one page, including edit forms pre-populated from data
- [Multi-page Forms](./multi-page-forms.md) — wizard flows that span multiple routes

## Key Principles

**Schemas co-locate with forms, not in `types.ts`.** Types derived from schemas (`z.infer<typeof schema>`) belong next to the schema, not in the shared types file.

**Mutation hooks are separate from form components.** The form component calls the mutation; it does not contain the mutation logic. This makes the mutation reusable (e.g. triggered from a different UI context) and the form component testable without network mocking.

**Use `isPending` from the mutation, not `isSubmitting` from RHF.** Our submit handlers call `mutate()`, which fires the mutation in the background and returns synchronously. This means RHF's `isSubmitting` drops to `false` the moment the handler returns — well before the network request completes. If you disable the submit button using `isSubmitting`, it re-enables mid-flight and allows a duplicate submission. `isPending` stays `true` for the full duration of the API call, which is what you actually want.

**Server errors map to form fields.** When the API returns field-level validation errors, map them back onto the form using `form.setError`. See [Single-page Forms](./single-page-forms.md#server-errors).
