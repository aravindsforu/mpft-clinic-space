import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { admin, fakeApi, renderApp, requester } from '../test/testApp'

// What each role sees in the header, and which pages they can reach.
// (The API enforces roles as well; these check the user interface side.)

describe('Header and role-based pages', () => {
  it('shows a requester their menu and role', async () => {
    fakeApi(requester)
    renderApp('/requests')

    const menu = await screen.findByRole('navigation', { name: 'Main' })
    expect(within(menu).getByRole('link', { name: 'My requests' })).toHaveAttribute('aria-current', 'page')
    expect(within(menu).getByRole('link', { name: 'New request' })).toBeInTheDocument()
    expect(within(menu).queryByRole('link', { name: 'All requests' })).not.toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveTextContent('Riley Green')
    expect(screen.getByRole('banner')).toHaveTextContent('Requester')
  })

  it('shows an administrator their menu and role', async () => {
    fakeApi(admin)
    renderApp('/admin')

    const menu = await screen.findByRole('navigation', { name: 'Main' })
    expect(within(menu).getByRole('link', { name: 'All requests' })).toBeInTheDocument()
    expect(within(menu).queryByRole('link', { name: 'New request' })).not.toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveTextContent('Administrator')
  })

  it('sends a requester who opens the admin page back to My requests', async () => {
    fakeApi(requester)
    renderApp('/admin')

    expect(await screen.findByRole('heading', { name: 'My requests' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'All requests' })).not.toBeInTheDocument()
  })

  it('sends someone who is not signed in to the sign in page', async () => {
    fakeApi(null)
    renderApp('/requests/new')

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })
})
