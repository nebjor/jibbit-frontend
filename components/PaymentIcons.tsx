import styles from "./PaymentIcons.module.css";
import {
  ApplePayLogo,
  GooglePayLogo,
  MastercardLogo,
  PostFinanceLogo,
  TwintLogo,
  VisaLogo,
} from "./PaymentLogos";

/** Die Kacheln bleiben absichtlich weiss (kein Token), damit die Markenfarben stimmen. */

const LOGOS = [
  { key: "twint", Logo: TwintLogo },
  { key: "visa", Logo: VisaLogo },
  { key: "mastercard", Logo: MastercardLogo },
  { key: "postfinance", Logo: PostFinanceLogo },
  { key: "applepay", Logo: ApplePayLogo },
  { key: "googlepay", Logo: GooglePayLogo },
] as const;

export function PaymentIcons() {
  return (
    <ul className={styles.list} aria-label="Zahlungsarten">
      {LOGOS.map(({ key, Logo }) => (
        <li key={key} className={styles.badge}>
          {/* Nicht jede Marke hat eine eigene Klasse. */}
          <Logo className={[styles.svg, styles[key]].filter(Boolean).join(" ")} />
        </li>
      ))}
    </ul>
  );
}
