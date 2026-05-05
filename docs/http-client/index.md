# HTTP Client

The HTTP client lives in `shared/api/` and is the base fetch layer used by all entity and feature API functions throughout the codebase.

## Where It Fits in the Architecture

In the FSD architecture, the HTTP client is a `shared/` layer concern — it has no business domain knowledge and is usable by any layer above it. Every entity and feature `api/` file imports from here for low-level network behaviour rather than calling `fetch` directly.

```
shared/api/
└── client.ts    ← base HTTP client + error helpers
```

## How the API Instance Gets In

The app is a mini-app loaded by a host application, which provides the `ApiMCA` instance as a prop. `App` receives it and feeds it into two places:

1. **React context** — for components and mutation hooks to access via `useApi()`
2. **A module-level singleton** — so route loaders can access it outside the React tree

```tsx
// app/App.tsx
import { initApi } from '@/shared/api/client';

export function App({ api }: { api: ApiMCA }) {
  initApi(api);  // called once before render

  return (
    <ApiContextProvider api={api}>
      <RouterProvider router={router} />
    </ApiContextProvider>
  );
}
```

`initApi` stores the instance so that `getApi()` can return it later:

```ts
// shared/api/client.ts
let _api: ApiMCA | null = null;

export function initApi(api: ApiMCA) {
  _api = api;
}

export function getApi(): ApiMCA {
  if (!_api) throw new Error('api not initialised');
  return _api;
}
```

**Components and mutation hooks** call `useApi()` from the context provider:

```ts
const { api } = useApi();
const order = await fetchOrder(api, id);
```

**Query option factories** call `getApi()` lazily inside the `queryFn` closure, making them usable in both loaders (outside React) and components (inside React) without any changes:

```ts
export const orderQueries = {
  detail: (id: string) => queryOptions({
    queryKey: orderKeys.detail(id),
    queryFn: () => fetchOrder(getApi(), id),  // getApi() called at fetch time, not at definition time
  }),
};
```

Entity API files accept `api` as their first parameter and forward it to `apiClient`:

```ts
// entities/order/api/ordersApi.ts
import { apiClient } from '@/shared/api/client';

export async function fetchOrder(api: ApiMCA, id: string): Promise<Order> {
  return apiClient<Order>(api, "getOrder", { params: { id } });
}
```

## Endpoint Configuration

The name passed as the second argument to `apiClient` must be a key in `process.json`, a single file at the project root that lists every endpoint the UI can call:

```json
// process.json (project root)
{
  "process": {
    "id": "finplan",
    "endpoints": {
      "getOrder": {
        "uri": "/api/v1/order/{id}",
        "type": "mca2",
        "method": "GET"
      }
    }
  }
}
```

Path parameters are declared with `{param}` syntax in the `uri` and substituted automatically by the API service when `params` is provided on the request.

## Implementation

```ts
// shared/api/client.ts
import { type ApiMCA } from "@barclays/mca-api-mca";
import { type IServiceRequest } from "@barclays/mca-api-service";

export async function apiClient<T>(api: ApiMCA, name: string, request?: IServiceRequest): Promise<T> {
  const serviceRequest: IServiceRequest = {
    ...request,
    ...addDevHeaders(),
  };

  const response = await api.service.call<T>(name, serviceRequest);

  if (response.status === 200) {
    return response.data;
  } else {
    const errors = isHostError(response.data) ? response.data.errors : [fallbackErrors()];
    throw new HostApiError(name, response.headers, response.status, errors);
  }
}
```

`addDevHeaders` injects a mock user into the request headers when running in dev mode. `isHostError`, `fallbackErrors`, and `HostApiError` are all defined in `client.ts` alongside `apiClient`.

This centralises concerns that would otherwise be duplicated across every fetch function:

- Request headers (authentication tokens, dev-mode mock user)
- Response error parsing and error object shape
- Global error handling (401 unauthorised, 403 forbidden, 500 server error)

## Error Shape

The error objects thrown by the HTTP client are what `isNotFoundError`, `isForbiddenError`, and similar utilities in `shared/lib/` (or a feature's `lib/`) inspect. See [Error Handling](../data-fetching/error-handling.md) for how these are used in route loaders.

## Further Reading

- [Shared Layer](../architecture/shared.md) — where `shared/api/` fits in the project structure
- [Query Patterns](../data-fetching/query-patterns.md) — how entity `api/` files sit above the HTTP client
- [Error Handling](../data-fetching/error-handling.md) — page-level error handling using loader-thrown responses
