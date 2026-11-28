import type { JSX } from 'preact'
import { useRef } from 'preact/hooks'
import SearchIcon from '~icons/material-symbols/search'
import CloseIcon from '~icons/material-symbols/close'
import { Icon } from './Icon.tsx'
import { IconButton } from './IconButton.tsx'
import './SearchBar.css'

export interface SearchBarProps
  extends Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'type' | 'class' | 'className' | 'value' | 'onChange' | 'onInput' | 'placeholder' | 'aria-label'> {
  /** The input's accessible name, also shown as the hint inside the empty field. */
  label: string
  value: string
  /** Reports the new value on every edit. */
  onChange: (value: string) => void
}

/**
 * An M3 search bar: a native `<input type="search">` controlled through `value` and `onChange`, with a leading search icon and, while it holds text, a clear button.
 */
export function SearchBar({ label, value, onChange, ...rest }: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <div class="ui-search-bar">
      <span class="ui-search-bar__icon">
        <Icon symbol={SearchIcon} size="1.5rem" />
      </span>
      <input
        {...rest}
        type="search"
        class="ui-search-bar__input"
        aria-label={label}
        placeholder={label}
        ref={inputRef}
        value={value}
        onInput={(event) => onChange(event.currentTarget.value)}
      />
      {value !== '' && (
        <IconButton
          symbol={CloseIcon}
          label="Clear search"
          onClick={() => {
            onChange('')
            inputRef.current?.focus()
          }}
        />
      )}
    </div>
  )
}
