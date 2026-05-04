# Additional Resources

External links for going deeper on the libraries and patterns used in this codebase. Each section matches a section in these docs.

:::tip
These are external resources and may not reflect the exact API versions we use. Where there is a conflict between external docs and this site, follow this site.
:::

## Architecture

- [Feature-Sliced Design](https://feature-sliced.design/)  
  The methodology our vertical slices pattern is based on. The "Layers, Slices, Segments" model is worth reading in full — it explains the reasoning behind our cross-slice import restrictions.

- [Screaming Architecture — Robert C. Martin](https://blog.cleancoder.com/uncle-bob/2011/09/30/Screaming-Architecture.html)  
  Short essay on the principle that folder structure should reflect business intent, not framework choices. Useful context for why we organise by feature rather than by file type.

## Data Fetching (React Query)

- [TkDodo's Blog — Practical React Query](https://tkdodo.eu/blog/practical-react-query)  
  The most useful single resource on React Query patterns outside the official docs. Covers `staleTime`, query key design, and mutation patterns directly applicable to our setup.

- [TkDodo — Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys)  
  Explains the query key factory pattern we use throughout the codebase. Read this if you are setting up a new `_core/` domain or debugging a cache invalidation issue.

- [TkDodo — Seeding the Query Cache](https://tkdodo.eu/blog/seeding-the-query-cache)  
  Covers the prefetch-in-loader pattern (the `queryClient.prefetchQuery` calls in our route files). Explains why this avoids request waterfalls and how the cache is shared between loaders and components.

- [TanStack Query v5 Docs](https://tanstack.com/query/latest/docs/framework/react/overview)  
  Official reference. Most useful sections: Queries, Mutations, Query Invalidation, and the `useSuspenseQuery` reference page.

## Forms (React Hook Form + Zod)

- [React Hook Form Docs](https://react-hook-form.com/docs/useform)  
  Official reference. The `useForm`, `useFormContext`, and `useFieldArray` pages are the most relevant to our patterns.

- [Zod Docs](https://zod.dev/)  
  Official reference for schema definitions. The discriminated unions section is particularly useful for forms with conditional fields.

- [Total TypeScript — Zod Tutorial](https://www.totaltypescript.com/tutorials/zod)  
  A structured walkthrough of Zod from basic types to advanced schema composition. Good for developers new to Zod or wanting to understand `z.infer` more deeply.

## Routing (React Router)

- [React Router v6 — Data Loading](https://reactrouter.com/en/main/routers/create-browser-router)  
  Official docs for the data router API — the `loader`, `errorElement`, and `redirect` patterns we use throughout the app.

- [React Router v6 — Deferred Data](https://reactrouter.com/en/main/guides/deferred)  
  Explains the `defer` utility for non-blocking navigation, which is the foundation of our `prefetchQuery` loader pattern.

## Testing

- [Playwright Docs](https://playwright.dev/docs/intro)  
  Official reference. Most relevant sections: Locators (covers `getByRole`, `getByLabel`), Page Object Models, and Network interception.

- [Mock Service Worker (MSW) Docs](https://mswjs.io/docs/)  
  Official reference for MSW v2, which we use for API mocking in both Playwright tests and local development.

- [Kent C. Dodds — Write Tests. Not Too Many. Mostly Integration.](https://kentcdodds.com/blog/write-tests)  
  The reasoning behind our testing pyramid — why we prioritise Playwright flows over component unit tests and why more tests is not always better.

- [Testing Library — Which Query to Use](https://testing-library.com/docs/queries/about#priority)  
  Documents the accessibility-first selector priority (`getByRole` > `getByLabel` > `getByText`) that we follow in all Playwright tests.

## TypeScript

- [Total TypeScript](https://www.totaltypescript.com/)  
  The best structured resource for improving TypeScript fluency. The "Type Transformations" and "Zod and TypeScript" workshops are most relevant to our patterns.

- [TypeScript Handbook — Utility Types](https://www.typescriptlang.org/docs/handbook/utility-types.html)  
  Reference for `Partial`, `Required`, `Pick`, `Omit`, and other utility types used in our shared type helpers.

## Performance

- [web.dev — Code Splitting](https://web.dev/articles/code-splitting-with-dynamic-imports-in-nextjs)  
  Explains the mechanics behind `React.lazy` and dynamic `import()` — the basis for our route-level code splitting setup.

- [React Docs — Profiler API](https://react.dev/reference/react/Profiler)  
  Reference for the Profiler component used when diagnosing render performance issues. Pair with the React DevTools profiler tab.

- [Bundlephobia](https://bundlephobia.com/)  
  Look up the bundle size cost of any npm package before adding it as a dependency.
