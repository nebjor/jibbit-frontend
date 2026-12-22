import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** Eigenständiger Server für das Docker-Image, ohne ganzes node_modules. */
  output: "standalone",

  /**
   * `next/image` schreibt das ganze srcset in den Preload; Breiten über 1920 px wären
   * hier nur Ballast.
   * `minimumCacheTTL`: 31 Tage sind gefahrlos, weil ein ersetztes Bild in Medusa eine
   * neue Adresse bekommt.
   */
  images: {
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [96, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 31,
  },

  /**
   * `images.remotePatterns` fehlt ABSICHTLICH: die Liste gilt ab dem Build,
   * Backend-Adressen der Mandanten stehen erst zur Laufzeit fest und sind meist nicht
   * öffentlich. `hostname: "**"` wäre ein offener Bildoptimierer.
   * Produktbilder kommen darum über den eigenen Pfad /media
   * (app/media/[...path]/route.ts). Für einen öffentlichen Objektspeicher gehörte der
   * Eintrag hierher.
   */
};

export default nextConfig;
