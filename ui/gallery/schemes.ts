import { colourRoleNames, colourRoleHex, colourRoleProperty, seedColour, type ColourMode } from '../src/ui/colourRoles.ts'

/** The seed the gallery derives its colours from; an app's own seed is its own, so this is only a stand-in. */
const gallerySeed = seedColour('#e8590c')

/** The class a gallery panel carries to show its components in `mode`. */
export const schemeClass = (mode: ColourMode) => `gallery-scheme-${mode}`

/**
 * Both schemes as scoped rules, since the generated `theme.css` switches on the viewer's
 * `prefers-color-scheme` and the gallery shows light and dark side by side.
 */
export function schemesCss(): string {
  const modes: ColourMode[] = ['light', 'dark']
  return modes
    .map((mode) => {
      const roles = colourRoleNames.map((role) => `  ${colourRoleProperty(role)}: ${colourRoleHex(gallerySeed, role, mode)};`)
      return `.${schemeClass(mode)} {\n  color-scheme: ${mode};\n${roles.join('\n')}\n}`
    })
    .join('\n\n')
}
