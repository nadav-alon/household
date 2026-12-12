import { declarations, seedColour, type ColourMode } from '../src/ui/colourRoles.ts'
import tokens from '../src/ui/tokens.css?raw'

/** The seed the gallery derives its colours from; an app's own seed is its own, so this is only a stand-in. */
const gallerySeed = seedColour('#e8590c')

/** The colour schemes the gallery shows, in the order it shows them. */
export const modes: ColourMode[] = ['light', 'dark']

/** The class a gallery panel carries to show its components in `mode`. */
export const schemeClass = (mode: ColourMode) => `gallery-scheme-${mode}`

/**
 * The elevation tokens, as declared on `:root` in tokens.css. They are defined in terms of the shadow
 * role, and `var()` resolves where it is declared, so each scheme has to declare them again to
 * resolve against its own shadow.
 */
const elevations = [1, 2, 3]
  .map((level) => {
    const declaration = new RegExp(`--md-sys-elevation-level${level}:[^;]*;`).exec(tokens)?.[0]
    if (!declaration) throw new Error(`tokens.css has no --md-sys-elevation-level${level}`)
    return `  ${declaration}`
  })
  .join('\n')

/**
 * Both schemes as scoped rules, since the generated `theme.css` switches on the viewer's
 * `prefers-color-scheme` and the gallery shows light and dark side by side.
 */
export function schemesCss(): string {
  return modes
    .map((mode) => `.${schemeClass(mode)} {\n  color-scheme: ${mode};\n${declarations(gallerySeed, mode)}\n${elevations}\n}`)
    .join('\n\n')
}
