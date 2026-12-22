/**
 * Google verlangt, dass Fragen und Antworten wortgleich sichtbar auf der Seite stehen;
 * sie rendert dieselbe Liste (`CategoryFaqList`).
 */

export interface FaqEntry {
  q: string;
  a: string;
}

export function faqJsonLd(faqs: readonly FaqEntry[]): Record<string, unknown> | undefined {
  if (faqs.length === 0) return undefined;
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}
