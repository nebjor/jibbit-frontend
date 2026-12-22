import type { ShopTheme, ShopThemeTokens } from "./shop-config";

/**
 * Standardwerte stehen in app/tokens.css, ein Shop überschreibt einzelne in
 * shop.config.ts.
 * Die Farbe eines Mandanten gilt nur für `<meta name="theme-color">`, sie färbt die
 * Seite NICHT um: das Aussehen gehört dem Deployment.
 */

/** Wie `--c-ground` in app/tokens.css (theme.test.ts hält beide gleich). */
export const DEFAULT_GROUND = "#F6F5F3";

const NAME = /^--[a-z][a-z0-9-]*$/;
// Kein Ausbruch aus der Deklaration oder dem <style>-Element.
const FORBIDDEN_VALUE = /[;{}<>\@\n\r]|\/\*|\*\//;

export function themeColorOf(theme: ShopTheme): string {
  return theme.themeColor ?? theme.tokens?.["--c-ground"] ?? DEFAULT_GROUND;
}

/** Ungültiges wird verworfen. */
export function validTokens(tokens: ShopThemeTokens | undefined): [string, string][] {
  if (!tokens) return [];
  const out: [string, string][] = [];
  for (const [name, raw] of Object.entries(tokens)) {
    const value = typeof raw === "string" ? raw.trim() : "";
    if (!NAME.test(name) || !value || FORBIDDEN_VALUE.test(value)) {
      console.error(`[theme] Token "${name}" ignoriert: ungültiger Name oder Wert.`);
      continue;
    }
    out.push([name, value]);
  }
  return out;
}

/**
 * `:root:root` schlägt `:root` aus tokens.css, egal in welcher Reihenfolge die
 * Stylesheets laden.
 */
export function themeCss(theme: ShopTheme): string | null {
  const entries = validTokens(theme.tokens);
  if (entries.length === 0) return null;
  return `:root:root{${entries.map(([k, v]) => `${k}:${v}`).join(";")}}`;
}
