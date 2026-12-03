/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Empty = same origin (nginx proxies /api). Otherwise e.g. http://203.0.113.10:8080 */
  readonly VITE_API_BASE_URL?: string
  readonly VITE_BUSINESS_WHATSAPP?: string
  readonly VITE_BUSINESS_BKASH?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
