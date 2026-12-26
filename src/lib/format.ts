import type { Unit } from '@/lib/models'

const numberFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 })

/** e.g. 1,850 or 12.5. Negative numbers get a real minus sign. */
export function formatNumber(value: number): string {
  return numberFormat.format(value).replace('-', '−')
}

/** e.g. "50 g", "1 item" or "2 servings". */
export function formatAmount(amount: number, unit: Unit): string {
  const plural = unit !== 'g' && amount !== 1 ? 's' : ''
  return `${formatNumber(amount)} ${unit}${plural}`
}
