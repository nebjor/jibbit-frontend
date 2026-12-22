/**
 * Absichtlich KEINE Weiterleitung: https://jibbit.ch/terms ist im Google Merchant Center
 * als Rückgaberichtlinie hinterlegt und muss dort eine Seite liefern. Dieselbe Seite wie
 * /agb, samt Canonical auf /agb.
 * Sobald dort /service/rueckgabe steht, kann diese Datei weg und `/terms` in
 * lib/seo/legacy-redirects.ts ein 301 werden (`KEPT_PATHS`).
 */
export { default, metadata } from "../agb/page";
