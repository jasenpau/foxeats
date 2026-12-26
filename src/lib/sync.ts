import type { Table } from 'dexie'
import { ClientResponseError } from 'pocketbase'
import { currentDb, SYNCED_TABLES, type FoxeatsDb, type TableName } from '@/lib/db'
import type { SyncedRecord } from '@/lib/models'
import { pb } from '@/lib/pocketbase'
import { toTimestamp } from '@/lib/timestamp'

/*
 * Sync between the local store and PocketBase (E0-6).
 *
 * Changes are written locally and listed in the outbox (see records.ts). A sync
 * pulls everything that changed on the server, then pushes the outbox. The latest
 * edit wins, by `client_updated_at`; the server's API rules reject older ones.
 */

const PAGE_SIZE = 500
/** Collects a burst of changes or browser events into one sync. */
const DEBOUNCE_MS = 1000
/**
 * How far before the last pull to look again. The server sets `updated` slightly
 * before a record becomes readable, so one could otherwise be skipped for good.
 */
const PULL_OVERLAP_MS = 60_000

type ServerRecord = SyncedRecord & { updated: string }

/** A table without its specific record type; syncing only needs the common fields. */
function syncedTable(db: FoxeatsDb, name: TableName) {
  return db[name] as unknown as Table<SyncedRecord, string>
}

/** Requests use the token from the start of the sync, so switching accounts midway can't mix up data. */
function requestOptions(token: string) {
  return { headers: { Authorization: token }, requestKey: null }
}

function hasStatus(err: unknown, ...statuses: number[]): boolean {
  return err instanceof ClientResponseError && statuses.includes(err.status)
}

/** Saves the server's version locally, unless `keepLocal` says there is a newer unsynced change. */
async function storeServerRecord(
  db: FoxeatsDb,
  name: TableName,
  serverRecord: ServerRecord,
  keepLocal: (local: SyncedRecord) => boolean,
) {
  const table = syncedTable(db, name)
  await db.transaction('rw', table, db.outbox, async () => {
    const local = await table.get(serverRecord.id)
    const pending = await db.outbox.get([name, serverRecord.id])
    if (local && pending && keepLocal(local)) return
    // Skip writes that change nothing, so the UI doesn't re-render.
    if (local && !pending && local.updated === serverRecord.updated) return

    const record: Record<string, unknown> = { ...serverRecord }
    delete record.collectionId
    delete record.collectionName
    await table.put(record as unknown as SyncedRecord)
    await db.outbox.delete([name, serverRecord.id])
  })
}

async function pullTable(db: FoxeatsDb, token: string, name: TableName) {
  let cursor = (await db.sync_cursors.get(name))?.updated ?? ''
  let after = cursor && toTimestamp(Date.parse(cursor.replace(' ', 'T')) - PULL_OVERLAP_MS)
  let afterId = ''

  for (;;) {
    const { items } = await pb.collection(name).getList<ServerRecord>(1, PAGE_SIZE, {
      ...requestOptions(token),
      filter: after && pb.filter('updated > {:after} || (updated = {:after} && id > {:afterId})', { after, afterId }),
      sort: 'updated,id',
      skipTotal: true,
    })
    for (const item of items) {
      await storeServerRecord(db, name, item, (local) => local.client_updated_at > item.client_updated_at)
    }

    const last = items.at(-1)
    if (last) {
      after = last.updated
      afterId = last.id
      if (after > cursor) cursor = after
    }
    await db.sync_cursors.put({ table: name, updated: cursor })
    if (items.length < PAGE_SIZE) return
  }
}

/** Sends one record and returns the version the server ended up with, which is a newer one if there was a conflict. */
async function pushRecord(token: string, name: TableName, record: SyncedRecord): Promise<ServerRecord> {
  const collection = pb.collection(name)
  const options = requestOptions(token)

  if (!record.updated) {
    try {
      return await collection.create<ServerRecord>(record, options)
    } catch (err) {
      // It may already exist, e.g. when the response to an earlier push got lost.
      if (!hasStatus(err, 400)) throw err
    }
  }
  try {
    return await collection.update<ServerRecord>(record.id, record, options)
  } catch (err) {
    if (!hasStatus(err, 404)) throw err
  }
  // The server has a newer version, doesn't allow the change, or doesn't have the record.
  try {
    return await collection.getOne<ServerRecord>(record.id, options)
  } catch (err) {
    if (!hasStatus(err, 404)) throw err
  }
  // Not there, e.g. after the server was restored from a backup.
  return await collection.create<ServerRecord>(record, options)
}

async function pushOutbox(db: FoxeatsDb, token: string) {
  const pending = await db.outbox.toArray()
  for (const name of SYNCED_TABLES) {
    for (const item of pending.filter((p) => p.table === name)) {
      const record = await syncedTable(db, name).get(item.id)
      if (!record) continue
      try {
        const serverRecord = await pushRecord(token, name, record)
        // If the record was edited during the push, that edit stays in the outbox.
        await storeServerRecord(db, name, serverRecord, (local) => local.client_updated_at !== record.client_updated_at)
      } catch (err) {
        // The server refuses this record. Keep it for the next sync and go on with the rest.
        if (!hasStatus(err, 400, 403, 404)) throw err
        console.error(`Sync: could not push ${name}/${item.id}`, (err as ClientResponseError).response)
      }
    }
  }
}

/** Runs one full sync. Throws if the server can't be reached. */
export async function syncDb(db: FoxeatsDb, token: string) {
  for (const name of SYNCED_TABLES) await pullTable(db, token, name)
  await pushOutbox(db, token)
}

async function syncCurrentUser() {
  if (!pb.authStore.isValid || !pb.authStore.record || !navigator.onLine) return
  const { token } = pb.authStore
  const db = currentDb()
  try {
    // One sync at a time per account, across all tabs.
    await navigator.locks.request(`${db.name}-sync`, () => syncDb(db, token))
  } catch (err) {
    // Status 0: server unreachable. The outbox is kept, and the next sync tries again.
    if (!hasStatus(err, 0)) console.error('Sync failed', err)
  }
}

let timer: ReturnType<typeof setTimeout> | undefined

/** Syncs shortly. Safe to call often. */
export function requestSync() {
  clearTimeout(timer)
  timer = setTimeout(() => void syncCurrentUser(), DEBOUNCE_MS)
}

/** Sync on app start, login, focus and reconnect. Local changes request their own sync. Call once. */
export function initSync() {
  requestSync()
  pb.authStore.onChange(requestSync)
  window.addEventListener('online', requestSync)
  window.addEventListener('focus', requestSync)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') requestSync()
  })
}
