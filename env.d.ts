/// <reference types="vite/client" />

interface Window {
  __WEBADMIN_CONFIG__?: {
    /** Базовый URL API. Пустая строка — корень текущего origin. */
    apiBaseUrl?: string
  }
}
