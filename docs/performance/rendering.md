# Rendering & Lists

## Memoization

React re-renders a component whenever its parent re-renders, even if the component's own props have not changed. Most of the time this is fast enough that it does not matter — React is very quick at comparing the old and new output.

Only apply memoization when you have confirmed through profiling that a specific component is re-rendering unnecessarily and that this is causing a measurable performance problem.

:::tip How to profile
Use the **React DevTools Profiler** tab (browser extension). Record an interaction, then look at which components rendered and how long each took. The flame chart highlights components that took the most time.
:::

### `React.memo` — Skip re-rendering a component

Wraps a component so it only re-renders when its own props change. If the parent re-renders but passes the same props, the wrapped component is skipped.

```tsx
// features/orders/components/OrderCard.tsx
import { memo } from 'react';

interface OrderCardProps {
  order: Order;
  onSelect: (id: string) => void;
}

export const OrderCard = memo(function OrderCard({ order, onSelect }: OrderCardProps) {
  return (
    <div onClick={() => onSelect(order.id)}>
      <span>{order.reference}</span>
      <StatusBadge status={order.status} />
    </div>
  );
});
```

`React.memo` compares props with `Object.is` (shallow equality). It has no effect on:
- Props that are objects or arrays created inline — they are a new reference on every render
- Props that are functions created inline — same problem

For `React.memo` to work, the props it receives must be stable references.

### `useCallback` — Stable function references

When a memoized child receives a callback prop, the callback must be stable across parent renders — otherwise `React.memo` sees a new prop every time and re-renders anyway.

```tsx
// Without useCallback — onSelect is a new function every time OrderListPage renders
export function OrderListPage() {
  const handleSelect = (id: string) => { /* ... */ };

  return <OrderCard order={order} onSelect={handleSelect} />;
  // React.memo on OrderCard is useless here — onSelect is always new
}

// With useCallback — handleSelect is stable
export function OrderListPage() {
  const handleSelect = useCallback((id: string) => { /* ... */ }, []);

  return <OrderCard order={order} onSelect={handleSelect} />;
  // React.memo on OrderCard now works as expected
}
```

`useCallback` and `React.memo` are a pair — one without the other rarely achieves anything.

### `useMemo` — Memoize an expensive calculation

Caches the result of a calculation between renders. Only recalculates when its dependencies change.

```tsx
// Recalculates the filtered list only when orders or filterStatus changes
const filteredOrders = useMemo(
  () => orders.filter(o => filterStatus === 'all' || o.status === filterStatus),
  [orders, filterStatus]
);
```

`useMemo` is worth using when the calculation is genuinely expensive — sorting or filtering a large array, for example. Do not use it for calculations that are fast regardless of input size.

```tsx
// ✗ Not worth memoizing — this is trivially fast
const label = useMemo(() => `Order #${order.number}`, [order.number]);

// ✓ Worth considering — operates on a potentially large array
const sorted = useMemo(
  () => [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  [orders]
);
```

### Common mistakes

**Adding memo because it feels safer.** `React.memo`, `useCallback`, and `useMemo` all have a cost — they allocate memory and run comparison logic on every render. Adding them everywhere makes the code harder to read and may make things slightly slower.

**Memoizing the wrong component.** Profile first. The slow component is often not the one you expect.

**Forgetting that context changes bypass `React.memo`.** A component that calls `useContext` will re-render whenever the context value changes, regardless of `React.memo`.

---

## Virtualizing Long Lists

Rendering thousands of DOM nodes is slow. The browser has to lay out, paint, and composite every element — even those off-screen.

**Virtualisation** renders only the items currently visible in the viewport, plus a small buffer above and below. Off-screen items are represented by empty space, not real DOM nodes. As the user scrolls, items are swapped in and out.

The threshold: lists of **200 or more items** are candidates for virtualisation. Below that, the complexity is rarely worth it.

### Setting up with `@tanstack/react-virtual`

TanStack Virtual integrates naturally with the rest of the TanStack stack the codebase already uses.

```bash
npm install @tanstack/react-virtual
```

```tsx
// features/orders/components/OrderVirtualList.tsx
import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Order } from '../types';
import { OrderCard } from './OrderCard';

interface OrderVirtualListProps {
  orders: Order[];
  onSelect: (id: string) => void;
}

export function OrderVirtualList({ orders, onSelect }: OrderVirtualListProps) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: orders.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 72,     // estimated height of one row in px
    overscan: 5,                // render 5 extra items above/below the viewport
  });

  return (
    // The scroll container — must have a fixed height and overflow: auto
    <div ref={parentRef} style={{ height: '600px', overflow: 'auto' }}>
      {/* Inner container sized to the total virtual height */}
      <div style={{ height: `${virtualizer.getTotalSize()}px`, position: 'relative' }}>
        {virtualizer.getVirtualItems().map(virtualItem => (
          <div
            key={virtualItem.key}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: `${virtualItem.size}px`,
              transform: `translateY(${virtualItem.start}px)`,
            }}
          >
            <OrderCard
              order={orders[virtualItem.index]}
              onSelect={onSelect}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
```

### Variable row heights

If rows have different heights — for example, some orders have notes and some do not — use `measureElement` so the virtualizer measures each row after it renders:

```tsx
const virtualizer = useVirtualizer({
  count: orders.length,
  getScrollElement: () => parentRef.current,
  estimateSize: () => 72,
  measureElement: (el) => el.getBoundingClientRect().height,
});

// Add ref to each row so the virtualizer can measure it
{virtualizer.getVirtualItems().map(virtualItem => (
  <div
    key={virtualItem.key}
    ref={virtualizer.measureElement}
    data-index={virtualItem.index}
    style={{ position: 'absolute', top: 0, left: 0, width: '100%',
             transform: `translateY(${virtualItem.start}px)` }}
  >
    <OrderCard order={orders[virtualItem.index]} onSelect={onSelect} />
  </div>
))}
```

### Virtualisation and React Query pagination

Virtualisation renders from a flat array. If data is loaded in pages (e.g., with `useInfiniteQuery`), flatten the pages before passing to the virtualizer:

```tsx
const allOrders = data.pages.flatMap(page => page.orders);

const virtualizer = useVirtualizer({
  count: hasNextPage ? allOrders.length + 1 : allOrders.length,
  // ...
});
```

Check whether the last virtual item is the sentinel "load more" row and fetch the next page when it scrolls into view.

## Summary

| Technique | Use when |
|---|---|
| `React.memo` | A component re-renders unnecessarily and profiling confirms it is slow |
| `useCallback` | Passing a callback to a `React.memo`-wrapped child |
| `useMemo` | A calculation is expensive (large array sort/filter) and runs on every render |
| Virtualisation | A list renders 200 or more items simultaneously |
| None of the above | You have not profiled and confirmed a problem |
