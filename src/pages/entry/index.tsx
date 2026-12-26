import { useState, type FormEvent } from 'react'
import { Navigate, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useBackToDay } from '@/lib/back-to-day'
import { updateEntry, useEntry } from '@/lib/day'
import { formatNumber } from '@/lib/format'
import { MEAL_LABELS, MEALS, type FoodLogEntry, type Meal, type Measured, type Nutrient, type Unit } from '@/lib/models'
import { availableUnits, totalNutrients } from '@/lib/nutrition'

const NUTRIENT_FIELDS: { name: Nutrient; label: string }[] = [
  { name: 'kcal', label: 'Calories (kcal)' },
  { name: 'protein', label: 'Protein (g)' },
  { name: 'carbs', label: 'Carbs (g)' },
  { name: 'fat', label: 'Fat (g)' },
  { name: 'sugar', label: 'Sugar (g)' },
  { name: 'fibre', label: 'Fibre (g)' },
]

/** Edits an Entry (E6-1). */
export default function EntryPage() {
  const { id = '' } = useParams()
  const entry = useEntry(id)
  if (entry === undefined) return null
  // Deleted, here or on another device.
  if (entry === null) return <Navigate to="/" replace />
  return <EntryForm key={id} entry={entry} />
}

function EntryForm({ entry }: { entry: FoodLogEntry }) {
  // Fixed while the screen is open, so a sync doesn't change the form underneath the user.
  const [initial] = useState(entry)
  const [totalKcal, setTotalKcal] = useState(initial.total_kcal)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const backToDay = useBackToDay(initial.date)

  const units = availableUnits(initial, initial.source_type === 'recipe')
  // Whatever it was logged with stays available.
  if (!units.includes(initial.unit)) units.push(initial.unit)

  /** The amount and nutrient values in the form. Empty nutrients become 0, which means "not set". */
  function readMeasured(form: FormData): Measured {
    const number = (name: string) => Number(form.get(name))
    return {
      basis: initial.basis,
      serving_size: initial.serving_size,
      amount: number('amount'),
      unit: form.get('unit') as Unit,
      kcal: number('kcal'),
      protein: number('protein'),
      carbs: number('carbs'),
      fat: number('fat'),
      sugar: number('sugar'),
      fibre: number('fibre'),
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = new FormData(e.currentTarget)
    const name = String(form.get('name')).trim()
    if (!name) {
      setError('Enter a name.')
      return
    }
    setBusy(true)
    try {
      await updateEntry(initial.id, {
        ...readMeasured(form),
        name,
        meal: form.get('meal') as Meal | '',
        date: String(form.get('date')),
        time: String(form.get('time')),
      })
      backToDay()
    } catch (err) {
      console.error('Could not save the entry', err)
      setError("Couldn't save. Try again.")
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      onChange={(e) => setTotalKcal(totalNutrients(readMeasured(new FormData(e.currentTarget))).kcal)}
      className="mx-auto flex max-w-md flex-col gap-8"
    >
      <div>
        <h1 className="font-heading text-2xl font-semibold">Edit entry</h1>
        <p role="status" className="text-muted-foreground tabular-nums">
          {formatNumber(totalKcal)} kcal in total
        </p>
      </div>

      <div className="flex flex-col gap-6">
        <Field>
          <FieldLabel htmlFor="name">Name</FieldLabel>
          <Input id="name" name="name" defaultValue={initial.name} required maxLength={200} autoComplete="off" />
        </Field>
        <div className="grid grid-cols-2 gap-6">
          <Field>
            <FieldLabel htmlFor="amount">Amount</FieldLabel>
            <Input
              id="amount"
              name="amount"
              type="number"
              inputMode="decimal"
              min={Math.min(0.01, initial.amount)}
              step="any"
              defaultValue={initial.amount}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="unit">Unit</FieldLabel>
            <NativeSelect id="unit" name="unit" defaultValue={initial.unit}>
              {units.map((unit) => (
                <NativeSelectOption key={unit} value={unit}>
                  {unit === 'serving' || (unit === 'portion' && initial.basis === 'per_100g')
                    ? `${unit} (${formatNumber(initial.serving_size)} g)`
                    : unit}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        </div>

        <FieldSet>
          <FieldLegend className="mb-5 text-muted-foreground">Values per {initial.basis === 'per_100g' ? '100 g' : units[0]}</FieldLegend>
          <div className="grid grid-cols-2 gap-6">
            {NUTRIENT_FIELDS.map(({ name, label }) => {
              const isKcal = name === 'kcal'
              return (
                <Field key={name}>
                  <FieldLabel htmlFor={name}>{label}</FieldLabel>
                  <Input
                    id={name}
                    name={name}
                    type="number"
                    inputMode={isKcal ? 'numeric' : 'decimal'}
                    min={0}
                    step={isKcal ? 1 : 'any'}
                    // Optional values show "not set" (0) as empty.
                    defaultValue={isKcal ? initial.kcal : initial[name] || undefined}
                    required={isKcal}
                  />
                </Field>
              )
            })}
          </div>
        </FieldSet>

        <Field>
          <FieldLabel htmlFor="meal">Meal</FieldLabel>
          <NativeSelect id="meal" name="meal" defaultValue={initial.meal}>
            {/* Entries can leave Unassigned, but not be moved into it. */}
            {!initial.meal && <NativeSelectOption value="">None</NativeSelectOption>}
            {MEALS.map((meal) => (
              <NativeSelectOption key={meal} value={meal}>
                {MEAL_LABELS[meal]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <div className="grid grid-cols-2 gap-6">
          <Field>
            <FieldLabel htmlFor="date">Date</FieldLabel>
            <Input id="date" name="date" type="date" max="9999-12-31" defaultValue={initial.date} required />
          </Field>
          <Field>
            <FieldLabel htmlFor="time">Time</FieldLabel>
            <Input id="time" name="time" type="time" defaultValue={initial.time} required />
          </Field>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <Button type="submit" disabled={busy}>
          Save
        </Button>
        <Button type="button" variant="ghost" onClick={backToDay}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
