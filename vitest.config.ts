import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tooling/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts", "tooling/*.ts"],
      exclude: [
        "**/*.test.ts",
        "src/entrypoints/**",
        "tooling/*-cli.ts",
        "tooling/validate-git.ts",
      ],
      reporter: ["text", "html", "lcov"],
    },
  },
});
