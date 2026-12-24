import type { PrashtechAPI } from '@shared/types'

declare global {
  interface Window {
    prashtech: PrashtechAPI
  }
}

export {}
