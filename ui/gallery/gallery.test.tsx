import { describe, expect, it } from 'vitest'
import { render, within } from '@testing-library/preact'
import { entries } from './entries.tsx'
import { Gallery } from './Gallery.tsx'
import { join } from 'node:path'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { build } from 'vite'
import { read, repoRoot } from '../src/testing/css.ts'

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

  // The names below are kept by hand: a component added later with a `disabled` or `error` prop must be added here.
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
  it('names a build and a preview of the gallery', () => {
    const script = JSON.parse(read('package.json')).scripts.gallery as string
    expect(script).toMatch(/vite build gallery/)
    expect(script).toMatch(/vite preview gallery/)
  })

  it('builds the gallery page', async () => {
    const outDir = mkdtempSync(join(tmpdir(), 'gallery-'))
    try {
      await build({
        root: join(repoRoot, 'gallery'),
        configFile: join(repoRoot, 'vite.config.ts'),
        logLevel: 'silent',
        build: { outDir, emptyOutDir: true },
      })
      expect(readdirSync(outDir)).toContain('index.html')
    } finally {
      rmSync(outDir, { recursive: true, force: true })
    }
  }, 60_000)
})
