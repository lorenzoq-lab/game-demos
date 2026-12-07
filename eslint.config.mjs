// ESLint flat config: tech-core's frontend baseline (Next core-web-vitals and
// TypeScript rules, then Prettier last) with its required rules, for the whole
// workspace. VCW's SDK copy is not linted: it is never edited here.
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

export default defineConfig([
  globalIgnores([
    "**/node_modules/**",
    "**/.next/**",
    "**/out/**",
    "**/build/**",
    "**/dist/**",
    "**/coverage/**",
    "**/next-env.d.ts",
    ".tools/**",
    "packages/sdk/src/**",
  ]),
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // App Router only: the rule checks a pages/ directory, which we never have.
      "@next/next/no-html-link-for-pages": "off",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      "no-console": ["error", { allow: ["warn", "error"] }],
      "react-hooks/exhaustive-deps": "error",
    },
  },
  prettier,
]);
