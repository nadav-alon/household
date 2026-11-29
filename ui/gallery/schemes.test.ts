import { describe, expect, it } from 'vitest'
import { colourRoleNames, colourRoleProperty } from '../src/ui/colourRoles.ts'
import { modes, schemeClass, schemesCss } from './schemes.ts'

const css = schemesCss()
const rule = (mode: 'light' | 'dark') => new RegExp(`\\.${schemeClass(mode)} {([^}]*)}`).exec(css)?.[1] ?? ''

describe('the gallery schemes', () => {
  it('define every colour role in a light and a dark rule', () => {
    for (const mode of modes) {
      for (const role of colourRoleNames) expect(rule(mode)).toContain(`${colourRoleProperty(role)}: #`)
    }
  })

  it("declare the elevation tokens in each scheme, so they resolve against that scheme's shadow", () => {
    for (const mode of modes) {
      for (const level of [1, 2, 3]) expect(rule(mode)).toContain(`--md-sys-elevation-level${level}: 0 1px`)
    }
  })

  it('give the two schemes different surfaces and set color-scheme to match', () => {
    const surface = (mode: 'light' | 'dark') => new RegExp(`--md-sys-color-surface: (#\\w+)`).exec(rule(mode))?.[1]
    expect(surface('light')).not.toBe(surface('dark'))
    expect(rule('light')).toContain('color-scheme: light;')
    expect(rule('dark')).toContain('color-scheme: dark;')
  })
})
