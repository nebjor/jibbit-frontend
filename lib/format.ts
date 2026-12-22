import { STORE } from "./config";

/**
 * Eine Instanz je Modul: Intl.NumberFormat je Rendern zu bauen ist in Produktrastern
 * messbar langsam.
 */
const chf = new Intl.NumberFormat(STORE.locale, {
  style: "currency",
  currency: STORE.currency,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** «CHF 27.00» */
export function formatPrice(amount: number): string {
  return chf.format(amount);
}

/** «27.00» */
const bare = new Intl.NumberFormat(STORE.locale, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatAmount(amount: number): string {
  return bare.format(amount);
}

/** Für Bestellungen, die ihre eigene Währung mitbringen. */
const byCurrency = new Map<string, Intl.NumberFormat>();

export function formatMoney(amount: number, currency: string): string {
  const code = (currency || STORE.currency).toUpperCase();
  if (code === STORE.currency) return chf.format(amount);

  let fmt = byCurrency.get(code);
  if (!fmt) {
    try {
      fmt = new Intl.NumberFormat(STORE.locale, {
        style: "currency",
        currency: code,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    } catch {
      // Unbekannter Code: ein Währungszeichen darf keine Seite lahmlegen.
      fmt = bare;
    }
    byCurrency.set(code, fmt);
  }
  return fmt.format(amount);
}

/** Abgerundet; 0 ohne Rabatt. */
export function discountPercent(price: number, compareAt?: number): number {
  if (!compareAt || compareAt <= price) return 0;
  return Math.floor(((compareAt - price) / compareAt) * 100);
}

/** «+41764140890» -> «076 414 08 90». */
export function displayPhone(e164: string): string {
  const national = e164.replace(/^\+41/, "0");
  return national.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4");
}
