import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { read, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'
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
    startWatch()()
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

  it("activates the waiting build through the app's updater on Reload", () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    const updateSW = vi.fn()
    let onNeedRefresh = () => {}
    startUpdateWatch((options) => {
      onNeedRefresh = options.onNeedRefresh ?? onNeedRefresh
      return updateSW
    })
    render(<UpdateNotice />)
    act(() => onNeedRefresh())
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(updateSW).toHaveBeenCalledWith(true)
    expect(reload).not.toHaveBeenCalled()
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

  it('is styled from the kit colour and type roles', () => {
    expect(read('src/ui/AlertBanner.css')).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i)
    expect(typeDeclarations('src/ui/AlertBanner.css', '.ui-alert-banner__text')).toEqual(typeRoleDeclarations('body-medium'))
    expect(tokenUsage('src/ui/AlertBanner.css').undefinedTokens).toEqual([])
  })

  it('shows an announcement made before it mounted', () => {
    startWatch()()
    render(<UpdateNotice />)
    expect(screen.getByText('A new version is available.')).toBeInTheDocument()
  })
})
