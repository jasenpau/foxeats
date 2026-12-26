import type { Day } from '@/lib/day'
import { formatNumber } from '@/lib/format'
import type { UserSettings } from '@/lib/models'
import { cn } from '@/lib/utils'

const MACROS = [
  { key: 'protein', label: 'Protein', color: 'bg-macro-protein' },
  { key: 'carbs', label: 'Carbs', color: 'bg-macro-carbs' },
  { key: 'fat', label: 'Fat', color: 'bg-macro-fat' },
] as const

export function DaySummary({ day, settings }: { day: Day; settings: UserSettings }) {
  const remaining = settings.target_kcal - day.eaten.kcal + (settings.exercise_enabled ? day.exercise : 0)
  return (
    <div className="flex flex-col gap-5">
      <p className="text-center">
        <span className="block font-heading text-6xl font-semibold lining-nums">{formatNumber(remaining)}</span>
        <span className="text-sm text-muted-foreground">kcal remaining</span>
      </p>
      <MacroBar day={day} />
      {(settings.sugar_limit > 0 || settings.fibre_goal > 0) && (
        <div className="flex gap-6">
          {settings.sugar_limit > 0 && <Meter label="Sugar" value={day.eaten.sugar} target={settings.sugar_limit} isLimit />}
          {settings.fibre_goal > 0 && <Meter label="Fibre" value={day.eaten.fibre} target={settings.fibre_goal} />}
        </div>
      )}
    </div>
  )
}

/** One thin bar split by grams; the labels under it carry the values. */
function MacroBar({ day: { eaten } }: { day: Day }) {
  const parts = MACROS.filter(({ key }) => eaten[key] > 0)
  return (
    <div className="flex flex-col gap-1.5">
      <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {parts.length > 0 ? (
          parts.map(({ key, color }) => <div key={key} className={cn('min-w-1', color)} style={{ flexGrow: eaten[key], flexBasis: 0 }} />)
        ) : (
          <div className="flex-1 bg-muted" />
        )}
      </div>
      <ul className="flex justify-between text-xs text-muted-foreground">
        {MACROS.map(({ key, label, color }) => (
          <li key={key} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2 rounded-full', color)} />
            {label} <span className="text-foreground tabular-nums">{formatNumber(eaten[key])} g</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Meter({ label, value, target, isLimit = false }: { label: string; value: number; target: number; isLimit?: boolean }) {
  const isOver = isLimit && value > target
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span className={cn('tabular-nums', isOver ? 'text-destructive' : 'text-foreground')}>
          {formatNumber(value)} / {formatNumber(target)} g
        </span>
      </div>
      <div aria-hidden className={cn('h-1 overflow-hidden rounded-full', isOver ? 'bg-destructive/20' : 'bg-primary/20 dark:bg-sidebar-primary/20')}>
        <div
          className={cn('h-full rounded-full', isOver ? 'bg-destructive' : 'bg-primary dark:bg-sidebar-primary')}
          style={{ width: `${Math.min(100, (value / target) * 100)}%` }}
        />
      </div>
    </div>
  )
}
