import { afterEach, describe, expect, it, vi } from "vitest"
import type { CartState } from "@/lib/cart/types"
import { EMPTY_CART } from "@/lib/cart/types"

/**
 * Kontopflicht an der Kasse: Umleitung mit Rückweg `?next=/checkout`, und der Warenkorb
 * bleibt dabei unangetastet.
 */

class RedirectSignal extends Error {
  constructor(public readonly to: string) {
    super(`redirect:${to}`)
  }
}

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new RedirectSignal(to)
  },
}))

const mocks = vi.hoisted(() => ({
  readCartState: vi.fn(),
  readSessionToken: vi.fn(),
  getCurrentCustomer: vi.fn(),
  getAddresses: vi.fn(),
}))

// Nur Lesefunktionen: riefe die Seite eine Änderung auf, fiele der Test um.
vi.mock("@/lib/cart/server", () => ({ readCartState: mocks.readCartState }))
vi.mock("@/lib/auth/session", () => ({ readSessionToken: mocks.readSessionToken }))
vi.mock("@/lib/auth/customer", () => ({
  getCurrentCustomer: mocks.getCurrentCustomer,
  getAddresses: mocks.getAddresses,
}))
vi.mock("@/components/checkout/CheckoutFlow", () => ({
  CheckoutFlow: () => null,
}))

const { default: CheckoutPage } = await import("./page")
const { CheckoutFlow } = await import("@/components/checkout/CheckoutFlow")
const { TrackCheckoutStarted } = await import(
  "@/components/analytics/TrackCheckoutStarted"
)

/** Die Seite rendert ein Fragment; das hier holt die Props eines Kindes heraus. */
/* eslint-disable @typescript-eslint/no-explicit-any */
function childProps(el: any, type: unknown) {
  const children = Array.isArray(el.props.children)
    ? el.props.children
    : [el.props.children]
  const child = children.find((c: any) => c?.type === type)
  expect(child).toBeDefined()
  return child.props
}
function flowProps(el: any) {
  return childProps(el, CheckoutFlow)
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const VOLLER_KORB: CartState = {
  ...EMPTY_CART,
  id: "cart_1",
  count: 3,
  subtotal: 42,
  total: 42,
}

const KUNDIN = {
  id: "cus_1",
  email: "jana@example.ch",
  firstName: "Jana",
  lastName: "Muster",
  phone: "",
  companyName: "",
  importedFromOdoo: false,
}

const KONTO_ADRESSE = {
  id: "addr_1",
  label: "",
  firstName: "Jana",
  lastName: "Muster",
  company: "",
  address1: "Bahnhofstrasse 1",
  address2: "",
  postalCode: "8001",
  city: "Zürich",
  countryCode: "ch",
  phone: "",
  isDefaultShipping: true,
  isDefaultBilling: true,
}

function setup({
  cart = VOLLER_KORB,
  session = null as string | null,
  pflicht = "true",
}: { cart?: CartState; session?: string | null; pflicht?: string } = {}) {
  vi.stubEnv("CHECKOUT_REQUIRE_ACCOUNT", pflicht)
  mocks.readCartState.mockResolvedValue(cart)
  mocks.readSessionToken.mockResolvedValue(session)
  mocks.getCurrentCustomer.mockResolvedValue(null)
  mocks.getAddresses.mockResolvedValue([])
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("Kasse — Zugangsprüfung", () => {
  it("schickt Unangemeldete zur Anmeldung, mit Rückweg genau hierher", async () => {
    setup({ session: null })
    const err = await CheckoutPage().catch((e: unknown) => e)
    expect(err).toBeInstanceOf(RedirectSignal)
    expect((err as RedirectSignal).to).toBe("/konto/anmelden?next=%2Fcheckout")
  })

  it("fasst den Warenkorb bei der Umleitung nicht an — nur lesen", async () => {
    setup({ session: null })
    await CheckoutPage().catch(() => undefined)
    expect(mocks.readCartState).toHaveBeenCalledTimes(1)
  })

  it("prüft erst den Warenkorb: leer heisst Startseite, nicht Anmeldung", async () => {
    setup({ cart: EMPTY_CART, session: null })
    const err = await CheckoutPage().catch((e: unknown) => e)
    expect((err as RedirectSignal).to).toBe("/")
  })

  it("lässt Angemeldete durch", async () => {
    setup({ session: "token" })
    const el = await CheckoutPage()
    expect(flowProps(el).initialCart).toEqual(VOLLER_KORB)
  })

  it("lässt bei abgeschaltetem Schalter auch Gäste durch", async () => {
    setup({ session: null, pflicht: "false" })
    const el = await CheckoutPage()
    expect(flowProps(el).initialCart).toEqual(VOLLER_KORB)
    expect(flowProps(el).prefillAddress).toBeNull()
  })

  it("gibt der Analyse nur Zahlen und Handles mit — nie E-Mail oder Adresse", async () => {
    // Das Analyse-Kind darf E-Mail und Adresse nicht sehen (lib/analytics/events.ts).
    setup({
      session: "token",
      cart: {
        ...VOLLER_KORB,
        email: "jana@example.ch",
        hasShippingAddress: true,
        address: {
          firstName: "Jana",
          lastName: "Muster",
          address1: "Bahnhofstrasse 1",
          postalCode: "8001",
          city: "Zürich",
          countryCode: "ch",
        },
      },
    })
    const el = await CheckoutPage()
    const analytics = childProps(el, TrackCheckoutStarted)
    expect(analytics).toEqual({
      itemCount: 3,
      goodsValue: 42,
      currency: "CHF",
      products: [],
    })
    expect(JSON.stringify(analytics)).not.toContain("jana@example.ch")
    expect(JSON.stringify(analytics)).not.toContain("Bahnhofstrasse")
  })
})

describe("Kasse — Vorausfüllen aus dem Konto", () => {
  it("übergibt E-Mail und hinterlegte Adresse an den Adressschritt", async () => {
    setup({ session: "token" })
    mocks.getCurrentCustomer.mockResolvedValue(KUNDIN)
    mocks.getAddresses.mockResolvedValue([KONTO_ADRESSE])

    const el = await CheckoutPage()
    expect(flowProps(el).prefillEmail).toBe("jana@example.ch")
    expect(flowProps(el).prefillAddress).toMatchObject({
      firstName: "Jana",
      lastName: "Muster",
      address1: "Bahnhofstrasse 1",
      postalCode: "8001",
      city: "Zürich",
      countryCode: "ch",
    })
  })

  it("nach Anmeldung mit vollem Warenkorb: Korb unverändert UND Adresse ausgefüllt", async () => {
    // Rückweg aus der Anmeldung.
    setup({ session: "token" })
    mocks.getCurrentCustomer.mockResolvedValue(KUNDIN)
    mocks.getAddresses.mockResolvedValue([KONTO_ADRESSE])

    const el = await CheckoutPage()
    expect(flowProps(el).initialCart).toEqual(VOLLER_KORB)
    expect(flowProps(el).initialCart.count).toBe(3)
    expect(flowProps(el).prefillAddress?.address1).toBe("Bahnhofstrasse 1")
  })

  it("fragt das Konto nicht ab, wenn der Cart schon Adresse und E-Mail trägt", async () => {
    setup({
      session: "token",
      cart: {
        ...VOLLER_KORB,
        email: "jana@example.ch",
        hasShippingAddress: true,
        address: {
          firstName: "Jana",
          lastName: "Muster",
          address1: "Bahnhofstrasse 1",
          postalCode: "8001",
          city: "Zürich",
          countryCode: "ch",
        },
      },
    })
    const el = await CheckoutPage()
    expect(mocks.getCurrentCustomer).not.toHaveBeenCalled()
    expect(flowProps(el).prefillAddress).toBeNull()
  })

  it("kommt ohne hinterlegte Adresse mit leerem Formular klar", async () => {
    setup({ session: "token" })
    mocks.getCurrentCustomer.mockResolvedValue(KUNDIN)
    mocks.getAddresses.mockResolvedValue([])

    const el = await CheckoutPage()
    expect(flowProps(el).prefillEmail).toBe("jana@example.ch")
    expect(flowProps(el).prefillAddress).toBeNull()
  })
})
