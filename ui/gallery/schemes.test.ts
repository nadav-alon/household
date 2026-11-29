import { describe, expect, it } from 'vitest'
import { colourRoleNames, colourRoleProperty } from '../src/ui/colourRoles.ts'
import { schemeClass, schemesCss } from './schemes.ts'

const css = schemesCss()
const rule = (mode: 'light' | 'dark') => new RegExp(`\\.${schemeClass(mode)} {([^}]*)}`).exec(css)?.[1] ?? ''

describe('the gallery schemes', () => {
  it('define every colour role in a light and a dark rule', () => {
    for (const mode of ['light', 'dark'] as const) {
      for (const role of colourRoleNames) expect(rule(mode)).toContain(`${colourRoleProperty(role)}: #`)
    }
  })

  it('give the two schemes different surfaces and set color-scheme to match', () => {
    const surface = (mode: 'light' | 'dark') => new RegExp(`--md-sys-color-surface: (#\\w+)`).exec(rule(mode))?.[1]
    expect(surface('light')).not.toBe(surface('dark'))
    expect(rule('light')).toContain('color-scheme: light;')
    expect(rule('dark')).toContain('color-scheme: dark;')
  })
})
