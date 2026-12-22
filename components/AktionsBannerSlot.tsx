import { getAktionen } from "@/lib/data";
import { heroAktion, produktHinweis, waehleBanner } from "@/lib/aktionen";
import { AktionsBanner } from "./AktionsBanner";

/** `getAktionen` wirft nie: ohne Backend kein Banner, aber auch keine Fehlerseite. */
export async function AktionsBannerSlot() {
  const alle = await getAktionen();
  const aktion = waehleBanner(alle);
  if (!aktion) return null;
  const hero = heroAktion(alle);
  return <AktionsBanner aktion={aktion} ausserStartseite={hero?.code === aktion.code} />;
}

/**
 * Medusa zieht den Rabatt erst im Warenkorb ab, der Preis auf der Produktseite bleibt
 * der reguläre. Nur bei einer Prozent-Aktion auf das ganze Sortiment.
 */
export async function AktionsHinweis({ className }: { className?: string }) {
  const text = produktHinweis(await getAktionen());
  return text ? (
    <p className={className} data-testid="aktions-hinweis">
      {text}
    </p>
  ) : null;
}
