import {
  argbFromHex,
  hexFromArgb,
  MaterialDynamicColors,
  SchemeFidelity,
  Hct,
  TonalPalette,
} from '@material/material-color-utilities'

declare const hexColourBrand: unique symbol

/** A `#rrggbb` colour. */
export type HexColour = string & { readonly [hexColourBrand]: true }

export function isHexColour(value: string): value is HexColour {
  return /^#[0-9a-f]{6}$/i.test(value)
}

export function hexColour(value: string): HexColour {
  if (!isHexColour(value)) throw new Error(`Not a #rrggbb colour: ${JSON.stringify(value)}`)
  return value
}

declare const seedColourBrand: unique symbol

/** A `#rrggbb` colour the whole M3 scheme is derived from. */
export type SeedColour = string & { readonly [seedColourBrand]: true }

export function isSeedColour(value: string): value is SeedColour {
  return isHexColour(value)
}

export function seedColour(value: string): SeedColour {
  if (!isSeedColour(value)) throw new Error(`Not a #rrggbb seed colour: ${JSON.stringify(value)}`)
  return value
}

/** The M3 colour roles the app may use, in the order they are emitted. */
export const colourRoleNames = [
  'primary', 'onPrimary', 'primaryContainer', 'onPrimaryContainer',
  'secondary', 'onSecondary', 'secondaryContainer', 'onSecondaryContainer',
  'tertiary', 'onTertiary', 'tertiaryContainer', 'onTertiaryContainer',
  'error', 'onError', 'errorContainer', 'onErrorContainer',
  'warning', 'onWarning', 'warningContainer', 'onWarningContainer',
  'background', 'onBackground',
  'surface', 'onSurface', 'surfaceVariant', 'onSurfaceVariant',
  'outline', 'outlineVariant', 'shadow', 'scrim',
  'inverseSurface', 'inverseOnSurface', 'inversePrimary',
  'surfaceDim', 'surfaceBright',
  'surfaceContainerLowest', 'surfaceContainerLow', 'surfaceContainer',
  'surfaceContainerHigh', 'surfaceContainerHighest',
  'surfaceTint',
  'primaryFixed', 'primaryFixedDim', 'onPrimaryFixed', 'onPrimaryFixedVariant',
  'secondaryFixed', 'secondaryFixedDim', 'onSecondaryFixed', 'onSecondaryFixedVariant',
  'tertiaryFixed', 'tertiaryFixedDim', 'onTertiaryFixed', 'onTertiaryFixedVariant',
] as const

export type ColourRoleName = (typeof colourRoleNames)[number]

/** `surfaceContainerHigh` → `--md-sys-color-surface-container-high`. */
export function colourRoleProperty(role: ColourRoleName): string {
  return `--md-sys-color-${role.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`
}

export type ColourMode = 'light' | 'dark'

/** The `#rrggbb` a colour role takes in the light or dark scheme derived from `seed`. */
export function colourRoleHex(seed: SeedColour, role: ColourRoleName, mode: ColourMode): HexColour {
  return roleHex(scheme(seed, mode), role, mode)
}

function scheme(seed: SeedColour, mode: ColourMode): SchemeFidelity {
  return new SchemeFidelity(Hct.fromInt(argbFromHex(seed)), mode === 'dark', 0)
}

/** HCT hue of amber. */
const amberHue = 75
/** The HCT chroma asked for; the sRGB gamut clips it to roughly 20–47 at the tones used below. */
const amberChroma = 84

/** Amber whatever the seed: M3 has no warning role, and like `error` it must not follow the seed. */
const warningPalette = TonalPalette.fromHueAndChroma(amberHue, amberChroma)

/** The tone of each warning role per scheme, matching how M3 tones `error`, except the light container, which sits a step deeper (85, not 90) so it reads as amber beside the pale pink `errorContainer`. */
const warningTones = {
  warning: { light: 40, dark: 80 },
  onWarning: { light: 100, dark: 20 },
  warningContainer: { light: 85, dark: 30 },
  onWarningContainer: { light: 10, dark: 90 },
} as const

function isWarningRole(role: ColourRoleName): role is keyof typeof warningTones {
  return role in warningTones
}

/** WCAG relative luminance of an sRGB `0xAARRGGBB` colour. */
function luminance(argb: number): number {
  const [r, g, b] = [16, 8, 0].map((shift) => {
    const c = ((argb >> shift) & 0xff) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastRatio(a: number, b: number): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** The contrast generated on-container text reaches on its container (WCAG AAA). */
const onContainerContrast = 7

/** The tone of `palette` nearest `container` that reaches `onContainerContrast` on it: darker in light, lighter in dark. */
function onContainerArgb(palette: TonalPalette, container: number, mode: ColourMode): number {
  const step = mode === 'light' ? -1 : 1
  for (let tone = Math.round(Hct.fromInt(container).tone); tone >= 0 && tone <= 100; tone += step) {
    const argb = palette.tone(tone)
    if (contrastRatio(argb, container) >= onContainerContrast) return argb
  }
  return palette.tone(mode === 'light' ? 0 : 100)
}

/** The tone every primary, secondary and tertiary container takes: pale in light, deep in dark, so containers sit quietly beside the saturated `primary`. */
const containerTones = { light: 90, dark: 30 } as const

/** Which of the scheme's palettes each container role is a tone of. */
const containerPalettes = {
  primaryContainer: 'primaryPalette',
  secondaryContainer: 'secondaryPalette',
  tertiaryContainer: 'tertiaryPalette',
} as const

/** The container each on-container role sits on. */
const containerOf = {
  onPrimaryContainer: 'primaryContainer',
  onSecondaryContainer: 'secondaryContainer',
  onTertiaryContainer: 'tertiaryContainer',
} as const

function isContainerRole(role: ColourRoleName): role is keyof typeof containerPalettes {
  return role in containerPalettes
}

function isOnContainerRole(role: ColourRoleName): role is keyof typeof containerOf {
  return role in containerOf
}

/**
 * The chroma the light secondary container is capped at. At tone 90 the sRGB gamut clips the primary and secondary palettes to
 * the same colour for some seeds, which would leave the FAB no more emphasised than the tonal buttons beside it.
 */
const lightSecondaryContainerChroma = 8

function containerPalette(derived: SchemeFidelity, container: keyof typeof containerPalettes, mode: ColourMode): TonalPalette {
  const palette = derived[containerPalettes[container]]
  if (container !== 'secondaryContainer' || mode !== 'light') return palette
  return TonalPalette.fromHueAndChroma(palette.hue, Math.min(palette.chroma, lightSecondaryContainerChroma))
}

function containerArgb(derived: SchemeFidelity, role: keyof typeof containerPalettes, mode: ColourMode): number {
  return containerPalette(derived, role, mode).tone(containerTones[mode])
}

/** M3's fixed hue for error. */
const errorHue = 25
/** How far, in HCT hue, error keeps from primary so destructive text does not read as primary text. */
const minimumErrorHueGap = 30

const errorRoles = ['error', 'onError', 'errorContainer', 'onErrorContainer'] as const

function isErrorRole(role: ColourRoleName): role is (typeof errorRoles)[number] {
  return (errorRoles as readonly string[]).includes(role)
}

function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360
  return Math.min(d, 360 - d)
}

function signedHueDifference(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180
}

/**
 * A palette for error whose hue is moved away from primary's until the error role itself, once the sRGB gamut has clipped it,
 * is `minimumErrorHueGap` from primary; undefined when M3's own error palette is already that far.
 */
function shiftedErrorPalette(derived: SchemeFidelity): TonalPalette | undefined {
  const primaryHue = Hct.fromInt(MaterialDynamicColors.primary.getArgb(derived)).hue
  if (hueDistance(primaryHue, errorHue) >= minimumErrorHueGap) return undefined
  const direction = signedHueDifference(primaryHue, errorHue) >= 0 ? 1 : -1
  const errorTone = MaterialDynamicColors.error.tone(derived)
  for (let gap = minimumErrorHueGap; gap < 180; gap++) {
    const palette = TonalPalette.fromHueAndChroma((primaryHue + direction * gap + 360) % 360, derived.errorPalette.chroma)
    if (hueDistance(Hct.fromInt(palette.tone(errorTone)).hue, primaryHue) >= minimumErrorHueGap) return palette
  }
  return undefined
}

function roleHex(derived: SchemeFidelity, role: ColourRoleName, mode: ColourMode): HexColour {
  if (isErrorRole(role)) {
    const palette = shiftedErrorPalette(derived)
    const argb = palette ? palette.tone(MaterialDynamicColors[role].tone(derived)) : MaterialDynamicColors[role].getArgb(derived)
    return hexColour(hexFromArgb(argb))
  }
  if (isContainerRole(role)) return hexColour(hexFromArgb(containerArgb(derived, role, mode)))
  if (isOnContainerRole(role)) {
    const container = containerOf[role]
    return hexColour(hexFromArgb(onContainerArgb(containerPalette(derived, container, mode), containerArgb(derived, container, mode), mode)))
  }
  if (isWarningRole(role)) {
    return hexColour(hexFromArgb(warningPalette.tone(warningTones[role][mode])))
  }
  return hexColour(hexFromArgb(MaterialDynamicColors[role].getArgb(derived)))
}

/** One mode's colour-role declarations, one per line, ready to sit inside a rule. */
export function declarations(seed: SeedColour, mode: ColourMode): string {
  const derived = scheme(seed, mode)
  return colourRoleNames
    .map((role) => `  ${colourRoleProperty(role)}: ${roleHex(derived, role, mode)};`)
    .join('\n')
}

/** The contents of an app's `theme.css`: light roles on `:root`, dark roles under `prefers-color-scheme`. */
export function colourRolesCss(seed: SeedColour): string {
  return [
    `/* Generated by household-theme from the seed colour ${seed}. Do not edit. */`,
    ':root {',
    '  color-scheme: light dark;',
    declarations(seed, 'light'),
    '}',
    '',
    '@media (prefers-color-scheme: dark) {',
    '  :root {',
    declarations(seed, 'dark').replace(/^/gm, '  '),
    '  }',
    '}',
    '',
  ].join('\n')
}
