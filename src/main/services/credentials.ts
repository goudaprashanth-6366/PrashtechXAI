import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { app, safeStorage } from 'electron'
import type { ProviderId } from '@shared/types'
import { PROVIDER_ENV } from '@shared/constants'

interface Vault {
  // provider -> base64 of safeStorage-encrypted key
  [provider: string]: string
}

function vaultPath(): string {
  return join(app.getPath('userData'), 'secure', 'credentials.vault')
}

function loadVault(): Vault {
  const p = vaultPath()
  if (!existsSync(p)) return {}
  try {
    return JSON.parse(readFileSync(p, 'utf8')) as Vault
  } catch {
    return {}
  }
}

function saveVault(v: Vault): void {
  const p = vaultPath()
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify(v), { mode: 0o600 })
}

export function isEncryptionAvailable(): boolean {
  try {
    return safeStorage.isEncryptionAvailable()
  } catch {
    return false
  }
}

/** Read an authorized environment variable for a provider, if present. */
export function envKeyFor(provider: ProviderId): { value: string; var: string } | null {
  for (const name of PROVIDER_ENV[provider]) {
    const val = process.env[name]
    if (val && val.trim().length > 0) return { value: val.trim(), var: name }
  }
  return null
}

/**
 * Resolve the active key for a provider. Precedence:
 * 1. Securely stored key (user-entered, encrypted at rest)
 * 2. Authorized environment variable
 * Returns null if neither is available.
 */
export function getKey(provider: ProviderId): { key: string; fromEnv: boolean } | null {
  const vault = loadVault()
  const enc = vault[provider]
  if (enc && isEncryptionAvailable()) {
    try {
      const buf = Buffer.from(enc, 'base64')
      const key = safeStorage.decryptString(buf)
      if (key) return { key, fromEnv: false }
    } catch {
      /* fall through to env */
    }
  }
  const env = envKeyFor(provider)
  if (env) return { key: env.value, fromEnv: true }
  return null
}

export function hasStoredKey(provider: ProviderId): boolean {
  return Boolean(loadVault()[provider])
}

export function storeKey(provider: ProviderId, key: string): void {
  if (!isEncryptionAvailable()) {
    throw new Error('OS secure storage is unavailable; cannot store the API key safely.')
  }
  const vault = loadVault()
  const enc = safeStorage.encryptString(key).toString('base64')
  vault[provider] = enc
  saveVault(vault)
}

export function removeKey(provider: ProviderId): void {
  const vault = loadVault()
  delete vault[provider]
  saveVault(vault)
}

export function keySource(provider: ProviderId): 'stored' | 'env' | 'none' {
  if (hasStoredKey(provider)) return 'stored'
  if (envKeyFor(provider)) return 'env'
  return 'none'
}
