// ESLint: the JavaScript and TypeScript rules for the site, the tools and the
// tests, and the Astro rules for the page templates.
import js from "@eslint/js";
import astro from "eslint-plugin-astro";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores([
    "dist/",
    "dist-*/",
    ".astro/",
    "node_modules/",
    "test-results/",
    "playwright-report/",
    "blob-report/",
    // Test input is kept as written, faults included.
    "tests/unit/fixtures/",
    // The text of the books and the review sheets are data, not code.
    "sources/library/",
    "review/",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  astro.configs["flat/recommended"],
  {
    rules: {
      // Tools and tests are run by Node as written, so types are imported as
      // types and no syntax needs a compiler.
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { fixStyle: "separate-type-imports" },
      ],
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      eqeqeq: ["error", "always"],
    },
  },
  {
    // Scripts that run in the visitor's browser.
    files: ["public/**/*.js"],
    languageOptions: {
      sourceType: "script",
      globals: {
        DOMParser: "readonly",
        document: "readonly",
        fetch: "readonly",
        history: "readonly",
        location: "readonly",
        navigator: "readonly",
        performance: "readonly",
        window: "readonly",
        URLSearchParams: "readonly",
        clearTimeout: "readonly",
        setTimeout: "readonly",
      },
    },
  },
  {
    // Those that are loaded as modules (`<script type="module">`).
    files: ["address", "browse", "search", "search-match"].map(
      (name) => `public/scripts/${name}.js`,
    ),
    languageOptions: { sourceType: "module" },
  },
);
