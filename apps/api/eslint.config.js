import js from "@eslint/js";
import globals from "globals";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  {
    files: ["src/**/*.js", "prisma/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.node },
    },
    rules: {
      ...js.configs.recommended.rules,
      // Express error handlers need four arguments even when `next` is unused.
      "no-unused-vars": [
        "error",
        { argsIgnorePattern: "^(next|_)", caughtErrors: "none" },
      ],
    },
  },
  globalIgnores(["node_modules/**", "coverage/**"]),
]);
