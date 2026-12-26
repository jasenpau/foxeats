/**
 * A UTC time as PocketBase writes it ("2026-01-31 12:00:00.000Z", with a space
 * instead of "T"), so local and server timestamps can be compared as text.
 */
export function toTimestamp(ms: number): string {
  return new Date(ms).toISOString().replace('T', ' ')
}

/** The current time, but always later than `previous`, even if this device's clock is behind. */
export function timestampAfter(previous: string): string {
  return toTimestamp(Math.max(Date.now(), Date.parse(previous.replace(' ', 'T')) + 1))
}
