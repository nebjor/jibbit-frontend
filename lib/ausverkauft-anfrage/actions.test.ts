import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), konfiguriert: vi.fn() }))

vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": "203.0.113.7" }) }))
vi.mock("@/lib/tenant/context", () => ({ getTenantContext: async () => ({ id: "jibbit" }) }))
vi.mock("@/lib/medusa", () => ({
  isBackendConfigured: mocks.konfiguriert,
  getSdkForTenant: () => ({ client: { fetch: mocks.fetch } }),
}))

const { interesseMelden } = await import("./actions")
const { MELDUNG_DANKE, MELDUNG_FEHLER, MELDUNG_NEU_LADEN, MELDUNG_WIEDER_DA, MELDUNG_ZU_VIELE } =
  await import("./meldungen")

beforeEach(() => {
  mocks.fetch.mockReset().mockResolvedValue(undefined)
  mocks.konfiguriert.mockReset().mockReturnValue(true)
})

describe("interesseMelden", () => {
  it("schickt nur die Produkt-ID und die Besucheradresse für die Mengenbremse", async () => {
    expect(await interesseMelden("prod_1")).toEqual({ ok: true, message: MELDUNG_DANKE })
    expect(mocks.fetch).toHaveBeenCalledTimes(1)
    const [pfad, init] = mocks.fetch.mock.calls[0]
    expect(pfad).toBe("/store/ausverkauft-anfrage")
    expect(init.body).toEqual({ product_id: "prod_1" })
    expect(init.headers).toEqual({ accept: "text/plain", "x-jibbit-client-ip": "203.0.113.7" })
  })

  it.each([
    [429, MELDUNG_ZU_VIELE],
    [409, MELDUNG_WIEDER_DA],
    [404, MELDUNG_NEU_LADEN],
    [400, MELDUNG_NEU_LADEN],
    [502, MELDUNG_FEHLER],
    [undefined, MELDUNG_FEHLER],
  ])("Status %s: kein Dank, sondern die passende Meldung", async (status, message) => {
    mocks.fetch.mockRejectedValue(Object.assign(new Error("x"), { status }))
    expect(await interesseMelden("prod_1")).toEqual({ ok: false, message })
  })

  it("ohne Backend: Fehler statt falschem Dank", async () => {
    mocks.konfiguriert.mockReturnValue(false)
    expect(await interesseMelden("prod_1")).toEqual({ ok: false, message: MELDUNG_FEHLER })
    expect(mocks.fetch).not.toHaveBeenCalled()
  })
})
