# Error Handling

## How Errors Surface with `useSuspenseQuery`

When a query fails and `useSuspenseQuery` is used, the error is **thrown** from the component. React catches thrown errors at the nearest `ErrorBoundary`. This means:

- You do not write `if (isError)` checks in your components
- Error UI is defined at the boundary level, not scattered through individual components
- Errors are handled consistently regardless of which query failed

## Error Boundaries

Wrap each independently-loading section in both a `Suspense` boundary (for loading) and an `ErrorBoundary` (for errors). They always appear together:

```tsx
// pages/orders/ui/OrderDetailPage.tsx
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { OrderHeader } from '../ui/OrderHeader';
import { OrderHeaderSkeleton } from '../ui/OrderHeader.skeleton';
import { OrderItems } from '../ui/OrderItems';
import { OrderItemsSkeleton } from '../ui/OrderItems.skeleton';

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();

  return (
    <div>
      <ErrorBoundary fallback={<OrderSectionError message="Could not load order details." />}>
        <Suspense fallback={<OrderHeaderSkeleton />}>
          <OrderHeader orderId={orderId!} />
        </Suspense>
      </ErrorBoundary>

      <ErrorBoundary fallback={<OrderSectionError message="Could not load order items." />}>
        <Suspense fallback={<OrderItemsSkeleton />}>
          <OrderItems orderId={orderId!} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
```

With granular boundaries, one section failing does not take down the whole page. A user can still interact with sections that loaded successfully.

## A Reusable Section Error Component

A simple, shared error component for section-level failures:

```tsx
// shared/ui/SectionError.tsx
interface SectionErrorProps {
  message?: string;
  onRetry?: () => void;
}

export function SectionError({
  message = 'Something went wrong.',
  onRetry,
}: SectionErrorProps) {
  return (
    <div role="alert" className="section-error">
      <p>{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
```

To add retry behaviour, use `react-error-boundary`'s `useErrorBoundary` hook:

```tsx
import { useErrorBoundary } from 'react-error-boundary';

export function OrderSectionError() {
  const { resetBoundary } = useErrorBoundary();
  return (
    <SectionError
      message="Could not load order details."
      onRetry={resetBoundary}
    />
  );
}
```

Calling `resetBoundary` clears the error state and re-renders the component, which triggers a fresh React Query fetch.

## Page-Level Errors

Some errors should replace the entire page — for example, a 404 (order not found) or a 403 (not authorised to view this order). These are better handled in the route's `errorElement`.

Use `ensureQueryData` in the loader when you want errors to surface as page-level errors:

```tsx
// features/orders/routes.tsx
{
  path: ':orderId',
  loader: async ({ params }: LoaderFunctionArgs) => {
    const { orderId } = orderDetailParams.parse(params);
    try {
      // Block and throw on error — React Router catches and renders errorElement
      await queryClient.ensureQueryData(orderQueries.detail(orderId));
    } catch (error) {
      if (isNotFoundError(error)) throw new Response('Not Found', { status: 404 });
      if (isForbiddenError(error)) throw new Response('Forbidden', { status: 403 });
      throw error;
    }
    return null;
  },
  element: <OrderDetailPage />,
  errorElement: <OrderNotFoundPage />,
}
```

:::tip Implementing error predicates
`isNotFoundError` and `isForbiddenError` are utility functions defined in `shared/lib/` or a feature's `lib/` segment. Their implementation depends on how your API signals these conditions — typically by checking the HTTP status code or a specific field on the thrown error object. See [HTTP Client](../http-client/index.md) for how API errors are shaped in this codebase.
:::

:::info Choosing between section error and page error
Use a **section error boundary** when: other parts of the page are still useful, the error is recoverable, or it's a non-critical section (e.g. a sidebar widget).

Use a **page-level errorElement** when: the entire page is unusable without this data, or the error should change the URL or show a dedicated error page (404, 403, 500).
:::

## Handling Mutation Errors

Mutation errors (from form submissions, button clicks, etc.) are handled inline in the mutation's `onError` callback, not via error boundaries. See [Form Error Handling](../forms/single-page-forms.md#server-errors) for the full pattern.

The general pattern:

```ts
const { mutate, isError, error } = useCreateOrder();

// Display the error near the action that triggered it
{isError && (
  <p role="alert" className="error-message">
    {error.message ?? 'Something went wrong. Please try again.'}
  </p>
)}
```

## Global Error Fallback

The root `AppShell` wraps `Outlet` in a top-level `ErrorBoundary` that catches any errors that escape their section boundaries:

```tsx
// app/AppShell.tsx
import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { ErrorBoundary } from 'react-error-boundary';

function GlobalErrorFallback() {
  return (
    <div role="alert">
      <h1>Something went wrong</h1>
      <p>Please refresh the page. If the problem persists, contact support.</p>
    </div>
  );
}

export function AppShell() {
  return (
    <ErrorBoundary FallbackComponent={GlobalErrorFallback}>
      <Suspense fallback={<div className="page-loading-bar" />}>
        <Outlet />
      </Suspense>
    </ErrorBoundary>
  );
}
```

This is the last resort. In practice, well-placed section boundaries mean the global fallback rarely shows.

## Summary

| Error type | Where handled | Component |
|---|---|---|
| Query failure (non-critical section) | `ErrorBoundary` wrapping `Suspense` | `SectionError` with retry |
| Query failure (page-critical data) | Route `errorElement` | Dedicated error page |
| Mutation failure | `onError` callback, inline in UI | Inline error message |
| Unexpected JS error | Root `ErrorBoundary` in `AppShell` | `GlobalErrorFallback` |
