import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/preact'
import HomeIcon from '~icons/material-symbols/home'
import SettingsIcon from '~icons/material-symbols/settings'
import { Navigation } from './Navigation.tsx'
import { declaration, mediaBlock, outsideMediaBlock, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'

const destinations = [
  { key: 'home', label: 'Home', icon: HomeIcon, href: '/' },
  { key: 'settings', label: 'Settings', icon: SettingsIcon, href: '/settings' },
]

describe('Navigation', () => {
  it('lists each destination as a link to its href inside a navigation landmark', () => {
    render(<Navigation destinations={destinations} active="home" onSelect={() => {}} />)
    const nav = screen.getByRole('navigation')
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
    expect(within(nav).getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
  })

  it('marks only the active destination with aria-current="page"', () => {
    render(<Navigation destinations={destinations} active="settings" onSelect={() => {}} />)
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
  })

  it('only accepts the keys of its destinations as the active one', () => {
    const keyed = [{ key: 'home', label: 'Home', icon: HomeIcon, href: '/' }] as const
    // @ts-expect-error a label is not a key
    render(<Navigation destinations={keyed} active="Home" onSelect={() => {}} />)
    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
  })

  it('keeps the icons decorative', () => {
    const { container } = render(<Navigation destinations={destinations} active="home" onSelect={() => {}} />)
    for (const svg of container.querySelectorAll('svg')) expect(svg).toHaveAttribute('aria-hidden', 'true')
  })

  it('calls onSelect with the key on a plain click and cancels the navigation', () => {
    const onSelect = vi.fn()
    render(<Navigation destinations={destinations} active="home" onSelect={onSelect} />)
    const notPrevented = fireEvent.click(screen.getByRole('link', { name: 'Settings' }))
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('settings')
    expect(notPrevented).toBe(false)
  })

  it.each([
    ['Ctrl', { ctrlKey: true }],
    ['Cmd', { metaKey: true }],
    ['Shift', { shiftKey: true }],
    ['Alt', { altKey: true }],
    ['middle', { button: 1 }],
  ])('leaves a %s click to the browser', (_name, init) => {
    const onSelect = vi.fn()
    render(<Navigation destinations={destinations} active="home" onSelect={onSelect} />)
    // Record whether the component prevented the click, then prevent it here so jsdom does not try to navigate.
    let preventedByNavigation: boolean | undefined
    const record = (event: Event) => {
      preventedByNavigation = event.defaultPrevented
      event.preventDefault()
    }
    document.addEventListener('click', record)
    try {
      fireEvent.click(screen.getByRole('link', { name: 'Settings' }), init)
    } finally {
      document.removeEventListener('click', record)
    }
    expect(onSelect).not.toHaveBeenCalled()
    expect(preventedByNavigation).toBe(false)
  })

  it('does not select on a middle click, which browsers send as auxclick', () => {
    const onSelect = vi.fn()
    render(<Navigation destinations={destinations} active="home" onSelect={onSelect} />)
    fireEvent(screen.getByRole('link', { name: 'Settings' }), new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }))
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('is styled only from defined tokens, with its labels in label-medium', () => {
    const { used, undefinedTokens } = tokenUsage('src/shell/Navigation.css')
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
    expect(typeDeclarations('src/shell/Navigation.css', '.shell-navigation__label')).toEqual(typeRoleDeclarations('label-medium'))
  })

  it('shows the active destination in a secondary-container indicator', () => {
    const rule = '.shell-navigation__item[aria-current="page"] .shell-navigation__indicator'
    expect(declaration('src/shell/Navigation.css', rule, 'background')).toBe('var(--md-sys-color-secondary-container)')
  })

  it('is a bottom bar that pads the safe-area inset, and a rail from 600px', () => {
    expect(declaration('src/shell/Navigation.css', '.shell-navigation', 'padding-block-end')).toContain('env(safe-area-inset-bottom')
    expect(declaration('src/shell/Navigation.css', '.shell-navigation', 'bottom')).toBe('0')
    const rail = mediaBlock('src/shell/Navigation.css', '(min-width: 600px)')
    expect(rail).toContain('width: var(--shell-rail-width);')
    expect(rail).toContain('flex-direction: column;')
  })

  it('colours the bar surface-container and the rail surface', () => {
    const file = 'src/shell/Navigation.css'
    expect(outsideMediaBlock(file, '(min-width: 600px)')).toMatch(/\.shell-navigation \{[^}]*background: var\(--md-sys-color-surface-container\);/)
    expect(mediaBlock(file, '(min-width: 600px)')).toMatch(/\.shell-navigation \{[^}]*background: var\(--md-sys-color-surface\);/)
  })

  it('folds the safe-area inset into the bar height, which Fab and Snackbar rely on to take the larger of the two rather than their sum (--shell-bottom-clearance)', () => {
    const bar = outsideMediaBlock('src/shell/Navigation.css', '(min-width: 600px)')
    expect(bar).toMatch(/--shell-bar-height:[^;]*env\(safe-area-inset-bottom/)
  })

  it('sets only the offset of the navigation on screen while mounted: the bar under 600px, the rail from 600px', () => {
    const file = 'src/shell/Navigation.css'
    const offset = (css: string, property: string) =>
      css.match(new RegExp(`:root:has\\(\\.shell-navigation\\)\\s*{[^}]*?${property}:\\s*([^;]+);`))?.[1]
    const under600 = outsideMediaBlock(file, '(min-width: 600px)')
    const from600 = mediaBlock(file, '(min-width: 600px)')
    expect(offset(under600, '--shell-bar-height')).toBe('calc(var(--shell-navigation-size) + env(safe-area-inset-bottom, 0px))')
    expect(offset(under600, '--shell-rail-width')).toBe('0px')
    expect(offset(from600, '--shell-bar-height')).toBe('0px')
    expect(offset(from600, '--shell-rail-width')).toBe('var(--shell-navigation-size)')
  })
})
