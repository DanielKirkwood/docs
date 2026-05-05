# HTTP Client

The HTTP client lives in `shared/api/` and is the base fetch layer used by all entity and feature API functions throughout the codebase.

## Where It Fits in the Architecture

In the FSD architecture, the HTTP client is a `shared/` layer concern — it has no business domain knowledge and is usable by any layer above it. Every entity and feature `api/` file imports from here for low-level network behaviour rather than calling `fetch` directly.

```
shared/api/
└── client.ts    ← base HTTP client
```

Entity and feature API files call the shared client:

```ts
// entities/order/api/ordersApi.ts
import { apiGet } from '@/shared/api/client';

export async function fetchOrder(id: string): Promise<Order> {
  return apiGet<Order>(`/api/orders/${id}`);
}
```

This centralises concerns that would otherwise be duplicated across every fetch function:

- Request headers (authentication tokens, content type)
- Response error parsing and error object shape
- Global error handling (401 unauthorised, 403 forbidden, 500 server error)

## Implementation

> This section documents the project's internal HTTP client. Content will be added by the team.

## Error Shape

The error objects thrown by the HTTP client are what `isNotFoundError`, `isForbiddenError`, and similar utilities in `shared/lib/` (or a feature's `lib/`) inspect. See [Error Handling](../data-fetching/error-handling.md) for how these are used in route loaders.

## Further Reading

- [Shared Layer](../architecture/shared.md) — where `shared/api/` fits in the project structure
- [Query Patterns](../data-fetching/query-patterns.md) — how entity `api/` files sit above the HTTP client
- [Error Handling](../data-fetching/error-handling.md) — page-level error handling using loader-thrown responses
