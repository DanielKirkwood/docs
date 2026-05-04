# Unit Tests

Unit tests cover two things: **pure TypeScript functions** (with Jest) and **custom hooks** (with `renderHook`). Neither involves rendering components or mounting a React tree — if you find yourself importing Blueprint components in a unit test, stop and write a Playwright test instead.

## Jest — Pure TypeScript

### What qualifies

A function qualifies for a Jest unit test if it:

- Takes inputs and returns outputs with no side effects
- Does not depend on React, React Query, or the DOM
- Contains non-trivial logic (transformations, parsing, formatting, validation)

Simple one-liners do not need tests. A date formatter with edge cases does. A URL search param parser with complex business rules does. A `+1` does not.

### File location

Co-located alongside the source file with a `.test.ts` extension:

```
features/orders/utils/
├── parseOrderFilters.ts
└── parseOrderFilters.test.ts

shared/utils/
├── mapServerErrors.ts
├── mapServerErrors.test.ts
├── formatCurrency.ts
└── formatCurrency.test.ts
```

### Examples

**Utility function test:**

```ts
// shared/utils/formatCurrency.test.ts
import { formatCurrency } from './formatCurrency';

describe('formatCurrency', () => {
  it('formats positive amounts in GBP', () => {
    expect(formatCurrency(1000)).toBe('£1,000.00');
  });

  it('formats zero', () => {
    expect(formatCurrency(0)).toBe('£0.00');
  });

  it('formats fractional amounts', () => {
    expect(formatCurrency(9.5)).toBe('£9.50');
  });

  it('handles negative amounts', () => {
    expect(formatCurrency(-50)).toBe('-£50.00');
  });
});
```

**URL search param parser:**

```ts
// features/orders/utils/parseOrderFilters.test.ts
import { parseOrderFilters } from './parseOrderFilters';

describe('parseOrderFilters', () => {
  it('returns defaults when no params are present', () => {
    const params = new URLSearchParams();
    expect(parseOrderFilters(params)).toEqual({
      status: 'all',
      page: 1,
      sortBy: 'createdAt',
    });
  });

  it('parses status filter', () => {
    const params = new URLSearchParams({ status: 'pending' });
    expect(parseOrderFilters(params).status).toBe('pending');
  });

  it('ignores unknown status values and returns default', () => {
    const params = new URLSearchParams({ status: 'not-a-real-status' });
    expect(parseOrderFilters(params).status).toBe('all');
  });

  it('coerces page to a number', () => {
    const params = new URLSearchParams({ page: '3' });
    expect(parseOrderFilters(params).page).toBe(3);
  });
});
```

**Zod schema validation:**

Testing schemas directly is valuable when the validation rules are complex or have important edge cases. Test the schema, not a form component.

```ts
// features/orders/components/CreateOrderForm/CreateOrderForm.schema.test.ts
import { createOrderSchema } from './CreateOrderForm.schema';

describe('createOrderSchema', () => {
  const validData = {
    customerId: 'cust-1',
    items: [{ productId: 'prod-1', quantity: 2 }],
  };

  it('accepts valid data', () => {
    expect(() => createOrderSchema.parse(validData)).not.toThrow();
  });

  it('rejects empty customerId', () => {
    const result = createOrderSchema.safeParse({ ...validData, customerId: '' });
    expect(result.success).toBe(false);
  });

  it('rejects items with quantity over 999', () => {
    const data = {
      ...validData,
      items: [{ productId: 'prod-1', quantity: 1000 }],
    };
    const result = createOrderSchema.safeParse(data);
    expect(result.success).toBe(false);
  });

  it('rejects an empty items array', () => {
    const result = createOrderSchema.safeParse({ ...validData, items: [] });
    expect(result.success).toBe(false);
  });
});
```

**`mapServerErrors` utility:**

```ts
// shared/utils/mapServerErrors.test.ts
import { mapServerErrors } from './mapServerErrors';

describe('mapServerErrors', () => {
  it('calls setError for each field error', () => {
    const setError = jest.fn();
    mapServerErrors(setError, {
      email: 'Email already in use',
      name: 'Name is required',
    });
    expect(setError).toHaveBeenCalledWith('email', {
      type: 'server',
      message: 'Email already in use',
    });
    expect(setError).toHaveBeenCalledWith('name', {
      type: 'server',
      message: 'Name is required',
    });
  });

  it('does nothing when given an empty object', () => {
    const setError = jest.fn();
    mapServerErrors(setError, {});
    expect(setError).not.toHaveBeenCalled();
  });
});
```

## `renderHook` — Custom Hooks

Use `renderHook` from `@testing-library/react` for custom hooks that contain non-trivial state logic. The target is hooks your team wrote — not React Query hooks, not Blueprint hooks.

### What qualifies

- Wizard context hooks (`useOrderWizard`) — state accumulates across multiple calls
- Feature flag hook (`useFeatureFlag`) — tests the typed data extraction logic
- Any hook where the sequence of state transitions matters

Do not use `renderHook` for hooks that simply call `useSuspenseQuery` or `useMutation` — those are better covered by Playwright.

### Wizard context hook

```ts
// features/orders/wizard/useOrderWizard.test.ts
import { renderHook, act } from '@testing-library/react';
import { OrderWizardProvider } from './OrderWizardContext';
import { useOrderWizard } from './useOrderWizard';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <OrderWizardProvider>{children}</OrderWizardProvider>
);

describe('useOrderWizard', () => {
  it('starts with empty data', () => {
    const { result } = renderHook(() => useOrderWizard(), { wrapper });
    expect(result.current.data).toEqual({});
  });

  it('saves order details and makes them available', () => {
    const { result } = renderHook(() => useOrderWizard(), { wrapper });

    act(() => {
      result.current.saveOrderDetails({
        customerId: 'cust-1',
        items: [{ productId: 'prod-1', quantity: 2 }],
      });
    });

    expect(result.current.data.orderDetails).toEqual({
      customerId: 'cust-1',
      items: [{ productId: 'prod-1', quantity: 2 }],
    });
  });

  it('saves shipping data and makes it available', () => {
    const { result } = renderHook(() => useOrderWizard(), { wrapper });

    act(() => {
      result.current.saveShipping({ line1: '1 Main St', city: 'London', postcode: 'SW1A 1AA' });
    });

    expect(result.current.data.shipping).toEqual({
      line1: '1 Main St',
      city: 'London',
      postcode: 'SW1A 1AA',
    });
  });

  it('accumulates data across multiple saves', () => {
    const { result } = renderHook(() => useOrderWizard(), { wrapper });

    act(() => {
      result.current.saveOrderDetails({ customerId: 'cust-1', items: [] });
    });
    act(() => {
      result.current.saveShipping({ line1: '1 Main St', city: 'London', postcode: 'SW1A 1AA' });
    });

    expect(result.current.data.orderDetails?.customerId).toBe('cust-1');
    expect(result.current.data.shipping?.city).toBe('London');
  });

  it('clears all data on reset', () => {
    const { result } = renderHook(() => useOrderWizard(), { wrapper });

    act(() => {
      result.current.saveOrderDetails({ customerId: 'cust-1', items: [] });
    });
    act(() => {
      result.current.reset();
    });

    expect(result.current.data).toEqual({});
  });
});
```

### Throwing outside provider

```ts
it('throws when used outside OrderWizardProvider', () => {
  // Suppress React's error output for this test
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

  expect(() => renderHook(() => useOrderWizard())).toThrow(
    'useOrderWizard must be used within OrderWizardProvider'
  );

  spy.mockRestore();
});
```

## What Not to Unit Test

```ts
// ✗ Don't — testing that Blueprint renders a Button
it('renders a submit button', () => {
  render(<CreateOrderForm />);
  expect(screen.getByRole('button', { name: 'Create order' })).toBeInTheDocument();
});

// ✗ Don't — testing React Query behaviour
it('calls the API on form submit', () => {
  // This is a Playwright test
});

// ✗ Don't — testing component state
it('shows error message when field is empty', () => {
  // This is a Playwright test
});

// ✓ Do — testing the pure logic that informs the component
it('parseOrderFilters returns default status when param is absent', () => {
  expect(parseOrderFilters(new URLSearchParams()).status).toBe('all');
});
```

The rule of thumb: if the test requires rendering a component, it belongs in Playwright. If it only requires calling a function or a hook, it belongs here.
