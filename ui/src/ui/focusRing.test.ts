import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { declaration, read } from '../testing/css.ts'

const primitiveStylesheets = readdirSync('src/ui').filter((name) => /^[A-Z]\w*\.css$/.test(name))

const searchBarInputRule = /\.ui-search-bar__input:focus-visible\s*{[^}]*}/

/** The one rule that may drop the ring, in `SearchBar.css` alone: its input hands focus to the pill, which draws the ring instead. */
const withoutSearchBarInputExemption = (name: string, css: string) =>
  name === 'SearchBar.css' && declaration('src/ui/SearchBar.css', '.ui-search-bar__input:focus-visible', 'outline') === 'none'
    ? css.replace(searchBarInputRule, '')
    : css

describe('focus ring', () => {
  it('is drawn by one global :focus-visible rule that covers every native control', () => {
    expect(read('src/ui/base.css')).toMatch(/(^|\n):focus-visible\s*{[^}]*outline: 2px solid var\(--md-sys-color-primary\)/)
  })

  it.each(primitiveStylesheets)('%s does not remove it', (name) => {
    expect(withoutSearchBarInputExemption(name, read(`src/ui/${name}`))).not.toMatch(/outline\s*:\s*(none|0)/)
  })
})
