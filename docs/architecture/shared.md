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

See [HTTP Client](../http-client/index.md) for full documentation on the shared HTTP client — request headers, error handling, and how entity and feature `api/` files use it.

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

## When Does Code Belong in `shared/`?

See [Choosing a Layer — Feature vs Entity vs Shared](./layer-decisions.md#feature-vs-entity-vs-shared) for the full decision guide covering `shared/`, `entities/`, and `features/`, including the domain-type disqualifier and when duplication is the right call.
