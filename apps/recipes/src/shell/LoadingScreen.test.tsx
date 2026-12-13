import { render, screen } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { LoadingScreen } from './LoadingScreen.tsx'

describe('LoadingScreen', () => {
  it('prints its label as visible text', () => {
    render(<LoadingScreen title="Recipes" label="Checking your Household" />)
    expect(screen.getByText('Checking your Household')).toBeVisible()
  })

  it('prints the new label as visible text when the wait changes', () => {
    const { rerender } = render(<LoadingScreen title="Recipes" label="Checking your Household" />)
    rerender(<LoadingScreen title="Recipes" label="Loading Recipes" />)
    expect(screen.getByText('Loading Recipes')).toBeVisible()
  })

  it('names the progressbar with the label, so assistive technology reads it once', () => {
    render(<LoadingScreen title="Recipes" label="Loading Recipes" />)
    expect(screen.getByRole('progressbar', { name: 'Loading Recipes' })).toBeInTheDocument()
  })
})
