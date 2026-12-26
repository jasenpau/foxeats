import { PlusIcon } from 'lucide-react'
import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button'
import { FROM_DAY } from '@/lib/back-to-day'
import { sumKcal } from '@/lib/day'
import { formatNumber } from '@/lib/format'
import type { FoodLogEntry } from '@/lib/models'
import { EntryRow } from './entry-row'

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
            state={FROM_DAY}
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
