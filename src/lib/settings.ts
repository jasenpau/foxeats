import { useLiveQuery } from 'dexie-react-hooks'
import { useOutletContext } from 'react-router'
import { currentDb } from '@/lib/db'
import type { UserSettings } from '@/lib/models'
import { createRecord, updateRecord, type RecordFields } from '@/lib/records'

export const DEFAULT_SETTINGS = {
  sugar_limit: 0,
  fibre_goal: 0,
  exercise_enabled: false,
  meal_grouping: true,
  calendar_tolerance_pct: 5,
} satisfies Partial<UserSettings>

/**
 * The user's settings: null when they haven't been set up yet, undefined while that
 * isn't known. A missing record only means "not set up" once the first pull has
 * finished, otherwise a new device would ask an existing user to start over.
 */
export function useStoredSettings(userId: string): UserSettings | null | undefined {
  return useLiveQuery(async () => {
    const db = currentDb()
    const settings = await db.user_settings.get(userId)
    if (settings) return settings
    return (await db.sync_cursors.get('user_settings')) ? null : undefined
  }, [userId])
}

/** The settings, for screens inside `AppLayout`. Null only on the Settings screen, during first-login setup. */
export function useSettings(): UserSettings | null {
  return useOutletContext<UserSettings | null>()
}

export async function saveSettings(userId: string, settings: Omit<RecordFields<'user_settings'>, 'user'>) {
  if (await currentDb().user_settings.get(userId)) {
    await updateRecord('user_settings', userId, settings)
  } else {
    await createRecord('user_settings', { ...settings, user: userId }, userId)
  }
}
