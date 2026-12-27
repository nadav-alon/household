import { MACROS, type MacroKey } from './macros.ts'

/** A drink being added beside what is logged, as the text of each of its fields. */
export interface DrinkFields {
  readonly name: string
  readonly ml: string
  readonly kcal: string
  readonly proteinG: string
  readonly carbsG: string
  readonly fatG: string
}

/** The drink an estimate link carries. `ml` is empty when the link gave none or an invalid one, so the form asks for it. */
export interface EstimateDrink extends DrinkFields {
  /** The macros the link gave a value for that is not a number of zero or more; absent when there are none. */
  readonly unreadable?: readonly MacroKey[]
}

/**
 * What an estimate link fills the Quick Entry form with: the text of each field, empty where the
 * link gave nothing usable. `servings` is `'1'` when the link gave none.
 */
export interface EstimateLink {
  readonly name: string
  readonly place: string
  readonly kcal: string
  readonly proteinG: string
  readonly carbsG: string
  readonly fatG: string
  readonly servings: string
  readonly estimated: boolean
  /** The macros the link gave a value for that is not a number of zero or more; absent when there are none. */
  readonly unreadable?: readonly MacroKey[]
  /** Present when the link carries a drink; absent otherwise. */
  readonly drink?: EstimateDrink
}

/** `value` when it is a number of zero or more, otherwise `''`. */
function nonNegative(value: string | null): string {
  if (value === null || value.trim() === '') return ''
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? value.trim() : ''
}

/** The query key each field of an estimate link is read from. */
const QUERY_KEYS = {
  name: 'name',
  place: 'place',
  kcal: 'kcal',
  proteinG: 'protein',
  carbsG: 'carbs',
  fatG: 'fat',
  servings: 'servings',
  estimated: 'est',
} as const

/** The query key each field of an estimate link's drink is read from. */
const DRINK_KEYS = {
  name: 'drink',
  ml: 'drinkMl',
  kcal: 'drinkKcal',
  proteinG: 'drinkProtein',
  carbsG: 'drinkCarbs',
  fatG: 'drinkFat',
} as const

/** `value` when it is a number above zero, otherwise `''`. */
function positive(value: string | null): string {
  const text = nonNegative(value)
  return text !== '' && Number(text) > 0 ? text : ''
}

/**
 * The estimate link a query string carries (`name`, `place`, `kcal`, `protein`, `carbs`, `fat`,
 * `servings`, `est`, and a drink's `drink`, `drinkMl`, `drinkKcal`, `drinkProtein`, `drinkCarbs`,
 * `drinkFat`), or undefined when it carries none of the food's parameters: the drink's alone do not
 * make a link. A food value that is missing or invalid (non-numeric, negative, a blank name) is left
 * empty, or at 1 for servings, so the form's own validation decides whether the Member can save. A
 * macro that was given but is invalid is also listed in `unreadable`, to tell it apart from a blank
 * one. The drink's values follow `parseDrink`.
 */
export function parseEstimateLink(query: string): EstimateLink | undefined {
  const params = new URLSearchParams(query)
  if (!Object.values(QUERY_KEYS).some((key) => params.has(key))) return undefined
  const read = (field: keyof typeof QUERY_KEYS) => params.get(QUERY_KEYS[field])
  const servings = nonNegative(read('servings'))
  const unreadable = MACROS.map(({ key }) => key).filter((key) => (read(key)?.trim() ?? '') !== '' && nonNegative(read(key)) === '')
  const drink = parseDrink(params)
  return {
    name: read('name')?.trim() ?? '',
    place: read('place')?.trim() ?? '',
    kcal: nonNegative(read('kcal')),
    proteinG: nonNegative(read('proteinG')),
    carbsG: nonNegative(read('carbsG')),
    fatG: nonNegative(read('fatG')),
    servings: servings === '' || Number(servings) === 0 ? '1' : servings,
    estimated: read('estimated') === '1',
    ...(unreadable.length > 0 && { unreadable }),
    ...(drink !== undefined && { drink }),
  }
}

/**
 * The drink `params` carry, or undefined when they give neither its name nor its volume. A missing or
 * invalid volume is left empty. A missing or blank macro is 0; an invalid one is left empty and listed
 * in `unreadable`.
 */
function parseDrink(params: URLSearchParams): EstimateDrink | undefined {
  if (!params.has(DRINK_KEYS.name) && !params.has(DRINK_KEYS.ml)) return undefined
  const read = (key: MacroKey) => params.get(DRINK_KEYS[key])?.trim() ?? ''
  const macro = (key: MacroKey) => (read(key) === '' ? '0' : nonNegative(read(key)))
  const unreadable = MACROS.map(({ key }) => key).filter((key) => macro(key) === '')
  return {
    name: params.get(DRINK_KEYS.name)?.trim() ?? '',
    ml: positive(params.get(DRINK_KEYS.ml)),
    kcal: macro('kcal'),
    proteinG: macro('proteinG'),
    carbsG: macro('carbsG'),
    fatG: macro('fatG'),
    ...(unreadable.length > 0 && { unreadable }),
  }
}
