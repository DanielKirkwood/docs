# Component Design

When you open a Figma design and need to turn it into React code, you face a sequence of decisions that are easy to get wrong — not because any one of them is hard, but because they build on each other. This page walks through that sequence using a single example design, making each decision at the moment it naturally arises.

## What This Page Covers

| Step | Decision |
|---|---|
| Step 1 | What should be a component? |
| Step 2 | When to split further |
| Step 3 | Props or `useSuspenseQuery`? |
| Step 4 | Composition vs `children` |
| Step 5 | Where should functions be defined? |
| Step 6 | Prop drilling |

## The Design

We are building an order detail page. The design shows:

- A header with the order reference, status badge, customer name, and date
- A table of order items — product name, quantity, unit price, and a line total
- A collapsible timeline of status events
- An actions bar with "Edit order" and "Cancel order" buttons; "Cancel order" opens a confirmation modal

```
┌─────────────────────────────────────────────┐
│  Order #ORD-1042                [Pending]   │
│  Acme Corp · 14 Jan 2026                    │
├─────────────────────────────────────────────┤
│  Product          Qty   Price    Total      │
│  ─────────────────────────────────────────  │
│  Wireless Mouse    2    £29.99   £59.98     │
│  USB-C Hub         1    £49.99   £49.99     │
│  ─────────────────────────────────────────  │
│                            Total  £109.97   │
├─────────────────────────────────────────────┤
│  ▸ Timeline (3 events)                      │
├─────────────────────────────────────────────┤
│  [Edit order]              [Cancel order]   │
└─────────────────────────────────────────────┘
```

---

## Step 1 — What Should Be a Component?

Before writing any code, look at the design and identify components by name. A component is justified when it has a clear, nameable responsibility you can express as a noun.

Go through the design and ask: **can I name this as a noun that describes what it is?**

```
Order header             → OrderHeader
Order items table        → OrderItemsTable
A single order item row  → OrderItemRow
Order timeline           → OrderTimeline
A single timeline event  → OrderTimelineEvent
Order actions bar        → OrderActions
Cancel confirmation      → CancelOrderModal
```

Some things in the design are *not* components:

- The status badge — Blueprint's `<Badge>` covers this
- The divider lines — CSS
- The "Order #ORD-1042" heading — an `<h1>` inside `OrderHeader`, not its own component
- The expand/collapse toggle in the timeline — a `<button>` inside `OrderTimeline`

**The rule: name it as a noun before you extract it.** If you cannot give it a clear name, it does not need to be a component. Extracting something that has no independent identity adds indirection without benefit.

### The component tree

```
OrderDetailPage
├── OrderHeader
├── OrderItemsTable
│   └── OrderItemRow        (× N)
├── OrderTimeline
│   └── OrderTimelineEvent  (× N)
└── OrderActions
    └── CancelOrderModal    (conditional)
```

---

## Step 2 — When to Split Further

You write an initial version of `OrderDetailPage` that puts everything in one place:

```tsx
export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { data: order }    = useSuspenseQuery(orderQueries.detail(orderId!));
  const { data: items }    = useSuspenseQuery(orderQueries.items(orderId!));
  const { data: timeline } = useSuspenseQuery(orderQueries.timeline(orderId!));
  const [isTimelineOpen, setIsTimelineOpen] = useState(false);

  return (
    <div>
      <div>
        <h1>Order #{order.reference}</h1>
        <Badge>{order.status}</Badge>
        <span>{order.customer.name} · {formatDate(order.createdAt)}</span>
      </div>

      <table>
        {items.map(item => (
          <tr key={item.id}>
            <td>{item.productName}</td>
            <td>{item.quantity}</td>
            <td>{formatCurrency(item.unitPrice)}</td>
            <td>{formatCurrency(item.unitPrice * item.quantity)}</td>
          </tr>
        ))}
      </table>

      <div>
        <button onClick={() => setIsTimelineOpen(prev => !prev)}>
          {isTimelineOpen ? '▾' : '▸'} Timeline ({timeline.events.length} events)
        </button>
        {isTimelineOpen && timeline.events.map(event => (
          <div key={event.id}>
            <span>{event.description}</span>
            <span>{formatDate(event.occurredAt)}</span>
          </div>
        ))}
      </div>

      <div>
        <button>Edit order</button>
        <button>Cancel order</button>
      </div>
    </div>
  );
}
```

This has three problems:

1. **Sections cannot load independently.** All three queries suspend together. A slow timeline blocks the header and items table.
2. **State is in the wrong place.** `isTimelineOpen` belongs to the timeline section, not the page.
3. **The page does too much.** It fetches data, manages UI state, and renders detailed markup — all at once.

### The signals that a component should be split

Look for **natural seams**: places where one part of the component is genuinely separate from another.

| Signal | What to do |
|---|---|
| A section has a different data source from the rest | Extract it with its own query |
| A section could show a skeleton while the rest of the page loads | Extract it with its own Suspense boundary |
| A piece of state only affects one sub-tree | Move the state into that sub-tree |
| A section has a distinct name and could be understood in isolation | Extract it |

The ~150 line mark is a lagging indicator — by the time a component is 150 lines, it should already have been split. Watch for the structural signals above before the line count forces you.

### After splitting

```tsx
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
        <Suspense fallback={<OrderItemsTableSkeleton />}>
          <OrderItemsTable orderId={orderId!} />
        </Suspense>
      </ErrorBoundary>

      <ErrorBoundary fallback={<SectionError message="Could not load timeline." />}>
        <Suspense fallback={<OrderTimelineSkeleton />}>
          <OrderTimeline orderId={orderId!} />
        </Suspense>
      </ErrorBoundary>

      <OrderActions orderId={orderId!} />
    </div>
  );
}
```

The page's only job is now **composition and boundary placement**. It does not fetch, it does not render detail markup, it does not manage local state. Each section loads independently.

`isTimelineOpen` moves inside `OrderTimeline`, where it belongs. The page does not know it exists.

---

## Step 3 — Props or `useSuspenseQuery`?

Now you write the individual components. For each one, the question is: does this component fetch its own data, or does a parent pass data in as props?

**Ask: who already has this data?**

If no parent has it yet, the component fetches it. If a parent already fetched it and just needs to pass it along, use props.

### `OrderItemsTable` and `OrderItemRow`

`OrderItemsTable` needs the list of items. No parent has this — the page only passes `orderId`. So `OrderItemsTable` fetches it:

```tsx
export function OrderItemsTable({ orderId }: { orderId: string }) {
  const { data: items } = useSuspenseQuery(orderQueries.items(orderId));

  return (
    <table>
      <tbody>
        {items.map(item => (
          <OrderItemRow key={item.id} item={item} />
        ))}
      </tbody>
    </table>
  );
}
```

`OrderItemRow` renders a single row. `OrderItemsTable` already fetched the data. `OrderItemRow` just displays what it is given:

```tsx
export function OrderItemRow({ item }: { item: OrderItem }) {
  return (
    <tr>
      <td>{item.productName}</td>
      <td>{item.quantity}</td>
      <td>{formatCurrency(item.unitPrice)}</td>
      <td>{formatCurrency(item.unitPrice * item.quantity)}</td>
    </tr>
  );
}
```

`OrderItemRow` is a **presentational component**: it displays data but does not fetch. It has no query, no state. Props are the right choice.

### The full picture for this page

| Component | Data source | Why |
|---|---|---|
| `OrderDetailPage` | Neither — composes children | The page's job is composition, not fetching |
| `OrderHeader` | `useSuspenseQuery` | No parent has order detail data yet |
| `OrderItemsTable` | `useSuspenseQuery` | No parent has the items list yet |
| `OrderItemRow` | Props | Parent already fetched the list |
| `OrderTimeline` | `useSuspenseQuery` | No parent has timeline data yet |
| `OrderTimelineEvent` | Props | Parent already fetched the events |
| `OrderActions` | Neither | No data needed — handles navigation and a mutation |

### A common mistake: fetching per-item in a list

It is tempting to have `OrderItemRow` fetch its own item by `itemId`. Do not do this:

```tsx
// ✗ Avoid — fires N queries for N rows, creates N independent Suspense suspensions
function OrderItemRow({ itemId }: { itemId: string }) {
  const { data: item } = useSuspenseQuery(orderQueries.item(itemId));
  return <tr>...</tr>;
}
```

Always fetch the list at the list level and pass data down as props to individual rows.

---

## Step 4 — Composition vs `children`

You are writing `OrderTimeline` and also notice that `OrderDetailPage` wraps each section in `ErrorBoundary` + `Suspense`. These look like similar patterns — a component wrapping other content — but they are used for different reasons.

### `children` — The wrapper does not care what is inside

`ErrorBoundary` and `Suspense` wrap content without knowing what it is. The timeline section could be replaced with anything and the boundaries would still work.

This pattern applies to any layout component you write:

```tsx
// A consistent card container — it does not care what goes inside
export function SectionPanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="section-panel">
      <h2 className="section-panel-title">{title}</h2>
      <div className="section-panel-body">{children}</div>
    </section>
  );
}

// The caller decides what goes inside
<SectionPanel title="Order Items">
  <OrderItemsTable orderId={orderId} />
</SectionPanel>
```

Use `children` when: there is one region to fill and the wrapper does not need to know what fills it.

### Named slot props — The caller supplies distinct named regions

Named props make sense when a component needs to arrange **multiple distinct regions** and the **caller** supplies each one. The component handles layout; the caller handles content.

An `OrderCard` used in a list is a good example: the card handles consistent spacing and borders, but the caller controls what goes in the header, body, and actions areas:

```tsx
interface OrderCardProps {
  header:  React.ReactNode;
  body:    React.ReactNode;
  actions: React.ReactNode;
}

export function OrderCard({ header, body, actions }: OrderCardProps) {
  return (
    <div className="order-card">
      <div className="order-card-header">{header}</div>
      <div className="order-card-body">{body}</div>
      <div className="order-card-actions">{actions}</div>
    </div>
  );
}

// The caller supplies each region
<OrderCard
  header={<OrderReference order={order} />}
  body={<OrderSummary order={order} />}
  actions={<OrderActions orderId={order.id} />}
/>
```

### Choosing between them

| Question | Answer |
|---|---|
| Does the wrapper care what is inside? | No → `children` |
| Is there one region to fill? | Yes → `children` |
| Are there 2+ distinct named regions? | Maybe — but only use named props if the **caller** supplies them |
| Do all the regions come from inside the component itself? | Yes → no slot props needed |

**Default to `children`.** Add named slots only when the caller genuinely needs to supply multiple distinct regions. A component that manages its own internal regions does not need slot props.

:::tip The most common mistake with this pattern
Reaching for named slot props when `children` would be simpler. Ask yourself: is the caller supplying the content, or is the component managing it internally? If the component manages it internally, `children` (or no slots at all) is the right choice.
:::

---

## Step 5 — Where Should Functions Be Defined?

You are writing `OrderActions`. It needs to handle opening a confirmation modal and submitting the cancellation mutation.

```tsx
export function OrderActions({ orderId }: { orderId: string }) {
  const navigate = useNavigate();
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const { mutate: cancelOrder, isPending } = useCancelOrder();

  // ...
}
```

Three functions are needed. Where does each one live?

### Event handlers that use state or hooks: inside the component

`handleCancelConfirm` closes over `cancelOrder`, `orderId`, `setIsCancelOpen`, and `navigate`. It depends on the component's context and belongs inside it:

```tsx
// ✓ Inside — closes over state, props, and hooks
function handleCancelConfirm() {
  cancelOrder(orderId, {
    onSuccess: () => {
      setIsCancelOpen(false);
      navigate('/orders');
    },
  });
}
```

### Pure functions: outside the component (or in `lib/`)

`OrderHeader` formats the order reference for display. This function has no dependency on component state or props — it is a pure transformation:

```tsx
// ✓ Outside the component — pure, no dependency on state or props
function formatOrderReference(reference: string) {
  return `Order #${reference}`;
}

export function OrderHeader({ orderId }: { orderId: string }) {
  const { data: order } = useSuspenseQuery(orderQueries.detail(orderId));
  return <h1>{formatOrderReference(order.reference)}</h1>;
}
```

Defining pure functions inside the component means they are re-created on every render. More importantly, they cannot be unit tested without rendering the component. If the same function is used by more than one component, move it to `features/orders/lib/`.

### Short one-expression handlers: inline in JSX

Opening the modal is a single expression. Extracting it as a named function adds noise without adding clarity:

```tsx
// ✓ Fine inline — obvious, one expression
<button onClick={() => setIsCancelOpen(true)}>Cancel order</button>
```

Extract an inline handler when it needs more than one line, or when the intent would not be obvious to a reader at the call site.

```tsx
// ✗ Too much logic inline — extract it
<button onClick={() => {
  if (selectedIds.size > 0) {
    submitBatch(Array.from(selectedIds));
    setSelectedIds(new Set());
    navigate('/orders');
  }
}}>
  Submit batch
</button>

// ✓ Extracted — readable at the call site
function handleBatchSubmit() {
  if (selectedIds.size > 0) {
    submitBatch(Array.from(selectedIds));
    setSelectedIds(new Set());
    navigate('/orders');
  }
}

<button onClick={handleBatchSubmit}>Submit batch</button>
```

### Functions passed down to children

`CancelOrderModal` needs `onConfirm` and `onClose`. Both are defined in `OrderActions` — the component that owns the state and mutation they need:

```tsx
{isCancelOpen && (
  <CancelOrderModal
    onConfirm={handleCancelConfirm}        // named function — closes over mutation + state
    onClose={() => setIsCancelOpen(false)} // inline — single expression
    isPending={isPending}
  />
)}
```

Define a function in the component that owns the state it closes over. Do not define it in a grandparent and thread it through intermediate layers just to reach the consumer.

### Summary

| Function type | Where it lives |
|---|---|
| Handler that uses component state or hooks | Inside the component |
| Pure function — transformation, formatting, parsing | Outside the component |
| Pure function used by 2+ components | `lib/` in the slice |
| One-expression handler | Inline in JSX |
| Function passed to a child | In the component that owns the state it closes over |

---

## Step 6 — Prop Drilling

The design is largely implemented. `OrderTimeline` renders `OrderTimelineEvent` components and passes `orderId` down so each event can link back to the order:

```tsx
// OrderTimeline → OrderTimelineEvent — one level of passing, fine
{events.map(event => (
  <OrderTimelineEvent key={event.id} event={event} orderId={orderId} />
))}
```

One level of passing is normal. Imagine the design grows and the timeline gains more structure: `OrderTimeline` renders `TimelineSection`, which renders `TimelineGroup`, which renders `OrderTimelineEvent`. Now `orderId` passes through two components that do not use it — just to reach the one that does.

**Two levels of passing is normal. Three or more is a signal to act.**

### Fix 1: Restructure — move the consumer closer

Before anything else, ask whether the component hierarchy can be flattened. If a deeply nested component needs a value, can it be moved up to a level where that value is available directly?

This is always the first option because it removes the indirection rather than working around it.

### Fix 2: Composition — pass the consumer as `children`

If restructuring is not possible, use composition. The component that has the data constructs the consumer and passes it as `children` through the intermediate layers. The intermediates never see the value:

```tsx
// ✓ OrderTimeline has orderId — it constructs the event components directly
function OrderTimeline({ orderId }: { orderId: string }) {
  const { data } = useSuspenseQuery(orderQueries.timeline(orderId));

  return (
    <TimelineSection>
      {data.events.map(event => (
        <TimelineGroup key={event.id}>
          <OrderTimelineEvent event={event} orderId={orderId} />
        </TimelineGroup>
      ))}
    </TimelineSection>
  );
}

// TimelineSection and TimelineGroup use children — they never touch orderId
function TimelineSection({ children }: { children: React.ReactNode }) {
  return <div className="timeline-section">{children}</div>;
}

function TimelineGroup({ children }: { children: React.ReactNode }) {
  return <div className="timeline-group">{children}</div>;
}
```

`TimelineSection` and `TimelineGroup` become generic layout components with no knowledge of orders.

### Fix 3: The consumer fetches its own data

If the deeply nested component needs server data, it can own its own `useSuspenseQuery` call. Because React Query deduplicates requests, this does not cause an extra network call if the data was already fetched by a parent — it is returned from cache instantly.

```tsx
// OrderTimelineEvent fetches what it needs — only the ID needs to be passed
function OrderTimelineEvent({ event }: { event: TimelineEvent }) {
  const { data: order } = useSuspenseQuery(orderQueries.detail(event.orderId));
  // uses order data without orderId being threaded through the tree
}
```

Only the identifier needs to travel through the tree, not the full data object.

### Fix 4: Context — for shared UI state only

If the drilled value is **UI state** (not server data), needed by many components at different depths, and none of the above fits — use a scoped Context. See [UI State](../ui-state/index.md) for the full pattern.

:::warning Context is not the answer for server data
React Query already makes server data available anywhere in the tree without drilling — the consumer just calls `useSuspenseQuery`. Putting server data in Context creates a second source of truth. Use Fix 3 instead.
:::

### Decision order

When you spot prop drilling, work through these options in order and stop at the first one that fits:

1. **Restructure** — can the consumer component be moved closer to where the data lives?
2. **Composition** — can `children` be used so the component that has the data constructs the consumer directly?
3. **Self-fetch** — can the consumer own its own `useSuspenseQuery` call?
4. **Context** — only for shared UI state that cannot be resolved by the above

---

## Rules Summary

### What is a component?

Extract a component when it has a nameable noun identity, is reused in 2+ places, contains its own state, or needs its own Suspense/ErrorBoundary. Keep markup inline when it is used once and has no logic.

### When to split

Look for seams: independent data sources, independent loading states, state that only affects part of the tree. The ~150 line mark is a lagging indicator — structural signals come first.

### Props vs `useSuspenseQuery`

| Component type | Data source |
|---|---|
| Page | Composes children — does not fetch |
| Data-fetching component | `useSuspenseQuery` |
| Presentational / leaf component | Props from parent |
| Individual row in a list | Props — never query per-row |
| Widget (used on aggregation pages) | `useSuspenseQuery` — self-contained by design |

### Composition vs `children`

| Situation | Pattern |
|---|---|
| One region, wrapper does not care what is inside | `children` |
| 2+ distinct named regions supplied by the caller | Named slot props |
| All regions are managed internally by the component | Neither — no slot props needed |

Default to `children`. Add named slot props only when the caller genuinely needs to supply multiple distinct regions.

### Function location

| Function type | Where |
|---|---|
| Uses component state or hooks | Inside the component |
| Pure transformation or formatting | Outside the component |
| Used by 2+ components | `lib/` in the slice |
| One-expression handler | Inline in JSX |
| Passed to a child | In the component that owns the state it closes over |

### Prop drilling

Two levels of passing is normal. Three or more: restructure first, then composition, then self-fetch, then Context (UI state only — never for server data).

## Further Reading

- [Data Fetching](../data-fetching/index.md) — `useSuspenseQuery`, query option objects, Suspense boundaries
- [Loading & Skeletons](../data-fetching/loading-and-skeletons.md) — pairing components with skeleton components
- [Forms](../forms/index.md) — React Hook Form, Zod schemas, mutation hooks
- [UI State](../ui-state/index.md) — `useState`, `useReducer`, Context, custom hooks
