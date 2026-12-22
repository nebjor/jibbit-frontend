import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // In e2e/ liegen Playwright-Tests, an denen vitest scheitert.
    exclude: [...configDefaults.exclude, "e2e/**"],
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      // `server-only` wirft ausserhalb der Bedingung `react-server`. Darum direkt auf
      // dessen leere Fassung zeigen; die Bedingung zu setzen änderte auch, wie react
      // aufgelöst wird.
      "server-only": fileURLToPath(
        new URL("./node_modules/server-only/empty.js", import.meta.url),
      ),
    },
  },
});
