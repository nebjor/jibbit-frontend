export interface TenantTheme {
  storeName: string;
  /** Öffentliche Domain für kanonische Adressen. */
  domain: string;
  /** Entspricht `--c-ground`. */
  themeColor: string;
}

export interface TenantConfig {
  id: string;
  /** Klein geschrieben, ohne Port. */
  host: string;
  backendUrl: string;
  publishableKey: string;
  theme: TenantTheme;
}
