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

Use `type` over `interface` for consistency. The exception is component prop types, which use `interface` — see [TypeScript Patterns](../typescript/index.md#component-prop-types).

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
