# Multi-Page Forms

Some flows collect form data across multiple pages before submitting. A common example is an order creation wizard: page 1 collects order details, page 2 collects shipping information, and page 3 shows a review before submitting.

The challenge is that React Router unmounts each page's component on navigation — taking any RHF form state with it. The solution is a **wizard context** that holds accumulated data across page transitions.

## The Pattern at a Glance

```mermaid
flowchart LR
    P1["Page 1\nOrder Details\n(RHF form)"]
    P2["Page 2\nShipping\n(RHF form)"]
    P3["Page 3\nReview\n(read-only)"]
    Done(["Order created\n/orders/:id"])

    P1 -->|"valid submit →\nsave to context"| P2
    P2 -->|"valid submit →\nsave to context"| P3
    P3 -->|"mutation success →\nreset context"| Done
    P2 -->|back| P1
    P3 -->|back| P2
    P2 -. "guard: no step 1 data" .-> P1
    P3 -. "guard: missing data" .-> P1
```

Each page has its own RHF form scoped to just that step's fields. The wizard context accumulates data across steps and is the only thing that persists across navigation.

:::tip Why the back button works without any storage
The wizard provider mounts at the parent route (`/orders/create`) and stays mounted for the entire time the user is within the wizard. React Router only unmounts a parent route when you navigate away from it entirely. As long as the user is moving between wizard steps, the provider — and all its state — lives on.
:::

## Directory Structure

```
features/orders/
├── model/
│   ├── orderWizardTypes.ts        # types for each step's data
│   ├── OrderWizardContext.tsx     # context + provider
│   └── useOrderWizard.ts          # consumer hook
├── ui/
│   ├── OrderDetailsForm/
│   │   ├── OrderDetailsForm.tsx
│   │   ├── OrderDetailsForm.schema.ts
│   │   └── index.ts
│   ├── ShippingForm/
│   │   ├── ShippingForm.tsx
│   │   ├── ShippingForm.schema.ts
│   │   └── index.ts
│   └── OrderReviewSummary.tsx
└── routes.tsx

pages/orders/ui/
├── OrderDetailsPage.tsx        # step 1
├── ShippingPage.tsx            # step 2
└── ReviewPage.tsx              # step 3 — only page that submits
```

## Step 1 — Wizard Types

Define types for each step's form data separately. The wizard accumulates them:

```ts
// features/orders/model/orderWizardTypes.ts

export type OrderDetailsData = {
  customerId: string;
  items: Array<{ productId: string; quantity: number }>;
  notes?: string;
};

export type ShippingData = {
  line1: string;
  city: string;
  postcode: string;
};

// Fields are optional until each step is completed
export type OrderWizardData = {
  orderDetails?: OrderDetailsData;
  shipping?: ShippingData;
};
```

## Step 2 — Wizard Context

The context holds accumulated data in React state. No external storage is used.

```tsx
// features/orders/model/OrderWizardContext.tsx
import { createContext, useState, useCallback } from 'react';
import type { OrderWizardData, OrderDetailsData, ShippingData } from './orderWizardTypes';

type WizardContextValue = {
  data: OrderWizardData;
  saveOrderDetails: (data: OrderDetailsData) => void;
  saveShipping: (data: ShippingData) => void;
  reset: () => void;
};

export const OrderWizardContext = createContext<WizardContextValue | null>(null);

export function OrderWizardProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<OrderWizardData>({});

  const saveOrderDetails = useCallback(
    (orderDetails: OrderDetailsData) =>
      setData(prev => ({ ...prev, orderDetails })),
    []
  );

  const saveShipping = useCallback(
    (shipping: ShippingData) =>
      setData(prev => ({ ...prev, shipping })),
    []
  );

  const reset = useCallback(() => {
    setData({});
  }, []);

  return (
    <OrderWizardContext.Provider value={{ data, saveOrderDetails, saveShipping, reset }}>
      {children}
    </OrderWizardContext.Provider>
  );
}
```

```ts
// features/orders/model/useOrderWizard.ts
import { useContext } from 'react';
import { OrderWizardContext } from './OrderWizardContext';

export function useOrderWizard() {
  const ctx = useContext(OrderWizardContext);
  if (!ctx) throw new Error('useOrderWizard must be used within OrderWizardProvider');
  return ctx;
}
```

## Step 3 — Routes with Wizard Layout

The parent route mounts the provider. All wizard pages are children — the provider stays alive as the user moves between steps.

```tsx
// features/orders/routes.tsx
import { OrderWizardProvider } from './model/OrderWizardContext';

export const orderRoutes = {
  path: 'orders',
  children: [
    // ... other order routes

    {
      path: 'create',
      element: (
        <OrderWizardProvider>
          <Outlet />
        </OrderWizardProvider>
      ),
      children: [
        { index: true,      element: <OrderDetailsPage /> },
        { path: 'shipping', element: <ShippingPage /> },
        { path: 'review',   element: <ReviewPage /> },
      ],
    },
  ],
};
```

## Step 4 — Page 1: Order Details

Uses its own RHF form. On submit, saves to the wizard context and navigates forward. `defaultValues` reads from the context so data is restored if the user navigates back.

```tsx
// pages/orders/ui/OrderDetailsPage.tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { useOrderWizard } from '../../features/orders/model/useOrderWizard';
import {
  orderDetailsSchema,
  type OrderDetailsFormData,
} from '../../features/orders/ui/OrderDetailsForm/OrderDetailsForm.schema';
import { FormField } from '@/shared/ui/form/FormField';

export function OrderDetailsPage() {
  const navigate = useNavigate();
  const { data, saveOrderDetails } = useOrderWizard();

  const form = useForm<OrderDetailsFormData>({
    resolver: zodResolver(orderDetailsSchema),
    mode: 'onTouched',
    // Restore data if the user navigated back
    defaultValues: data.orderDetails ?? {
      customerId: '',
      items: [{ productId: '', quantity: 1 }],
    },
  });

  const onNext = form.handleSubmit((formData) => {
    saveOrderDetails(formData);
    navigate('shipping');
  });

  return (
    <form onSubmit={onNext} noValidate>
      <FormField name="customerId" label="Customer" control={form.control} />
      {/* item fields */}
      <button type="submit">Next: Shipping</button>
    </form>
  );
}
```

## Step 5 — Page 2: Shipping

Same pattern as page 1. Includes a guard — if step 1 was not completed (e.g. the user navigated directly to the URL), redirect back to step 1.

```tsx
// pages/orders/ui/ShippingPage.tsx
import { Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useOrderWizard } from '../../features/orders/model/useOrderWizard';
import {
  shippingSchema,
  type ShippingFormData,
} from '../../features/orders/ui/ShippingForm/ShippingForm.schema';
import { FormField } from '@/shared/ui/form/FormField';

export function ShippingPage() {
  const navigate = useNavigate();
  const { data, saveShipping } = useOrderWizard();

  // Guard — cannot reach step 2 without completing step 1
  if (!data.orderDetails) {
    return <Navigate to="/orders/create" replace />;
  }

  const form = useForm<ShippingFormData>({
    resolver: zodResolver(shippingSchema),
    mode: 'onTouched',
    defaultValues: data.shipping ?? { line1: '', city: '', postcode: '' },
  });

  const onNext = form.handleSubmit((formData) => {
    saveShipping(formData);
    navigate('../review');
  });

  return (
    <form onSubmit={onNext} noValidate>
      <FormField name="line1"    label="Address line 1" control={form.control} />
      <FormField name="city"     label="City"           control={form.control} />
      <FormField name="postcode" label="Postcode"       control={form.control} />

      <button type="button" onClick={() => navigate(-1)}>Back</button>
      <button type="submit">Next: Review</button>
    </form>
  );
}
```

## Step 6 — Page 3: Review and Submit

The review page has no form. It reads the accumulated wizard data and fires the mutation. This is the only page that touches the network.

```tsx
// pages/orders/ui/ReviewPage.tsx
import { Navigate, useNavigate } from 'react-router-dom';
import { useOrderWizard } from '../../features/orders/model/useOrderWizard';
import { useCreateOrder } from '../../features/orders/model/useCreateOrder';
import { OrderReviewSummary } from '../../features/orders/ui/OrderReviewSummary';

export function ReviewPage() {
  const navigate = useNavigate();
  const { data, reset } = useOrderWizard();
  const { mutate: createOrder, isPending, isError } = useCreateOrder();

  // Guard — cannot reach step 3 without completing steps 1 and 2
  if (!data.orderDetails || !data.shipping) {
    return <Navigate to="/orders/create" replace />;
  }

  const handleSubmit = () => {
    createOrder(
      {
        customerId: data.orderDetails.customerId,
        items: data.orderDetails.items,
        notes: data.orderDetails.notes,
        shipping: data.shipping,
      },
      {
        onSuccess: (order) => {
          reset();                           // clear context state
          navigate(`/orders/${order.id}`);   // go to the created order
        },
      }
    );
  };

  return (
    <div>
      <h1>Review your order</h1>

      <OrderReviewSummary data={data} />

      {isError && (
        <p role="alert" className="form-error">
          Failed to place the order. Please try again.
        </p>
      )}

      <button type="button" onClick={() => navigate(-1)} disabled={isPending}>
        Back
      </button>
      <button onClick={handleSubmit} disabled={isPending}>
        {isPending ? 'Placing order...' : 'Place order'}
      </button>
    </div>
  );
}
```

## Key Points

**Only the review page submits.** Steps 1 and 2 only save to context. This means there is one mutation, one network call, and one place where errors from the API appear.

**Each page has its own schema.** Keeping schemas per-step means validation is simple and focused. There is no large schema that validates all steps at once.

**Back navigation restores data.** Because `defaultValues` reads from the wizard context, navigating back shows the user's previous input. This works because the provider stays mounted — React Router only unmounts a parent route when the user navigates *away* from it entirely.

**Refresh resets the wizard.** The context is in-memory only. A page refresh unmounts the entire React tree, the context resets to `{}`, and the guards in step 2 and 3 redirect the user back to step 1. If your wizard requires refresh resilience, use the [Location State pattern](#alternative-location-state) below.

**Guards prevent step-skipping.** Direct URL access to step 2 or 3 without completing earlier steps redirects back to step 1.

**`reset()` clears the context.** On success, `reset()` sets context data back to `{}`. The next time someone starts the create flow, they get an empty form.

## Adding More Steps

To add a step between page 2 and page 3:

1. Add the new step's data type to `orderWizardTypes.ts`
2. Add a `saveNewStep` function to `OrderWizardContext.tsx`
3. Create the new page component
4. Add a guard using the previous step's data
5. Add the route to the `create` children in `routes.tsx`
6. Update the review page to include the new step's data in the mutation payload

---

## Alternative: Location State

If you need wizard data to survive a page refresh, use React Router's location state instead of a context. The browser's History API preserves `location.state` across refreshes within the same tab.

This approach requires no context provider. Each step reads its data from `location.state` and passes the accumulated state forward on every navigation.

### How it works

```
Step 1 → navigate('shipping', { state: { orderDetails } })
Step 2 → navigate('../review', { state: { orderDetails, shipping } })
Review → location.state has all wizard data
```

On refresh at any step, `location.state` is restored by the browser — the user stays on the current step with their data intact.

### The back button requires explicit navigation

With the context pattern, `navigate(-1)` works because the provider is always mounted and always has the latest data. With location state, each history entry only has the state that was passed *to* it — not the state of the steps that came after.

Going back from step 2 to step 1 with `navigate(-1)` would restore step 1's original empty state, because that is what was in the history entry when step 1 was first visited. To preserve data on back navigation, navigate explicitly and include the relevant state:

```tsx
// Step 2 back button — navigate explicitly, passing step 1's data back
const handleBack = () => {
  navigate('/orders/create', {
    state: {
      orderDetails: location.state?.orderDetails,
      shippingDraft: form.getValues(), // preserve step 2 progress in case they return
    },
  });
};
```

### Full example

```ts
// features/orders/model/orderWizardTypes.ts
// Same types as the context pattern — no change needed
export type OrderWizardState = {
  orderDetails?: OrderDetailsData;
  shipping?: ShippingData;
  shippingDraft?: ShippingData; // partial progress saved on back navigation
};
```

```tsx
// pages/orders/ui/OrderDetailsPage.tsx
import { useLocation, useNavigate } from 'react-router-dom';
import type { OrderWizardState } from '../../features/orders/model/orderWizardTypes';

export function OrderDetailsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as OrderWizardState;

  const form = useForm<OrderDetailsFormData>({
    resolver: zodResolver(orderDetailsSchema),
    mode: 'onTouched',
    // Restore data when navigating back from step 2
    defaultValues: state.orderDetails ?? {
      customerId: '',
      items: [{ productId: '', quantity: 1 }],
    },
  });

  const onNext = form.handleSubmit((formData) => {
    navigate('shipping', {
      state: { ...state, orderDetails: formData },
    });
  });

  return (
    <form onSubmit={onNext} noValidate>
      <FormField name="customerId" label="Customer" control={form.control} />
      {/* item fields */}
      <button type="submit">Next: Shipping</button>
    </form>
  );
}
```

```tsx
// pages/orders/ui/ShippingPage.tsx
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { OrderWizardState } from '../../features/orders/model/orderWizardTypes';

export function ShippingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as OrderWizardState;

  // Guard — cannot reach step 2 without completing step 1
  if (!state.orderDetails) {
    return <Navigate to="/orders/create" replace />;
  }

  const form = useForm<ShippingFormData>({
    resolver: zodResolver(shippingSchema),
    mode: 'onTouched',
    // Restore saved draft if user went back and returned
    defaultValues: state.shipping ?? state.shippingDraft ?? {
      line1: '', city: '', postcode: '',
    },
  });

  const onNext = form.handleSubmit((formData) => {
    navigate('../review', {
      state: { ...state, shipping: formData },
    });
  });

  const handleBack = () => {
    navigate('/orders/create', {
      state: {
        orderDetails: state.orderDetails,
        shippingDraft: form.getValues(), // save progress in case user returns
      },
    });
  };

  return (
    <form onSubmit={onNext} noValidate>
      <FormField name="line1"    label="Address line 1" control={form.control} />
      <FormField name="city"     label="City"           control={form.control} />
      <FormField name="postcode" label="Postcode"       control={form.control} />

      <button type="button" onClick={handleBack}>Back</button>
      <button type="submit">Next: Review</button>
    </form>
  );
}
```

```tsx
// pages/orders/ui/ReviewPage.tsx
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { OrderWizardState } from '../../features/orders/model/orderWizardTypes';

export function ReviewPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as OrderWizardState;
  const { mutate: createOrder, isPending, isError } = useCreateOrder();

  // Guard — cannot reach step 3 without completing steps 1 and 2
  if (!state.orderDetails || !state.shipping) {
    return <Navigate to="/orders/create" replace />;
  }

  const handleSubmit = () => {
    createOrder(
      {
        customerId: state.orderDetails.customerId,
        items: state.orderDetails.items,
        notes: state.orderDetails.notes,
        shipping: state.shipping,
      },
      {
        onSuccess: (order) => {
          // Navigate away — location state is discarded automatically
          navigate(`/orders/${order.id}`, { replace: true });
        },
      }
    );
  };

  return (
    <div>
      <h1>Review your order</h1>
      <OrderReviewSummary data={state} />

      {isError && (
        <p role="alert" className="form-error">
          Failed to place the order. Please try again.
        </p>
      )}

      <button type="button" onClick={() => navigate(-1)} disabled={isPending}>
        Back
      </button>
      <button onClick={handleSubmit} disabled={isPending}>
        {isPending ? 'Placing order...' : 'Place order'}
      </button>
    </div>
  );
}
```

No context provider is needed — the wizard routes do not need a wrapping layout element, just the page components as children.

### Choosing between the two patterns

| | Context (in-memory) | Location state |
|---|---|---|
| Page refresh | Resets to step 1 | Stays on current step |
| Back navigation | `navigate(-1)` — always works | Explicit navigation with state |
| Provider setup | Required | Not required |
| Complexity | Lower | Slightly higher |

Use the context pattern by default. Switch to location state if product requirements say the wizard must survive a refresh.
