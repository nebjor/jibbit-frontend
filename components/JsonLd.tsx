import { serializeJsonLd } from "@/lib/seo/jsonld";

/**
 * Absichtlich kein `next/script`: ein nachgeladener Block stünde nicht im HTML, das
 * Crawler lesen. Immer über `serializeJsonLd`, nie über blankes `JSON.stringify`.
 */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
