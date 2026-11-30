import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { declaration, read } from '../testing/css.ts'

const primitiveStylesheets = readdirSync('src/ui').filter((name) => /^[A-Z]\w*\.css$/.test(name))

const exemptions = [
  { name: 'SearchBar.css', selector: '.ui-search-bar__input:focus-visible', rule: /\.ui-search-bar__input:focus-visible\s*{[^}]*}/ },
  { name: 'Field.css', selector: '.ui-field__control:focus-visible', rule: /\.ui-field__control:focus-visible\s*{[^}]*}/ },
]

/**
 * The rules that may drop the ring, each in its own stylesheet alone: the SearchBar input hands focus to the pill, and the Field control
 * hands it to the field outline, which draws the indicator instead.
 */
const withoutExemptions = (name: string, css: string) =>
  exemptions
    .filter((exemption) => exemption.name === name && declaration(`src/ui/${name}`, exemption.selector, 'outline') === 'none')
    .reduce((rest, exemption) => rest.replace(exemption.rule, ''), css)

describe('focus ring', () => {
  it('is drawn by one global :focus-visible rule that covers every native control', () => {
    expect(read('src/ui/base.css')).toMatch(/(^|\n):focus-visible\s*{[^}]*outline: 2px solid var\(--md-sys-color-primary\)/)
  })

  it.each(primitiveStylesheets)('%s does not remove it', (name) => {
    expect(withoutExemptions(name, read(`src/ui/${name}`))).not.toMatch(/outline\s*:\s*(none|0)/)
  })
})
