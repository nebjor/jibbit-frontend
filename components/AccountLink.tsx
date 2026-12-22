import Link from "next/link"
import { readSessionToken } from "@/lib/auth/session"
import styles from "./AccountLink.module.css"

/**
 * Ohne Backend-Aufruf: steht auf jeder Seite, das Sitzungscookie genügt
 * (`readSessionToken` prüft auch den Ablauf).
 */
export async function AccountLink() {
  const token = await readSessionToken()

  return token ? (
    <Link href="/konto" className={styles.link}>
      Konto
    </Link>
  ) : (
    <Link href="/konto/anmelden" className={styles.link}>
      Anmelden
    </Link>
  )
}
