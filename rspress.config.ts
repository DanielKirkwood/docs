import * as path from "node:path";
import { defineConfig } from "@rspress/core";
import { pluginLlms } from "@rspress/plugin-llms";
import mermaid from "rspress-plugin-mermaid";

export default defineConfig({
  root: path.join(__dirname, "docs"),
  title: "Frontend Engineering Docs",
  icon: "/rspress-icon.png",
  logo: {
    light: "/rspress-light-logo.png",
    dark: "/rspress-dark-logo.png",
  },
  plugins: [mermaid(), pluginLlms()],
  themeConfig: {
    llmsUI: true,
    socialLinks: [],
    sidebar: {
      "/": [
        { text: "Introduction", link: "/" },
        {
          text: "Architecture",
          collapsible: true,
          items: [
            { text: "Overview", link: "/architecture/index" },
            { text: "App", link: "/architecture/app" },
            { text: "Pages", link: "/architecture/pages" },
            { text: "Widgets", link: "/architecture/widgets" },
            { text: "Features", link: "/architecture/features" },
            { text: "Choosing a Layer", link: "/architecture/layer-decisions" },
            { text: "Entities", link: "/architecture/entities" },
            { text: "Shared", link: "/architecture/shared" },
            { text: "Segments", link: "/architecture/segments" },
            { text: "Import Rules", link: "/architecture/import-rules" },
            {
              text: "Naming Conventions",
              link: "/architecture/naming-conventions",
            },
            { text: "Migrating to FSD", link: "/architecture/migration" },
          ],
        },
        {
          text: "Component Design",
          collapsible: true,
          items: [{ text: "Decomposing a Design", link: "/components/index" }],
        },
        {
          text: "HTTP Client",
          collapsible: true,
          items: [{ text: "Overview", link: "/http-client/index" }],
        },
        {
          text: "Data Fetching",
          collapsible: true,
          items: [
            { text: "Overview", link: "/data-fetching/index" },
            { text: "Query Patterns", link: "/data-fetching/query-patterns" },
            {
              text: "Dependent Queries",
              link: "/data-fetching/dependent-queries",
            },
            {
              text: "Loading & Skeletons",
              link: "/data-fetching/loading-and-skeletons",
            },
            { text: "Error Handling", link: "/data-fetching/error-handling" },
            {
              text: "Large Object Mutations",
              link: "/data-fetching/large-object-mutations",
            },
          ],
        },
        {
          text: "Routing",
          collapsible: true,
          items: [
            { text: "Overview", link: "/routing/index" },
            { text: "Route & Search Params", link: "/routing/params" },
            { text: "Navigation", link: "/routing/navigation" },
          ],
        },
        {
          text: "UI State",
          collapsible: true,
          items: [{ text: "Overview", link: "/ui-state/index" }],
        },
        {
          text: "Forms",
          collapsible: true,
          items: [
            { text: "Overview", link: "/forms/index" },
            { text: "Single-page Forms", link: "/forms/single-page-forms" },
            { text: "Multi-page Forms", link: "/forms/multi-page-forms" },
            { text: "Dynamic Field Arrays", link: "/forms/field-arrays" },
            { text: "Async Validation", link: "/forms/async-validation" },
          ],
        },
        {
          text: "Feature Flags",
          collapsible: true,
          items: [{ text: "Overview", link: "/feature-flags/index" }],
        },
        {
          text: "TypeScript Patterns",
          collapsible: true,
          items: [{ text: "Overview", link: "/typescript/index" }],
        },
        {
          text: "Performance",
          collapsible: true,
          items: [
            { text: "Overview & Bundle Analysis", link: "/performance/index" },
            { text: "Code Splitting", link: "/performance/code-splitting" },
            { text: "Rendering & Lists", link: "/performance/rendering" },
          ],
        },
        {
          text: "Testing",
          collapsible: true,
          items: [
            { text: "Philosophy & Overview", link: "/testing/index" },
            { text: "Unit Tests", link: "/testing/unit-tests" },
            { text: "Playwright Tests", link: "/testing/playwright" },
            { text: "Mock Service Worker (MSW)", link: "/testing/msw" },
          ],
        },
        { text: "Quick Reference", link: "/quick-reference" },
        { text: "Additional Resources", link: "/resources" },
      ],
    },
  },
});
