# Async Validation

Some validations cannot happen on the client alone — for example, checking whether a username is already taken or whether a product code exists. These require a round-trip to the API.

## Where to Put Async Validation

Async validation belongs in React Hook Form's `validate` option, not in the Zod schema. Zod resolvers run synchronously as part of RHF's validation cycle, and mixing async logic there can cause unpredictable behaviour.

```ts
const form = useForm<CreateAccountFormData>({
  resolver: zodResolver(createAccountSchema), // synchronous validation only
});
```

Add async rules per-field using the `validate` option on `register` or by passing `rules` to a controlled field.

## The Pattern

### Step 1 — Create an API check function

The check function lives in the slice's `api/` folder alongside other API functions. It returns `true` if the value is available and `false` (or an error string) if not:

```ts
// features/accounts/api/accountsApi.ts
import { apiClient } from '@/shared/api/client';
import type { ApiMCA } from '@barclays/mca-api-mca';

export async function checkUsernameAvailable(api: ApiMCA, username: string): Promise<boolean> {
  const { available } = await apiClient<{ available: boolean }>(
    api,
    'checkUsernameAvailable',
    { params: { username } }
  );
  return available;
}
```

### Step 2 — Apply the validate rule to the field

The validate callback closes over `api` from `useApi()` in the form component. Pass `validate` directly to the field's `register` call or to the `rules` prop of a controlled component:

```tsx
const { api } = useApi();

<input
  {...form.register('username', {
    validate: async (value) => {
      if (!value) return true; // let the required rule handle empty values
      const available = await checkUsernameAvailable(api, value);
      return available || 'This username is already taken';
    },
  })}
/>
```

For a controlled `FormField` component:

```tsx
const { api } = useApi();

<FormField
  name="username"
  label="Username"
  control={form.control}
  rules={{
    validate: async (value) => {
      if (!value) return true;
      const available = await checkUsernameAvailable(api, value);
      return available || 'This username is already taken';
    },
  }}
/>
```

## Debouncing to Reduce API Calls

Without debouncing, the validate function fires on every change (with `mode: 'onChange'`) or on every blur (with `mode: 'onTouched'`). With `onTouched`, each blur triggers one check — that is usually fine. With `onChange`, you need to debounce.

Prefer `mode: 'onTouched'` for forms with async validation. This means the check fires once when the user finishes typing and moves away from the field — not on every keystroke.

```ts
const form = useForm<CreateAccountFormData>({
  resolver: zodResolver(createAccountSchema),
  mode: 'onTouched', // async validate triggers on blur, not on every keystroke
});
```

If you must use `onChange`, debounce the API call:

```ts
import { debounce } from '@/shared/lib/debounce';

const checkUsername = debounce(async (value: string) => {
  return checkUsernameAvailable(value);
}, 400);
```

## Showing a Pending State

When an async validate is running, `form.formState.isValidating` is `true`. Use this to show a spinner inside the field so the user knows the check is in progress:

```tsx
<div className="field-wrapper">
  <input {...form.register('username', { validate: ... })} />
  {form.formState.isValidating && <Spinner size="small" />}
  {form.formState.errors.username && (
    <p role="alert" className="form-error">
      {form.formState.errors.username.message}
    </p>
  )}
</div>
```

## Validate on Submit Only

If calling the API on every blur is too frequent (e.g., a lookup that is slow or rate-limited), move the check to the submit handler instead. This sacrifices early feedback but keeps network usage low:

```tsx
const onSubmit = form.handleSubmit(async (data) => {
  const available = await checkUsernameAvailable(data.username);

  if (!available) {
    form.setError('username', {
      type: 'server',
      message: 'This username is already taken',
    });
    return; // stop submission
  }

  createAccount(data, { onError: ... });
});
```

Use `form.setError` to set the error on the field the same way server errors are handled. See [Server errors](./single-page-forms.md#server-errors).

## Summary

| Concern | Approach |
|---|---|
| Where async validation lives | `validate` option on `register` or `rules` prop |
| Keeping Zod schema synchronous | Yes — Zod resolver handles synchronous rules only |
| Reducing API calls | Use `mode: 'onTouched'`; debounce if using `onChange` |
| Showing loading state | `form.formState.isValidating` |
| Infrequent / slow checks | Validate on submit with `form.setError` |
