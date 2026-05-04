# Navigation

React Router provides two ways to navigate: the `<Link>` component for declarative navigation in JSX, and `useNavigate` for imperative navigation triggered by code (form submissions, callbacks, guards).

## `<Link>` — Declarative Navigation

Use `<Link>` wherever you would otherwise use an `<a>` tag. It renders as an anchor, supports right-click → open in new tab, and does not trigger a full page reload.

```tsx
import { Link } from 'react-router-dom';

export function OrderCard({ order }: { order: Order }) {
  return (
    <div>
      <h2>{order.reference}</h2>
      <Link to={`/orders/${order.id}`}>View order</Link>
    </div>
  );
}
```

### Active link styling

`<NavLink>` is a variant of `<Link>` that adds an `aria-current` attribute and an `active` class when the link matches the current URL. Use it for navigation menus:

```tsx
import { NavLink } from 'react-router-dom';

export function SidebarNav() {
  return (
    <nav>
      <NavLink to="/orders">Orders</NavLink>
      <NavLink to="/customers">Customers</NavLink>
    </nav>
  );
}
```

## `useNavigate` — Imperative Navigation

Use `useNavigate` when navigation happens in response to an event that is not a direct click — for example, after a form submission succeeds, or when a condition is met.

```tsx
import { useNavigate } from 'react-router-dom';
import { useCreateOrder } from '../hooks/useCreateOrder';

export function CreateOrderForm() {
  const navigate = useNavigate();
  const { mutate: createOrder } = useCreateOrder();

  const onSubmit = form.handleSubmit((data) => {
    createOrder(data, {
      onSuccess: (order) => {
        navigate(`/orders/${order.id}`);
      },
    });
  });

  // ...
}
```

### Going back

Use `navigate(-1)` to go back to the previous entry in the browser history. This is the right choice for "Back" buttons inside flows like wizards:

```tsx
<button type="button" onClick={() => navigate(-1)}>
  Back
</button>
```

:::tip Prefer `navigate(-1)` over hardcoded back paths
Hardcoding the back path (`navigate('/orders')`) breaks if the user navigated to the current page from a different location. `navigate(-1)` always returns to where they came from.
:::

### Replacing history entries

By default, `navigate(...)` pushes a new entry onto the browser history stack. Pass `{ replace: true }` when you do not want the destination to be reachable via the browser back button — for example, after a successful form submission:

```tsx
// After deleting an order, replace history so "back" doesn't return to a deleted resource
navigate('/orders', { replace: true });
```

Also use `replace: true` for redirect guards (so the guarded URL is not left in history):

```tsx
// In a component guard
if (!data.orderDetails) {
  return <Navigate to="/orders/create" replace />;
}
```

## Relative vs Absolute Paths

Paths starting with `/` are **absolute** and always resolve from the root. Paths without `/` are **relative** to the current route.

```tsx
// Absolute — always goes to /orders/create regardless of current route
navigate('/orders/create');

// Relative — appends to the current route segment
// From /orders/create → navigates to /orders/create/shipping
navigate('shipping');

// Relative parent — goes up one segment
navigate('../review');
```

Within wizard flows, relative paths are cleaner and make it easier to move the wizard to a different root path without updating every navigation call.

## When to Use Each

| Scenario | Use |
|---|---|
| Link in a list, table, or card | `<Link>` |
| Navigation menu | `<NavLink>` |
| Navigate after form submit | `useNavigate` |
| Back button | `navigate(-1)` |
| Redirect guard in component render | `<Navigate replace>` |
| Redirect guard in loader | `throw redirect(...)` |
