# UI State

We manage two fundamentally different kinds of state in this codebase:

| Kind | Examples | Tool |
|---|---|---|
| **Server state** | Orders list, order detail, feature flags | React Query |
| **UI state** | Modal open/closed, selected row, active tab | `useState` / `useReducer` / Context |

These are not interchangeable. React Query is for data that lives on the server and needs to be fetched, cached, and kept in sync. UI state is display-only — it has no server equivalent and does not survive a page refresh.

:::tip The key question
Ask yourself: _would a browser refresh reset this?_ If yes, it is UI state.
:::

## `useState` — Simple, Local State

The default choice. If the state is only used by one component (or its direct children via props), keep it local with `useState`.

**Modal visibility:**
```tsx
export function OrderActions({ orderId }: { orderId: string }) {
  const [isCancelOpen, setIsCancelOpen] = useState(false);

  return (
    <>
      <button onClick={() => setIsCancelOpen(true)}>Cancel order</button>

      {isCancelOpen && (
        <CancelOrderModal
          orderId={orderId}
          onClose={() => setIsCancelOpen(false)}
        />
      )}
    </>
  );
}
```

**Selected item in a list:**
```tsx
export function ProductPicker({ onSelect }: { onSelect: (id: string) => void }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <ul>
      {products.map(product => (
        <li
          key={product.id}
          aria-selected={selectedId === product.id}
          onClick={() => {
            setSelectedId(product.id);
            onSelect(product.id);
          }}
        >
          {product.name}
        </li>
      ))}
    </ul>
  );
}
```

Do not reach for a more complex tool when `useState` is enough.

## `useReducer` — Complex, Related State

Use `useReducer` when multiple pieces of state change together in response to actions, or when the next state depends on the current state in non-trivial ways.

A good signal: if you find yourself calling `setState` for three different pieces of state in the same event handler, consider `useReducer`.

```tsx
type SelectionState = {
  selectedIds: Set<string>;
  isSelectMode: boolean;
};

type SelectionAction =
  | { type: 'toggle'; id: string }
  | { type: 'select_all'; ids: string[] }
  | { type: 'clear' };

function selectionReducer(state: SelectionState, action: SelectionAction): SelectionState {
  switch (action.type) {
    case 'toggle': {
      const next = new Set(state.selectedIds);
      next.has(action.id) ? next.delete(action.id) : next.add(action.id);
      return { selectedIds: next, isSelectMode: next.size > 0 };
    }
    case 'select_all':
      return { selectedIds: new Set(action.ids), isSelectMode: true };
    case 'clear':
      return { selectedIds: new Set(), isSelectMode: false };
  }
}

export function OrderListPage() {
  const [selection, dispatch] = useReducer(selectionReducer, {
    selectedIds: new Set(),
    isSelectMode: false,
  });

  return (
    <>
      {selection.isSelectMode && (
        <BulkActionsBar
          count={selection.selectedIds.size}
          onClear={() => dispatch({ type: 'clear' })}
        />
      )}
      <OrderList
        selectedIds={selection.selectedIds}
        onToggle={(id) => dispatch({ type: 'toggle', id })}
      />
    </>
  );
}
```

`useReducer` also makes testing easier — the reducer function is pure TypeScript and does not need React to test.

## Context — Sharing State Across a Slice Feature

Use Context when state needs to be accessed by multiple components at different levels of a component tree, without drilling props through every intermediate layer.

**Scope Context tightly.** The provider should wrap only the part of the tree that actually needs it — not the entire app, not the entire slice.

```tsx
// features/orders/components/OrderDetailContext.tsx

type OrderDetailContextValue = {
  expandedSectionId: string | null;
  toggleSection: (id: string) => void;
};

const OrderDetailContext = createContext<OrderDetailContextValue | null>(null);

export function OrderDetailProvider({ children }: { children: React.ReactNode }) {
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(null);

  const toggleSection = useCallback((id: string) => {
    setExpandedSectionId(prev => (prev === id ? null : id));
  }, []);

  return (
    <OrderDetailContext.Provider value={{ expandedSectionId, toggleSection }}>
      {children}
    </OrderDetailContext.Provider>
  );
}

export function useOrderDetail() {
  const ctx = useContext(OrderDetailContext);
  if (!ctx) throw new Error('useOrderDetail must be used within OrderDetailProvider');
  return ctx;
}
```

Mount the provider at the page level:

```tsx
// features/orders/pages/OrderDetailPage.tsx
export function OrderDetailPage() {
  return (
    <OrderDetailProvider>
      <OrderDetailContent />
    </OrderDetailProvider>
  );
}
```

Any component inside `OrderDetailContent` can call `useOrderDetail()` without needing props passed through every level.

:::tip Context is not a global state store
Do not create a single `AppContext` that holds everything. Each piece of Context should be scoped to the feature or slice that owns it, and should be removed when that feature is no longer mounted.
:::

## Custom Hooks — Extracting Reusable UI Logic

When UI state logic is used in more than one place, or is complex enough to warrant isolation and testing, extract it into a custom hook in the slice's `hooks/` folder.

```ts
// features/orders/hooks/useOrderSelection.ts
export function useOrderSelection(orderIds: string[]) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const toggle = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    setSelectedIds(new Set(orderIds));
  }, [orderIds]);

  const clear = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  return {
    selectedIds,
    isSelectMode: selectedIds.size > 0,
    toggle,
    selectAll,
    clear,
  };
}
```

For simple, one-off state that is not reused, an inline `useState` is preferred over a custom hook. Do not extract for the sake of it.

## What Goes in React Query vs UI State

```tsx
// ✗ Avoid — using React Query for UI state
const queryClient = useQueryClient();
queryClient.setQueryData(['ui', 'modal-open'], true); // this is not server data

// ✓ Good — UI state belongs in useState
const [isModalOpen, setIsModalOpen] = useState(false);
```

```tsx
// ✗ Avoid — duplicating server state into local state
const { data: order } = useSuspenseQuery(orderQueries.detail(orderId));
const [localOrder, setLocalOrder] = useState(order); // now you have two sources of truth

// ✓ Good — read from React Query directly, mutate via hooks
const { data: order } = useSuspenseQuery(orderQueries.detail(orderId));
const { mutate: updateOrder } = useUpdateOrder();
```

## Wizard State

Multi-step wizards use a specialised Context pattern. The context is mounted at the parent route level and holds accumulated form data in memory across page transitions. Because the parent route stays mounted while the user moves between steps, back navigation always restores the previous step's data without any external storage.

If the wizard needs to survive a page refresh, use React Router location state instead of the context pattern. See [Multi-page Forms](../forms/multi-page-forms.md) for both patterns.

## Choosing the Right Tool

| State type | Where it is used | Tool |
|---|---|---|
| Simple toggle / flag | One component | `useState` |
| Multiple related pieces | One component | `useReducer` |
| Shared across a feature | Several components in a slice | Context + consumer hook |
| Reused in 2+ places | Multiple components / pages | Custom hook in `hooks/` |
| Server data | Anywhere | React Query |
| Multi-step wizard (refresh not required) | Across wizard pages | Context in-memory (see multi-page forms) |
| Multi-step wizard (refresh resilience needed) | Across wizard pages | Location state (see multi-page forms) |
