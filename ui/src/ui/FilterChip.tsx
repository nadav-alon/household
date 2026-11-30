import CheckIcon from '~icons/material-symbols/check'
import { Icon, type IconSymbol } from './Icon.tsx'
import './stateLayer.css'
import './FilterChip.css'

export interface FilterChipProps {
  label: string
  selected: boolean
  onToggle: () => void
  /** A leading 18dp icon that tells this chip's kind apart from others in a row. */
  icon?: IconSymbol
}

/** A filter chip: a toggle button that reads as pressed while its filter applies, with a leading check when it does, the check taking the place of any icon. */
export function FilterChip({ label, selected, onToggle, icon }: FilterChipProps) {
  return (
    <button type="button" class={icon ? 'ui-filter-chip ui-filter-chip--icon ui-state-layer' : 'ui-filter-chip ui-state-layer'} aria-pressed={selected} onClick={onToggle}>
      {selected ? <Icon symbol={CheckIcon} size="1.125rem" /> : icon && <Icon symbol={icon} size="1.125rem" />}
      {label}
    </button>
  )
}
