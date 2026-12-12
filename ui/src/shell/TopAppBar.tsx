import { createContext, type ComponentChildren } from 'preact'
import { createPortal } from 'preact/compat'
import { useContext, useState } from 'preact/hooks'
import ArrowBackIcon from '~icons/material-symbols/arrow-back'
import { IconButton } from '../ui/IconButton.tsx'
import { usePageScrolled } from './usePageScrolled.ts'
import './TopAppBar.css'

const ActionsSlot = createContext<HTMLElement | null>(null)
const NavigationSlot = createContext<HTMLElement | null>(null)

export interface TopAppBarProps {
  title: string
  /** The screen; anything in it can put controls in the bar with `TopAppBarActions` and `TopAppBarNavigation`. */
  children?: ComponentChildren
  /** Holds the bar’s content to the content column (`--shell-content-width`), centred, instead of spanning the window; the bar’s background still spans it. Only a centred column is supported: a start-aligned one (`shell-content-start`) is not followed. */
  contentWidth?: boolean
}
/** The screen's title between a leading navigation slot and a trailing slot for the current screen's actions, and the screen below it. */
export function TopAppBar({ title, children, contentWidth = false }: TopAppBarProps) {
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null)
  const [navigationSlot, setNavigationSlot] = useState<HTMLElement | null>(null)
  const scrolled = usePageScrolled()
  return (
    <ActionsSlot.Provider value={actionsSlot}>
      <NavigationSlot.Provider value={navigationSlot}>
        <header
          class="shell-top-bar"
          data-scrolled={scrolled ? '' : undefined}
          data-content-width={contentWidth ? '' : undefined}
        >
          <div class="shell-top-bar__navigation" ref={setNavigationSlot} />
          <h1 class="shell-top-bar__title">{title}</h1>
          <div class="shell-top-bar__actions" ref={setActionsSlot} />
        </header>
        {children}
      </NavigationSlot.Provider>
    </ActionsSlot.Provider>
  )
}

/** Renders its children in the top app bar's actions slot, for as long as the calling screen is shown. */
export function TopAppBarActions({ children }: { children: ComponentChildren }) {
  const slot = useContext(ActionsSlot)
  return slot === null ? null : createPortal(children, slot)
}

/** Renders its children in the top app bar's leading slot, before the title, for as long as the calling screen is shown. */
export function TopAppBarNavigation({ children }: { children: ComponentChildren }) {
  const slot = useContext(NavigationSlot)
  return slot === null ? null : createPortal(children, slot)
}

export interface TopAppBarBackProps {
  /** Called when the button is pressed; the caller decides where back goes and whether to guard leaving. */
  onBack: () => void
  /** The button's accessible name. */
  label?: string
}

/** An arrow-back button in the top app bar's leading slot. The arrow mirrors under rtl. */
export function TopAppBarBack({ onBack, label = 'Back' }: TopAppBarBackProps) {
  return (
    <TopAppBarNavigation>
      <IconButton symbol={ArrowBackIcon} label={label} onClick={() => onBack()} data-top-bar-back="" />
    </TopAppBarNavigation>
  )
}
