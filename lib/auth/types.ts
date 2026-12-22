/**
 * Nur, was eine Seite wirklich anzeigt (Datensparsamkeit, DSG Art. 6). Komponenten lesen
 * nie eine rohe Medusa-Entität.
 */

export interface CustomerView {
  id: string
  email: string
  firstName: string
  lastName: string
  phone: string
  companyName: string
  importedFromOdoo: boolean
}

export interface AddressView {
  id: string
  /** Frei wählbarer Name der Adresse, z.B. "Zuhause". */
  label: string
  firstName: string
  lastName: string
  company: string
  address1: string
  address2: string
  postalCode: string
  city: string
  /** ISO-3166-1 alpha-2, klein. "ch", "li", "de". */
  countryCode: string
  phone: string
  isDefaultShipping: boolean
  isDefaultBilling: boolean
}

export interface OrderLineView {
  id: string
  title: string
  variantTitle: string
  quantity: number
  /** Dezimalbetrag, nie durch 100 teilen. */
  total: number
}

export interface OrderView {
  id: string
  displayId: string
  createdAt: string
  status: string
  paymentStatus: string
  fulfillmentStatus: string
  /** Abholung im Laden statt Versand (lib/checkout/pickup.ts). */
  pickup: boolean
  currency: string
  total: number
  items: OrderLineView[]
}

export interface FormState {
  /** `null` = noch nichts abgeschickt. */
  ok: boolean | null
  message?: string
  /** Feldname -> Meldung. Nur für Eingaben, die der Browser nicht abfängt. */
  fieldErrors?: Record<string, string>
}

export const IDLE_FORM_STATE: FormState = { ok: null }
