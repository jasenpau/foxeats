import type { Table } from 'dexie'
import { currentDb, type SyncedTables, type TableName } from '@/lib/db'
import type { SyncedRecord } from '@/lib/models'
import { pb } from '@/lib/pocketbase'
import { requestSync } from '@/lib/sync'
import { timestampAfter, toTimestamp } from '@/lib/timestamp'

/*
 * The only way to change synced data. Every write goes to the local store and the
 * outbox together, so it works offline and is never missed by sync. To make several
 * changes at once, wrap the calls in a Dexie transaction that includes `outbox`.
 */

const ID_LENGTH = 15
const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'

/** A record without its sync fields, which are filled in here. */
export type RecordFields<N extends TableName> = Omit<SyncedTables[N], keyof SyncedRecord>

/** A PocketBase-compatible record ID, so records created offline keep their ID. */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_LENGTH))
  return Array.from(bytes, (byte) => ID_ALPHABET[byte % ID_ALPHABET.length]).join('')
}

async function write<N extends TableName>(name: N, id: string, build: (existing?: SyncedTables[N]) => SyncedTables[N]) {
  const db = currentDb()
  const table = db[name] as unknown as Table<SyncedTables[N], string>
  const record = await db.transaction('rw', table, db.outbox, async () => {
    const next = build(await table.get(id))
    await table.put(next)
    await db.outbox.put({ table: name, id })
    return next
  })
  requestSync()
  return record
}

/** Creates a record. `user_settings` must use the user's ID as its `id`; for others, leave it out. */
export function createRecord<N extends TableName>(name: N, fields: RecordFields<N>, id = newId()): Promise<SyncedTables[N]> {
  return write(name, id, (existing) => {
    if (existing) throw new Error(`${name}/${id} already exists`)
    return { ...fields, id, client_updated_at: toTimestamp(Date.now()), deleted: false } as unknown as SyncedTables[N]
  })
}

/** Changes the given fields. For Foods, `updated_by` is set automatically. */
export function updateRecord<N extends TableName>(
  name: N,
  id: string,
  changes: Partial<RecordFields<N>> & { deleted?: boolean },
): Promise<SyncedTables[N]> {
  return write(name, id, (existing) => {
    if (!existing) throw new Error(`${name}/${id} not found`)
    return {
      ...existing,
      ...changes,
      ...(name === 'food_items' && { updated_by: pb.authStore.record?.id }),
      client_updated_at: timestampAfter(existing.client_updated_at),
    }
  })
}

/** Soft deletes a record, so the deletion can sync. Undo with `restoreRecord`. */
export function deleteRecord(name: TableName, id: string) {
  return updateRecord(name, id, { deleted: true })
}

export function restoreRecord(name: TableName, id: string) {
  return updateRecord(name, id, { deleted: false })
}
