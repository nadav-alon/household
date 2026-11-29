import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/preact'
import { ProgressIndicator } from './ProgressIndicator.tsx'

afterEach(cleanup)

describe('ProgressIndicator', () => {
  it.each(['circular', 'linear'] as const)('is a named progressbar when %s', (variant) => {
    render(<ProgressIndicator variant={variant} label="Loading recipes" />)
    expect(screen.getByRole('progressbar', { name: 'Loading recipes' })).toBeInTheDocument()
  })

  it.each(['circular', 'linear'] as const)('is indeterminate when %s: it carries no value', (variant) => {
    render(<ProgressIndicator variant={variant} label="Loading" />)
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow')
  })
})
