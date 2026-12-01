import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fakeApi, renderApp, requester } from '../test/testApp'

describe('Sign in page', () => {
  it('shows field errors and focuses the email box when nothing is entered', async () => {
    const fetchMock = fakeApi(null)
    const { user } = renderApp('/login')

    await user.click(await screen.findByRole('button', { name: 'Sign in' }))

    expect(screen.getByText('Enter your email address')).toBeInTheDocument()
    expect(screen.getByText('Enter your password')).toBeInTheDocument()
    expect(screen.getByLabelText('Email address')).toHaveFocus()
    expect(fetchMock).not.toHaveBeenCalledWith('/api/auth/login', expect.anything())
  })

  it('explains a wrong email or password in a box at the top', async () => {
    fakeApi(null, {
      'POST /api/auth/login': () => ({ status: 401, body: { title: 'The email address or password is incorrect' } }),
    })
    const { user } = renderApp('/login')

    await user.type(await screen.findByLabelText('Email address'), 'riley.green@example.nhs.uk')
    await user.type(screen.getByLabelText('Password'), 'wrong-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    const box = await screen.findByRole('alert')
    expect(box).toHaveTextContent('You could not be signed in')
    expect(box).toHaveTextContent('The email address or password is incorrect')
    expect(box).toHaveFocus()
  })

  it('takes a requester to My requests after signing in', async () => {
    fakeApi(null, { 'POST /api/auth/login': () => ({ body: requester }) })
    const { user } = renderApp('/login')

    await user.type(await screen.findByLabelText('Email address'), requester.email)
    await user.type(screen.getByLabelText('Password'), 'Password123!')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { name: 'My requests' })).toBeInTheDocument()
  })
})
