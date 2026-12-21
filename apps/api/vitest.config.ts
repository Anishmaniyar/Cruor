import { defineConfig } from "vitest/config";
import path from "node:path";

const apiRoot = path.resolve(__dirname);

export default defineConfig({
  test: {
    environment: "node",
    // Tests now live in the repository root under test/unit and test/integration.
    include: ["../../test/**/*.{test,spec}.{js,ts}"],
    setupFiles: ["../../test/helpers/setup-env.js"],
    pool: "forks",
    poolOptions: {
      forks: {
        // Single process keeps each test file's database + prom-client state
        // isolated from the others without cross-fork database interference.
        singleFork: true,
      },
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "html"],
      reportsDirectory: "../../coverage",
      include: ["src/**/*.js"],
    },
    alias: {
      "@": path.resolve(apiRoot, "src"),
      // Test files live outside apps/api, so Node's upward node_modules walk
      // never reaches apps/api/node_modules. Map the bare specifiers imported
      // directly by test files to their installed locations.
      bcrypt: path.resolve(apiRoot, "node_modules/bcrypt"),
      jsonwebtoken: path.resolve(apiRoot, "node_modules/jsonwebtoken"),
      "@prisma/client": path.resolve(apiRoot, "node_modules/@prisma/client"),
      "@prisma/adapter-pg": path.resolve(apiRoot, "node_modules/@prisma/adapter-pg"),
      supertest: path.resolve(apiRoot, "node_modules/supertest"),
    },
  },
});
