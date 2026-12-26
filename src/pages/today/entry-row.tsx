import { SparklesIcon, Trash2Icon } from 'lucide-react'
import { useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { FROM_DAY } from '@/lib/back-to-day'
import { formatAmount, formatNumber } from '@/lib/format'
import type { FoodLogEntry } from '@/lib/models'
import { deleteRecord, restoreRecord } from '@/lib/records'
import { cn } from '@/lib/utils'

/** How far to swipe before letting go deletes the Entry. */
const SWIPE_DELETE_PX = 96
/** Smaller movements still count as a tap. */
const SWIPE_START_PX = 10

async function deleteEntry({ id, name }: FoodLogEntry) {
  await deleteRecord('food_log_entries', id)
  const toastId = toast.add({
    title: `Deleted ${name}`,
    actionProps: {
      children: 'Undo',
      onClick: () => {
        toast.close(toastId)
        restoreRecord('food_log_entries', id).catch((err: unknown) => {
          console.error('Could not restore the entry', err)
          toast.add({ type: 'error', title: "Couldn't undo. Try again." })
        })
      },
    },
  })
}

/** Tap to edit. Delete by swiping left, or with the button that appears on hover. */
export function EntryRow({ entry }: { entry: FoodLogEntry }) {
  const { offset, isSwiping, reset, handlers } = useSwipeLeft(onDelete)

  function onDelete() {
    deleteEntry(entry).catch((err: unknown) => {
      console.error('Could not delete the entry', err)
      toast.add({ type: 'error', title: "Couldn't delete. Try again." })
      reset()
    })
  }

  return (
    <li className="group/entry relative overflow-hidden">
      {offset < 0 && (
        <div
          aria-hidden
          className={cn(
            'absolute inset-0 flex items-center justify-end pr-4 transition-colors',
            offset <= -SWIPE_DELETE_PX ? 'bg-destructive text-background' : 'bg-destructive/15 text-destructive',
          )}
        >
          <Trash2Icon className="size-5" />
        </div>
      )}
      {/* Scrolling up and down is left to the browser, which then cancels the swipe. */}
      <div
        className={cn('relative touch-pan-y bg-background', !isSwiping && 'transition-transform')}
        style={{ transform: offset ? `translateX(${offset}px)` : undefined }}
        {...handlers}
      >
        <Link
          to={`/entry/${entry.id}`}
          state={FROM_DAY}
          draggable={false}
          className="flex items-baseline gap-3 py-2 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <div className="min-w-0 flex-1">
            <span className="break-words">{entry.name}</span>
            {entry.is_estimate && (
              <SparklesIcon role="img" aria-label="Estimate" className="ml-1.5 inline size-3.5 text-muted-foreground" />
            )}
            <div className="text-sm text-muted-foreground">{formatAmount(entry.amount, entry.unit)}</div>
          </div>
          {/* Lines up with the section's subtotal, left of the "+". */}
          <span className="mr-12 text-sm tabular-nums">{formatNumber(entry.total_kcal)} kcal</span>
        </Link>
        {/* Always there for keyboards and screen readers. Without a mouse, touches go through to the row. */}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Delete ${entry.name}`}
          onClick={onDelete}
          className="pointer-events-none absolute top-1/2 right-0 -translate-y-1/2 opacity-0 group-hover/entry:opacity-100 focus-visible:opacity-100 active:not-aria-[haspopup]:-translate-y-1/2 [@media(hover:hover)]:pointer-events-auto"
        >
          <Trash2Icon className="size-4" />
        </Button>
      </div>
    </li>
  )
}

/** Follows a finger moving left, and calls `onSwipe` when it lets go far enough. */
function useSwipeLeft(onSwipe: () => void) {
  const [offset, setOffset] = useState(0)
  const [isSwiping, setIsSwiping] = useState(false)
  const start = useRef<{ id: number; x: number }>(null)

  const reset = () => {
    start.current = null
    setIsSwiping(false)
    setOffset(0)
  }

  const distance = (e: PointerEvent) => (start.current?.id === e.pointerId ? Math.min(0, e.clientX - start.current.x) : 0)

  const handlers = {
    onPointerDown: (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.isPrimary) start.current = { id: e.pointerId, x: e.clientX }
    },
    onPointerMove: (e: PointerEvent) => {
      if (start.current?.id !== e.pointerId) return
      const moved = distance(e)
      if (!isSwiping && moved > -SWIPE_START_PX) return
      setIsSwiping(true)
      setOffset(moved)
    },
    onPointerUp: (e: PointerEvent) => {
      if (distance(e) > -SWIPE_DELETE_PX) return reset()
      // Stays swiped until the row disappears.
      start.current = null
      onSwipe()
    },
    onPointerCancel: reset,
    // Letting go after a swipe must not also open the Entry.
    onClickCapture: (e: { preventDefault: () => void; stopPropagation: () => void }) => {
      if (offset === 0) return
      e.preventDefault()
      e.stopPropagation()
    },
  }

  return { offset, isSwiping, reset, handlers }
}
