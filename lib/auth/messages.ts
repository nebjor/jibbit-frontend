/**
 * Als Konstanten, damit ein Test prüfen kann, dass zwei Fälle wortgleich beantwortet
 * werden: ein Unterschied verriete, ob es ein Konto gibt.
 */

/** Einzige Antwort auf «Passwort vergessen», auch wenn das Backend nicht erreichbar ist. */
export const PASSWORT_RESET_ANGEFORDERT =
  "Wenn zu dieser Adresse ein Konto besteht, ist eine E-Mail mit einem Link unterwegs. " +
  "Der Link gilt 15 Minuten. Schau auch im Spam-Ordner nach."

/**
 * Einzige Antwort auf eine fehlgeschlagene Anmeldung. Der Hinweis auf den alten Shop
 * steht für alle da, sonst verriete er importierte Konten.
 */
export const ANMELDUNG_FEHLGESCHLAGEN =
  "E-Mail-Adresse oder Passwort stimmen nicht. " +
  "Kommst du aus unserem früheren Shop? Dann setz bitte einmalig ein neues Passwort — " +
  "Passwörter lassen sich technisch nicht übernehmen."

/** Backend nicht erreichbar, an Stellen, an denen das kein Geheimnis verrät. */
export const BACKEND_NICHT_ERREICHBAR =
  "Das hat gerade nicht geklappt. Bitte versuch es in einem Moment noch einmal."

export const EMAIL_UNGUELTIG = "Bitte gib eine gültige E-Mail-Adresse an."

export const PASSWORT_ZU_KURZ = `Das Passwort braucht mindestens ${8} Zeichen.`

export const PASSWOERTER_UNGLEICH = "Die beiden Passwörter stimmen nicht überein."

/** Verrät die Existenz des Kontos; ohne E-Mail-Bestätigung geht es nicht anders. */
export const KONTO_BESTEHT_BEREITS =
  "Mit dieser Adresse besteht bereits ein Konto. Melde dich an oder setz dein Passwort neu."

export const REGISTRIERUNG_FEHLGESCHLAGEN =
  "Das Konto liess sich nicht anlegen. Bitte versuch es noch einmal."

export const RESET_LINK_ABGELAUFEN =
  "Dieser Link gilt nicht mehr. Fordere auf der Anmeldeseite einen neuen an — " +
  "die Links sind aus Sicherheitsgründen nur 15 Minuten gültig."

export const RESET_LINK_FEHLT =
  "Dieser Aufruf enthält kein Token. Öffne den Link aus der E-Mail direkt, " +
  "ohne ihn abzutippen."

export const PASSWORT_GESETZT =
  "Passwort gespeichert. Du kannst dich jetzt damit anmelden."

export const PROFIL_GESPEICHERT = "Deine Angaben sind gespeichert."

export const ADRESSE_GESPEICHERT = "Die Adresse ist gespeichert."

export const ADRESSE_GELOESCHT = "Die Adresse ist gelöscht."

export const NICHT_ANGEMELDET =
  "Deine Sitzung ist abgelaufen. Bitte melde dich noch einmal an."

/** Medusa schreibt keine Mindestlänge vor. */
export const PASSWORT_MIN_LAENGE = 8
