# Performance Overview

This codebase already has several performance wins built in by default:

- **Non-blocking navigation** — loaders start fetches without awaiting, so the browser never stalls on a blank screen. See [Loading & Skeletons](../data-fetching/loading-and-skeletons.md).
- **React Query caching** — repeated visits to the same page read from cache rather than hitting the network.
- **Granular Suspense boundaries** — sections of a page render as their data arrives rather than waiting for everything.

The techniques in this section go further: reducing the amount of JavaScript the browser has to download up front, avoiding unnecessary re-renders, and handling large lists efficiently.

## When to Optimise

Do not optimise speculatively. Add a performance technique only after you have evidence of a problem — a slow Lighthouse score, a user complaint, a profiler trace showing a specific bottleneck.

Premature optimisation adds complexity without measurable benefit and can introduce subtle bugs.

The order of priority when you do have a real problem:
1. **Reduce what you ship** — code splitting and bundle size
2. **Reduce what you render** — memoization and virtualization
3. **Everything else** — service workers, CDN tuning, HTTP/2, etc.

## Further Reading

- [Code Splitting](./code-splitting.md) — lazy loading route components and heavy dependencies
- [Rendering & Lists](./rendering.md) — memoization, preventing unnecessary re-renders, and virtualizing long lists

---

## Bundle Analysis

Bundle analysis tells you what is in your JavaScript output and how large each piece is. Run it when:

- The initial page load feels slow
- Lighthouse flags a large JavaScript payload
- A dependency has been added and load time has increased

### Running the analyser

If the project uses **Vite**, add `rollup-plugin-visualizer`:

```ts
// vite.config.ts
import { visualizer } from 'rollup-plugin-visualizer';

export default defineConfig({
  plugins: [
    visualizer({ open: true, gzipSize: true, brotliSize: true }),
  ],
});
```

Run `vite build` and a treemap opens in the browser automatically. Each rectangle is a module — size represents its contribution to the bundle.

For **webpack** or **Rspack**, use `webpack-bundle-analyzer`:

```bash
npx webpack-bundle-analyzer stats.json
```

### Reading the treemap

| What you see | What it means |
|---|---|
| A very large rectangle from `node_modules` | A dependency is not tree-shaking. Check if there is a lighter alternative or a named import that avoids loading the whole package. |
| The same package appearing twice | Two versions are installed. Run `npm ls <package>` to find which dependencies require different versions. |
| A large rectangle for your own code | A slice or component is loading too much up front. Consider code splitting (see [Code Splitting](./code-splitting.md)). |
| Most of the bundle is one `vendor` chunk | Good sign — shared code is being extracted. Bad sign if it is huge — check for oversized dependencies. |

### Named imports vs default imports

Many libraries only tree-shake when you import named exports. Importing the default entry point pulls in the entire library:

```ts
// ✗ Avoid — imports the entire library
import _ from 'lodash';
const sorted = _.sortBy(items, 'createdAt');

// ✓ Good — imports only the one function
import sortBy from 'lodash/sortBy';
const sorted = sortBy(items, 'createdAt');
```

Check the library's documentation to confirm whether it supports tree-shaking before assuming named imports are enough.

### Checking a specific chunk

To see what ended up in a specific output file, use `source-map-explorer`:

```bash
npx source-map-explorer dist/assets/index-abc123.js
```

This is useful for confirming that code splitting is working as expected — the chunk for a specific route should not contain code from unrelated slices.
