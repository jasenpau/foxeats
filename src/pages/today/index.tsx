import { useSearchParams } from 'react-router'
import { useUser } from '@/lib/auth'
import { isDate, useToday } from '@/lib/dates'
import { sumKcal, useDay } from '@/lib/day'
import { MEAL_LABELS, MEALS } from '@/lib/models'
import { useSettings } from '@/lib/settings'
import { DateNav } from './date-nav'
import { DaySection } from './day-section'
import { DaySummary } from './day-summary'

/** The Day view. Shows today, or another Day with `?date=YYYY-MM-DD`. */
export default function TodayPage() {
  const user = useUser()
  const settings = useSettings()
  const today = useToday()
  const [params] = useSearchParams()
  const dateParam = params.get('date')
  const date = isDate(dateParam) ? dateParam : today
  const day = useDay(user?.id ?? '', date)

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-8">
      <DateNav date={date} today={today} />
      {day && settings && (
        <>
          <DaySummary day={day} settings={settings} />
          <div className="flex flex-col gap-6">
            {settings.meal_grouping ? (
              <>
                {MEALS.map((meal) => (
                  <DaySection
                    key={meal}
                    name={MEAL_LABELS[meal]}
                    entries={day.entries.filter((e) => e.meal === meal)}
                    addTo={`/add?date=${date}&meal=${meal}`}
                  />
                ))}
                <UnassignedSection entries={day.entries.filter((e) => !e.meal)} />
              </>
            ) : (
              <DaySection name="Entries" entries={day.entries} addTo={`/add?date=${date}`} />
            )}
          </div>
        </>
      )}
    </div>
  )
}

/** Only shown when needed, and nothing can be added to it. */
function UnassignedSection({ entries }: { entries: Parameters<typeof sumKcal>[0] }) {
  return entries.length > 0 && <DaySection name="Unassigned" entries={entries} />
}
