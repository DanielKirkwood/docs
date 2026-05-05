# Choosing a Layer

The layer reference pages describe what each layer *is*. This page helps you decide which layer a piece of code belongs in when you are unsure.

## Decision Trees

### Widget or Feature?

```mermaid
flowchart TD
    A[New UI block] --> B{Does the user\ndo something with it?}
    B -->|"Yes — form, mutation, action"| C[Feature]
    B -->|"No — displays data, links out"| D[Widget]
```

### Widget or Page Section?

```mermaid
flowchart TD
    A[UI block inside a page] --> B{Does it fetch its own data\nor manage non-trivial state?}
    B -->|Yes| C[Extract to Widget]
    B -->|No| D{"Is the page getting\nhard to read or test?"}
    D -->|Yes| C
    D -->|No| E[Keep in page segment]
```

### Feature, Entity, or Shared?

```mermaid
flowchart TD
    A["Data, logic, or type"] --> B{"Does it have\nbusiness domain knowledge?"}
    B -->|No| C[shared/]
    B -->|Yes| D{"Is it used by —\nor shared between —\n2+ features?"}
    D -->|Yes| E[entities/]
    D -->|No| F[features/]
```

## Widget vs Feature

**The core test:** a widget is something the user *sees*; a feature is something the user *does*.

| | Widget | Feature |
|---|---|---|
| Primary purpose | Display and composition | User action or mutation |
| Data | Reads via `useSuspenseQuery` | Reads and writes; owns mutation hooks |
| Typical contents | A list, a card, a summary panel | A form, a confirm step, a delete action |
| Mental model | Noun — *the action items panel* | Verb — *make a payment* |

A widget can contain features. An `ActionItemsWidget` might embed a `DismissItem` feature inside it. The widget owns the layout; the feature owns the interaction.

### Example: action items

The action items list on the homepage is a **widget** — it fetches its own data and renders a list. Some items link to other routes, but navigation is just a `<Link>`. The widget does not own what happens after the click.

```tsx
// widgets/action-items/ui/ActionItemsWidget.tsx
export function ActionItemsWidget() {
  const { data: actionItems } = useSuspenseQuery(actionItemQueries.list());

  return (
    <section>
      {actionItems.map(item => (
        <ActionItemCard key={item.id} item={item} />
      ))}
    </section>
  );
}
```

If any item were dismissible in-place, the dismiss button would be a **feature** imported into the widget. The widget owns the layout; the feature owns the mutation.

## Widget vs Page Section

Not every UI block needs its own widget slice. The question is **complexity**, not reuse.

**Keep in the page segment when:**
- It is purely presentational layout with no data fetching or state
- The page remains easy to read and test with it inline

**Extract to a widget when:**
- It fetches its own data
- It manages non-trivial local state
- It makes the page component hard to read or test
- It is used on more than one page

The rule: **extract when the page gets fat, not when you predict reuse.** A widget that only ever appears on one page is still a widget if it owns data fetching — isolation keeps the page thin and the widget independently testable.

## Feature vs Entity vs Shared

| | `features/` | `entities/` | `shared/` |
|---|---|---|---|
| Contents | User actions, forms, mutations, workflows | Domain objects, shared queries, canonical types | Generic utilities, UI primitives, config |
| Domain knowledge | Yes — specific to one capability | Yes — the core domain concept | None |
| Used by | One user capability | All features touching this domain | Everything |
| Deciding question | "Is this something the user *does*?" | "Is this the domain concept itself?" | "Could this exist in any app?" |

### `shared/` — could this exist in any app?

`shared/` is domain-free. A utility, component, or config value belongs here when it has no knowledge of any business concept and could theoretically be extracted into a standalone package.

```ts
// ✅ shared/lib/formatCurrency.ts — no domain knowledge
export function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(amount);
}
```

**The disqualifier:** if the code imports a domain type, it does not belong in `shared/` — it belongs in the entity or feature that owns that type.

```ts
// ❌ not shared/ — imports a domain type
import type { Payment } from '@/entities/payment';
export function formatPaymentAmount(payment: Payment): string { ... }
// → belongs in entities/payment/lib/ or features/one-off-payment/lib/
```

### `entities/` — is this the domain concept itself?

An entity owns the canonical type, base fetch functions, query options, and display components for one business domain concept. Every feature that needs `Payment` data imports from `entities/payment` — there is one set of query keys, one set of fetch functions, and cache invalidation is always consistent.

```
entities/payment/
├── ui/
│   ├── PaymentCard.tsx           ← renders a Payment, receives data as props
│   └── PaymentCard.skeleton.tsx
├── api/
│   ├── paymentApi.ts             ← fetchPayment, fetchPayments
│   └── paymentQueries.ts         ← query key factory + query options
├── model/
│   └── types.ts                  ← Payment, PaymentStatus, etc.
└── index.ts
```

The entity does not contain mutation logic or form schemas — those belong in the feature that performs the action.

### `features/` — is this specific to one user capability?

Types, API functions, and logic that are only needed by one feature stay inside that feature slice. They are not promoted to entities or shared unless a second feature needs them.

```
features/one-off-payment/
├── api/
│   └── paymentApi.ts         ← POST /payments — only this feature submits payments
├── model/
│   ├── types.ts              ← CreatePaymentPayload — specific to this feature
│   └── useSubmitPayment.ts   ← mutation hook — only used here
└── ...
```

### Grey areas

**A type used by two features:** if it represents the domain object (`Payment`, `Order`), it belongs in the entity. If it is a coincidental overlap between two unrelated features, duplication is acceptable — premature abstraction into entities creates coupling between slices that may diverge later.

**A utility that imports a domain type:** it is disqualified from `shared/` the moment it touches a domain type. Put it in `entities/<domain>/lib/` if it is reusable across features, or in `features/<name>/lib/` if it is specific to one feature.

**When duplication is the right call:** two features that share a similar but not identical shape are better off with separate types. Keep them independent and only consolidate if they prove to be genuinely the same concept over time.

## End-to-End Walkthrough

This traces a complete journey from a homepage widget through to a multi-step payment flow, showing where each piece of code lives and why.

### The homepage

The homepage composes several self-contained widgets. Each widget owns its own data and fails independently.

```tsx
// pages/home/ui/HomePage.tsx
export function HomePage() {
  return (
    <div className="home-grid">
      <ErrorBoundary fallback={<SectionError message="Could not load action items." />}>
        <Suspense fallback={<ActionItemsWidgetSkeleton />}>
          <ActionItemsWidget />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
```

### The action items widget

`widgets/action-items` fetches action items and renders them. Clicking an item navigates to `/one-off-payment` via a `<Link>` — the widget has no knowledge of what lives there.

```
widgets/
└── action-items/
    ├── ui/
    │   ├── ActionItemsWidget.tsx
    │   └── ActionItemsWidget.skeleton.tsx
    └── index.ts
```

### The payment feature

The payment journey spans three routes, but the shared logic — form schema, mutation, and the wizard context that threads data between steps — lives in one feature slice.

```
features/
└── one-off-payment/
    ├── ui/
    │   ├── PaymentForm/
    │   │   ├── PaymentForm.tsx
    │   │   └── PaymentForm.schema.ts
    │   ├── PaymentReview.tsx
    │   └── PaymentSuccess.tsx
    ├── api/
    │   └── paymentApi.ts
    ├── model/
    │   ├── useSubmitPayment.ts
    │   ├── PaymentWizardContext.tsx
    │   └── types.ts
    └── index.ts
```

The wizard context is what ties the journey together — step 1 saves into it, step 2 reads from it. See [Multi-page Forms](../forms/multi-page-forms.md) for the full pattern.

### The payment pages

All three steps belong in a single `pages/one-off-payment/` slice because they share a domain. Each step is its own page component mapping to its own route — never one component that internally manages which step to render.

```
pages/
└── one-off-payment/
    ├── ui/
    │   ├── PaymentInputPage.tsx
    │   ├── PaymentReviewPage.tsx
    │   └── PaymentSuccessPage.tsx
    ├── routes.tsx
    └── index.ts
```

A layout route wraps the wizard provider around all three steps so they share state without prop drilling:

```tsx
// pages/one-off-payment/routes.tsx
import { Outlet } from 'react-router-dom';
import { PaymentWizardProvider } from '@/features/one-off-payment';
import { PaymentInputPage } from './ui/PaymentInputPage';
import { PaymentReviewPage } from './ui/PaymentReviewPage';
import { PaymentSuccessPage } from './ui/PaymentSuccessPage';

function PaymentLayout() {
  return (
    <PaymentWizardProvider>
      <Outlet />
    </PaymentWizardProvider>
  );
}

export const oneOffPaymentRoutes = {
  path: 'one-off-payment',
  element: <PaymentLayout />,
  children: [
    { index: true, element: <PaymentInputPage /> },
    { path: 'review', element: <PaymentReviewPage /> },
    { path: 'success', element: <PaymentSuccessPage /> },
  ],
};
```

Each page component is thin — it imports a component from `features/one-off-payment` and renders it inside the layout:

```tsx
// pages/one-off-payment/ui/PaymentInputPage.tsx
import { PaymentForm } from '@/features/one-off-payment';

export function PaymentInputPage() {
  return <PaymentForm />;
}
```

### Why does the form logic live in features, not in the page slice?

Two reasons:

**Pages are composition-only by contract.** A page slice is a routing shell — its job is to arrange components, place Suspense and ErrorBoundary boundaries, and wire up loaders. When a page slice accumulates mutation hooks, Zod schemas, and wizard context, it is doing two jobs. Keeping pages thin makes them predictable: any developer can open a page and immediately understand it as wiring, not business logic.

**Features are independently testable.** You can write a unit test for `features/one-off-payment/model/useSubmitPayment` with no router involved. If that hook lived in the pages layer it would need routing context to test, and the boundary between "routing concern" and "business logic" would become unclear.

### The full picture

```
pages/home                →  composes ActionItemsWidget
widgets/action-items      →  fetches data, links to /one-off-payment
features/one-off-payment  →  form, mutation, wizard state shared across steps
pages/one-off-payment     →  three route components (input, review, success)
entities/payment          →  Payment type, PaymentCard, base queries
```

The page slices are thin shells. The widget owns its data. The feature owns the journey logic. The entity owns the domain object.
