import Link from "next/link"
import { redirect } from "next/navigation"
import { LogoutForm } from "@/components/account/AccountActions"
import { readSessionToken } from "@/lib/auth/session"
import styles from "../konto.module.css"

/**
 * Nur Bequemlichkeit, keine Sicherheitsgrenze: jede Server Action prüft die Sitzung
 * selbst, und das Backend prüft jedes Token.
 */
export default async function KontoLayout({
  children,
}: {
  children: React.ReactNode
}) {
  if (!(await readSessionToken())) {
    redirect("/konto/anmelden")
  }

  return (
    <div className={`page ${styles.shell}`}>
      <nav className={styles.nav} aria-label="Kontobereich">
        <Link href="/konto">Übersicht</Link>
        <Link href="/konto/bestellungen">Bestellungen</Link>
        <Link href="/konto/adressen">Adressen</Link>
        <Link href="/konto/profil">Profil</Link>
      </nav>

      {children}

      <div>
        <LogoutForm />
      </div>
    </div>
  )
}
