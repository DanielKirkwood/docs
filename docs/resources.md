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
  Explains the query key factory pattern we use throughout the codebase. Read this if you are setting up a new query or debugging a cache invalidation issue.

- [TkDodo — Seeding the Query Cache](https://tkdodo.eu/blog/seeding-the-query-cache)  
  Covers the prefetch-in-loader pattern (the `queryClient.prefetchQuery` calls in our route files). Explains why this avoids request waterfalls and how the cache is shared between loaders and components.

- [TanStack Query v5 Docs](https://tanstack.com/query/latest/docs/framework/react/overview)  
  Official reference. Most useful sections: Queries, Mutations, Query Invalidation, and the `useSuspenseQuery` reference page.

## Forms (React Hook Form + Zod)

- [React Hook Form Docs](https://react-hook-form.com/docs/useform)  
  Official reference. The `useForm`, `useFormContext`, and `useFieldArray` pages are the most relevant to our patterns.

- [Zod Docs](https://zod.dev/)  
  Official reference for schema definitions. The discriminated unions section is particularly useful for forms with conditional fields.

## Routing (React Router)

- [React Router v6 — Data Loading](https://reactrouter.com/6.28.0/route/loader)  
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

- [Frontend Fundamentals](https://frontend-fundamentals.com/code-quality/en/)
  A great resource with lots of easy to read and understand examples on writing good code.

- [React with TypeScript Course](https://stevekinney.com/courses/react-typescript)  
  A free course by Steve Kinney that teaches you to build type-safe React applications.

- [TypeScript Handbook — Utility Types](https://www.typescriptlang.org/docs/handbook/utility-types.html)  
  Reference for `Partial`, `Required`, `Pick`, `Omit`, and other utility types used in our shared type helpers.

## Performance

- [React Performance Course](https://stevekinney.com/courses/react-performance)  
  Another great free course by Steve Kinney that gives a wonderful overview of how to profile, measure and optimise React applications.

- [React Docs — Profiler API](https://react.dev/reference/react/Profiler)  
  Reference for the Profiler component used when diagnosing render performance issues. Pair with the React DevTools profiler tab.
