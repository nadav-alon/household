import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/preact'
import HomeIcon from '~icons/material-symbols/home'
import SettingsIcon from '~icons/material-symbols/settings'
import { Navigation } from './Navigation.tsx'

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

  it('keeps the icons decorative', () => {
    const { container } = render(<Navigation destinations={destinations} active="home" onSelect={() => {}} />)
    for (const svg of container.querySelectorAll('svg')) expect(svg).toHaveAttribute('aria-hidden', 'true')
  })
})
