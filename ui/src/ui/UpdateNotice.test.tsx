import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { UpdateNotice } from './UpdateNotice.tsx'
import { resetUpdateWatch, startUpdateWatch } from './updates.ts'

afterEach(() => {
  resetUpdateWatch()
  cleanup()
  vi.unstubAllGlobals()
})

/** Starts the watch with a fake `registerSW` and returns what a newer build taking over calls. */
function startWatch() {
  let onNeedRefresh = () => {}
  startUpdateWatch((options) => {
    onNeedRefresh = options.onNeedRefresh ?? onNeedRefresh
  })
  return () => act(() => onNeedRefresh())
}

describe('UpdateNotice', () => {
  it('shows nothing until a newer build takes over', () => {
    render(<UpdateNotice />)
    startWatch()
    expect(screen.queryByText('A new version is available.')).toBeNull()
  })

  it('shows the notice with Reload and Dismiss when a newer build takes over', () => {
    render(<UpdateNotice />)
    const newerBuild = startWatch()
    newerBuild()
    expect(screen.getByText('A new version is available.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeInTheDocument()
  })

  it('reloads the page on Reload', () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    render(<UpdateNotice />)
    const newerBuild = startWatch()
    newerBuild()
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(reload).toHaveBeenCalledOnce()
  })

  it('hides on Dismiss, but shows again for a later announcement', () => {
    render(<UpdateNotice />)
    const newerBuild = startWatch()
    newerBuild()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByText('A new version is available.')).toBeNull()
    newerBuild()
    expect(screen.getByText('A new version is available.')).toBeInTheDocument()
  })

  it('shows the notice when an auto-updating worker takes control of a page that already had one', () => {
    const container = new EventTarget() as EventTarget & { controller: unknown }
    container.controller = {}
    vi.stubGlobal('navigator', { serviceWorker: container })
    render(<UpdateNotice />)
    startWatch()
    act(() => {
      container.dispatchEvent(new Event('controllerchange'))
    })
    expect(screen.getByText('A new version is available.')).toBeInTheDocument()
  })

  it('announces an update that follows the first claim of an uncontrolled page', () => {
    const container = new EventTarget() as EventTarget & { controller: unknown }
    container.controller = null
    vi.stubGlobal('navigator', { serviceWorker: container })
    render(<UpdateNotice />)
    startWatch()
    act(() => {
      container.dispatchEvent(new Event('controllerchange'))
    })
    expect(screen.queryByText('A new version is available.')).toBeNull()
    act(() => {
      container.dispatchEvent(new Event('controllerchange'))
    })
    expect(screen.getByText('A new version is available.')).toBeInTheDocument()
  })

  it('announces one build once, even when it is both waiting and taking over', () => {
    const container = new EventTarget() as EventTarget & { controller: unknown }
    container.controller = {}
    vi.stubGlobal('navigator', { serviceWorker: container })
    render(<UpdateNotice />)
    const newerBuild = startWatch()
    newerBuild()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    act(() => {
      container.dispatchEvent(new Event('controllerchange'))
    })
    expect(screen.queryByText('A new version is available.')).toBeNull()
  })

  it('shows the notice without reloading when an auto-update takes over, and reloads on Reload', () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    const container = new EventTarget() as EventTarget & { controller: unknown }
    container.controller = {}
    vi.stubGlobal('navigator', { serviceWorker: container })
    // Like vite-plugin-pwa in autoUpdate mode: a newer build activating reloads unless `onNeedReload` is passed.
    startUpdateWatch((options) => {
      container.addEventListener('controllerchange', () => {
        if (options.onNeedReload) options.onNeedReload()
        else window.location.reload()
      })
    })
    render(<UpdateNotice />)
    act(() => {
      container.dispatchEvent(new Event('controllerchange'))
    })
    expect(screen.getByText('A new version is available.')).toBeInTheDocument()
    // This assertion pins the fix: the fake's reload runs after the kit's listener, so only it tells fixed from unfixed.
    expect(reload).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(reload).toHaveBeenCalledOnce()
  })

  it("activates the waiting build through the app's updater on Reload, and reloads once it takes control", () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    let onNeedRefresh = () => {}
    let onNeedReload: (() => void) | undefined
    // Like vite-plugin-pwa in prompt mode: `updateSW(true)` only skips waiting, then the new worker taking control
    // calls `onNeedReload` (or reloads the page when none is passed).
    const updateSW = vi.fn(() => {
      if (onNeedReload) onNeedReload()
      else window.location.reload()
    })
    startUpdateWatch((options) => {
      onNeedRefresh = options.onNeedRefresh ?? onNeedRefresh
      onNeedReload = options.onNeedReload
      return updateSW
    })
    render(<UpdateNotice />)
    act(() => onNeedRefresh())
    expect(reload).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(updateSW).toHaveBeenCalledWith(true)
    expect(reload).toHaveBeenCalledOnce()
  })

  it('registers the worker once however often the watch is started', () => {
    const registerSW = vi.fn()
    startUpdateWatch(registerSW)
    startUpdateWatch(registerSW)
    expect(registerSW).toHaveBeenCalledOnce()
  })

  it('does not announce the first worker taking control of an uncontrolled page', () => {
    const container = new EventTarget() as EventTarget & { controller: unknown }
    container.controller = null
    vi.stubGlobal('navigator', { serviceWorker: container })
    render(<UpdateNotice />)
    startWatch()
    act(() => {
      container.dispatchEvent(new Event('controllerchange'))
    })
    expect(screen.queryByText('A new version is available.')).toBeNull()
  })

  it('is the kit\'s advisory AlertBanner, so it uses the kit colour and type roles', () => {
    render(<UpdateNotice />)
    const newerBuild = startWatch()
    newerBuild()
    expect(screen.getByRole('alert')).toHaveClass('ui-alert-banner', 'ui-alert-banner--advisory')
  })

  it('shows an announcement made before it mounted', () => {
    const newerBuild = startWatch()
    newerBuild()
    render(<UpdateNotice />)
    expect(screen.getByText('A new version is available.')).toBeInTheDocument()
  })
})
