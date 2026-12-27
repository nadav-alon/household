import { nutrition } from 'data-platform'
import { parseOptionalPositive } from './optional-positive.ts'

/** What an ml per Serving field's text stands for, as `parseOptionalPositive` reads it: `undefined` is not a Drink. */
export function parseMlPerServing(text: string, badInput = false): { error: string } | { ml: nutrition.Milliliters | undefined } {
  const parsed = parseOptionalPositive(text, badInput)
  if ('error' in parsed) return parsed
  return { ml: parsed.value === undefined ? undefined : nutrition.milliliters(parsed.value) }
}
