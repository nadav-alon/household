import { entries } from './entries.tsx'
import { modes, schemeClass } from './schemes.ts'

/** Every component in `entries`, once per colour scheme, side by side. */
export function Gallery() {
  return (
    <main class="gallery">
      <h1>Household UI gallery</h1>
      <p>Navigation, Fab and Snackbar change layout at a 600px viewport width, so each shows the layout of this window; resize it to see the other.</p>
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
