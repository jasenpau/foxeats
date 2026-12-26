import { ClientResponseError } from 'pocketbase'
import { useSyncExternalStore } from 'react'
import type { User } from '@/lib/models'
import { pb } from '@/lib/pocketbase'

const users = pb.collection('users')

let user = pb.authStore.record
const listeners = new Set<() => void>()

pb.authStore.onChange(() => {
  user = pb.authStore.record
  listeners.forEach((notify) => notify())
})

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
  }
}

/** The signed-in user's record, or null. Re-renders when the user logs in or out. */
export function useUser() {
  return useSyncExternalStore(subscribe, () => user) as User | null
}

export function login(email: string, password: string) {
  return users.authWithPassword(email, password)
}

export function logout() {
  pb.authStore.clear()
}

/**
 * Renews the stored token (the server issues a fresh 90-day one) and picks up
 * changes to the user record. Safe to call at any time:
 * - offline or server unreachable: the cached login is kept, so the app keeps working;
 * - the server rejects the token (expired, user deleted): the user is logged out.
 */
export async function refreshAuth() {
  if (!pb.authStore.token) return
  try {
    await users.authRefresh()
  } catch (err) {
    if (err instanceof ClientResponseError && [401, 403, 404].includes(err.status)) {
      pb.authStore.clear()
    }
  }
}

/** Refresh on app start and whenever the network comes back. Call once. */
export function initAuth() {
  void refreshAuth()
  window.addEventListener('online', () => void refreshAuth())
}
