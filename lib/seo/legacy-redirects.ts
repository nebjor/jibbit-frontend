/**
 * Antworten auf die Adressen des alten Odoo-Shops und auf umbenannte Handles. Regeln und
 * Quellen: docs/seo/url-structure.md.
 * 301, wo es eine passende Seite gibt, in einem Sprung; 410, wo nicht (viele alte
 * Adressen auf der Startseite wertet Google als Soft 404); `/terms` bleibt.
 * Die Zuordnung liegt als JSON daneben, damit auch tools/smoke.mjs sie liest. Jedes Ziel
 * muss eine Seite sein, die es gibt.
 */

import { FEATURES, STORE } from "../config";
import data from "./legacy-redirects.data.json";
import handleData from "./handle-redirects.data.json";
import { categoryPath } from "./category-url";

/**
 * Odoo-ID -> Handle, mit führendem Schrägstrich ein Pfad. Odoo ignorierte den Slug, es
 * zählt nur die ID.
 */
export const ODOO_PRODUCTS: Readonly<Record<string, string>> = data.produkte;

/** Ziele, die es im Admin gibt, die aber noch nicht veröffentlicht sind. */
export const UNPUBLISHED_TARGETS: readonly string[] = data.unveroeffentlicht;

/** `?variant=` fällt weg: die Varianten-IDs des alten Produkts gibt es am Ziel nicht. */
export const RENAMED_HANDLES: Readonly<Record<string, string>> = handleData.handles;

const RENAMED = new Map(Object.entries(RENAMED_HANDLES));

/** Zusammengelegte oder umbenannte Kategorien. */
export const RENAMED_CATEGORIES: Readonly<Record<string, string>> = handleData.kategorien;

/**
 * 301-Ziel für `/?kategorie=<handle>`, andere Parameter bleiben. Umbenannte Kategorien
 * landen im selben Sprung auf dem heutigen Handle, aber nur bei `enabled`: die Tabelle
 * gehört zu jibbit.
 */
export function categoryRedirectLocation(
  pathname: string,
  search: string,
  enabled: boolean = FEATURES.legacyOdooRedirects,
): string | null {
  if (pathname !== "/") return null;
  const params = new URLSearchParams(search);
  const handle = params.get("kategorie");
  if (!handle) return null;
  const neu = enabled ? RENAMED_CATEGORIES[handle] : undefined;
  params.delete("kategorie");
  const rest = params.toString();
  return categoryPath(neu ?? handle) + (rest ? `?${rest}` : "");
}

const PAGES: Record<string, string> = {
  "/shop": "/",
  "/contactus": "/service/kontakt",
  "/terms": "/agb",
  "/about-us": "/impressum",
  "/web/login": "/konto/anmelden",
  "/website/info": "/impressum",
};

/**
 * https://jibbit.ch/terms ist im Merchant Center als Rückgaberichtlinie hinterlegt und
 * muss dort eine Seite liefern (app/terms/page.tsx). Mit Sprachpfad gibt es ein 301.
 */
export const KEPT_PATHS: ReadonlySet<string> = new Set(["/terms"]);

/** `/web/login` und `/website/info` stehen in PAGES und greifen vorher. */
const GONE = [
  /^\/shop\/cart(?:\/|$)/,
  /^\/shop\/change_pricelist(?:\/|$)/,
  /^\/shop\/(?:checkout|payment|confirmation|address|wishlist)(?:\/|$)/,
  /^\/web(?:\/|$)/,
  /^\/website(?:\/|$)/,
  /^\/blog(?:\/|$)/,
];

/**
 * Odoos Sprachpfade (`/en`, `/fr_CH`). Ein Muster statt einer Liste, weil die Search
 * Console laufend weitere kennt. Trifft keine eigene Route; ein Test prüft das gegen
 * `app/`.
 */
export const LANGUAGE_PREFIX = /^\/[a-z]{2}(?:_[A-Z]{2})?(?=\/|$)/;

const PRODUCT_PATH = /^\/shop\/[^/]+-(\d+)$/;
const HANDLE_PATH = /^\/products\/([^/]+)$/;
function isShopDomain(domain: string): boolean {
  return domain === STORE.domain || domain.endsWith(`.${STORE.domain}`);
}

export function isLegacyDomain(
  domain: string,
  enabled: boolean = FEATURES.legacyOdooRedirects,
): boolean {
  return enabled && isShopDomain(domain);
}

/**
 * Nur diese Parameter überleben die Weiterleitung. Erlaubnisliste, weil Odoos Parameter
 * niemand vollständig aufzählen kann.
 */
const KEPT_PARAMS = /^(?:utm_[a-z_]+|gclid|gbraid|wbraid|fbclid|msclkid)$/;

export type LegacyAnswer =
  | { kind: "redirect"; location: string }
  | { kind: "gone" };

const GONE_MARK = Symbol("gone");

function resolve(pathname: string): string | typeof GONE_MARK | null {
  const product = PRODUCT_PATH.exec(pathname);
  if (product) {
    const target = ODOO_PRODUCTS[product[1]];
    if (!target) return "/";
    return target.startsWith("/") ? target : `/products/${target}`;
  }
  // Gross geschriebene Handles gleich mit, das spart einen Sprung.
  const handle = HANDLE_PATH.exec(pathname);
  if (handle) {
    const renamed = RENAMED.get(handle[1].toLowerCase());
    return renamed ? `/products/${renamed}` : null;
  }
  const page = PAGES[pathname];
  if (page) return page;
  if (GONE.some((pattern) => pattern.test(pathname))) return GONE_MARK;
  return pathname.startsWith("/shop/") ? "/" : null;
}

function resolveWithLanguage(pathname: string): string | typeof GONE_MARK | null {
  if (!LANGUAGE_PREFIX.test(pathname)) {
    return KEPT_PATHS.has(pathname) ? null : resolve(pathname);
  }
  const german = pathname.replace(LANGUAGE_PREFIX, "") || "/";
  return resolve(german) ?? german;
}

/** Ziel für einen alten Pfad dieser Domain, sonst `null`. */
export function legacyRedirect(
  domain: string,
  pathname: string,
  enabled?: boolean,
): string | null {
  if (!isLegacyDomain(domain, enabled)) return null;
  const target = resolveWithLanguage(pathname);
  return typeof target === "string" ? target : null;
}

export function legacyGone(domain: string, pathname: string, enabled?: boolean): boolean {
  return isLegacyDomain(domain, enabled) && resolveWithLanguage(pathname) === GONE_MARK;
}

/**
 * `kategorie` bleibt nur auf /shop erhalten: das war die frühere Katalogadresse dieses
 * Shops, kein Odoo-Parameter.
 */
export function legacyRedirectLocation(
  domain: string,
  pathname: string,
  search: string,
  enabled?: boolean,
): string | null {
  const target = legacyRedirect(domain, pathname, enabled);
  if (!target) return null;

  const old = new URLSearchParams(search);
  const ownCatalogue = pathname === "/shop" && target === "/";
  const kategorie = ownCatalogue ? old.get("kategorie") : null;
  const url = new URL(
    kategorie ? categoryPath(RENAMED_CATEGORIES[kategorie] ?? kategorie) : target,
    "https://x.invalid",
  );
  for (const [key, value] of old) {
    if (url.searchParams.has(key)) continue;
    if (KEPT_PARAMS.test(key)) url.searchParams.append(key, value);
  }
  return url.pathname + url.search;
}

export function legacyAnswer(
  domain: string,
  pathname: string,
  search: string,
  enabled?: boolean,
): LegacyAnswer | null {
  const location = legacyRedirectLocation(domain, pathname, search, enabled);
  if (location) return { kind: "redirect", location };
  return legacyGone(domain, pathname, enabled) ? { kind: "gone" } : null;
}
