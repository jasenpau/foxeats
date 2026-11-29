import { ClientResponseError } from 'pocketbase'
import { useSyncExternalStore } from 'react'
import { pb } from '@/lib/pocketbase'

const users = pb.collection('users')

// LocalStorageAuthStore parses localStorage on every `record` read, returning a new
// object each time. useSyncExternalStore needs a stable snapshot, so cache the record
// and refresh it on auth changes. This listener is registered before any React
// subscriber, so the cache is current when they re-read it.
let user = pb.authStore.record
pb.authStore.onChange(() => {
  user = pb.authStore.record
})

function subscribe(onChange: () => void) {
  return pb.authStore.onChange(onChange)
}

/** The signed-in user's record, or null. Re-renders when the user logs in or out. */
export function useUser() {
  return useSyncExternalStore(subscribe, () => user)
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
