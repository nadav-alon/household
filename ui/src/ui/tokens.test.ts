import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { colourRoleProperty } from './colourRoles.ts'
import { defined, read, repoRoot, tokenUsage, typeDeclarations, typeFamilies, typeProperties, typeRoleDeclarations, typeRoles } from '../testing/css.ts'

describe('design tokens', () => {
  it('define type, spacing, shape and elevation scales', () => {
    for (const prefix of ['typescale', 'spacing', 'shape', 'elevation']) {
      expect([...defined].some((p) => p.startsWith(`--md-sys-${prefix}`))).toBe(true)
    }
  })

  it('defines size, line height, weight and tracking for all 15 type-scale styles', () => {
    for (const role of typeRoles) {
      for (const [, suffix] of typeProperties) {
        expect(defined, `${role}-${suffix}`).toContain(`--md-sys-typescale-${role}-${suffix}`)
      }
    }
  })

  it.each([
    ['title-large', '1.375rem', '1.75rem', '400', '0'],
    ['headline-small', '1.5rem', '2rem', '400', '0'],
    ['label-large', '0.875rem', '1.25rem', '500', '0.1px'],
    ['body-medium', '0.875rem', '1.25rem', '400', '0.25px'],
    ['label-medium', '0.75rem', '1rem', '500', '0.5px'],
  ])('pins %s to the M3 values', (role, size, lineHeight, weight, tracking) => {
    const tokens = read('src/ui/tokens.css')
    const value = (part: string) => tokens.match(new RegExp(`--md-sys-typescale-${role}-${part}:\\s*([^;]+);`))?.[1]
    expect([value('size'), value('line-height'), value('weight'), value('tracking')]).toEqual([size, lineHeight, weight, tracking])
  })

  it('leaves the shell navigation bar and rail at 0 until a Navigation is mounted', () => {
    const tokens = read('src/ui/tokens.css')
    expect(tokens).toMatch(/--shell-navigation-size:\s*5rem;/)
    expect(tokens).toMatch(/--shell-bar-height:\s*0px;/)
    expect(tokens).toMatch(/--shell-rail-width:\s*0px;/)
  })

  it('defines the bottom clearance as the larger of bar and inset under 600px and the inset alone from 600px', () => {
    const tokens = read('src/ui/tokens.css')
    expect(tokens).toContain('--shell-bottom-clearance: max(var(--shell-bar-height), env(safe-area-inset-bottom, 0px));')
    expect(tokens).toMatch(/@media \(min-width: 600px\) {\s*:root {\s*--shell-bottom-clearance: env\(safe-area-inset-bottom, 0px\);/)
  })

  it('base styles paint the body and the focus ring from defined tokens', () => {
    const base = read('src/ui/base.css')
    expect(base).toMatch(/body\s*{[^}]*background: var\(--md-sys-color-background\)/)
    expect(base).toMatch(/:focus-visible\s*{[^}]*outline:/)
    for (const [, property] of base.matchAll(/var\((--[\w-]+)\)/g)) {
      expect(defined, property).toContain(property)
    }
  })

  it('sets the body in body-large', () => {
    expect(typeDeclarations('src/ui/base.css', 'body')).toEqual(typeRoleDeclarations('body-large'))
  })

  it('defines no per-family size token or global line height, and no kit stylesheet reads an undefined token', () => {
    for (const removed of typeFamilies.map((family) => `--md-sys-typescale-${family}-size`).concat('--md-sys-typescale-line-height')) {
      expect(defined).not.toContain(removed)
    }
    const stylesheets = readdirSync(join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
      .filter((path) => path.endsWith('.css'))
      .map((path) => join('src', path))
    expect(stylesheets.length).toBeGreaterThan(10)
    for (const stylesheet of stylesheets) expect(tokenUsage(stylesheet).undefinedTokens, stylesheet).toEqual([])
  })

  it('elevation shadows use a defined colour role', () => {
    expect(defined).toContain(colourRoleProperty('shadow'))
  })
})

describe('typeface', () => {
  const tokens = read('src/ui/tokens.css')

  it('puts Roboto first in the font-family token, system fonts after it', () => {
    const family = tokens.match(/--md-sys-typescale-font-family:\s*([^;]+);/)?.[1] ?? ''
    expect(family.startsWith('Roboto, ')).toBe(true)
    expect(family).toContain('system-ui')
    expect(family).toContain('sans-serif')
  })

  it('is served by the package: 400 and 500 faces whose files exist, with no absolute or remote URL', () => {
    expect(tokens).toContain("@import './fonts.css'")
    const fonts = read('src/ui/fonts.css')
    for (const weight of ['400', '500']) {
      expect(fonts).toMatch(new RegExp(`font-weight: ${weight};`))
    }
    const urls = [...fonts.matchAll(/url\('([^']+)'\)/g)].map((m) => m[1])
    expect(urls).not.toHaveLength(0)
    for (const url of urls) {
      expect(url, url).toMatch(/^\.\/fonts\/[\w-]+\.woff2$/)
      expect(existsSync(join(repoRoot, 'src/ui', url)), url).toBe(true)
    }
    expect(fonts).not.toMatch(/https?:|\/\//)
  })

  it('ships the font files in the package', () => {
    const { files } = JSON.parse(read('package.json')) as { files: string[] }
    expect(files).toContain('src')
    expect(files.filter((f) => f.startsWith('!') && f.includes('fonts'))).toEqual([])
  })
})
