/**
 * Warenkorb gegen Medusa, nur über Server Actions: Publishable Key und Backend-Adresse
 * hängen am Mandanten und dürfen nicht ins Browser-Bundle.
 * Fehler sind Rückgabewerte, keine Exceptions; die Seite muss auch ohne Backend rendern.
 */

import "server-only";

import type Medusa from "@medusajs/js-sdk";
import { getSdkForTenant, isBackendConfigured } from "@/lib/medusa";
import { getTenantContext } from "@/lib/tenant/context";
import { getCurrentRegionId } from "@/lib/data";
import type { TenantConfig } from "@/lib/tenant/types";
import { toCartState } from "./adapter";
import { refreshAktionIfNeeded } from "./aktion-refresh";
import { applyAvailability, fetchAvailability } from "./availability";
import { describeInsufficientInventory } from "./stock-error";
import { clearCartId, readCartId, writeCartId } from "./cookie";
import {
  planAdd,
  planCorrectionAfterCreate,
  planRemove,
  planSetQuantity,
  type CartMutation,
} from "./plan";
import {
  NETWORK_ERROR,
  describeCartFailure,
  droppedNotice,
  rebuildCart,
  staleVariantIds,
} from "./recover";
import { EMPTY_CART, type CartActionResult, type CartState } from "./types";

/**
 * Eine Feldliste für alle Aufrufe. Nur `+` und `*`, sie ergänzen Medusas Standardauswahl
 * statt sie zu ersetzen. `items.total` fehlt dort und müsste sonst selbst gerechnet
 * werden.
 */
const CART_FIELDS =
  "+discount_total,+items.total,+items.original_total,*payment_collection,+customer_id,+shipping_methods.data";

const UNAVAILABLE_ITEM =
  "Dieser Artikel ist leider nicht mehr erhältlich. Lade die Seite neu, um das aktuelle Sortiment zu sehen.";

function isNotFound(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    (error as { status?: number }).status === 404
  );
}

/**
 * Das SDK meldet jeden Serverfehler als «An unknown error occurred.»; Status und Antwort
 * hängen als eigene Felder daran.
 * Nie Kopfzeilen oder Anfragerumpf loggen: dort stehen Schlüssel und Adressdaten.
 */
function logCartError(where: string, error: unknown) {
  const parts: string[] = [
    error instanceof Error ? error.message : String(error),
  ];

  const e = (error ?? {}) as Record<string, unknown>;

  const status = e.status ?? e.statusCode;
  if (status != null) parts.push(`status=${String(status)}`);

  const type = e.type ?? e.code;
  if (type != null) parts.push(`type=${String(type)}`);

  // Das SDK legt die Serverantwort je nach Pfad unterschiedlich ab.
  const body = e.response ?? e.body ?? e.data;
  if (body != null) {
    let rendered: string;
    try {
      rendered = typeof body === "string" ? body : JSON.stringify(body);
    } catch {
      rendered = String(body);
    }
    // Deckeln, damit ein HTML-Fehlerdokument das Log nicht flutet.
    parts.push(`response=${rendered.slice(0, 500)}`);
  }

  console.error(`[cart] ${where}: ${parts.join(" | ")}`);
}

interface CartContext {
  tenant: TenantConfig;
  sdk: Medusa;
}

async function cartContext(): Promise<CartContext | null> {
  const tenant = await getTenantContext();
  if (!isBackendConfigured(tenant)) return null;
  return { tenant, sdk: getSdkForTenant(tenant) };
}

/**
 * Nur lesend, weil das Layout es bei jedem Rendern aufruft und `cookies().set()` dort
 * wirft. Eine unbekannte ID ergibt einen leeren Warenkorb.
 */
/** Ein Fehler hier darf den Warenkorb nie blockieren; Medusa prüft beim Abschluss. */
export async function withStock(
  sdk: Medusa,
  state: CartState,
): Promise<CartState> {
  if (!state.lines.length) return state;
  try {
    const availability = await fetchAvailability(
      sdk,
      state.lines.map((l) => l.productId ?? ""),
      await getCurrentRegionId(),
    );
    return applyAvailability(state, availability);
  } catch (error) {
    logCartError("stock", error);
    return state;
  }
}

export async function readCartState(): Promise<CartState> {
  const cartId = await readCartId();
  if (!cartId) return EMPTY_CART;

  const ctx = await cartContext();
  if (!ctx) return EMPTY_CART;

  try {
    const { cart: geladen } = await ctx.sdk.store.cart.retrieve(cartId, {
      fields: CART_FIELDS,
    });
    // Ein abgeschlossener Warenkorb ist eine Bestellung.
    if (geladen.completed_at) return EMPTY_CART;
    // Medusa rechnet Aktionen nur beim Schreiben neu (./aktion.ts).
    const cart = await refreshAktionIfNeeded(ctx.sdk, geladen, CART_FIELDS);
    return await withStock(ctx.sdk, toCartState(cart));
  } catch (error) {
    if (!isNotFound(error)) logCartError("retrieve", error);
    return EMPTY_CART;
  }
}

/** Legt bei Bedarf einen an, nur für Actions. */
async function getOrCreateCart(
  ctx: CartContext,
): Promise<{ id: string; state: CartState }> {
  const existing = await readCartId();

  if (existing) {
    try {
      const { cart } = await ctx.sdk.store.cart.retrieve(existing, {
        fields: CART_FIELDS,
      });
      if (!cart.completed_at) return { id: cart.id, state: toCartState(cart) };
      // Abgeschlossen: unten einen neuen beginnen.
    } catch (error) {
      if (!isNotFound(error)) throw error;
      // Unbekannte ID (Backend zurückgesetzt, anderer Mandant): neu beginnen.
    }
  }

  const regionId = await getCurrentRegionId();
  const { cart } = await ctx.sdk.store.cart.create(
    regionId ? { region_id: regionId } : {},
    { fields: CART_FIELDS },
  );
  await writeCartId(cart.id);
  return { id: cart.id, state: toCartState(cart) };
}

export interface RecoveredCart {
  id: string;
  state: CartState;
  notice: string;
}

/**
 * Ersetzt einen blockierten Warenkorb (./recover.ts) samt Cookie. `null`, wenn der
 * Fehler andere Gründe hat oder es misslingt.
 */
export async function recoverStaleCart(
  ctx: CartContext,
  error: unknown,
): Promise<RecoveredCart | null> {
  const knownDead = staleVariantIds(error);
  if (knownDead === null) return null;

  const cartId = await readCartId();
  if (!cartId) return null;

  try {
    const { cart: stale } = await ctx.sdk.store.cart.retrieve(cartId, {
      fields: CART_FIELDS,
    });
    if (stale.completed_at) return null;

    // Abgelehnt wurde die neue Variante, keine im Warenkorb.
    const inCart = new Set((stale.items ?? []).map((i) => i.variant_id));
    if (knownDead.length > 0 && !knownDead.some((v) => inCart.has(v))) {
      return null;
    }

    const regionId = await getCurrentRegionId();
    const { cart, dropped } = await rebuildCart(ctx.sdk, stale, {
      regionId,
      knownDead,
      fields: CART_FIELDS,
    });
    await writeCartId(cart.id);

    console.warn(
      `[cart] cart ${stale.id} was blocked by unavailable variants ` +
        `(${knownDead.join(", ") || "unnamed"}) — rebuilt as ${cart.id}, ` +
        `${dropped.length} line(s) dropped`,
    );

    const state = toCartState(cart);
    return { id: cart.id, state, notice: droppedNotice(dropped, state.count) };
  } catch (rebuildError) {
    logCartError("recover", rebuildError);
    return null;
  }
}

function failureMessage(error: unknown, state?: CartState): string {
  const stock = describeInsufficientInventory(error, state?.lines ?? []);
  if (stock) return stock;
  return staleVariantIds(error) !== null ? UNAVAILABLE_ITEM : describeCartFailure(error);
}

async function applyMutation(
  ctx: CartContext,
  cartId: string,
  mutation: CartMutation,
): Promise<CartState | null> {
  switch (mutation.kind) {
    case "create": {
      const { cart } = await ctx.sdk.store.cart.createLineItem(
        cartId,
        { variant_id: mutation.variantId, quantity: mutation.quantity },
        { fields: CART_FIELDS },
      );
      return toCartState(cart);
    }
    case "update": {
      const { cart } = await ctx.sdk.store.cart.updateLineItem(
        cartId,
        mutation.itemId,
        { quantity: mutation.quantity },
        { fields: CART_FIELDS },
      );
      return toCartState(cart);
    }
    case "delete": {
      await ctx.sdk.store.cart.deleteLineItem(cartId, mutation.itemId);
      // Die Antwort aufs Löschen hat eine andere Form.
      const { cart } = await ctx.sdk.store.cart.retrieve(cartId, {
        fields: CART_FIELDS,
      });
      return toCartState(cart);
    }
    case "noop":
      return null;
  }
}

/**
 * `plan` bekommt den Stand vom Server, nicht den des Browsers: der kann veraltet sein
 * (./plan.ts).
 */
async function mutate(
  plan: (cart: CartState) => CartMutation,
  where: string,
): Promise<CartActionResult> {
  const ctx = await cartContext();
  if (!ctx) {
    return {
      ok: false,
      message: "Der Shop ist noch nicht mit dem Backend verbunden.",
      cart: EMPTY_CART,
    };
  }

  try {
    const { id, state } = await getOrCreateCart(ctx);
    const next = await applyPlan(ctx, id, state, plan);
    return { ok: true, cart: await withStock(ctx.sdk, next) };
  } catch (error) {
    logCartError(where, error);
    const recovered = await recoverStaleCart(ctx, error);
    if (recovered) {
      try {
        const next = await applyPlan(ctx, recovered.id, recovered.state, plan);
        const cart = await withStock(ctx.sdk, next);
        return { ok: true, cart, notice: recovered.notice };
      } catch (retryError) {
        logCartError(`${where}:after-recover`, retryError);
        return {
          ok: false,
          message: `${recovered.notice} ${failureMessage(retryError)}`,
          cart: recovered.state,
        };
      }
    }

    const current = await readCartState();
    return { ok: false, message: failureMessage(error, current), cart: current };
  }
}

async function applyPlan(
  ctx: CartContext,
  id: string,
  state: CartState,
  plan: (cart: CartState) => CartMutation,
): Promise<CartState> {
  const mutation = plan(state);
  const next = await applyMutation(ctx, id, mutation);
  if (!next) return state;

  // Siehe planCorrectionAfterCreate.
  if (mutation.kind === "create") {
    const line = next.lines.find((l) => l.variantId === mutation.variantId);
    const correction = planCorrectionAfterCreate(line, mutation.quantity);
    if (correction.kind !== "noop") {
      console.warn(
        `[cart] line for variant ${mutation.variantId} was merged by Medusa — re-pricing at the merged quantity`,
      );
      const corrected = await applyMutation(ctx, id, correction);
      if (corrected) return corrected;
    }
  }

  return next;
}

export function addLineToCart(
  variantId: string,
  quantity: number,
): Promise<CartActionResult> {
  return mutate((cart) => planAdd(cart.lines, variantId, quantity), "addLine");
}

export function setLineQuantity(
  variantId: string,
  quantity: number,
): Promise<CartActionResult> {
  return mutate(
    (cart) => planSetQuantity(cart.lines, variantId, quantity),
    "setQuantity",
  );
}

export function removeCartLine(variantId: string): Promise<CartActionResult> {
  return mutate((cart) => planRemove(cart.lines, variantId), "removeLine");
}

/** Medusa hat keine Route zum Leeren. */
export async function clearCart(): Promise<CartActionResult> {
  const ctx = await cartContext();
  const cartId = await readCartId();
  if (!ctx || !cartId) return { ok: true, cart: EMPTY_CART };

  try {
    const current = await readCartState();
    for (const line of current.lines) {
      try {
        await ctx.sdk.store.cart.deleteLineItem(cartId, line.id);
      } catch (error) {
        // Schon weg, etwa durch einen zweiten Tab: genau das war gewollt.
        if (!isNotFound(error)) throw error;
      }
    }
    const { cart } = await ctx.sdk.store.cart.retrieve(cartId, {
      fields: CART_FIELDS,
    });
    return { ok: true, cart: toCartState(cart) };
  } catch (error) {
    logCartError("clear", error);
    // Ein blockierter Warenkorb lässt sich nicht zeilenweise leeren.
    if (staleVariantIds(error) !== null) {
      await clearCartId();
      return { ok: true, cart: EMPTY_CART };
    }
    return { ok: false, message: describeCartFailure(error), cart: await readCartState() };
  }
}

export {
  CART_FIELDS,
  NETWORK_ERROR,
  cartContext,
  describeCartFailure,
  isNotFound,
  logCartError,
};
export type { CartContext };

export async function currentCartId(): Promise<string | null> {
  return readCartId();
}

export { clearCartId };
