import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": import.meta.dirname } },
  test: { environment: "edge-runtime", include: ["{convex,lib}/**/*.test.ts"] },
});
