import { PlusIcon, SparklesIcon } from 'lucide-react'
import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button'
import { sumKcal } from '@/lib/day'
import { formatAmount, formatNumber } from '@/lib/format'
import type { FoodLogEntry } from '@/lib/models'

interface DaySectionProps {
  name: string
  entries: FoodLogEntry[]
  /** Address of the add flow. Without it there is no "+". */
  addTo?: string
}

export function DaySection({ name, entries, addTo }: DaySectionProps) {
  return (
    <section aria-label={name}>
      <div className="flex h-10 items-center gap-3 border-b">
        <h2 className="font-semibold">{name}</h2>
        <span className="ml-auto text-sm text-muted-foreground tabular-nums">{formatNumber(sumKcal(entries))} kcal</span>
        {addTo ? (
          <Link
            to={addTo}
            state={{ fromDay: true }}
            aria-label={`Add to ${name}`}
            className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}
          >
            <PlusIcon className="size-5" />
          </Link>
        ) : (
          <span className="w-9" />
        )}
      </div>
      {entries.length > 0 && (
        <ul>
          {entries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} />
          ))}
        </ul>
      )}
    </section>
  )
}

function EntryRow({ entry }: { entry: FoodLogEntry }) {
  return (
    <li className="flex items-baseline gap-3 py-2">
      <div className="min-w-0 flex-1">
        <span className="break-words">{entry.name}</span>
        {entry.is_estimate && (
          <SparklesIcon role="img" aria-label="Estimate" className="ml-1.5 inline size-3.5 text-muted-foreground" />
        )}
        <div className="text-sm text-muted-foreground">{formatAmount(entry.amount, entry.unit)}</div>
      </div>
      {/* Lines up with the section's subtotal, left of the "+". */}
      <span className="mr-12 text-sm tabular-nums">{formatNumber(entry.total_kcal)} kcal</span>
    </li>
  )
}
