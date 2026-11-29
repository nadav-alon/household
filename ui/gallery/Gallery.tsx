import type { ColourMode } from '../src/ui/colourRoles.ts'
import { entries } from './entries.tsx'
import { schemeClass } from './schemes.ts'

const modes: ColourMode[] = ['light', 'dark']

/** Every component in `entries`, once per colour scheme, side by side. */
export function Gallery() {
  return (
    <main class="gallery">
      <h1>Household UI gallery</h1>
      {Object.entries(entries).map(([name, render]) => (
        <section class="gallery-entry" id={name} aria-labelledby={`${name}-heading`}>
          <h2 id={`${name}-heading`}>{name}</h2>
          <div class="gallery-panels">
            {modes.map((mode) => (
              <div class={`gallery-panel ${schemeClass(mode)}`} data-scheme={mode}>
                {render()}
              </div>
            ))}
          </div>
        </section>
      ))}
    </main>
  )
}
