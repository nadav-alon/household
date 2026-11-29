import { describe, expect, it } from 'vitest'
import { render, within } from '@testing-library/preact'
import { entries } from './entries.tsx'
import { Gallery } from './Gallery.tsx'
import { read } from '../src/testing/css.ts'

const modules = import.meta.glob<Record<string, unknown>>(['../src/ui/*.tsx', '../src/shell/*.tsx', '!**/*.test.tsx'], { eager: true })

/** The components `ui/` and `shell/` export: capitalised functions, leaving out hooks, helpers and constants. */
const exportedComponents = Object.values(modules)
  .flatMap((exports) => Object.entries(exports))
  .filter(([name, value]) => /^[A-Z]/.test(name) && typeof value === 'function')
  .map(([name]) => name)

describe('the gallery', () => {
  it('has an entry for every component ui/ and shell/ export', () => {
    expect(exportedComponents.length).toBeGreaterThan(20)
    const missing = exportedComponents.filter((name) => !(name in entries))
    expect(missing).toEqual([])
  })

  it('has no entry for a name that is not an exported component', () => {
    expect(Object.keys(entries).filter((name) => !exportedComponents.includes(name))).toEqual([])
  })

  it('renders each component in a light and a dark panel', () => {
    render(<Gallery />)
    for (const name of Object.keys(entries)) {
      const section = document.getElementById(name)!
      const panels = [...section.querySelectorAll<HTMLElement>('[data-scheme]')]
      expect(panels.map((panel) => panel.dataset.scheme)).toEqual(['light', 'dark'])
      expect(section.querySelector(':scope > h2')).toHaveTextContent(name)
      for (const panel of panels) expect(panel).not.toBeEmptyDOMElement()
    }
  })

  it('shows disabled and error states where a component has them', () => {
    render(<Gallery />)
    const inEntry = (name: string) => within(document.getElementById(name)!)
    const disabled = (name: string, role: string) =>
      inEntry(name)
        .getAllByRole(role)
        .some((control) => (control as HTMLButtonElement).disabled)
    expect(disabled('Button', 'button')).toBe(true)
    expect(disabled('IconButton', 'button')).toBe(true)
    expect(disabled('Fab', 'button')).toBe(true)
    expect(disabled('Checkbox', 'checkbox')).toBe(true)
    expect(disabled('Switch', 'switch')).toBe(true)
    for (const name of ['TextField', 'TextArea', 'Select']) {
      expect(inEntry(name).getAllByRole('alert').length).toBeGreaterThan(0)
      expect(disabled(name, name === 'Select' ? 'combobox' : 'textbox')).toBe(true)
    }
  })

  it('shows every Button variant', () => {
    render(<Gallery />)
    for (const variant of ['filled', 'tonal', 'text']) {
      expect(document.getElementById('Button')!.querySelector(`.ui-button--${variant}`)).not.toBeNull()
    }
  })
})

describe('the gallery script', () => {
  it('builds and serves the gallery page', () => {
    const script = JSON.parse(read('package.json')).scripts.gallery as string
    expect(script).toMatch(/vite build gallery/)
    expect(script).toMatch(/vite preview gallery/)
    expect(read('gallery/index.html')).toContain('src="./main.tsx"')
  })
})
