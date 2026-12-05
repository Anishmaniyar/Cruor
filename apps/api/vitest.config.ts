import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  test: {
    environment: "node",
    coverage: {
      provider: "v8",
    },
    alias: {
      "@": "/app/src",
    },
  },
  plugins: [tsconfigPaths()],
});