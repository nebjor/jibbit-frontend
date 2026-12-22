import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { test, expect } from "./fixtures";

const run = promisify(execFile);

/**
 * So fällt ein kaputter Smoke-Test in der CI auf, bevor ihn jemand gegen eine echte
 * Umgebung braucht.
 */
test("Der Smoke-Test läuft gegen den Teststack durch", async ({ baseURL }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Einmal pro Lauf genügt.");
  test.setTimeout(90_000);

  const repoRoot = path.dirname(testInfo.config.configFile ?? process.cwd());
  // execFile meldet sonst nur «Command failed».
  let stdout: string;
  try {
    ({ stdout } = await run(
      process.execPath,
      // Testkatalog: die Produktseiten hinter den Umleitungen gibt es hier nicht.
      ["tools/smoke.mjs", `--base-url=${baseURL}`, "--require-sitemap", "--skip-target-pages"],
      { cwd: repoRoot, encoding: "utf-8" },
    ));
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string };
    throw new Error(
      `Smoke-Skript fehlgeschlagen.
--- stdout ---
${e.stdout ?? ""}
--- stderr ---
${e.stderr ?? ""}`,
    );
  }

  expect(stdout).toContain("0 fehlgeschlagen");
});
