# FSD Alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite the architecture documentation section to prescribe canonical Feature-Sliced Design (FSD), then update terminology across all other docs to match.

**Architecture:** Full rewrite of `docs/architecture/` — delete 4 obsolete files, write 8 new files (one per FSD layer/concept), rewrite 2 in place, update sidebar. Followed by targeted terminology substitutions across all remaining docs.

**Tech Stack:** Rspress (static docs site), Markdown/MDX, TypeScript code examples, Mermaid diagrams.

**Spec:** `docs/superpowers/specs/2026-05-04-fsd-alignment-design.md`

---

## Terminology Substitution Reference

Apply these substitutions consistently across all files unless noted otherwise:

| Old | New |
|---|---|
| `components/` (folder) | `ui/` |
| `hooks/` (folder) | `model/` |
| `utils/` (folder) | `lib/` |
| `shared/features/` | `shared/config/` |
| `features/<name>/pages/` | `pages/<name>/ui/` |
| `features/<name>/routes.tsx` | `pages/<name>/routes.tsx` |
| `features/<name>/types.ts` | `features/<name>/model/types.ts` |
| `_core/` references | `entities/<name>/` |
| "vertical slice" / "zone" / "four zones" | "layer" / "slice" |
| "domain group" | (remove — entity slices replace this concept) |

---

## Task 1: Delete obsolete architecture files and update sidebar

**Files:**
- Delete: `docs/architecture/vertical-slices.md`
- Delete: `docs/architecture/domain-groups.md`
- Delete: `docs/architecture/aggregation-pages.md`
- Delete: `docs/architecture/slice-rules.md`
- Modify: `rspress.config.ts`

- [ ] **Step 1: Delete the four obsolete architecture files**

```bash
rm docs/architecture/vertical-slices.md
rm docs/architecture/domain-groups.md
rm docs/architecture/aggregation-pages.md
rm docs/architecture/slice-rules.md
```

- [ ] **Step 2: Replace the Architecture sidebar block in `rspress.config.ts`**

Find this block (lines 29–45):

```ts
        {
          text: "Architecture",
          collapsible: true,
          items: [
            { text: "Overview", link: "/architecture/index" },
            { text: "Vertical Slices", link: "/architecture/vertical-slices" },
            { text: "Domain Groups", link: "/architecture/domain-groups" },
            {
              text: "Aggregation Pages",
              link: "/architecture/aggregation-pages",
            },
            {
              text: "Naming Conventions",
              link: "/architecture/naming-conventions",
            },
            { text: "Slice Rules", link: "/architecture/slice-rules" },
          ],
        },
```

Replace with:

```ts
        {
          text: "Architecture",
          collapsible: true,
          items: [
            { text: "Overview", link: "/architecture/index" },
            { text: "App", link: "/architecture/app" },
            { text: "Pages", link: "/architecture/pages" },
            { text: "Widgets", link: "/architecture/widgets" },
            { text: "Features", link: "/architecture/features" },
            { text: "Entities", link: "/architecture/entities" },
            { text: "Shared", link: "/architecture/shared" },
            { text: "Segments", link: "/architecture/segments" },
            { text: "Import Rules", link: "/architecture/import-rules" },
            {
              text: "Naming Conventions",
              link: "/architecture/naming-conventions",
            },
          ],
        },
```

- [ ] **Step 3: Commit**

```bash
git add rspress.config.ts
git add -u docs/architecture/
git commit -m "chore: delete obsolete architecture docs and update sidebar for FSD"
```

---

## Task 2: Rewrite `docs/architecture/index.md`

**Files:**
- Modify: `docs/architecture/index.md`

- [ ] **Step 1: Replace the entire file with the following content**

```markdown
# Architecture Overview

We follow **Feature-Sliced Design (FSD)** — a methodology that organises code by business purpose, not by technical type.

## The Problem With Technical Layers

Most React apps start like this:

```
src/
├── components/
├── hooks/
├── pages/
├── services/
└── types/
```

This feels intuitive at first, but as the app grows it becomes a problem. A developer working on Orders has to touch `components/`, `hooks/`, `pages/`, `services/`, and `types/` — jumping across the entire codebase for one feature.

## Layers, Slices, Segments

FSD organises code into three concepts:

**Layers** are the six top-level folders:

| Layer | Responsibility |
|---|---|
| `app/` | Entry point, router, global providers — no slices |
| `pages/` | Route-level page components — composition only |
| `widgets/` | Self-contained UI blocks that combine features and entities |
| `features/` | Product functionality delivering business value |
| `entities/` | Business domain objects (Order, User, Product) |
| `shared/` | Project-agnostic utilities, UI components, and config |

**Slices** are business domain divisions within a layer. In `features/` you have slices like `orders/`, `auth/`, `checkout/`. In `entities/` you have `order/`, `user/`, `product/`.

**Segments** are technical groupings within a slice: `ui/`, `api/`, `model/`, `lib/`, `config/`. See [Segments](./segments.md) for the full reference.

## Project Structure

```
src/
├── app/
│   ├── App.tsx
│   ├── AppShell.tsx
│   ├── queryClient.ts
│   └── router.tsx
│
├── pages/
│   ├── home/
│   │   ├── ui/
│   │   │   └── HomePage.tsx
│   │   ├── api/
│   │   │   └── homePageLoader.ts
│   │   ├── routes.tsx
│   │   └── index.ts
│   └── orders/
│       ├── ui/
│       │   ├── OrderListPage.tsx
│       │   ├── OrderDetailPage.tsx
│       │   └── CreateOrderPage.tsx
│       ├── api/
│       │   └── orderDetailLoader.ts
│       ├── routes.tsx
│       └── index.ts
│
├── widgets/
│   └── action-items/
│       ├── ui/
│       │   ├── ActionItemsWidget.tsx
│       │   └── ActionItemsWidget.skeleton.tsx
│       └── index.ts
│
├── features/
│   └── orders/
│       ├── ui/
│       │   └── CreateOrderForm/
│       │       ├── CreateOrderForm.tsx
│       │       ├── CreateOrderForm.schema.ts
│       │       └── index.ts
│       ├── model/
│       │   ├── useCreateOrder.ts
│       │   ├── useUpdateOrder.ts
│       │   └── types.ts
│       ├── lib/
│       │   └── parseOrderFilters.ts
│       └── index.ts
│
├── entities/
│   └── order/
│       ├── ui/
│       │   ├── OrderCard.tsx
│       │   └── OrderCard.skeleton.tsx
│       ├── api/
│       │   ├── ordersApi.ts
│       │   └── ordersQueries.ts
│       ├── model/
│       │   └── types.ts
│       └── index.ts
│
└── shared/
    ├── ui/
    │   ├── form/
    │   │   ├── FormField.tsx
    │   │   └── index.ts
    │   ├── ErrorBoundary.tsx
    │   └── SectionError.tsx
    ├── lib/
    │   ├── mapServerErrors.ts
    │   └── mapServerErrors.test.ts
    └── config/
        ├── flags.ts
        ├── featuresApi.ts
        └── featureQueries.ts
```

## The Core Rule: Imports Flow Downward

Code can only import from layers below it in the hierarchy:

```
app/ → pages/ → widgets/ → features/ → entities/ → shared/
```

A feature can import from entities and shared. An entity can import from shared only. Within a layer, slices never import from each other — if two slices need the same code, it moves to a lower layer.

See [Import Rules](./import-rules.md) for the full detail.

## Further Reading

- [App](./app.md) — routing, providers, global config
- [Pages](./pages.md) — route-level composition, loaders, Suspense
- [Widgets](./widgets.md) — self-contained blocks for use on pages
- [Features](./features.md) — product functionality, forms, mutations, wizards
- [Entities](./entities.md) — business domain objects
- [Shared](./shared.md) — project-agnostic code
- [Segments](./segments.md) — ui/, api/, model/, lib/, config/ reference
- [Import Rules](./import-rules.md) — downward-only imports, slice isolation, public API
- [Naming Conventions](./naming-conventions.md) — file, component, and hook naming
```

- [ ] **Step 2: Verify site builds**

```bash
pnpm build
```

Expected: build completes with no errors. Broken links to deleted files are expected to be fixed by later tasks — if rspress reports missing pages as build errors, stub empty files temporarily.

- [ ] **Step 3: Commit**

```bash
git add docs/architecture/index.md
git commit -m "docs: rewrite architecture overview for FSD"
```

---

## Task 3: Write `docs/architecture/app.md`

**Files:**
- Create: `docs/architecture/app.md`

- [ ] **Step 1: Create the file with the following content**

```markdown
# App Layer

The `app/` layer is the entry point and composition root of the application. It is the only layer with no slices — everything here is singular and global.

## What Goes in `app/`

```
src/app/
├── App.tsx          # Root component — mounts providers and router
├── AppShell.tsx     # Layout shell — navigation, sidebar, Outlet
├── queryClient.ts   # React Query singleton
└── router.tsx       # Root router — composes routes from all page slices
```

## `App.tsx`

Sets up global providers and the router. Nothing else.

```tsx
// app/App.tsx
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { RouterProvider } from 'react-router-dom';
import { queryClient } from './queryClient';
import { router } from './router';

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} fallbackElement={<AppLoadingSpinner />} />
      <ReactQueryDevtools />
    </QueryClientProvider>
  );
}
```

## `queryClient.ts`

One `QueryClient` instance shared across the entire application — both the React tree and route loaders (which run outside the React tree).

```ts
// app/queryClient.ts
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: 1,
    },
  },
});
```

Loaders import this singleton directly to prefetch into the cache before components mount. See [Data Fetching](../data-fetching/index.md) for detail.

## `router.tsx`

Imports route definitions from each page slice via their `index.ts` and composes them under the root layout. The root loader blocks once at startup to fetch feature flags before any page renders.

```tsx
// app/router.tsx
import { createBrowserRouter } from 'react-router-dom';
import { queryClient } from './queryClient';
import { featureQueries } from '@/shared/config/featureQueries';
import { AppShell } from './AppShell';
import { homeRoutes } from '@/pages/home';
import { orderRoutes } from '@/pages/orders';
import { authRoutes } from '@/pages/auth';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    loader: async () => {
      await queryClient.ensureQueryData(featureQueries.all());
      return null;
    },
    children: [
      homeRoutes,
      orderRoutes,
      authRoutes,
    ],
  },
]);
```

## `AppShell.tsx`

The persistent layout wrapper — navigation, sidebar, and the `<Outlet />` where page content renders.

```tsx
// app/AppShell.tsx
import { Outlet } from 'react-router-dom';
import { Nav } from '@/shared/ui/Nav';

export function AppShell() {
  return (
    <div className="app-shell">
      <Nav />
      <main>
        <Outlet />
      </main>
    </div>
  );
}
```

## What Does Not Go in `app/`

- Page components → [`pages/` layer](./pages.md)
- Feature logic → [`features/` layer](./features.md)
- Shared utilities → [`shared/` layer](./shared.md)

The `app/` layer is wiring only. If you find yourself adding business logic or page content here, it belongs elsewhere.
```

- [ ] **Step 2: Commit**

```bash
git add docs/architecture/app.md
git commit -m "docs: add FSD app layer page"
```

---

## Task 4: Write `docs/architecture/pages.md`

**Files:**
- Create: `docs/architecture/pages.md`

- [ ] **Step 1: Create the file with the following content**

```markdown
# Pages Layer

The `pages/` layer contains route-level page components. A page's job is composition: it arranges widgets and feature components into a full page, places Suspense and ErrorBoundary boundaries, and runs a route loader to prefetch data. Pages contain no business logic.

## Slice Structure

```
pages/orders/
├── ui/
│   ├── OrderListPage.tsx      # page component
│   ├── OrderDetailPage.tsx
│   └── CreateOrderPage.tsx
├── api/
│   ├── orderListLoader.ts     # route loaders — one per route that prefetches data
│   └── orderDetailLoader.ts
├── routes.tsx                 # route definitions consumed by app/router.tsx
└── index.ts                   # public API — exports routes
```

## The `ui/` Segment

Page components compose feature and entity components into a full layout. They own all Suspense and ErrorBoundary placement so each section loads independently.

```tsx
// pages/orders/ui/OrderDetailPage.tsx
import { Suspense } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorBoundary } from 'react-error-boundary';
import { OrderHeader } from '@/features/orders/ui/OrderHeader';
import { OrderHeaderSkeleton } from '@/features/orders/ui/OrderHeader.skeleton';
import { OrderItems } from '@/features/orders/ui/OrderItems';
import { OrderItemsSkeleton } from '@/features/orders/ui/OrderItems.skeleton';
import { SectionError } from '@/shared/ui/SectionError';

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();

  return (
    <div>
      <ErrorBoundary fallback={<SectionError message="Could not load order details." />}>
        <Suspense fallback={<OrderHeaderSkeleton />}>
          <OrderHeader orderId={orderId!} />
        </Suspense>
      </ErrorBoundary>

      <ErrorBoundary fallback={<SectionError message="Could not load order items." />}>
        <Suspense fallback={<OrderItemsSkeleton />}>
          <OrderItems orderId={orderId!} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
```

## The `api/` Segment

Route loaders live in `api/`. They warm the React Query cache during navigation without blocking it.

```ts
// pages/orders/api/orderDetailLoader.ts
import type { LoaderFunctionArgs } from 'react-router-dom';
import { queryClient } from '@/app/queryClient';
import { orderQueries } from '@/entities/order/api/ordersQueries';

export function orderDetailLoader({ params }: LoaderFunctionArgs) {
  queryClient.prefetchQuery(orderQueries.detail(params.orderId!));
  return null;
}
```

Never `await` in a loader — navigation should not block. See [Routing](../routing/index.md) for the full loader pattern.

## `routes.tsx`

Defines the routes for this page group. Consumed by `app/router.tsx`.

```tsx
// pages/orders/routes.tsx
import { orderDetailLoader } from './api/orderDetailLoader';
import { OrderListPage } from './ui/OrderListPage';
import { OrderDetailPage } from './ui/OrderDetailPage';
import { CreateOrderPage } from './ui/CreateOrderPage';

export const orderRoutes = {
  path: 'orders',
  children: [
    {
      index: true,
      element: <OrderListPage />,
    },
    {
      path: ':orderId',
      loader: orderDetailLoader,
      element: <OrderDetailPage />,
    },
    {
      path: 'create',
      element: <CreateOrderPage />,
    },
  ],
};
```

## `index.ts` — Public API

```ts
// pages/orders/index.ts
export { orderRoutes } from './routes';
```

Pages expose their route config. `app/router.tsx` imports from here.

## Pages That Compose Multiple Widgets

A page that shows content from many sources — a homepage or dashboard — is just a page. It imports self-contained widgets from the `widgets/` layer and arranges them. No special concept is needed.

```tsx
// pages/home/ui/HomePage.tsx
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { ActionItemsWidget, ActionItemsWidgetSkeleton } from '@/widgets/action-items';
import { RevenueGraphWidget, RevenueGraphWidgetSkeleton } from '@/widgets/revenue-graph';
import { SectionError } from '@/shared/ui/SectionError';

export function HomePage() {
  return (
    <div className="home-grid">
      <ErrorBoundary fallback={<SectionError message="Could not load action items." />}>
        <Suspense fallback={<ActionItemsWidgetSkeleton />}>
          <ActionItemsWidget />
        </Suspense>
      </ErrorBoundary>

      <ErrorBoundary fallback={<SectionError message="Could not load revenue data." />}>
        <Suspense fallback={<RevenueGraphWidgetSkeleton />}>
          <RevenueGraphWidget />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
```

Each widget fails independently. A broken widget does not prevent others from rendering.

## What Pages Do Not Do

- Fetch their own data — pages orchestrate, feature and entity components fetch
- Contain business logic — that belongs in `features/`
- Import from other page slices — pages are isolated from each other
```

- [ ] **Step 2: Commit**

```bash
git add docs/architecture/pages.md
git commit -m "docs: add FSD pages layer page"
```

---

## Task 5: Write `docs/architecture/widgets.md`

**Files:**
- Create: `docs/architecture/widgets.md`

- [ ] **Step 1: Create the file with the following content**

```markdown
# Widgets Layer

The `widgets/` layer contains self-contained UI blocks that combine features and entities to deliver a complete section of the UI. Widgets are designed to be dropped into pages without the page needing to know about their data dependencies.

## What a Widget Is

A widget:
- Owns its own data fetching via `useSuspenseQuery`
- Has a paired skeleton component in `ui/`
- Accepts minimal props — usually none, or a small config value
- Imports from `features/`, `entities/`, and `shared/` — never from `pages/`

## Slice Structure

```
widgets/action-items/
├── ui/
│   ├── ActionItemsWidget.tsx
│   └── ActionItemsWidget.skeleton.tsx
└── index.ts
```

## The `ui/` Segment

The widget component fetches its own data. It renders immediately when data is available and is wrapped in `Suspense` + `ErrorBoundary` by whichever page uses it.

```tsx
// widgets/action-items/ui/ActionItemsWidget.tsx
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { actionItemQueries } from '@/entities/action-item/api/actionItemQueries';
import { ActionItemCard } from '@/entities/action-item/ui/ActionItemCard';

export function ActionItemsWidget() {
  const { data: actionItems } = useSuspenseQuery(actionItemQueries.list());
  const pending = actionItems.filter(i => i.status === 'pending').slice(0, 5);

  return (
    <section className="widget">
      <header className="widget-header">
        <h2>Action Items</h2>
        <Link to="/action-items">View all</Link>
      </header>
      {pending.length === 0 ? (
        <p>You're all caught up.</p>
      ) : (
        pending.map(item => <ActionItemCard key={item.id} item={item} />)
      )}
    </section>
  );
}
```

## Skeleton Components

Every widget has a paired skeleton. The skeleton mirrors the widget's layout using placeholder elements and is used as the `Suspense` fallback by the page.

```tsx
// widgets/action-items/ui/ActionItemsWidget.skeleton.tsx
export function ActionItemsWidgetSkeleton() {
  return (
    <section className="widget">
      <header className="widget-header">
        <div className="skeleton h-6 w-32 rounded" />
        <div className="skeleton h-4 w-16 rounded" />
      </header>
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="skeleton h-16 w-full rounded mb-2" />
      ))}
    </section>
  );
}
```

Skeleton files use the naming convention `<Name>.skeleton.tsx` and sit next to the component they replace.

## `index.ts` — Public API

```ts
// widgets/action-items/index.ts
export { ActionItemsWidget } from './ui/ActionItemsWidget';
export { ActionItemsWidgetSkeleton } from './ui/ActionItemsWidget.skeleton';
```

## Using a Widget in a Page

```tsx
// pages/home/ui/HomePage.tsx
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { ActionItemsWidget, ActionItemsWidgetSkeleton } from '@/widgets/action-items';
import { SectionError } from '@/shared/ui/SectionError';

export function HomePage() {
  return (
    <ErrorBoundary fallback={<SectionError message="Could not load action items." />}>
      <Suspense fallback={<ActionItemsWidgetSkeleton />}>
        <ActionItemsWidget />
      </Suspense>
    </ErrorBoundary>
  );
}
```

## Prefetching Widget Data

To prefetch widget data during navigation, export the query options from the widget's `index.ts` so the page loader can use them without importing entity internals:

```ts
// widgets/action-items/index.ts
export { ActionItemsWidget } from './ui/ActionItemsWidget';
export { ActionItemsWidgetSkeleton } from './ui/ActionItemsWidget.skeleton';
export { actionItemQueries } from '@/entities/action-item/api/actionItemQueries';
```

```ts
// pages/home/api/homePageLoader.ts
import { queryClient } from '@/app/queryClient';
import { actionItemQueries } from '@/widgets/action-items';

export function homePageLoader() {
  queryClient.prefetchQuery(actionItemQueries.list());
  return null;
}
```

## When to Create a Widget

Create a widget when:
- A UI section is self-contained with its own data fetching
- The same section is used on more than one page
- A page section is complex enough to deserve its own isolation boundary

If a component is only ever used inside a single feature and does not fetch data independently, it belongs in that feature's `ui/` segment — not the widgets layer.
```

- [ ] **Step 2: Commit**

```bash
git add docs/architecture/widgets.md
git commit -m "docs: add FSD widgets layer page"
```

---

## Task 6: Write `docs/architecture/features.md`

**Files:**
- Create: `docs/architecture/features.md`

- [ ] **Step 1: Create the file with the following content**

```markdown
# Features Layer

The `features/` layer contains product functionality that delivers business value. A feature is a reusable piece of behaviour: a form that creates something, a mutation that changes something, a flow that achieves a user goal. Features are imported by widgets and pages.

## What a Feature Is

A feature:
- Delivers a distinct piece of business value to the user
- Has no routes or pages of its own — those belong in `pages/`
- Imports from `entities/` and `shared/` only — never from `pages/` or `widgets/`

## Slice Structure

```
features/orders/
├── ui/
│   ├── CreateOrderForm/
│   │   ├── CreateOrderForm.tsx
│   │   ├── CreateOrderForm.schema.ts
│   │   └── index.ts
│   ├── OrderActions.tsx
│   └── OrderHeader.tsx
├── api/
│   ├── ordersApi.ts           # raw fetch functions specific to this feature
│   └── ordersQueries.ts       # query options for feature-specific data
├── model/
│   ├── useCreateOrder.ts      # mutation hook
│   ├── useUpdateOrder.ts
│   └── types.ts               # types owned by this feature
├── lib/
│   ├── parseOrderFilters.ts
│   └── parseOrderFilters.test.ts
└── index.ts
```

:::tip Entity data vs feature data
If the API functions and query options are for the core domain entity (the `Order` object itself), they belong in `entities/order/api/`. If they are for feature-specific derived data or actions, they belong in `features/orders/api/`. When in doubt, put data that multiple features share in the entity layer.
:::

## Segment Contents

### `ui/`

React components for this feature. Components receive data as props or call `useSuspenseQuery` for their own scoped data. They do not contain mutation logic — that is in `model/`.

```tsx
// features/orders/ui/CreateOrderForm/CreateOrderForm.tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/shared/ui/form/FormField';
import { createOrderSchema, type CreateOrderFormData } from './CreateOrderForm.schema';
import { useCreateOrder } from '../../model/useCreateOrder';

export function CreateOrderForm() {
  const { mutate: createOrder, isPending } = useCreateOrder();
  const form = useForm<CreateOrderFormData>({
    resolver: zodResolver(createOrderSchema),
  });

  return (
    <form onSubmit={form.handleSubmit(data => createOrder(data))}>
      <FormField name="reference" label="Order reference" control={form.control} />
      <button type="submit" disabled={isPending}>
        {isPending ? 'Creating...' : 'Create order'}
      </button>
    </form>
  );
}
```

Zod schemas co-locate with the form component they belong to:

```ts
// features/orders/ui/CreateOrderForm/CreateOrderForm.schema.ts
import { z } from 'zod';

export const createOrderSchema = z.object({
  reference: z.string().min(1, 'Reference is required'),
  customerId: z.string().min(1, 'Customer is required'),
});

export type CreateOrderFormData = z.infer<typeof createOrderSchema>;
```

### `api/`

Raw fetch functions and React Query option objects that are specific to this feature (as opposed to the core entity, which lives in `entities/`).

```ts
// features/orders/api/ordersApi.ts
import type { CreateOrderPayload, Order } from '../model/types';

export async function createOrder(payload: CreateOrderPayload): Promise<Order> {
  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create order');
  return res.json();
}
```

### `model/`

Mutation hooks, wizard state and context, business logic, and types. This is everything that does not belong in `ui/` or `api/`.

```ts
// features/orders/model/useCreateOrder.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createOrder } from '../api/ordersApi';
import { orderKeys } from '@/entities/order/api/ordersQueries';

export function useCreateOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
  });
}
```

Types for the feature live in `model/types.ts`:

```ts
// features/orders/model/types.ts
export type CreateOrderPayload = {
  reference: string;
  customerId: string;
};
```

Wizard context and hook also live in `model/`:

```tsx
// features/orders/model/OrderWizardContext.tsx
import { createContext, useContext, useState } from 'react';

type WizardData = {
  orderDetails?: { reference: string; customerId: string };
  shipping?: { address: string };
};

const OrderWizardContext = createContext<{
  data: WizardData;
  save: (step: Partial<WizardData>) => void;
  reset: () => void;
} | null>(null);

export function OrderWizardProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<WizardData>({});
  const save = (step: Partial<WizardData>) => setData(prev => ({ ...prev, ...step }));
  const reset = () => setData({});
  return (
    <OrderWizardContext.Provider value={{ data, save, reset }}>
      {children}
    </OrderWizardContext.Provider>
  );
}

export function useOrderWizard() {
  const ctx = useContext(OrderWizardContext);
  if (!ctx) throw new Error('useOrderWizard must be used within OrderWizardProvider');
  return ctx;
}
```

### `lib/`

Pure utility functions used within this feature.

```ts
// features/orders/lib/parseOrderFilters.ts
import type { OrderFilters } from '../model/types';

export function parseOrderFilters(params: URLSearchParams): OrderFilters {
  return {
    status: params.get('status') ?? undefined,
    search: params.get('search') ?? undefined,
  };
}
```

## `index.ts` — Public API

Export only what pages and widgets need:

```ts
// features/orders/index.ts
export { CreateOrderForm } from './ui/CreateOrderForm';
export { OrderHeader } from './ui/OrderHeader';
export { OrderActions } from './ui/OrderActions';
export { useCreateOrder } from './model/useCreateOrder';
export type { CreateOrderPayload } from './model/types';
```

## When to Create a Feature Slice

Create a feature slice when:
- It represents a distinct user capability (create, edit, filter, export)
- It could be understood and worked on independently
- It is reused across more than one page, or is complex enough to warrant isolation

Do not put page components in a feature slice — those belong in `pages/`. Do not put entity data (query keys, types for the core domain object) in a feature slice — those belong in `entities/`.
```

- [ ] **Step 2: Commit**

```bash
git add docs/architecture/features.md
git commit -m "docs: add FSD features layer page"
```

---

## Task 7: Write `docs/architecture/entities.md`

**Files:**
- Create: `docs/architecture/entities.md`

- [ ] **Step 1: Create the file with the following content**

```markdown
# Entities Layer

The `entities/` layer contains business domain objects — the core concepts the application is built around (Order, User, Product, ActionItem). An entity slice owns the data structure, API calls, query options, and display components for one domain concept.

## What an Entity Is

An entity:
- Represents a real business domain concept
- Is used by multiple features, widgets, or pages
- Owns its own query keys and API functions so they are never duplicated
- Imports from `shared/` only

## Why Entities Matter

Without an entities layer, when multiple features need the same domain data they either duplicate it or use a custom shared layer (like a `_core/` folder). Duplication leads to cache inconsistency — if `features/action-items/` and `features/one-off-payment/` define different query keys for the same data, invalidating one does not update the other.

Entity slices solve this: every feature that needs `ActionItem` data imports from `entities/action-item/`. There is one set of query keys, one set of fetch functions. Cache invalidation is always consistent.

## Slice Structure

```
entities/order/
├── ui/
│   ├── OrderCard.tsx          # display component for an Order
│   └── OrderCard.skeleton.tsx
├── api/
│   ├── ordersApi.ts           # raw fetch functions
│   └── ordersQueries.ts       # query key factory + query option objects
├── model/
│   └── types.ts               # Order, OrderStatus, etc.
└── index.ts
```

## The `api/` Segment

Query keys and fetch functions for this entity. All features that need this data import from here.

```ts
// entities/order/api/ordersApi.ts
import type { Order } from '../model/types';

export async function fetchOrders(filters: OrderFilters): Promise<Order[]> {
  const params = new URLSearchParams(filters as Record<string, string>);
  const res = await fetch(`/api/orders?${params}`);
  if (!res.ok) throw new Error('Failed to fetch orders');
  return res.json();
}

export async function fetchOrder(id: string): Promise<Order> {
  const res = await fetch(`/api/orders/${id}`);
  if (!res.ok) throw new Error('Failed to fetch order');
  return res.json();
}
```

```ts
// entities/order/api/ordersQueries.ts
import { fetchOrder, fetchOrders } from './ordersApi';
import type { OrderFilters } from '../model/types';

export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (filters: OrderFilters) => [...orderKeys.lists(), filters] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
};

export const orderQueries = {
  list: (filters: OrderFilters) => ({
    queryKey: orderKeys.list(filters),
    queryFn: () => fetchOrders(filters),
    staleTime: 30_000,
  }),
  detail: (id: string) => ({
    queryKey: orderKeys.detail(id),
    queryFn: () => fetchOrder(id),
    staleTime: 60_000,
  }),
};
```

## The `model/` Segment

Types for the entity. These are the canonical type definitions — features import from here rather than defining their own.

```ts
// entities/order/model/types.ts
export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'cancelled';

export type Order = {
  id: string;
  reference: string;
  status: OrderStatus;
  customerId: string;
  createdAt: string;
};

export type OrderFilters = {
  status?: OrderStatus;
  search?: string;
};
```

## The `ui/` Segment

Display components for rendering instances of this entity. These are presentational — they receive entity data as props and do not fetch.

```tsx
// entities/order/ui/OrderCard.tsx
import type { Order } from '../model/types';

export function OrderCard({ order }: { order: Order }) {
  return (
    <div className="order-card">
      <span className="order-reference">{order.reference}</span>
      <span className="order-status">{order.status}</span>
    </div>
  );
}
```

```tsx
// entities/order/ui/OrderCard.skeleton.tsx
export function OrderCardSkeleton() {
  return (
    <div className="order-card">
      <div className="skeleton h-4 w-24 rounded" />
      <div className="skeleton h-4 w-16 rounded" />
    </div>
  );
}
```

## `index.ts` — Public API

```ts
// entities/order/index.ts
export { OrderCard } from './ui/OrderCard';
export { OrderCardSkeleton } from './ui/OrderCard.skeleton';
export { orderKeys, orderQueries } from './api/ordersQueries';
export type { Order, OrderStatus, OrderFilters } from './model/types';
```

## Cache Invalidation Across Features

Because all features use the same entity query keys, a mutation in one feature correctly updates the cache seen by all other features.

```ts
// features/orders/model/useCreateOrder.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createOrder } from '../api/ordersApi';
import { orderKeys } from '@/entities/order/api/ordersQueries';

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createOrder,
    onSuccess: () => {
      // Uses entity keys — invalidates for ALL features using order lists
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
  });
}
```

## Is It an Entity?

| Question | If yes |
|---|---|
| Is this a core business domain concept? | It's an entity |
| Do 2+ features need the same data? | It belongs in the entity's `api/` |
| Is it used only within one feature? | Keep it in that feature |
| Is it a generic utility with no domain meaning? | It belongs in `shared/` |
```

- [ ] **Step 2: Commit**

```bash
git add docs/architecture/entities.md
git commit -m "docs: add FSD entities layer page"
```

---

## Task 8: Write `docs/architecture/shared.md`

**Files:**
- Create: `docs/architecture/shared.md`

- [ ] **Step 1: Create the file with the following content**

```markdown
# Shared Layer

The `shared/` layer contains project-agnostic code — utilities, UI primitives, and configuration that any layer can use. Unlike other layers, `shared/` has no slices. Its segments sit directly at the top level.

## Structure

```
shared/
├── ui/          # Design system wrappers, generic UI components
├── api/         # Base fetch client, shared API utilities
├── lib/         # Pure utility functions
└── config/      # Feature flags, constants
```

## `ui/`

Design system wrappers and generic UI components used across the application. Components here have no knowledge of any business domain.

```
shared/ui/
├── form/
│   ├── FormField.tsx      # RHF-connected input wrapper
│   ├── FormSelect.tsx
│   └── index.ts
├── ErrorBoundary.tsx
└── SectionError.tsx
```

## `api/`

The base HTTP client and any shared API utilities. Individual entity and feature slices import from here for low-level fetch behaviour.

```ts
// shared/api/client.ts
export async function apiGet<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} failed: ${res.status}`);
  return res.json();
}
```

## `lib/`

Pure utility functions — formatting, parsing, mapping. These have no React dependency and no business domain knowledge.

```
shared/lib/
├── mapServerErrors.ts
├── mapServerErrors.test.ts
├── formatCurrency.ts
└── formatDate.ts
```

## `config/`

Feature flags and application-wide constants. All feature flag code lives here.

```
shared/config/
├── flags.ts              # registry of all flags and their data shapes
├── featuresApi.ts        # fetch function
├── featureQueries.ts     # query keys + query options
└── useFeatureFlag.ts     # typed hook for reading flags in components
```

```ts
// shared/config/flags.ts
export type FeatureFlagRegistry = {
  'orders.bulk-export':        { maxRows: number; formats: ('csv' | 'xlsx')[] };
  'orders.enhanced-timeline':  Record<string, never>;
  'checkout.new-flow':         { variant: 'a' | 'b' };
  'auth.sso':                  { provider: string; loginUrl: string };
};

export type FeatureFlagName = keyof FeatureFlagRegistry;
```

See [Feature Flags](../feature-flags/index.md) for the full pattern.

## The Decision: `shared/` vs `entities/`

Code goes in `shared/` when it is **project-agnostic** — it could exist in any application, has no specific business domain knowledge, and is not tied to a specific entity.

Code goes in `entities/` when it is **domain-specific** — it represents a business concept, its types and API are specific to this application.

| Code | Where |
|---|---|
| `ErrorBoundary`, `FormField`, `formatCurrency` | `shared/` |
| `mapServerErrors` (generic utility) | `shared/lib/` |
| Feature flag system | `shared/config/` |
| `Order` types, `orderQueries` | `entities/order/` |
| `ActionItemCard`, `actionItemQueries` | `entities/action-item/` |

**Duplication is acceptable.** If two features have similar but not identical behaviour, it is often better to duplicate and keep both simple than to abstract prematurely into `shared/` and create coupling.

## Rule: Conservative About `shared/`

Ask these questions before adding to `shared/`:

- Is this genuinely used by 2+ unrelated slices? (If only one, keep it there)
- Does it have zero business domain knowledge? (If it imports a domain type, it belongs in that domain)
- Could it theoretically be published as a standalone package? (Good signal for `shared/`)
```

- [ ] **Step 2: Commit**

```bash
git add docs/architecture/shared.md
git commit -m "docs: add FSD shared layer page"
```

---

## Task 9: Write `docs/architecture/segments.md`

**Files:**
- Create: `docs/architecture/segments.md`

- [ ] **Step 1: Create the file with the following content**

```markdown
# Segments

Segments are the technical groupings within a slice. FSD defines five canonical segments. Using standard names means any developer familiar with FSD can navigate any slice without learning custom conventions.

## The Five Segments

| Segment | Contains |
|---|---|
| `ui/` | React components, skeletons, JSX — no data fetching or business logic |
| `api/` | Fetch functions, query key factories, query option objects, route loaders |
| `model/` | Mutation hooks, form schemas, wizard state and context, `useReducer`, business logic, types |
| `lib/` | Pure utility functions — formatting, parsing, mapping |
| `config/` | Feature flag definitions, constants |

Not every slice needs all five. Use only what the slice needs.

## `ui/`

Presentational and data-fetching React components. A component in `ui/` either:
- Receives data as props and renders it (presentational), or
- Calls `useSuspenseQuery` to fetch its own scoped data

`ui/` components never call mutations directly — that logic is in `model/`.

Skeleton components live in `ui/` alongside the component they replace:

```
features/orders/ui/
├── OrderHeader.tsx
├── OrderHeader.skeleton.tsx    ← always paired
├── OrderActions.tsx
└── CreateOrderForm/
    ├── CreateOrderForm.tsx
    ├── CreateOrderForm.schema.ts
    └── index.ts
```

## `api/`

All data fetching infrastructure: raw fetch functions, React Query key factories, and query option objects. No React, no hooks.

```ts
// entities/order/api/ordersQueries.ts
export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (filters: OrderFilters) => [...orderKeys.lists(), filters] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
};
```

Route loaders also belong in `api/` when they live within a page slice.

## `model/`

Business logic and state. This is the segment where:

- **Mutation hooks** live — they call API functions and update the cache
- **Types** live — the TypeScript types for this slice's domain objects
- **Wizard context and hooks** live — accumulated form state across routes
- **UI state logic** lives — `useReducer` extracting complex state transitions
- **Business rules** live — functions that derive or validate domain state

```ts
// features/orders/model/useCreateOrder.ts
export function useCreateOrder() { ... }

// features/orders/model/types.ts
export type CreateOrderPayload = { ... }

// features/orders/model/OrderWizardContext.tsx
export function OrderWizardProvider() { ... }
export function useOrderWizard() { ... }
```

## `lib/`

Pure utility functions — they take inputs and return outputs with no side effects, no React, no API calls.

```ts
// features/orders/lib/parseOrderFilters.ts
export function parseOrderFilters(params: URLSearchParams): OrderFilters { ... }

// shared/lib/mapServerErrors.ts
export function mapServerErrors(...) { ... }
```

Test files are co-located: `parseOrderFilters.test.ts` sits next to `parseOrderFilters.ts`.

## `config/`

Feature flag definitions and module-level constants.

```ts
// features/orders/config/featureFlags.ts
export const ORDER_FLAGS = {
  BULK_EXPORT: 'orders.bulk-export',
  ENHANCED_TIMELINE: 'orders.enhanced-timeline',
} as const;
```

## Slice Root Files

Two files live at the slice root, outside any segment:

**`index.ts`** — the public API. The only file any other slice or layer imports from. Internal segments are private.

```ts
// features/orders/index.ts
export { CreateOrderForm } from './ui/CreateOrderForm';
export { useCreateOrder } from './model/useCreateOrder';
export type { CreateOrderPayload } from './model/types';
```

**`routes.tsx`** — route definitions for this page slice. Only page-layer slices have this file. It is consumed by `app/router.tsx`.

## Which Layers Use Which Segments

| Layer | Typical segments |
|---|---|
| `pages/` | `ui/`, `api/` (loaders), `routes.tsx`, `index.ts` |
| `widgets/` | `ui/`, `index.ts` |
| `features/` | `ui/`, `api/`, `model/`, `lib/`, `config/`, `index.ts` |
| `entities/` | `ui/`, `api/`, `model/`, `index.ts` |
| `shared/` | `ui/`, `api/`, `lib/`, `config/` (no slices — segments at top level) |
```

- [ ] **Step 2: Commit**

```bash
git add docs/architecture/segments.md
git commit -m "docs: add FSD segments reference page"
```

---

## Task 10: Write `docs/architecture/import-rules.md`

**Files:**
- Create: `docs/architecture/import-rules.md`

- [ ] **Step 1: Create the file with the following content**

```markdown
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
```

- [ ] **Step 2: Commit**

```bash
git add docs/architecture/import-rules.md
git commit -m "docs: add FSD import rules page"
```

---

## Task 11: Rewrite `docs/architecture/naming-conventions.md`

**Files:**
- Modify: `docs/architecture/naming-conventions.md`

- [ ] **Step 1: Replace the entire file with the following content**

```markdown
# Naming Conventions

Consistent naming makes the codebase predictable. When you know the conventions, you can find any file and understand any export before opening it.

## Files

| What | Convention | Example |
|---|---|---|
| React component | PascalCase | `OrderCard.tsx` |
| Skeleton component | PascalCase + `.skeleton` | `OrderCard.skeleton.tsx` |
| Mutation hook | camelCase with `use` prefix | `useCreateOrder.ts` |
| API functions | camelCase | `ordersApi.ts` |
| Query options | camelCase | `ordersQueries.ts` |
| Types file | camelCase | `types.ts` |
| Schema file | PascalCase + `.schema` | `CreateOrderForm.schema.ts` |
| Route definitions | camelCase | `routes.tsx` |
| Context | PascalCase + `Context` | `OrderWizardContext.tsx` |
| Utility | camelCase | `mapServerErrors.ts` |

## Components

Use **PascalCase** for all React components and their files.

```tsx
// Good
export function OrderCard() { ... }
export function CreateOrderForm() { ... }

// Bad — lowercase component names
export function orderCard() { ... }
```

Name components after what they **are**, not what they do or where they are used.

```tsx
// Good — describes what it is
export function OrderStatusBadge() { ... }

// Bad — describes where it is used
export function OrderCardStatusSection() { ... }
```

## Skeleton Components

Skeleton file names mirror the component they replace, with `.skeleton` added before the extension. This keeps skeletons co-located and easy to find.

```
ui/
├── OrderCard.tsx
└── OrderCard.skeleton.tsx    ✓

ui/
├── OrderCard.tsx
└── OrderCardSkeleton.tsx     ✗ — doesn't sort together
```

## Hooks

All hooks start with `use`. The name describes what the hook **does** or **returns**. Mutation hooks live in `model/`.

```ts
// Mutation hooks — describe the action
useCreateOrder()
useUpdateOrder()
useDeleteOrder()

// Wizard / form hooks — describe what they manage
useOrderWizard()

// Cross-cutting hooks in shared/config/
useFeatureFlag(name)
```

## Query Keys

Query key factories use a structured hierarchy. Name them after the **resource**, not the endpoint.

```ts
export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (filters: OrderFilters) => [...orderKeys.lists(), filters] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
};
```

The pattern is always: `all → scope → specifics`. This lets you invalidate at any level.

## Feature Flag Names

Feature flags are namespaced by slice using dot notation. This makes ownership clear without opening any files.

```ts
'orders.bulk-export'
'orders.enhanced-timeline'
'checkout.new-flow'
'auth.sso'
```

Always use kebab-case after the namespace. Never use underscores or camelCase for flag names.

Flag definitions live in `shared/config/flags.ts`. See [Feature Flags](../feature-flags/index.md).

## Types

Types live in `model/types.ts` within their slice. Export them from `index.ts` only if other slices need them.

Name types as nouns describing what they represent:

```ts
// Good
type Order = { ... }
type OrderStatus = 'pending' | 'processing' | 'shipped'
type CreateOrderPayload = { ... }

// Bad — redundant "Type" suffix, vague names
type OrderType = { ... }
type OrderData = { ... }
```

Use `type` over `interface` for consistency unless you need declaration merging.

## Pages

Page components are named `<Subject>Page`:

```
ui/
├── OrderListPage.tsx
├── OrderDetailPage.tsx
├── CreateOrderPage.tsx
└── EditOrderPage.tsx
```

Pages are not reused — they exist only as the top-level component for a route.

## Constants

Use `SCREAMING_SNAKE_CASE` for module-level constants:

```ts
const SESSION_KEY = 'order-create-wizard';
const MAX_ITEMS_PER_ORDER = 50;
```

Use regular `camelCase` for grouped constants that might change:

```ts
const orderStatusLabels = {
  pending: 'Pending',
  processing: 'Processing',
  shipped: 'Shipped',
} as const;
```
```

- [ ] **Step 2: Commit**

```bash
git add docs/architecture/naming-conventions.md
git commit -m "docs: rewrite naming conventions for FSD segment names"
```

---

## Task 12: Terminology pass — `docs/index.md` and `docs/quick-reference.md`

**Files:**
- Modify: `docs/index.md`
- Modify: `docs/quick-reference.md`

- [ ] **Step 1: Update `docs/index.md`**

Make these targeted changes:

1. In the "If you are adding a new feature" checklist, change:
   - `"2. Decide what it is: slice, domain group, or aggregation page?"` → `"2. Decide what it is: which layer does it belong to?"`
   - `"3. Identify or create the correct slice / domain group"` → `"3. Identify or create the correct slice in the correct layer"`
   - `"4. Define your query keys and query options (in \`_core/\` if shared across a domain)"` → `"4. Define your query keys and query options in the entity's \`api/\` segment if shared, or the feature's \`api/\` segment if feature-specific"`

2. In the Sections list, update the Architecture sub-items to match the new pages:
   - Remove: `Vertical Slices`, `Domain Groups`, `Aggregation Pages`, `Slice Rules`
   - Add: `App`, `Pages`, `Widgets`, `Features`, `Entities`, `Shared`, `Segments`, `Import Rules`

- [ ] **Step 2: Update `docs/quick-reference.md`**

Apply the following changes throughout the file:

1. `features/<name>/components/` → `features/<name>/ui/`
2. `features/<name>/hooks/` → `features/<name>/model/`
3. `features/<name>/utils/` → `features/<name>/lib/`
4. `features/<name>/pages/` → `pages/<name>/ui/`
5. `features/<name>/routes.tsx` → `pages/<name>/routes.tsx`
6. `shared/features/flags.ts` → `shared/config/flags.ts`
7. `shared/utils/mapServerErrors` → `shared/lib/mapServerErrors`

Replace the "I need to create a new slice" section:

Old:
```markdown
1. Create `features/<name>/` with the standard folder structure
2. Add `api/`, `components/`, `hooks/`, `pages/`, `routes.tsx`, `types.ts`, `index.ts`
3. Export `<name>Routes` from `index.ts`
4. Import and add to the root router in `app/router.tsx`
```

New:
```markdown
1. Decide which layer: `pages/`, `widgets/`, `features/`, or `entities/`
2. Create `<layer>/<name>/` with the segments appropriate for that layer (see [Segments](./architecture/segments.md))
3. For page slices: export routes from `index.ts` and add to `app/router.tsx`
4. For feature slices: export public UI and model items from `index.ts`
```

Replace the "I need to group slices that share a core data entity" section:

Old content → New:
```markdown
## "I need to share a business entity across multiple features"

Use the entities layer:

1. Create `entities/<name>/` with `ui/`, `api/`, `model/`, and `index.ts`
2. Define fetch functions in `entities/<name>/api/<name>Api.ts`
3. Define query keys and query options in `entities/<name>/api/<name>Queries.ts`
4. Define types in `entities/<name>/model/types.ts`
5. Each feature imports from `@/entities/<name>` — never from sibling features
6. Cache invalidation is automatically consistent because all features share the same query keys

See [Entities](./architecture/entities.md).
```

Remove the "Common Mistakes" table row for `_core/`:
- Remove: `"Duplicating query keys across related slices"` → `"Create a domain group with a shared \`_core/\`"`
- Replace with: `"Duplicating query keys across related features"` → `"Move the entity data to \`entities/<name>/api/\`"`

Also remove the row: `"Importing from another slice directly"` → no, keep this one, just update its fix to `"Move the shared code to \`entities/\` or \`shared/\`, or pass as a prop"`

In the quick-reference decision table at the bottom:
- `"Shared data layer for 2+ related slices?"` → `"Shared domain object used by 2+ features?"` → `\`entities/<name>/\``
- Remove: `"Shows content from multiple slices?"` → `"Aggregation page in \`app/pages/\`"`
- Replace with: `"Composes content from multiple widgets?"` → `"Page in \`pages/<name>/\`"`
- `"Sub-feature always used with a parent?"` → Keep but update: `"Sub-feature always used alongside one parent feature?"` → `"Sub-folder inside the parent feature slice"`

- [ ] **Step 3: Commit**

```bash
git add docs/index.md docs/quick-reference.md
git commit -m "docs: update index and quick reference for FSD terminology"
```

---

## Task 13: Terminology pass — `docs/components/index.md`

**Files:**
- Modify: `docs/components/index.md`

- [ ] **Step 1: Apply substitutions throughout the file**

1. Every occurrence of `features/orders/components/` → `features/orders/ui/`
2. Every occurrence of `features/orders/utils/` → `features/orders/lib/`
3. `features/orders/pages/OrderDetailPage.tsx` → `pages/orders/ui/OrderDetailPage.tsx`
4. Any reference to `hooks/` folder → `model/`

Specific changes:

In Step 5 "Where Should Functions Be Defined?":
- Change the summary table row: `"Pure function used by 2+ components"` → `"\`lib/\` in the slice"` (was `"utils/"`)

In the `OrderActions` example context reference to `cancelOrder` and related mutation hooks — these do not need path changes since the example is inline, but if any path comment says `hooks/useCancelOrder` → `model/useCancelOrder`.

- [ ] **Step 2: Commit**

```bash
git add docs/components/index.md
git commit -m "docs: update component design page for FSD segment names"
```

---

## Task 14: Terminology pass — `docs/data-fetching/`

**Files:**
- Modify: `docs/data-fetching/query-patterns.md`
- Modify: `docs/data-fetching/index.md`
- Modify: `docs/data-fetching/loading-and-skeletons.md`
- Modify: `docs/data-fetching/error-handling.md`
- Modify: `docs/data-fetching/dependent-queries.md`
- Modify: `docs/data-fetching/large-object-mutations.mdx`

- [ ] **Step 1: Update `docs/data-fetching/query-patterns.md`**

1. Change the file comment at the top of the Query Key Factories section:
   - `// features/orders/api/ordersQueries.ts` → `// entities/order/api/ordersQueries.ts`
   (Query keys for the entity belong in the entity layer, not the feature layer.)

2. In the Query Option Objects section, change:
   - `// features/orders/api/ordersQueries.ts` → `// entities/order/api/ordersQueries.ts`

3. In the Mutation Hooks section, change the introductory sentence:
   - `"Mutations are defined in \`hooks/\` within the slice."` → `"Mutations are defined in \`model/\` within the feature slice."`

4. Change mutation hook file paths:
   - `// features/orders/hooks/useCreateOrder.ts` → `// features/orders/model/useCreateOrder.ts`
   - `// features/orders/hooks/useUpdateOrder.ts` → `// features/orders/model/useUpdateOrder.ts`

5. Replace the "Putting It All Together" diagram at the bottom:

Old:
```
features/orders/api/
├── ordersApi.ts        # fetchOrders, fetchOrder, createOrder, updateOrder
└── ordersQueries.ts    # orderKeys, orderQueries

features/orders/hooks/
├── useCreateOrder.ts   # useMutation → createOrder → invalidate lists
└── useUpdateOrder.ts   # useMutation → updateOrder → setQueryData + invalidate lists
```

New:
```
entities/order/api/
├── ordersApi.ts        # fetchOrders, fetchOrder — reads only
└── ordersQueries.ts    # orderKeys, orderQueries

features/orders/api/
└── ordersApi.ts        # createOrder, updateOrder — writes specific to this feature

features/orders/model/
├── useCreateOrder.ts   # useMutation → createOrder → invalidate entity lists
└── useUpdateOrder.ts   # useMutation → updateOrder → setQueryData + invalidate lists
```

6. Update the final sentence:
   - `"Components and pages import from \`ordersQueries\` for reads, and from \`hooks/\` for writes."` → `"Components import from the entity's \`api/\` segment (\`entities/order/api/ordersQueries\`) for reads, and from the feature's \`model/\` segment for writes. The raw API functions in either \`api/\` file are never imported by components directly."`

- [ ] **Step 2: Update `docs/data-fetching/index.md`**

No path changes needed — `app/queryClient.ts` and `app/App.tsx` are already correct.

- [ ] **Step 3: Update remaining data-fetching files**

For `loading-and-skeletons.md`, `error-handling.md`, `dependent-queries.md`, `large-object-mutations.mdx`:

Apply standard substitutions:
- Any `features/<name>/components/` → `features/<name>/ui/`
- Any `features/<name>/hooks/` → `features/<name>/model/`
- Any `features/<name>/utils/` → `features/<name>/lib/`
- Any `features/<name>/pages/` → `pages/<name>/ui/`
- Any `shared/utils/` → `shared/lib/`

- [ ] **Step 4: Commit**

```bash
git add docs/data-fetching/
git commit -m "docs: update data-fetching pages for FSD segment names"
```

---

## Task 15: Terminology pass — `docs/forms/`

**Files:**
- Modify: `docs/forms/index.md`
- Modify: `docs/forms/single-page-forms.md`
- Modify: `docs/forms/multi-page-forms.md`
- Modify: `docs/forms/field-arrays.md`
- Modify: `docs/forms/async-validation.md`

- [ ] **Step 1: Update `docs/forms/index.md`**

1. Replace the "Where Forms Live" code block:

Old:
```
features/orders/
├── components/
│   └── CreateOrderForm/
│       ├── CreateOrderForm.tsx
│       ├── CreateOrderForm.schema.ts
│       └── index.ts
└── hooks/
    └── useCreateOrder.ts
```

New:
```
features/orders/
├── ui/
│   └── CreateOrderForm/
│       ├── CreateOrderForm.tsx
│       ├── CreateOrderForm.schema.ts
│       └── index.ts
└── model/
    └── useCreateOrder.ts
```

2. Update the surrounding text: `"mutation hook"` reference to `"lives in \`model/\`"` (was `"hooks/"`).

3. `shared/ui/form/` — already correct, no change needed.

- [ ] **Step 2: Update `docs/forms/single-page-forms.md`**

1. Schema file comment:
   - `// features/orders/components/CreateOrderForm/CreateOrderForm.schema.ts` → `// features/orders/ui/CreateOrderForm/CreateOrderForm.schema.ts`

2. Mutation hook file comment:
   - `// features/orders/hooks/useCreateOrder.ts` → `// features/orders/model/useCreateOrder.ts`
   - Update import inside the hook: `import { orderKeys } from '../api/ordersQueries';` → `import { orderKeys } from '@/entities/order/api/ordersQueries';`

3. Form component comment:
   - `// features/orders/components/CreateOrderForm/CreateOrderForm.tsx` → `// features/orders/ui/CreateOrderForm/CreateOrderForm.tsx`
   - Update import: `import { useCreateOrder } from '../../hooks/useCreateOrder';` → `import { useCreateOrder } from '../../model/useCreateOrder';`

4. `shared/utils/mapServerErrors` → `shared/lib/mapServerErrors` (both in the comment and the import path in the utility source block)

5. Edit form section:
   - `// features/orders/pages/EditOrderPage.tsx` → `// pages/orders/ui/EditOrderPage.tsx`
   - `// features/orders/components/EditOrderForm/EditOrderForm.tsx` → `// features/orders/ui/EditOrderForm/EditOrderForm.tsx`
   - `import { useUpdateOrder } from '../../hooks/useUpdateOrder';` → `import { useUpdateOrder } from '../../model/useUpdateOrder';`
   - Step 2 section header: `"Define the Mutation Hook"` — update body text: `"The mutation hook ... lives in \`model/\`"` (was `"hooks/"`)

- [ ] **Step 3: Update `docs/forms/multi-page-forms.md`, `field-arrays.md`, `async-validation.md`**

Apply standard substitutions:
- `components/` → `ui/`
- `hooks/` → `model/`
- Any `features/<name>/pages/` → `pages/<name>/ui/`
- Any `shared/utils/` → `shared/lib/`

For `multi-page-forms.md` specifically, the wizard context moves from `features/<name>/wizard/` to `features/<name>/model/`. Update any wizard directory references.

- [ ] **Step 4: Commit**

```bash
git add docs/forms/
git commit -m "docs: update forms pages for FSD segment names"
```

---

## Task 16: Terminology pass — `docs/routing/` and `docs/feature-flags/`

**Files:**
- Modify: `docs/routing/index.md`
- Modify: `docs/routing/params.md`
- Modify: `docs/routing/navigation.md`
- Modify: `docs/feature-flags/index.md`

- [ ] **Step 1: Update `docs/routing/index.md`**

This file has the most structural changes — routes move from the features layer to the pages layer:

1. Router setup code block — change imports and route sources:
   - `import { featureQueries } from '@/shared/features/api/featuresQueries';` → `import { featureQueries } from '@/shared/config/featureQueries';`
   - `import { orderRoutes } from '@/features/orders';` → `import { orderRoutes } from '@/pages/orders';`
   - `import { dashboardRoutes } from '@/features/dashboard';` → `import { dashboardRoutes } from '@/pages/dashboard';`
   - `import { authRoutes } from '@/features/auth';` → `import { authRoutes } from '@/pages/auth';`
   - File comment: `// app/router.tsx` stays the same

2. Slice Route Definitions section — update the example file path and import:
   - `// features/orders/routes.tsx` → `// pages/orders/routes.tsx`
   - `import { orderQueries } from './api/ordersQueries';` → `import { orderQueries } from '@/entities/order/api/ordersQueries';`
   - Page imports: `import { OrderListPage } from './pages/OrderListPage';` → `import { OrderListPage } from './ui/OrderListPage';`

3. Feature-flag-aware loader section:
   - `import { featureKeys } from '@/shared/features/api/featuresQueries';` → `import { featureKeys } from '@/shared/config/featureQueries';`

4. Route guards section:
   - Same featureKeys import update as above

5. Summary table:
   - `"Route definitions"` row: `features/<name>/routes.tsx` → `pages/<name>/routes.tsx`

- [ ] **Step 2: Update `docs/routing/params.md` and `docs/routing/navigation.md`**

Apply standard substitutions:
- `features/<name>/pages/` → `pages/<name>/ui/`
- `features/<name>/routes.tsx` → `pages/<name>/routes.tsx`
- Any `@/shared/features/` → `@/shared/config/`

- [ ] **Step 3: Update `docs/feature-flags/index.md`**

This file has the most `shared/features/` references — update all of them:

1. Flag registry file comment and all references:
   - `// shared/features/flags.ts` → `// shared/config/flags.ts`
   - `shared/features/flags.ts` in prose → `shared/config/flags.ts`

2. Fetching Flags section:
   - `// shared/features/api/featuresApi.ts` → `// shared/config/featuresApi.ts`
   - `import type { FeatureFlagName, FeatureFlagRegistry } from '../flags';` → `import type { FeatureFlagName, FeatureFlagRegistry } from './flags';`
   - `// shared/features/api/featuresQueries.ts` → `// shared/config/featureQueries.ts`
   - `import { fetchFeatureFlags } from './featuresApi';` stays the same

3. `useFeatureFlag` hook:
   - `// shared/features/useFeatureFlag.ts` → `// shared/config/useFeatureFlag.ts`
   - `import { featureQueries } from './api/featuresQueries';` → `import { featureQueries } from './featureQueries';`
   - `import type { FeatureFlagName, FeatureFlagRegistry } from './flags';` stays the same

4. All usage pattern examples:
   - `import { useFeatureFlag } from '@/shared/features/useFeatureFlag';` → `import { useFeatureFlag } from '@/shared/config/useFeatureFlag';`
   - `import { featureKeys } from '@/shared/features/api/featuresQueries';` → `import { featureKeys } from '@/shared/config/featureQueries';`

5. Naming convention note: `"<slice>.<feature>"` → `"<layer-slice>.<feature>"` (the dot-notation rule itself is unchanged, just clarify it refers to the slice name within its layer)

6. Summary table at bottom — update all locations:
   - `shared/features/flags.ts` → `shared/config/flags.ts`
   - `shared/features/api/featuresApi.ts` → `shared/config/featuresApi.ts`
   - `shared/features/api/featuresQueries.ts` → `shared/config/featureQueries.ts`
   - `shared/features/useFeatureFlag.ts` → `shared/config/useFeatureFlag.ts`

7. Add a flag checklist step update:
   - `"1. Add the flag name and \`data\` type to \`shared/features/flags.ts\`"` → `"1. Add the flag name and \`data\` type to \`shared/config/flags.ts\`"`

- [ ] **Step 4: Commit**

```bash
git add docs/routing/ docs/feature-flags/
git commit -m "docs: update routing and feature flags pages for FSD layer structure"
```

---

## Task 17: Terminology pass — `docs/testing/`

**Files:**
- Modify: `docs/testing/index.md`
- Modify: `docs/testing/unit-tests.md`
- Modify: `docs/testing/playwright.md`
- Modify: `docs/testing/msw.mdx`

- [ ] **Step 1: Update `docs/testing/index.md`**

1. In the "Where Tests Live" section, update the directory tree:

Old:
```
src/
└── features/orders/
    ├── hooks/
    │   ├── useCreateOrder.ts
    │   └── useCreateOrder.test.ts
    └── utils/
        ├── parseOrderFilters.ts
        └── parseOrderFilters.test.ts
```

New:
```
src/
└── features/orders/
    ├── model/
    │   ├── useCreateOrder.ts
    │   └── useCreateOrder.test.ts     ← co-located unit test
    └── lib/
        ├── parseOrderFilters.ts
        └── parseOrderFilters.test.ts  ← co-located unit test
```

2. In the e2e structure tree, update the description comment:
   - `"├── financial-actions/  ← mirrors domain structure"` → `"├── orders/  ← mirrors the pages/ and entities/ layer structure"`
   (The `financial-actions` domain group concept is gone — tests now mirror the actual layer structure.)

- [ ] **Step 2: Update `docs/testing/unit-tests.md`**

1. Update all file path examples:
   - `features/orders/utils/` → `features/orders/lib/`
   - `shared/utils/` → `shared/lib/`
   - `features/orders/utils/parseOrderFilters.ts` → `features/orders/lib/parseOrderFilters.ts`
   - `features/orders/utils/parseOrderFilters.test.ts` → `features/orders/lib/parseOrderFilters.test.ts`
   - `shared/utils/formatCurrency.ts` → `shared/lib/formatCurrency.ts`
   - `shared/utils/formatCurrency.test.ts` → `shared/lib/formatCurrency.test.ts`
   - `shared/utils/mapServerErrors.ts` → `shared/lib/mapServerErrors.ts`
   - `shared/utils/mapServerErrors.test.ts` → `shared/lib/mapServerErrors.test.ts`

2. Update the Zod schema test file comment:
   - `// features/orders/components/CreateOrderForm/CreateOrderForm.schema.test.ts` → `// features/orders/ui/CreateOrderForm/CreateOrderForm.schema.test.ts`

3. Update the wizard hook test:
   - `// features/orders/wizard/useOrderWizard.test.ts` → `// features/orders/model/useOrderWizard.test.ts`
   - Update the import: `import { OrderWizardProvider } from './OrderWizardContext';` → `import { OrderWizardProvider } from './OrderWizardContext';` (no path change needed inside model/)
   - `import { useOrderWizard } from './useOrderWizard';` stays the same

- [ ] **Step 3: Update `docs/testing/playwright.md`**

1. In the Structure section, update the description:
   - `"The \`e2e/\` folder mirrors the domain structure of \`features/\`"` → `"The \`e2e/\` folder mirrors the slice structure of the \`pages/\` and \`entities/\` layers"`

2. The `e2e/` directory tree itself can stay as-is (it's the test directory structure, not the source structure), but update the comment on the `financial-actions/` folder if it says "mirrors domain group" or similar.

- [ ] **Step 4: Update `docs/testing/msw.mdx`**

Apply standard substitutions:
- `features/<name>/components/` → `features/<name>/ui/`
- `features/<name>/hooks/` → `features/<name>/model/`
- Any `shared/utils/` → `shared/lib/`

- [ ] **Step 5: Commit**

```bash
git add docs/testing/
git commit -m "docs: update testing pages for FSD segment names"
```

---

## Task 18: Terminology pass — `docs/ui-state/`, `docs/typescript/`, `docs/performance/`

**Files:**
- Modify: `docs/ui-state/index.md`
- Modify: `docs/typescript/index.md`
- Modify: `docs/performance/index.md`
- Modify: `docs/performance/code-splitting.md`
- Modify: `docs/performance/rendering.md`

- [ ] **Step 1: Update `docs/ui-state/index.md`**

1. Context section — file path:
   - `// features/orders/components/OrderDetailContext.tsx` → `// features/orders/model/OrderDetailContext.tsx`

2. Page mounting the provider:
   - `// features/orders/pages/OrderDetailPage.tsx` → `// pages/orders/ui/OrderDetailPage.tsx`

3. Custom hooks section:
   - `"extract it into a custom hook in the slice's \`hooks/\` folder"` → `"extract it into a custom hook in the slice's \`model/\` segment"`
   - `// features/orders/hooks/useOrderSelection.ts` → `// features/orders/model/useOrderSelection.ts`

4. Decision table at the bottom:
   - `"Reused in 2+ places"` → `"Custom hook in \`model/\`"` (was `"hooks/"`)

- [ ] **Step 2: Update `docs/typescript/index.md`**

Apply standard substitutions:
- Any `features/<name>/components/` → `features/<name>/ui/`
- Any `features/<name>/hooks/` → `features/<name>/model/`
- Any `features/<name>/utils/` → `features/<name>/lib/`
- Any `shared/utils/` → `shared/lib/`

- [ ] **Step 3: Update `docs/performance/index.md`, `code-splitting.md`, `rendering.md`**

Apply standard substitutions:
- Any `features/<name>/components/` → `features/<name>/ui/`
- Any `features/<name>/pages/` → `pages/<name>/ui/`
- Any `features/<name>/hooks/` → `features/<name>/model/`

- [ ] **Step 4: Final build verification**

```bash
pnpm build
```

Expected: build completes with no errors or broken links.

- [ ] **Step 5: Commit**

```bash
git add docs/ui-state/ docs/typescript/ docs/performance/
git commit -m "docs: update ui-state, typescript, performance pages for FSD segment names"
```

---

## Self-Review Checklist

Before marking this plan complete, verify:

- [ ] All 8 new architecture files exist and have content
- [ ] `rspress.config.ts` sidebar reflects the new architecture file set
- [ ] No doc file still references `components/` (folder), `hooks/` (folder), `utils/` (folder), `shared/features/`, `_core/`, "domain group", "vertical slice"
- [ ] `pnpm build` passes with no broken links
- [ ] `docs/architecture/` contains exactly: `index.md`, `app.md`, `pages.md`, `widgets.md`, `features.md`, `entities.md`, `shared.md`, `segments.md`, `import-rules.md`, `naming-conventions.md`
