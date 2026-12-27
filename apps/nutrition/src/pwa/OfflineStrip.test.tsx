import { readFileSync } from 'node:fs'
import { act, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeSyncPort } from './fake-sync-port.ts'
import { OfflineStrip } from './OfflineStrip.tsx'

function setOnLine(value: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value)
}

function goTo(state: 'online' | 'offline') {
  act(() => {
    setOnLine(state === 'online')
    window.dispatchEvent(new Event(state))
  })
}

afterEach(() => vi.restoreAllMocks())

describe('OfflineStrip', () => {
  it('keeps an empty status region mounted while online', () => {
    setOnLine(true)
    render(<OfflineStrip sync={fakeSyncPort()} />)

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('shows the strip on first render when the app starts offline', () => {
    setOnLine(false)
    render(<OfflineStrip sync={fakeSyncPort()} />)

    const strip = screen.getByRole('status')
    expect(strip).toHaveTextContent('Offline. Changes will sync when you reconnect.')
    expect(strip.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('keeps the same region up after reconnecting until the pending writes have synced', async () => {
    setOnLine(true)
    const sync = fakeSyncPort()
    render(<OfflineStrip sync={sync} />)
    const strip = screen.getByRole('status')

    goTo('offline')
    expect(screen.getByRole('status')).toBe(strip)
    expect(strip).toHaveTextContent('Offline.')

    goTo('online')
    expect(strip).toHaveTextContent('Back online. Syncing your changes…')

    await act(() => sync.finishSync())
    expect(screen.getByRole('status')).toBe(strip)
    expect(strip).toBeEmptyDOMElement()
  })

  it('waits for the sync when the app started offline', async () => {
    setOnLine(false)
    const sync = fakeSyncPort()
    render(<OfflineStrip sync={sync} />)

    goTo('online')
    expect(screen.getByRole('status')).toHaveTextContent('Syncing your changes')

    await act(() => sync.finishSync())
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('stays up when the device drops offline during the wait', async () => {
    setOnLine(true)
    const sync = fakeSyncPort()
    render(<OfflineStrip sync={sync} />)

    goTo('offline')
    goTo('online')
    goTo('offline')
    await act(() => sync.finishSync())

    expect(screen.getByRole('status')).toHaveTextContent('Offline. Changes will sync when you reconnect.')
  })
})

describe('OfflineStrip stylesheet', () => {
  it('holds the strip to the centred content column', () => {
    const rule = readFileSync('src/pwa/OfflineStrip.css', 'utf8').match(/^\.offline-strip \{([^}]*)\}/m)?.[1]

    expect(rule).toContain('width: calc(100% - 2 * var(--md-sys-spacing-4));')
    expect(rule).toContain('max-width: calc(var(--shell-content-width) - 2 * var(--md-sys-spacing-4));')
    expect(rule).toContain('margin: 0 auto var(--md-sys-spacing-3);')
  })
})
