import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["quals/**/*.qual.{ts,tsx}"],
    environment: "node",
    setupFiles: ["./quals/setup.ts"],
    restoreMocks: true,
  },
});
