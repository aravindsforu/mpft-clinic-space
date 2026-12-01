import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { RequestStatus } from '../api/types'
import StatusTag from './StatusTag'

describe('Status tag', () => {
  // Each status has its own colour, but also an icon and the word, so it never relies on colour alone.
  it.each<[RequestStatus, string]>([
    ['Submitted', 'nhs-tag-blue'],
    ['Accepted', 'nhs-tag-green'],
    ['Rejected', 'nhs-tag-red'],
  ])('shows %s with its word, icon and colour', (status, colourClass) => {
    const { container } = render(<StatusTag status={status} />)

    const tag = screen.getByText(status)
    expect(tag).toHaveClass('nhs-tag', colourClass)
    const icon = container.querySelector('svg')
    expect(icon).not.toBeNull()
    expect(icon).toHaveAttribute('aria-hidden', 'true') // decorative: screen readers just read the word
  })
})
