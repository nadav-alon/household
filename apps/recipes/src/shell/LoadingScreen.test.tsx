import { render, screen } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { LoadingScreen } from './LoadingScreen.tsx'

describe('LoadingScreen', () => {
  it('prints its label as visible text, whichever wait it names', () => {
    const { rerender } = render(<LoadingScreen title="Recipes" label="Checking your Household" />)
    expect(screen.getByText('Checking your Household')).toBeVisible()
    rerender(<LoadingScreen title="Recipes" label="Loading Recipes" />)
    expect(screen.getByText('Loading Recipes')).toBeVisible()
    expect(screen.getByRole('progressbar', { name: 'Loading Recipes' })).toBeInTheDocument()
  })
})
