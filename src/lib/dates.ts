import { useSyncExternalStore } from 'react'

/*
 * Days are local calendar dates as text (YYYY-MM-DD), never timestamps, so they
 * can't shift with the time zone.
 */

const pad = (n: number) => String(n).padStart(2, '0')

/** The local date, YYYY-MM-DD. */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** The local time of day, HH:MM. */
export function localTime(d = new Date()): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** UTC only serves as a calendar without daylight saving jumps here. */
function asUtc(date: string): Date {
  return new Date(`${date}T00:00:00Z`)
}

export function addDays(date: string, days: number): string {
  const d = asUtc(date)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Whether the text is a real date in YYYY-MM-DD, e.g. not 2026-02-30. */
export function isDate(text: string | null): text is string {
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const d = asUtc(text)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(text)
}

/** "Today", "Yesterday", "Tomorrow", or e.g. "Sat 26 Dec", with the year if it isn't the current one. */
export function dayLabel(date: string, today: string): string {
  if (date === today) return 'Today'
  if (date === addDays(today, -1)) return 'Yesterday'
  if (date === addDays(today, 1)) return 'Tomorrow'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
  })
    .format(asUtc(date))
    .replace(',', '')
}

function subscribeToDay(notify: () => void) {
  const timer = setInterval(notify, 60_000)
  document.addEventListener('visibilitychange', notify)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', notify)
  }
}

/** Today's date. Updates after midnight, also when the app was in the background. */
export function useToday(): string {
  return useSyncExternalStore(subscribeToDay, () => localDate())
}
