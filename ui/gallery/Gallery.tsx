import { entries } from './entries.tsx'
import { modes, schemeClass } from './schemes.ts'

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
