import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/preact'
import { SectionHeading } from './SectionHeading.tsx'

describe('SectionHeading', () => {
  it.each([2, 3] as const)('renders an h%i with the given text', (level) => {
    render(<SectionHeading level={level}>Grocery</SectionHeading>)
    expect(screen.getByRole('heading', { level, name: 'Grocery' })).toBeInTheDocument()
  })
})
