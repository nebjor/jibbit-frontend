import type { MetadataRoute } from "next";
import { getTenantContext } from "@/lib/tenant/context";
import { isSiteIndexable } from "@/lib/seo/indexing";

export default async function robots(): Promise<MetadataRoute.Robots> {
  // Zuerst der Mandant: der Zugriff auf den Header hält die Route dynamisch. Sonst fröre
  // der Build SITE_INDEXABLE ein.
  const tenant = await getTenantContext();

  if (!isSiteIndexable()) {
    // Gesperrt und trotzdem `Allow: /`: ein `Disallow` verbietet nur das Abrufen. Google
    // sähe das noindex dann nie und behielte bekannte Adressen im Index.
    return { rules: { userAgent: "*", allow: "/" } };
  }

  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `https://${tenant.theme.domain}/sitemap.xml`,
  };
}
