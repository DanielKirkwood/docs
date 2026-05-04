# Import Rules

Three rules govern how code imports across the architecture. Breaking them creates hidden coupling that makes the codebase hard to change.

## Rule 1 — Imports Flow Strictly Downward

Each layer can only import from layers below it:

```
app/ → pages/ → widgets/ → features/ → entities/ → shared/
```

A lower layer never imports from a higher one.

```mermaid
graph TD
    app["app/"]
    pages["pages/"]
    widgets["widgets/"]
    features["features/"]
    entities["entities/"]
    shared["shared/"]

    app --> pages
    app --> widgets
    app --> features
    app --> entities
    app --> shared
    pages --> widgets
    pages --> features
    pages --> entities
    pages --> shared
    widgets --> features
    widgets --> entities
    widgets --> shared
    features --> entities
    features --> shared
    entities --> shared

    entities -. "not allowed" .-> features
    features -. "not allowed" .-> pages
    widgets -. "not allowed" .-> pages
```

```ts
// ✓ Good — feature importing from entity (downward)
import { orderKeys } from '@/entities/order/api/ordersQueries';

// ✓ Good — page importing from widget (downward)
import { ActionItemsWidget } from '@/widgets/action-items';

// ✗ Bad — entity importing from feature (upward)
import { useCreateOrder } from '@/features/orders/model/useCreateOrder';

// ✗ Bad — feature importing from page (upward)
import { OrderDetailPage } from '@/pages/orders/ui/OrderDetailPage';
```

**Why:** Upward imports create circular dependency chains. A change in `features/` would force changes in `entities/`, which would force changes everywhere that imports entities.

## Rule 2 — No Cross-Slice Imports Within a Layer

A slice never imports from another slice at the same layer level.

```ts
// ✓ Good — feature importing from entity (different layer)
import { orderKeys } from '@/entities/order/api/ordersQueries';

// ✓ Good — feature importing from shared (lower layer)
import { mapServerErrors } from '@/shared/lib/mapServerErrors';

// ✗ Bad — feature importing from another feature (same layer)
import { useCurrentUser } from '@/features/auth/model/useCurrentUser';

// ✗ Bad — entity importing from another entity (same layer)
import { userKeys } from '@/entities/user/api/userQueries';
```

**Why:** Cross-slice imports at the same layer create hidden coupling. When `features/auth/` changes its internal structure, it should not break `features/orders/`.

**What to do instead:**

- Move the shared code to `shared/` or `entities/`
- Pass the data as a prop from the page component that has it
- Use a shared context in `shared/`

## Rule 3 — `index.ts` Is the Public API

Every slice has an `index.ts`. This is the **only** file any other part of the codebase may import from. If something is not exported from `index.ts`, it is internal to the slice and off-limits.

```ts
// features/orders/index.ts
export { CreateOrderForm } from './ui/CreateOrderForm';
export { useCreateOrder } from './model/useCreateOrder';
export type { CreateOrderPayload } from './model/types';

// NOT exported — internal:
// - ui/OrderHeader.tsx (used only inside this feature)
// - lib/parseOrderFilters.ts (internal utility)
// - model/OrderWizardContext.tsx (consumed via useOrderWizard)
```

```ts
// ✓ Good — importing via public API
import { CreateOrderForm } from '@/features/orders';

// ✗ Bad — bypassing the public API
import { CreateOrderForm } from '@/features/orders/ui/CreateOrderForm/CreateOrderForm';
```

**Why:** The public API is a contract. Any internal file can be renamed, moved, or removed freely as long as `index.ts` stays stable. Callers that bypass `index.ts` break whenever internals change.

## Decision Guide

When you find yourself needing to import from a sibling slice, use this decision tree:

1. **Is the code truly shared between multiple slices?** → Move it to a lower layer (`entities/` for domain objects, `shared/` for project-agnostic utilities)
2. **Is it server data that the page could provide?** → Pass it as a prop from the page component that fetches it
3. **Is it UI state that multiple components need?** → Use a scoped Context in `shared/` or in the slice's `model/`
4. **Is it only needed in one slice but happens to be in another?** → Duplicate it — loose coupling is worth more than DRY in this case
