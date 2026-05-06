# Quick Reference

Common tasks and where to find the full documentation.

## "I need to add a new page to an existing slice"

1. Create the page component in `pages/<name>/ui/`
2. Add a route entry in `pages/<name>/routes.tsx` with a `prefetchQuery` loader
3. Add a skeleton component in `features/<name>/ui/` if the page fetches data
4. Wrap data-fetching sections in `Suspense` + `ErrorBoundary` in the page

See [Architecture Overview](./architecture/index.md) and [Routing](./routing/index.md).

## "I need to fetch data in a component"

1. Define a query option object in `features/<name>/api/<name>Queries.ts`
2. Call `useSuspenseQuery(yourQuery(params))` in the component
3. Make sure the component is wrapped in a `Suspense` boundary in its parent page
4. Add a skeleton component as the `Suspense` fallback

See [Query Patterns](./data-fetching/query-patterns.md) and [Loading & Skeletons](./data-fetching/loading-and-skeletons.md).

## "I need to submit data to the API"

1. Add the API function to `features/<name>/api/<name>Api.ts`
2. Create a mutation hook in `features/<name>/model/use<Action><Resource>.ts`
3. Call the mutation hook in your form component or button handler
4. Invalidate or set query data in `onSuccess`

See [Query Patterns](./data-fetching/query-patterns.md#mutation-hooks).

## "I need to add a form"

1. Create `features/<name>/ui/<FormName>/`
2. Add `<FormName>.schema.ts` with Zod schema + inferred type
3. Add `<FormName>.tsx` using `useForm`, `zodResolver`, and the mutation hook
4. Use `FormField` from `shared/ui/form/` for inputs
5. Map server errors with `mapServerErrors` in `onError`

See [Single-page Forms](./forms/single-page-forms.md).

## "I need a form that spans multiple pages"

1. Create `features/<name>/model/` with types, context, and `useWizard` hook
2. Add a parent route that wraps child routes in the wizard provider
3. Each page gets its own RHF form — save to context on submit
4. The final page reads from context and fires the mutation

See [Multi-page Forms](./forms/multi-page-forms.md).

## "I need to add a feature flag"

1. Add the flag name and `data` shape to `shared/config/flags.ts`
2. Enable it in the flag management system
3. Use `useFeatureFlag('your-flag-name')` in the component or loader

See [Feature Flags](./feature-flags/index.md).

## "I need to protect a route behind a feature flag"

In the route loader:
```ts
const flags = queryClient.getQueryData(featureKeys.all);
if (!flags?.['your.flag']?.isEnabled) {
  throw redirect('/fallback-path');
}
```

See [Feature Flags — Route-level](./feature-flags/index.md#usage-patterns).

## "I need to handle a loading state"

- For query data: pair your component with a skeleton and wrap in `Suspense`
- For mutations (form submit buttons): use `isPending` from `useMutation`
- Never use `isLoading` from `useQuery` — use `useSuspenseQuery` instead

See [Loading & Skeletons](./data-fetching/loading-and-skeletons.md).

## "I need to handle errors"

- For query failures: wrap in `ErrorBoundary` alongside the `Suspense`
- For mutation failures: use `onError` callback, display inline
- For 404/403: throw a `Response` from the loader, use `errorElement`

See [Error Handling](./data-fetching/error-handling.md).

## "I need to manage UI state"

- For simple toggle or input state: `useState` in the component that owns it
- For complex state with multiple transitions: `useReducer` extracted to `model/`
- For state shared across a subtree (e.g. a wizard): create a Context in `model/`
- For server data shared across components: call `useSuspenseQuery` — React Query already makes it available anywhere in the tree without threading state through props

See [UI State](./ui-state/index.md).

## "I need to create a new slice"

1. Decide which layer: `pages/`, `widgets/`, `features/`, or `entities/`
2. Create `<layer>/<name>/` with the segments appropriate for that layer (see [Segments](./architecture/segments.md))
3. For page slices: export routes from `index.ts` and add to `app/router.tsx`
4. For feature slices: export public UI and model items from `index.ts`

## "I need to share a business entity across multiple features"

Use the entities layer:

1. Create `entities/<name>/` with `ui/`, `api/`, `model/`, and `index.ts`
2. Define fetch functions in `entities/<name>/api/<name>Api.ts`
3. Define query keys and query options in `entities/<name>/api/<name>Queries.ts`
4. Define types in `entities/<name>/model/types.ts`
5. Each feature imports from `@/entities/<name>` — never from sibling features
6. Cache invalidation is automatically consistent because all features share the same query keys

See [Entities](./architecture/entities.md).

## "I have a page that shows content from many slices (homepage, dashboard)"

Compose self-contained widgets from the `widgets/` layer:

1. Create `widgets/<name>/` with the widget component and its skeleton
2. Export the widget and skeleton from `widgets/<name>/index.ts`
3. Import into a page slice at `pages/<page>/ui/<PageName>.tsx`
4. Wrap each widget in `<ErrorBoundary>` + `<Suspense fallback={<WidgetSkeleton />}>`
5. Prefetch widget data in `pages/<page>/api/<page>Loader.ts`

See [Widgets](./architecture/widgets.md) and [Pages](./architecture/pages.md).

## "I'm not sure if something should be a slice"

Run through this table:

| Question | Answer |
|---|---|
| Does it have its own routes and pages? | Slice |
| Could a team own it independently? | Slice |
| Shared domain object used by 2+ features? | `entities/<name>/` |
| Used across 5+ unrelated slices? | `shared/` |
| Composes content from multiple widgets? | Page in `pages/<name>/` |
| Sub-feature always used alongside one parent feature? | Sub-folder inside the parent feature slice |

See [Import Rules](./architecture/import-rules.md) for the full decision framework.

## "I need to add a widget to an existing slice for use on the homepage"

1. Create `widgets/<name>/ui/<Name>Widget.tsx` — self-contained with own `useSuspenseQuery`
2. Create `widgets/<name>/ui/<Name>Widget.skeleton.tsx` — paired skeleton
3. Export both from `widgets/<name>/index.ts`
4. Import from the widget's `index.ts` in `pages/home/ui/HomePage.tsx`
5. Wrap in `<ErrorBoundary>` + `<Suspense fallback={<WidgetSkeleton />}>` in the page
6. Add `queryClient.prefetchQuery(...)` to `pages/home/api/homePageLoader.ts`

See [Widgets](./architecture/widgets.md).

## "I need to write a test for a utility function"

1. Create `<filename>.test.ts` next to the file under test
2. Test inputs, outputs, and edge cases — no React, no rendering
3. Do not test simple one-liners; focus on non-trivial transformation logic

See [Unit Tests](./testing/unit-tests.md).

## "I need to write a test for a custom hook"

1. Create `<hookName>.test.ts` next to the hook file
2. Use `renderHook` from `@testing-library/react` with the relevant provider as `wrapper`
3. Use `act()` to trigger state changes
4. Test that state transitions produce the correct output

See [Unit Tests — renderHook](./testing/unit-tests.md).

## "I need to write a test for a user flow"

1. Create `e2e/<domain>/<flow-name>.spec.ts`
2. Import `test` and `expect` from `e2e/fixtures/base.ts`
3. Create or reuse a Page Object Model in `e2e/fixtures/pages/`
4. Use semantic selectors: `getByRole`, `getByLabel`, `getByRole('alert')`
5. Override MSW handlers with `page.route()` for error and edge-case scenarios
6. Cover: happy path, API error, validation error, loading state, feature flag on/off

See [Playwright Tests](./testing/playwright.md).

## "I don't know whether to write a unit test or a Playwright test"

| Situation | Test type |
|---|---|
| Pure function: transform, parse, format | Jest unit test |
| Zod schema validation rules | Jest unit test |
| Wizard or form hook state transitions | `renderHook` |
| A component renders correctly | No test needed (Blueprint is tested) |
| A user fills a form and submits | Playwright |
| A page shows the right data | Playwright |
| An error message appears after API failure | Playwright |
| A feature flag shows/hides something | Playwright |

See [Testing Overview](./testing/index.md).

## "I need to debug a React Query cache problem"

Open the **React Query DevTools** panel (a floating button in the bottom corner during development). Check:

- **Query key** — confirm it matches exactly between the loader's `prefetchQuery` and the component's `useSuspenseQuery`. Use the shared key factory; never write keys inline.
- **Status** — `fresh` means the cache is valid and no refetch will happen. `stale` means a background refetch will fire when the query is next observed. `fetching` means a request is currently in flight.
- **Observers** — zero observers means no component is subscribed; the entry may be garbage collected based on `gcTime`.

If a component shows stale data after a mutation, the most common cause is a key mismatch: `invalidateQueries` was called with a different key than the one used to fetch. Use the same shared key factory entry (`orderKeys.lists()`) in both the mutation and the query.

See [Data Fetching Overview](./data-fetching/index.md#react-query-devtools) for the installation snippet.

## Common Mistakes

| Mistake | Fix |
|---|---|
| Importing from another slice directly | Move the shared code to `entities/` or `shared/`, or pass as a prop |
| Putting a homepage or dashboard in a slice | Move to `pages/` — use the widget pattern |
| Duplicating query keys across related features | Move the entity data to `entities/<name>/api/` |
| Awaiting in a slice loader | Use `prefetchQuery` (not awaited) instead |
| Using `useQuery` instead of `useSuspenseQuery` | Switch to `useSuspenseQuery` and add Suspense boundary |
| Putting business logic in a route loader | Move to a hook, query function, or component |
| Adding things to `shared/` used by only one slice | Keep them in the slice |
| Writing types that duplicate Zod schema | Use `z.infer<typeof schema>` |
| Setting `staleTime: 0` on everything | Set appropriate `staleTime` per query type |
| Invalidating with a different key than was used to fetch | Use the entity's shared key factory in `entities/<name>/api/` in both the query and the mutation |
| Writing a component unit test | Write a Playwright test instead — Blueprint handles component correctness |
| Querying by CSS class in Playwright | Use `getByRole` or `getByLabel` — Blueprint provides correct ARIA roles |
| Duplicating mock data across spec files | Move shared mock data to `e2e/mocks/data/` |
