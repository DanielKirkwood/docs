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
