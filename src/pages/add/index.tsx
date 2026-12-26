import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useUser } from '@/lib/auth'
import { dayLabel, isDate, localTime, useToday } from '@/lib/dates'
import { quickAdd } from '@/lib/day'
import { MEAL_LABELS, MEALS } from '@/lib/models'

/**
 * The add flow, opened from a section's "+" with `?date=` and `?meal=`.
 * Only has Quick add for now; search (E7-2) goes above it.
 */
export default function AddPage() {
  const user = useUser()
  const today = useToday()
  const navigate = useNavigate()
  const openedFromDay = Boolean(useLocation().state?.fromDay)
  const [params] = useSearchParams()
  const dateParam = params.get('date')
  const date = isDate(dateParam) ? dateParam : today
  const meal = MEALS.find((m) => m === params.get('meal')) ?? ''
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function backToDay() {
    // Going back keeps the history clean; without a Day to go back to (e.g. after a reload), open it.
    if (openedFromDay) void navigate(-1)
    else void navigate(`/?date=${date}`, { replace: true })
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!user || busy) return
    const form = new FormData(e.currentTarget)
    const name = String(form.get('name')).trim()
    if (!name) {
      setError('Enter a name.')
      return
    }
    setBusy(true)
    try {
      await quickAdd({
        user: user.id,
        date,
        time: localTime(),
        meal,
        name,
        kcal: Number(form.get('kcal')),
        saveAsFood: form.has('save_as_food'),
      })
      backToDay()
    } catch (err) {
      console.error('Could not log the entry', err)
      setError("Couldn't save. Try again.")
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto flex max-w-md flex-col gap-8">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Quick add</h1>
        <p className="text-muted-foreground">{[meal && MEAL_LABELS[meal], dayLabel(date, today)].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="flex flex-col gap-6">
        <Field>
          <FieldLabel htmlFor="name">Name</FieldLabel>
          <Input id="name" name="name" required maxLength={200} autoComplete="off" autoFocus />
        </Field>
        <Field>
          <FieldLabel htmlFor="kcal">Calories (kcal)</FieldLabel>
          <Input id="kcal" name="kcal" type="number" inputMode="numeric" min={0} required />
        </Field>
        <Field orientation="horizontal">
          <Checkbox id="save_as_food" name="save_as_food" />
          <FieldLabel htmlFor="save_as_food">Save as food</FieldLabel>
        </Field>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <Button type="submit" disabled={busy}>
          Log
        </Button>
        <Button type="button" variant="ghost" onClick={backToDay}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
