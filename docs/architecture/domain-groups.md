# Domain Groups

## The Problem

Some parts of an application have multiple distinct features that all depend on the same core data entity. A financial advice app might have:

- A page that lists action items
- A one-off payment flow triggered by an action item
- A regular payment flow triggered by an action item

These are three distinct features — each with its own routes, pages, and user flow. They belong in separate slices. But they all share the same API, query keys, and types for the action item entity.

Putting everything in one giant `action-items` slice makes it too broad and ambiguous. Splitting into three slices that each duplicate the data layer creates cache inconsistency — if the one-off payment slice and the action-items slice use different query keys for the same data, invalidating one does not update the other.

The solution is a **domain group**.

## What a Domain Group Is

A domain group is a folder that contains multiple related slices and a shared `_core/` layer. It is not a slice itself — it has no routes or pages of its own. It is purely an organisational container.

```
features/
└── financial-actions/         # Domain group — a folder, not a slice
    ├── _core/                 # Shared data layer, internal to this domain
    ├── action-items/          # Slice — view action items
    ├── one-off-payment/       # Slice — one-off payment flow
    └── regular-payment/       # Slice — regular payment flow
```

The `_` prefix on `_core` is intentional — it signals that this folder is an internal implementation detail of the domain, not a public slice.

## The `_core` Layer

`_core` owns everything about the shared entity that is not specific to any one flow:

- API fetch functions
- Query key factories and query option objects
- Shared TypeScript types
- Shared components used by multiple slices within the domain

```
financial-actions/_core/
├── api/
│   ├── actionItemsApi.ts       # Raw fetch functions
│   └── actionItemsQueries.ts   # Query key factory + query option objects
├── components/
│   └── ActionItemCard.tsx      # Used by action-items and payment flows
└── types.ts                    # ActionItem, ActionItemStatus, etc.
```

### Example: `_core/types.ts`

```ts
// features/financial-actions/_core/types.ts
export type ActionItemStatus = 'pending' | 'in-progress' | 'completed' | 'dismissed';
export type ActionItemCategory = 'one-off-payment' | 'regular-payment' | 'review';

export type ActionItem = {
  id: string;
  title: string;
  description: string;
  category: ActionItemCategory;
  status: ActionItemStatus;
  amount?: number;
  dueDate?: string;
};
```

### Example: `_core/api/actionItemsQueries.ts`

```ts
// features/financial-actions/_core/api/actionItemsQueries.ts
import { fetchActionItem, fetchActionItems } from './actionItemsApi';

export const actionItemKeys = {
  all: ['action-items'] as const,
  lists: () => [...actionItemKeys.all, 'list'] as const,
  list: () => [...actionItemKeys.lists()] as const,
  details: () => [...actionItemKeys.all, 'detail'] as const,
  detail: (id: string) => [...actionItemKeys.details(), id] as const,
};

export const actionItemQueries = {
  list: () => ({
    queryKey: actionItemKeys.list(),
    queryFn: fetchActionItems,
    staleTime: 30_000,
  }),
  detail: (id: string) => ({
    queryKey: actionItemKeys.detail(id),
    queryFn: () => fetchActionItem(id),
    staleTime: 60_000,
  }),
};
```

All three slices import from this single definition. When the one-off payment slice invalidates `actionItemKeys.detail(id)` after a payment, the action-items list page also sees the update — they share the same cache key.

## Slice Structure Inside a Domain Group

Each slice inside the domain group follows the same internal structure as any other slice:

```
financial-actions/
├── _core/
│   ├── api/
│   │   ├── actionItemsApi.ts
│   │   └── actionItemsQueries.ts
│   ├── components/
│   │   └── ActionItemCard.tsx
│   └── types.ts
│
├── action-items/
│   ├── components/
│   │   ├── ActionItemsWidget.tsx          # exported for use on aggregation pages
│   │   └── ActionItemsWidget.skeleton.tsx
│   ├── pages/
│   │   └── ActionItemsPage.tsx
│   ├── routes.tsx
│   └── index.ts
│
├── one-off-payment/
│   ├── api/
│   │   ├── oneOffPaymentApi.ts            # payment-specific calls only
│   │   └── oneOffPaymentQueries.ts
│   ├── wizard/
│   │   ├── orderWizardTypes.ts
│   │   ├── OneOffPaymentWizardContext.tsx
│   │   └── useOneOffPaymentWizard.ts
│   ├── pages/
│   │   ├── OneOffPaymentDetailsPage.tsx
│   │   ├── OneOffPaymentConfirmPage.tsx
│   │   └── OneOffPaymentCompletePage.tsx
│   ├── hooks/
│   │   └── useSubmitOneOffPayment.ts
│   ├── routes.tsx
│   └── index.ts
│
└── regular-payment/
    ├── api/
    ├── wizard/
    ├── pages/
    ├── hooks/
    ├── routes.tsx
    └── index.ts
```

Notice that `one-off-payment/api/` contains only payment-specific calls. The action items data comes from `_core/`.

## Import Rules Within a Domain

Within a domain group, the rules are:

```
✓  Any slice may import from _core/
✓  _core/ does not import from any slice
✗  Slices may not import from each other (even within the same domain)
```

```mermaid
graph TD
    core["financial-actions/_core/\napi · types · components"]
    ai["action-items/"]
    oop["one-off-payment/"]
    rp["regular-payment/"]

    ai -->|allowed| core
    oop -->|allowed| core
    rp -->|allowed| core
    ai -. "not allowed" .-> oop
    oop -. "not allowed" .-> ai
```

```ts
// features/financial-actions/one-off-payment/pages/OneOffPaymentDetailsPage.tsx

// ✓ Importing from _core — allowed
import { actionItemQueries } from '../../_core/api/actionItemsQueries';
import type { ActionItem } from '../../_core/types';

// ✓ Importing from own slice internals — allowed
import { oneOffPaymentQueries } from '../api/oneOffPaymentQueries';

// ✗ Importing from a sibling slice — not allowed
import { something } from '../../action-items/components/Something';
```

## Cache Invalidation Across Slices in a Domain

Because all slices in the domain use the same `_core` query keys, mutations in one slice correctly update the cache for all others.

When a payment completes, the action item's status changes. The payment slice invalidates using `_core` keys:

```ts
// features/financial-actions/one-off-payment/hooks/useSubmitOneOffPayment.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { actionItemKeys } from '../../_core/api/actionItemsQueries';
import { submitOneOffPayment } from '../api/oneOffPaymentApi';

export function useSubmitOneOffPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: submitOneOffPayment,
    onSuccess: (_, { actionItemId }) => {
      // Using _core keys — this invalidates the cache for ALL slices
      // that display this action item, including the action-items list page
      queryClient.invalidateQueries({ queryKey: actionItemKeys.detail(actionItemId) });
      queryClient.invalidateQueries({ queryKey: actionItemKeys.lists() });
    },
  });
}
```

## The Domain's Public API

The domain group's `index.ts` is the single file the rest of the application imports from. It exposes routes, widgets, and types from all child slices:

```ts
// features/financial-actions/index.ts

// Routes — consumed by app/router.tsx
export { actionItemRoutes } from './action-items/routes';
export { oneOffPaymentRoutes } from './one-off-payment/routes';
export { regularPaymentRoutes } from './regular-payment/routes';

// Widgets — consumed by aggregation pages (app/pages/)
export { ActionItemsWidget } from './action-items/components/ActionItemsWidget';
export { ActionItemsWidgetSkeleton } from './action-items/components/ActionItemsWidget.skeleton';

// Types needed outside this domain
export type { ActionItem, ActionItemStatus } from './_core/types';
```

The root router only touches this one file:

```tsx
// app/router.tsx
import {
  actionItemRoutes,
  oneOffPaymentRoutes,
  regularPaymentRoutes,
} from '@/features/financial-actions';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      actionItemRoutes,
      oneOffPaymentRoutes,
      regularPaymentRoutes,
    ],
  },
]);
```

## When to Use a Domain Group vs `shared/`

| Situation | Where it goes |
|---|---|
| Entity used by 2–3 closely related slices | `domain/_core/` |
| Entity used by 5+ unrelated slices across the app | `shared/` |
| Component used only within one slice | Inside that slice |
| Component used by multiple slices in one domain | `domain/_core/components/` |
| Component used by slices across multiple domains | `shared/components/` |

The test is **ownership and coupling**. If the entity is strongly associated with one business domain (financial actions, order management), the data layer belongs in that domain's `_core`. If it is a generic concept used everywhere (current user, feature flags, error boundaries), it belongs in `shared/`.

## When to Create a Domain Group

Create a domain group when:

- You have **2 or more related slices** that share a core data entity
- Those slices would otherwise need to **duplicate** query keys, API functions, or types
- The slices represent **variations of the same business flow** (e.g. different payment types) or **views of the same entity** (list view, detail view, a widget on a dashboard)

Do not create a domain group for:

- A single slice with complex internals — use sub-folders within that slice instead
- Slices that happen to call the same endpoint but for unrelated reasons — shared data goes to `shared/`, not a domain group
