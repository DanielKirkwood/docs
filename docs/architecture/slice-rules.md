# Slice Rules

These rules exist to keep slices self-contained and the codebase maintainable as it grows. They are not suggestions — breaking them creates the kind of tangled dependencies that make large codebases hard to change.

## Before the Rules: Is It a Slice?

The most common mistake is creating a slice for something that should not be one. Before creating a new slice, run through this decision table:

| Question | Answer |
|---|---|
| Does it have its own routes and pages? | Yes → it's a slice |
| Could a team or developer own it independently? | Yes → it's a slice |
| Does it have a distinct start-to-end user flow? | Yes → it's a slice |
| Is it shared data/logic with no pages of its own? | → `_core/` or `shared/` |
| Does it show content from many different slices? | → aggregation page in `app/pages/` |
| Are 2+ related slices sharing one core entity? | → domain group with `_core/` |

**The two most common wrong answers:**

Putting a *homepage or dashboard* in a slice — aggregation pages are application-level concerns and belong in `app/pages/`. See [Aggregation Pages](./aggregation-pages.md).

Putting shared entity data (API, queries, types) in a slice when multiple other slices need it — that data belongs in a domain `_core/` or `shared/`. See [Domain Groups](./domain-groups.md).

## Rule 1 — Slices Do Not Import From Each Other

A slice must never import directly from another slice.

```ts
// features/orders/components/OrderCard.tsx

// ✓ Good — importing from own slice
import { Order } from '../types';

// ✓ Good — importing from shared
import { FormField } from '@/shared/ui/form/FormField';

// ✗ Bad — importing from another slice
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
```

**Why:** Cross-slice imports create hidden coupling. When the `auth` slice changes its internal structure, it should not break `orders`. If `orders` needs something from `auth`, that thing belongs in `shared/`, or should be passed as a prop.

**What to do instead:**

- Move the shared code to `shared/`
- Pass the data as a prop from a page that fetches it
- Use a shared context (e.g. `AuthContext` in `shared/`)

## Rule 2 — `index.ts` Is the Contract

Every slice has an `index.ts`. This is the **only** file that other parts of the codebase may import from. If something is not in `index.ts`, it is internal to the slice.

```ts
// features/orders/index.ts
export { orderRoutes } from './routes';
export type { Order, OrderStatus } from './types';

// Internal files are NOT exported:
// - components/OrderCard.tsx
// - hooks/useCreateOrder.ts
// - api/ordersApi.ts
```

This means you can freely refactor internals without worrying about breaking callers — as long as the exports in `index.ts` stay the same, nothing outside the slice is affected.

**One exception:** `routes.tsx` is composed into `app/router.tsx`. The router imports `orderRoutes` via `index.ts`, not directly.

## Rule 3 — Routes Are Thin

Route files do two things: define route config and kick off data prefetching. They do not contain business logic, UI, or data transformation.

```tsx
// ✓ Good — thin route
{
  path: ':orderId',
  loader: ({ params }: LoaderFunctionArgs) => {
    queryClient.prefetchQuery(orderQueries.detail(params.orderId!));
    return null;
  },
  element: <OrderDetailPage />,
}

// ✗ Bad — business logic in the loader
{
  path: ':orderId',
  loader: async ({ params }: LoaderFunctionArgs) => {
    const order = await fetchOrder(params.orderId!);
    const canEdit = order.status !== 'shipped' && order.ownerId === currentUser.id;
    return { order, canEdit };
  },
  element: <OrderDetailPage />,
}
```

Logic about what data to fetch and how to transform it belongs in the component, query function, or a hook — not the loader.

## Rule 4 — `shared/` Is Not a Dumping Ground

Code goes into `shared/` only when it is **genuinely used by multiple slices** and **does not belong to any one feature**.

Ask these questions before adding to `shared/`:

- Is this used by more than one slice? (If only one, keep it in that slice)
- Could it be in a published library? (Good candidate for `shared/`)
- Does it depend on a specific slice's types? (If so, it belongs in that slice)

```
Good candidates for shared/:
  ErrorBoundary, PageLoadingSpinner
  FormField, FormSelect (design system wrappers)
  mapServerErrors (generic utility)
  useFeatureFlag (cross-cutting concern)
  AuthContext, useCurrentUser

Bad candidates for shared/:
  OrderStatusBadge (only used in orders slice)
  CheckoutStepper (only used in checkout slice)
  A hook that imports from one slice's types
```

**Duplication is acceptable.** If two slices have similar but not identical behaviour, it is often better to duplicate and keep both slices simple than to abstract prematurely into `shared/` and create tight coupling.

## Rule 5 — `app/` Is the Only Permitted Multi-Slice Importer

The `app/` directory is the composition layer. It is the **only** place in the codebase that is explicitly allowed to import from multiple slices simultaneously.

```ts
// app/pages/HomePage.tsx
// ✓ Allowed — app/ is the composition layer
import { ActionItemsWidget } from '@/features/financial-actions';
import { RevenueGraphWidget } from '@/features/analytics';
import { QuickLinksWidget } from '@/features/navigation';
```

```ts
// features/orders/components/OrderCard.tsx
// ✗ Not allowed — a slice importing from another slice
import { useCurrentUser } from '@/features/auth';
```

This rule is what makes `app/pages/` the correct home for aggregation pages. Slices never know about each other; only `app/` does.

## Rule 6 — Components Are Dumb, Pages Are Composers

Components inside `components/` should receive their data as props. They should not know how to fetch their own data unless they need to own a specific, scoped fetch.

Pages are the place where data fetching happens (via `useSuspenseQuery`) and where Suspense/ErrorBoundary boundaries are set.

```tsx
// ✓ Good — component receives data as props
export function OrderCard({ order }: { order: Order }) {
  return <div>{order.number}</div>;
}

// ✓ Good — data-fetching component with a clear, self-contained responsibility
export function OrderHeader({ orderId }: { orderId: string }) {
  const { data } = useSuspenseQuery(orderQueries.detail(orderId));
  return <h1>Order #{data.number}</h1>;
}

// ✗ Bad — page-level concern inside a component
export function OrderCard({ orderId }: { orderId: string }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    fetch(`/api/orders/${orderId}`).then(...); // fetch inside a list item
  }, [orderId]);
}
```

## Common Anti-patterns

### The "utility" that grows forever

A file called `utils.ts` or `helpers.ts` that accumulates unrelated functions over time. Name utilities after what they do and keep them focused.

```
✗ shared/utils.ts  (grows to 800 lines)
✓ shared/utils/mapServerErrors.ts
✓ shared/utils/formatDate.ts
✓ shared/utils/parseSearchParams.ts
```

### The mega-component

A single component file over ~150 lines is usually doing too much. Break it into smaller components. If it fetches data, it should only fetch one thing. See [Component Design](../components/index.md) for a full guide on when and how to split.

### Prop drilling more than two levels

If you are passing props through three or more components just to get data somewhere, something is structured wrong. The receiving component should either fetch its own data or the page should be restructured.

### Importing query functions directly in components

Components should use `useSuspenseQuery` with a query options object. They should not call `queryClient.fetchQuery` or the raw API function directly.

```ts
// ✗ Bad
useEffect(() => {
  fetchOrders(filters).then(setOrders);
}, [filters]);

// ✓ Good
const { data: orders } = useSuspenseQuery(orderQueries.list(filters));
```
