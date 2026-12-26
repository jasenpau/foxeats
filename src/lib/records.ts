import type { SyncedRecord } from '@/lib/models'

const ID_LENGTH = 15
const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'

/** A PocketBase-compatible record ID, so records created offline keep their ID. */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_LENGTH))
  return Array.from(bytes, (byte) => ID_ALPHABET[byte % ID_ALPHABET.length]).join('')
}

/**
 * The current UTC time as PocketBase writes it ("2026-01-31 12:00:00.000Z", with
 * a space instead of "T"), so local and synced timestamps compare as strings.
 */
export function timestamp(): string {
  return new Date().toISOString().replace('T', ' ')
}

/** Sync fields for a new record. On later changes, set `client_updated_at` to `timestamp()`. */
export function newSyncFields(): SyncedRecord {
  return { id: newId(), client_updated_at: timestamp(), deleted: false }
}
