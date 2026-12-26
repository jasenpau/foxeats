import { useState, type FormEvent, type ReactNode } from 'react'
import { Navigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { useUser } from '@/lib/auth'
import type { UserSettings } from '@/lib/models'
import { DEFAULT_SETTINGS, saveSettings, useSettings } from '@/lib/settings'

export default function SettingsPage() {
  const user = useUser()
  const settings = useSettings()
  const [isFirstLogin] = useState(settings === null)
  // Fixed while the screen is open, so a save or sync doesn't change the form underneath the user.
  const [values] = useState<Partial<UserSettings>>(settings ?? DEFAULT_SETTINGS)
  const [status, setStatus] = useState<'saved' | 'failed'>()

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!user) return
    const form = new FormData(e.currentTarget)
    // An empty optional field becomes 0, which means "not set".
    const number = (name: string) => Number(form.get(name))
    try {
      await saveSettings(user.id, {
        target_kcal: number('target_kcal'),
        sugar_limit: number('sugar_limit'),
        fibre_goal: number('fibre_goal'),
        exercise_enabled: form.has('exercise_enabled'),
        meal_grouping: form.has('meal_grouping'),
        calendar_tolerance_pct: number('calendar_tolerance_pct'),
      })
    } catch (err) {
      console.error('Could not save settings', err)
      setStatus('failed')
      return
    }
    setStatus('saved')
  }

  // Setup is done, here or on another device.
  if (isFirstLogin && settings) return <Navigate to="/" replace />

  return (
    <form onSubmit={onSubmit} onChange={() => setStatus(undefined)} className="mx-auto flex max-w-md flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-2xl font-semibold">Settings</h1>
        {!settings && <p className="text-muted-foreground">Set your daily calorie target to get started.</p>}
      </div>

      <FieldGroup className="gap-6">
        <NumberField name="target_kcal" label="Daily calorie target (kcal)" value={values.target_kcal} min={1} required />
        <NumberField
          name="sugar_limit"
          label="Sugar limit (g)"
          value={values.sugar_limit}
          min={1}
          step="any"
          description="Optional. Shows a sugar bar on Today."
        />
        <NumberField
          name="fibre_goal"
          label="Fibre goal (g)"
          value={values.fibre_goal}
          min={1}
          step="any"
          description="Optional. Shows a fibre bar on Today."
        />
        <SwitchField name="meal_grouping" label="Meal grouping" checked={values.meal_grouping}>
          Group entries into Breakfast, Lunch, Dinner and Snacks.
        </SwitchField>
        <SwitchField name="exercise_enabled" label="Exercise" checked={values.exercise_enabled}>
          Log exercise on Today and add the burned kcal to your target.
        </SwitchField>
        <NumberField
          name="calendar_tolerance_pct"
          label="Calendar tolerance (%)"
          value={values.calendar_tolerance_pct}
          min={0}
          max={100}
          required
          description="How far over your target a day can go and still be green in History."
        />
      </FieldGroup>

      <div className="flex items-center gap-4">
        <Button type="submit">Save</Button>
        <p role="status" className="text-sm text-muted-foreground">
          {status === 'saved' && 'Saved'}
          {status === 'failed' && <span className="text-destructive">Couldn't save. Try again.</span>}
        </p>
      </div>
    </form>
  )
}

interface NumberFieldProps {
  name: string
  label: string
  value?: number
  min: number
  max?: number
  step?: 'any'
  required?: boolean
  description?: string
}

function NumberField({ name, label, value, required, description, ...limits }: NumberFieldProps) {
  return (
    <Field>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input
        id={name}
        name={name}
        type="number"
        inputMode={limits.step ? 'decimal' : 'numeric'}
        // Optional fields show "not set" (0) as empty.
        defaultValue={required ? value : value || undefined}
        required={required}
        aria-describedby={description && `${name}-description`}
        {...limits}
      />
      {description && <FieldDescription id={`${name}-description`}>{description}</FieldDescription>}
    </Field>
  )
}

function SwitchField({ name, label, checked, children }: { name: string; label: string; checked?: boolean; children: ReactNode }) {
  return (
    <Field orientation="horizontal">
      <FieldContent>
        <FieldLabel htmlFor={name}>{label}</FieldLabel>
        <FieldDescription id={`${name}-description`}>{children}</FieldDescription>
      </FieldContent>
      <Switch id={name} name={name} defaultChecked={checked} aria-describedby={`${name}-description`} />
    </Field>
  )
}
