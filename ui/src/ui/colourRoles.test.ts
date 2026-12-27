import { describe, expect, it } from 'vitest'
import { Hct, argbFromHex, labFromArgb } from '@material/material-color-utilities'
import { type ColourRoleName, type HexColour, colourRoleHex, colourRoleNames, colourRoleProperty, colourRolesCss, seedColour } from './colourRoles.ts'

const seed = seedColour('#e8590c')

const containerPairs = [
  ['primaryContainer', 'onPrimaryContainer'],
  ['secondaryContainer', 'onSecondaryContainer'],
  ['tertiaryContainer', 'onTertiaryContainer'],
] as const
const containers = containerPairs.map(([container]) => container)

/** CIE76 colour difference; about 2.3 is the smallest a viewer can tell apart. */
function deltaE(a: HexColour, b: HexColour): number {
  const [la, lb] = [a, b].map((hex) => labFromArgb(argbFromHex(hex)))
  return Math.hypot(la[0] - lb[0], la[1] - lb[1], la[2] - lb[2])
}

function luminance(hex: HexColour): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: HexColour, b: HexColour): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360
  return Math.min(d, 360 - d)
}

function block(css: string, opener: string): string {
  const start = css.indexOf(opener)
  if (start < 0) throw new Error(`No ${opener} block in the generated CSS`)
  return css.slice(start, css.indexOf('\n}', start))
}

describe('colourRolesCss', () => {
  const css = colourRolesCss(seed)
  const light = block(css, ':root {')
  const dark = block(css, '@media (prefers-color-scheme: dark)')

  it('declares every role for light and for dark', () => {
    for (const role of colourRoleNames) {
      const property = colourRoleProperty(role)
      expect(light).toContain(`${property}: #`)
      expect(dark).toContain(`${property}: #`)
    }
    expect(colourRoleNames).toHaveLength(53)
  })

  it('gives dark a different surface from light', () => {
    expect(dark).not.toContain(light.split('\n').find((l) => l.includes('--md-sys-color-surface:'))!)
  })

  it('regenerates every seed-derived role from a different seed', () => {
    const other = colourRolesCss(seedColour('#16a34a'))
    const fixed = (role: string) => role === 'shadow' || role === 'scrim' || /^(on)?[eE]rror|^(on)?[wW]arning/.test(role)
    const value = (source: string, role: ColourRoleName) =>
      new RegExp(`${colourRoleProperty(role)}: (#[0-9a-f]{6});`).exec(source)![1]
    const neutral = (role: ColourRoleName) => ['#ffffff', '#000000'].includes(value(css, role))
    for (const role of colourRoleNames.filter((r) => !fixed(r) && !neutral(r))) {
      expect(value(other, role), role).not.toBe(value(css, role))
    }
  })

  it('makes the containers pale: tone 90 in light, tone 30 in dark', () => {
    expect(light).toContain('--md-sys-color-primary-container: #ffdbce;')
    expect(light).not.toContain('--md-sys-color-secondary-container: #ffdbce;')
    expect(dark).toContain('--md-sys-color-primary-container: #7f2b00;')
    expect(dark).toContain('--md-sys-color-secondary-container: #773211;')
  })

  it('rejects a seed that is not #rrggbb', () => {
    expect(() => seedColour('blue')).toThrow('blue')
  })
})

describe('warning roles', () => {
  const seeds = ['#2f9e44', '#e8590c', '#16a34a', '#1971c2'].map(seedColour)
  const pairs = [['warning', 'onWarning'], ['warningContainer', 'onWarningContainer']] as const
  const modes = ['light', 'dark'] as const

  function channels(hex: HexColour): number[] {
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  }
  function hue(hex: HexColour): number {
    const [r, g, b] = channels(hex)
    const max = Math.max(r, g, b)
    const d = max - Math.min(r, g, b)
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    return (h * 60 + 360) % 360
  }
  it('declares the four warning roles in the light and dark blocks', () => {
    const css = colourRolesCss(seeds[0])
    for (const opener of [':root {', '@media (prefers-color-scheme: dark)']) {
      const scope = block(css, opener)
      for (const role of ['warning', 'onWarning', 'warningContainer', 'onWarningContainer'] as const) {
        expect(scope).toMatch(new RegExp(`${colourRoleProperty(role)}: #[0-9a-f]{6};`))
      }
    }
  })

  it('is amber for any seed, apart from error', () => {
    for (const seed of seeds) {
      for (const mode of modes) {
        for (const role of ['warning', 'warningContainer'] as const) {
          const amber = colourRoleHex(seed, role, mode)
          expect(hue(amber), `${seed} ${mode} ${role}`).toBeGreaterThanOrEqual(33)
          expect(hue(amber), `${seed} ${mode} ${role}`).toBeLessThanOrEqual(55)
          const error = colourRoleHex(seed, role === 'warning' ? 'error' : 'errorContainer', mode)
          expect(hueDistance(hue(amber), hue(error)), `${seed} ${mode} ${role}`).toBeGreaterThan(20)
        }
      }
    }
  })

  it('has text contrast of at least 4.5:1 in both modes', () => {
    for (const seed of seeds) {
      for (const mode of modes) {
        for (const [surface, on] of pairs) {
          expect(contrast(colourRoleHex(seed, surface, mode), colourRoleHex(seed, on, mode)), `${seed} ${mode} ${on}`)
            .toBeGreaterThanOrEqual(4.5)
        }
      }
    }
  })
})

describe('on-container contrast', () => {
  const seeds = ['#2f9e44', '#e8590c'].map(seedColour)
  const modes = ['light', 'dark'] as const

  it('gives each on-container colour at least 7:1 on its container', () => {
    for (const seed of seeds) {
      for (const mode of modes) {
        for (const [container, on] of containerPairs) {
          expect(contrast(colourRoleHex(seed, container, mode), colourRoleHex(seed, on, mode)), `${seed} ${mode} ${on}`)
            .toBeGreaterThanOrEqual(7)
        }
      }
    }
  })

  it('keeps primary seed-faithful and the containers pale tones of their palettes, bar a chroma lowered on the light secondary container', () => {
    const pinned = {
      '#2f9e44': {
        light: ['#006b23', '#8dfa94', '#c1eebd', '#ffd9e0'],
        dark: ['#71dd7a', '#005319', '#294f2b', '#871844'],
      },
      '#e8590c': {
        light: ['#a23a00', '#ffdbce', '#f3ded7', '#d4e3ff'],
        dark: ['#ffb598', '#7f2b00', '#773211', '#004883'],
      },
    } as const
    const roles = ['primary', 'primaryContainer', 'secondaryContainer', 'tertiaryContainer'] as const
    for (const [seed, modes] of Object.entries(pinned)) {
      for (const [mode, expected] of Object.entries(modes)) {
        expect(roles.map((role) => colourRoleHex(seedColour(seed), role, mode as 'light' | 'dark')), `${seed} ${mode}`).toEqual(expected)
      }
    }
  })
})

describe('container tones', () => {
  const tone = (hex: HexColour) => Math.round(Hct.fromInt(argbFromHex(hex)).tone)

  it('puts primary, secondary and tertiary containers at tone 90 in light and tone 30 in dark', () => {
    for (const seed of ['#2f9e44', '#e8590c'].map(seedColour)) {
      for (const role of containers) {
        expect(tone(colourRoleHex(seed, role, 'light')), `${seed} light ${role}`).toBe(90)
        expect(tone(colourRoleHex(seed, role, 'dark')), `${seed} dark ${role}`).toBe(30)
      }
    }
  })

  it('keeps the light secondary container at least 5 ΔE from the primary container, for the apps\' seeds too', () => {
    for (const seed of ['#2f9e44', '#e8590c', '#1971c2', '#0b57d0'].map(seedColour)) {
      expect(deltaE(colourRoleHex(seed, 'primaryContainer', 'light'), colourRoleHex(seed, 'secondaryContainer', 'light')), seed).toBeGreaterThanOrEqual(5)
    }
  })

  it('keeps the light secondary container visible on the higher surfaces, for the apps\' seeds', () => {
    for (const seed of ['#2f9e44', '#e8590c', '#1971c2'].map(seedColour)) {
      for (const surface of ['surfaceContainerHigh', 'surfaceContainerHighest'] as const) {
        expect(deltaE(colourRoleHex(seed, 'secondaryContainer', 'light'), colourRoleHex(seed, surface, 'light')), `${seed} ${surface}`)
          .toBeGreaterThanOrEqual(2.3)
      }
    }
  })

  it('keeps error and warning containers at least 5 ΔE from the generated containers', () => {
    for (const seed of ['#2f9e44', '#e8590c'].map(seedColour)) {
      for (const mode of ['light', 'dark'] as const) {
        for (const fixed of ['errorContainer', 'warningContainer'] as const) {
          for (const container of containers) {
            expect(deltaE(colourRoleHex(seed, fixed, mode), colourRoleHex(seed, container, mode)), `${seed} ${mode} ${fixed} vs ${container}`)
              .toBeGreaterThanOrEqual(5)
          }
        }
      }
    }
  })
})

describe('error against primary', () => {
  const hctHue = (hex: HexColour) => Hct.fromInt(argbFromHex(hex)).hue
  it('sits at least 30° of HCT hue from primary when the seed puts primary near error', () => {
    const near = seedColour('#e8590c')
    for (const mode of ['light', 'dark'] as const) {
      expect(hueDistance(hctHue(colourRoleHex(near, 'primary', mode)), hctHue(colourRoleHex(near, 'error', mode))), mode)
        .toBeGreaterThanOrEqual(30)
    }
  })

  it('keeps the error family text pairs at 4.5:1 when the seed puts primary near error', () => {
    const near = seedColour('#e8590c')
    for (const mode of ['light', 'dark'] as const) {
      for (const [surface, on] of [['error', 'onError'], ['errorContainer', 'onErrorContainer']] as const) {
        expect(contrast(colourRoleHex(near, surface, mode), colourRoleHex(near, on, mode)), `${mode} ${on}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('leaves error as M3 standard for a seed whose primary is far from it', () => {
    const far = seedColour('#2f9e44')
    const roles = ['error', 'onError', 'errorContainer', 'onErrorContainer'] as const
    expect(roles.map((role) => colourRoleHex(far, role, 'light'))).toEqual(['#ba1a1a', '#ffffff', '#ffdad6', '#93000a'])
    expect(roles.map((role) => colourRoleHex(far, role, 'dark'))).toEqual(['#ffb4ab', '#690005', '#93000a', '#ffdad6'])
  })
})
