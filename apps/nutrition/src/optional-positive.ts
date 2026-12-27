/** The message shown for an optional amount that is neither empty nor a number above zero. */
export const OPTIONAL_POSITIVE_ERROR = 'Enter a number above zero, or leave empty.'

/**
 * What an optional amount field's text stands for: `undefined` for an empty field, the number
 * when it is above zero, or an `error` for anything else, including text the number input could
 * not parse (`badInput`, which it reports as empty).
 */
export function parseOptionalPositive(text: string, badInput = false): { error: string } | { value: number | undefined } {
  const trimmed = text.trim()
  if (badInput) return { error: OPTIONAL_POSITIVE_ERROR }
  if (trimmed === '') return { value: undefined }
  const value = Number(trimmed)
  if (!(value > 0) || !Number.isFinite(value)) return { error: OPTIONAL_POSITIVE_ERROR }
  return { value }
}
