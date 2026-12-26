import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useRef } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { addDays, dayLabel } from '@/lib/dates'

export function DateNav({ date, today }: { date: string; today: string }) {
  const navigate = useNavigate()
  const picker = useRef<HTMLInputElement>(null)

  // Replaces the address, so "back" leaves the Day view instead of stepping through days.
  const goTo = (day: string) => void navigate(day === today ? '/' : `/?date=${day}`, { replace: true })

  return (
    <div className="flex items-center justify-between">
      <Button variant="ghost" size="icon" aria-label="Previous day" onClick={() => goTo(addDays(date, -1))}>
        <ChevronLeftIcon className="size-5" />
      </Button>
      <div className="relative">
        <h1>
          <button
            type="button"
            title="Choose a date"
            className="px-3 py-1 font-heading text-xl font-semibold outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring dark:hover:text-sidebar-primary"
            onClick={() => picker.current?.showPicker()}
          >
            {dayLabel(date, today)}
          </button>
        </h1>
        {/* Only provides the browser's date picker, which opens next to it. */}
        <input
          ref={picker}
          type="date"
          aria-label="Date"
          tabIndex={-1}
          className="pointer-events-none absolute inset-0 -z-10 opacity-0"
          value={date}
          onChange={(e) => e.target.value && goTo(e.target.value)}
        />
      </div>
      <Button variant="ghost" size="icon" aria-label="Next day" onClick={() => goTo(addDays(date, 1))}>
        <ChevronRightIcon className="size-5" />
      </Button>
    </div>
  )
}
