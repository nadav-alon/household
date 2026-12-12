import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { colourRoleNames, colourRoleProperty } from '../ui/colourRoles.ts'

export const repoRoot = join(import.meta.dirname, '../..')

/** Test-only: reads a file by its repo-relative path. Nothing in the app may import this module. */
export const read = (path: string) => readFileSync(join(repoRoot, path), 'utf8')

/** The custom properties `tokens.css` and the generated `theme.css` define; the roles are known from `colourRoleNames` as no `theme.css` ships. */
export const defined = new Set([
  ...colourRoleNames.map(colourRoleProperty),
  ...[...read('src/ui/tokens.css').matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1]),
])

/** The custom properties a stylesheet, given by repo-relative path, reads, split by whether `defined` has them. */
export function tokenUsage(stylesheet: string): { used: string[]; undefinedTokens: string[] } {
  const css = read(stylesheet)
  const used = [...new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))]
  const local = new Set([...css.matchAll(/(?:^|[;{\s])(--[\w-]+)\s*:/g)].map((m) => m[1]))
  return { used, undefinedTokens: used.filter((property) => !defined.has(property) && !local.has(property)) }
}

export const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const mediaPattern = (query: string) =>
  new RegExp(`@media ${escape(query)}\\s*{((?:[^{}]*{[^}]*})*)\\s*}`)

/** The rules inside a stylesheet's `@media <query>` block, e.g. `(hover: hover)`; empty when it has none. */
export const mediaBlock = (stylesheet: string, query: string) => read(stylesheet).match(mediaPattern(query))?.[1] ?? ''

/** A stylesheet with its `@media <query>` block removed. */
export const outsideMediaBlock = (stylesheet: string, query: string) => read(stylesheet).replace(mediaPattern(query), '')

/** The value a stylesheet's last `selector { … }` rule, or rule whose comma list names `selector`, gives `property`, or undefined when no rule sets it. */
export function declaration(stylesheet: string, selector: string, property: string): string | undefined {
  const rule = new RegExp(`(?:^|})\\s*(?:[^{}]*,\\s*)?${escape(selector)}\\s*(?:,[^{}]*)?{([^}]*)}`, 'gm')
  const values = [...read(stylesheet).matchAll(rule)].flatMap(([, body]) =>
    [...body!.matchAll(new RegExp(`(?:^|[;\\s])${escape(property)}\\s*:\\s*([^;]+)`, 'g'))].map((m) => m[1]!.trim()),
  )
  return values.at(-1)
}

/** Every selector of every rule in a stylesheet, comments stripped, each rule's comma list split. */
export const selectors = (stylesheet: string) =>
  [...read(stylesheet).replace(/\/\*.*?\*\//gs, '').matchAll(/([^{}]+){/g)].flatMap(([, list]) => list!.split(',').map((selector) => selector.trim()))

export const typeFamilies = ['display', 'headline', 'title', 'body', 'label'] as const
export const typeSizes = ['large', 'medium', 'small'] as const
/** The 15 M3 type-scale styles, e.g. `label-large`. */
export type TypeRole = `${(typeof typeFamilies)[number]}-${(typeof typeSizes)[number]}`
export const typeRoles = typeFamilies.flatMap((family) => typeSizes.map((size): TypeRole => `${family}-${size}`))

/** The four longhands a type role sets, each with the suffix of the token that carries it. */
export const typeProperties = [
  ['font-size', 'size'],
  ['line-height', 'line-height'],
  ['font-weight', 'weight'],
  ['letter-spacing', 'tracking'],
] as const

/** What a rule must declare to set its text in an M3 type-scale role. */
export const typeRoleDeclarations = (role: TypeRole) =>
  Object.fromEntries(typeProperties.map(([property, suffix]) => [property, `var(--md-sys-typescale-${role}-${suffix})`]))

/** The type-role longhands a stylesheet's `selector { … }` rule declares; compare with `typeRoleDeclarations`. */
export const typeDeclarations = (stylesheet: string, selector: string) =>
  Object.fromEntries(typeProperties.map(([property]) => [property, declaration(stylesheet, selector, property)]))

/**
 * Whether a component stylesheet leaves the state layer to `ui/stateLayer.css`: it declares no `:hover` or `:active` rule,
 * no `background-image`, and no `background` shorthand in an `[aria-pressed]` rule, which would reset the layer's
 * `background-image` on a selected control.
 */
export function ownsNoStateLayer(stylesheet: string): boolean {
  const css = read(stylesheet)
  const selectedShorthand = [...css.matchAll(/([^{}]*\[aria-pressed[^{}]*){([^}]*)}/g)].some(([, , body]) =>
    /(?:^|[;\s])background\s*:/.test(body!),
  )
  return !/:hover|:active|background-image/.test(css) && !selectedShorthand
}
