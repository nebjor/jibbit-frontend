"use client";

import { openConsentSettings } from "@/lib/consent/client";
import styles from "./CookieSettingsLink.module.css";

export function CookieSettingsLink() {
  return (
    <button
      type="button"
      className={styles.link}
      onClick={openConsentSettings}
    >
      Cookie-Einstellungen
    </button>
  );
}
