import { useLiveQuery } from 'dexie-react-hooks'
import { currentDb } from '@/lib/db'
import { NUTRIENTS, type FoodLogEntry, type Meal, type Measured, type Nutrients } from '@/lib/models'
import { entryTotals } from '@/lib/nutrition'
import { createRecord, updateRecord } from '@/lib/records'

export interface Day {
  /** Sorted by time. */
  entries: FoodLogEntry[]
  eaten: Nutrients
  /** kcal burned. */
  exercise: number
}

export function sumKcal(entries: FoodLogEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.total_kcal, 0)
}

async function loadDay(user: string, date: string): Promise<Day> {
  const db = currentDb()
  const [entries, exercise] = await Promise.all([
    db.food_log_entries.where({ user, date }).filter((e) => !e.deleted).toArray(),
    db.exercise_entries.where({ user, date }).filter((e) => !e.deleted).toArray(),
  ])
  // Entries logged in the same minute stay in the order they were saved.
  entries.sort((a, b) => a.time.localeCompare(b.time) || a.client_updated_at.localeCompare(b.client_updated_at))
  return {
    entries,
    eaten: Object.fromEntries(
      NUTRIENTS.map((n) => [n, entries.reduce((sum, entry) => sum + entry[`total_${n}`], 0)]),
    ) as Nutrients,
    exercise: exercise.reduce((sum, e) => sum + e.kcal, 0),
  }
}

/** What was logged on a Day; undefined while loading. */
export function useDay(user: string, date: string): Day | undefined {
  return useLiveQuery(() => loadDay(user, date), [user, date])
}

/** An Entry; null when it doesn't exist (any more), undefined while loading. */
export function useEntry(id: string): FoodLogEntry | null | undefined {
  return useLiveQuery(async () => {
    const entry = await currentDb().food_log_entries.get(id)
    return entry && !entry.deleted ? entry : null
  }, [id])
}

/** Saves an edited Entry and recalculates its totals. The Food or Recipe it came from stays as it is. */
export function updateEntry(id: string, changes: Measured & Pick<FoodLogEntry, 'name' | 'meal' | 'date' | 'time'>) {
  return updateRecord('food_log_entries', id, { ...changes, ...entryTotals(changes) })
}

interface QuickAdd {
  user: string
  date: string
  time: string
  meal: Meal | ''
  name: string
  kcal: number
  saveAsFood: boolean
}

/** Logs an Entry from just a name and kcal, and optionally saves it as a private Food. */
export async function quickAdd({ saveAsFood, kcal, name, user, ...when }: QuickAdd) {
  const values = {
    basis: 'per_item' as const,
    serving_size: 0,
    kcal,
    protein: 0,
    carbs: 0,
    fat: 0,
    sugar: 0,
    fibre: 0,
  }
  const measured = { ...values, amount: 1, unit: 'item' as const }
  const db = currentDb()
  await db.transaction('rw', db.food_log_entries, db.food_items, db.outbox, async () => {
    await createRecord('food_log_entries', {
      ...measured,
      ...entryTotals(measured),
      ...when,
      user,
      name,
      is_estimate: false,
      source_type: 'quick_add',
      source_ref: '',
    })
    if (saveAsFood) {
      await createRecord('food_items', {
        ...values,
        name,
        barcode: '',
        is_estimate: false,
        is_shared: false,
        origin: 'quick_add',
        created_by: user,
        updated_by: user,
      })
    }
  })
}
