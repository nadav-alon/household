import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { read } from '../testing/css.ts'

/** Properties whose value names a physical side, or whose keyword values `left`/`right` do. */
const physicalKeywordProperties = new Set([
  'text-align',
  'text-align-last',
  'float',
  'clear',
  'transform-origin',
  'background-position',
  'mask-position',
  'object-position',
  'perspective-origin',
])
/** Four-value shorthands read top, right, bottom, left; `right` and `left` differing makes the declaration physical. */
const sideShorthand = /^(?:margin|padding|inset|border-(?:width|style|color)|scroll-(?:margin|padding))$/

/** Declarations that are physical on purpose, by stylesheet: the tick is a glyph, and a mirrored one would read wrong. */
const allowed: Record<string, string[]> = {
  'src/ui/Checkbox.css': ['border-width: 0 2px 2px 0'],
}

/** Splits a value on whitespace outside parentheses. */
const words = (value: string) => value.match(/(?:[^\s()]|\([^()]*(?:\([^()]*\)[^()]*)*\))+/g) ?? []

/** The physical inline declarations in a stylesheet's text; a rule whose selector uses `:dir()` may say what a logical property cannot. */
export const found = (stylesheet: string): string[] => {
  const css = stylesheet.replace(/\/\*[\s\S]*?\*\//g, '')
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selector, body]) => {
    if (selector!.includes(':dir(')) return []
    return body!.split(';').flatMap((declaration) => {
      const [, property, value = ''] = declaration.trim().match(/^([a-z-]+)\s*:\s*([\s\S]*)$/) ?? []
      if (!property) return []
      const parts = words(value)
      const physical =
        /(?:^|-)(?:left|right)(?:-|$)/.test(property) ||
        (physicalKeywordProperties.has(property) && /\b(?:left|right)\b/.test(value)) ||
        (sideShorthand.test(property) && parts.length === 4 && parts[1] !== parts[3]) ||
        (property === 'border-radius' && new Set(value.split('/').flatMap(words)).size > 1) ||
        /\b(?:translateX|translate|translate3d)\((?![^)]*var\()/.test(value) ||
        (property === 'translate' && !/var\(/.test(value))
      if (!physical) return []
      return [/(?:^|-)(?:left|right)(?:-|$)/.test(property) ? property : `${property}: ${value.trim()}`]
    })
  })
}

const stylesheets = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.css'))
  .map((file) => `src/${file}`)
  .sort()

describe('component CSS', () => {
  it('checks the stylesheets', () => {
    expect(stylesheets).toContain('src/ui/Button.css')
    expect(stylesheets).toContain('src/shell/TopAppBar.css')
  })

  it.each(stylesheets)('%s declares no physical inline property', (stylesheet) => {
    expect(found(read(stylesheet)).filter((declaration) => !allowed[stylesheet]?.includes(declaration))).toEqual([])
  })

  it('catches a physical declaration', () => {
    expect(found('.a { margin-left: 1px; right: 0; text-align: left }')).toEqual(['margin-left', 'right', 'text-align: left'])
    expect(found('.a { margin-inline-start: 1px; inset-inline-end: 0; text-align: start }')).toEqual([])
  })

  it('catches physical values that no property name gives away', () => {
    expect(
      found(`.a { inset: 0 auto 0 0; transform-origin: left center; background-position: right top; clear: left }
        .b { border-radius: 1px 2px 3px 4px; margin: 0 1px 0 2px; transform: translateX(-100%) }
        @keyframes k { to { transform: translateX(250%) } }`),
    ).toEqual([
      'inset: 0 auto 0 0',
      'transform-origin: left center',
      'background-position: right top',
      'clear: left',
      'border-radius: 1px 2px 3px 4px',
      'margin: 0 1px 0 2px',
      'transform: translateX(-100%)',
      'transform: translateX(250%)',
    ])
  })

  it('allows symmetric shorthands, direction-aware translation and an rtl-scoped override', () => {
    expect(
      found(`.a { margin: 0 1px; padding: 1px 2px 3px; inset: 0 auto 0 auto; border-radius: 4px; border-radius: 4px 4px 4px 4px; transform: translateX(calc(-100% * var(--dir))) }
        .a:dir(rtl) { transform-origin: right center }`),
    ).toEqual([])
  })
})
