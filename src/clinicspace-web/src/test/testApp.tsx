import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import App from '../App'
import type { RequestDetail, User } from '../api/types'
import { AuthProvider } from '../auth/AuthContext'

// Helpers shared by the front-end tests: a fake API and a way to render the whole app.

export const requester: User = { id: 5, name: 'Riley Green', email: 'riley.green@example.nhs.uk', role: 'Requester' }
export const admin: User = { id: 1, name: 'Pat Jones', email: 'pat.jones@example.nhs.uk', role: 'Admin' }

/** What a fake endpoint sends back. */
export interface Reply { status?: number; body?: unknown }
type Handler = (body: unknown) => Reply

/** A small location tree, like the real one: Region → Site → Building. */
const locations: Record<string, unknown> = {
  'GET /api/locations/regions': [{ id: 1, name: 'Staffordshire' }, { id: 2, name: 'Shropshire' }],
  'GET /api/locations/regions/1/sites': [{ id: 1, name: 'Stafford Community Health Hub' }],
  'GET /api/locations/regions/2/sites': [{ id: 3, name: 'Shrewsbury Integrated Care Centre' }],
  'GET /api/locations/sites/1/buildings': [{ id: 1, name: 'Alder House' }, { id: 2, name: 'Birch House' }],
  'GET /api/locations/sites/3/buildings': [{ id: 5, name: 'Rowan House' }],
}

/**
 * Replaces fetch with a fake API. `user` is who is signed in (null = nobody).
 * `routes` adds or overrides endpoints, keyed like 'POST /api/requests'.
 * Returns the fake so a test can check which calls were made.
 */
export function fakeApi(user: User | null, routes: Record<string, Handler> = {}) {
  document.cookie = 'XSRF-TOKEN=test-token'
  const handlers: Record<string, Handler> = {
    'GET /api/auth/csrf': () => ({ status: 200, body: {} }),
    'GET /api/auth/me': () => (user ? { body: user } : { status: 401, body: { title: 'Unauthorized' } }),
    'POST /api/auth/logout': () => ({ status: 204 }),
    'GET /api/requests/mine': () => ({ body: [] }),
    'GET /api/admin/requests': () => ({ body: [] }),
    ...Object.fromEntries(Object.entries(locations).map(([key, body]) => [key, () => ({ body })])),
    ...routes,
  }

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input).split('?')[0]
    const method = init?.method ?? 'GET'
    const handler = handlers[`${method} ${path}`]
    if (!handler) return new Response(JSON.stringify({ title: 'Not found' }), { status: 404 })
    const reply = handler(init?.body ? JSON.parse(String(init.body)) : undefined)
    const status = reply.status ?? 200
    return new Response(status === 204 ? null : JSON.stringify(reply.body ?? {}), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Renders the whole app (routes, sign-in state, header) starting at `path`. */
export function renderApp(path: string) {
  const user = userEvent.setup()
  const result = render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
  return { user, ...result }
}

/** A complete request as the API returns it, for the details page. */
export function requestDetail(overrides: Partial<RequestDetail> = {}): RequestDetail {
  return {
    id: 1, reference: 'CSR-00001', requesterId: requester.id,
    requesterName: requester.name, requesterEmail: requester.email,
    costCode: 'MPFT-4410', budgetHolderName: 'Jo Smith', budgetHolderEmail: 'jo.smith@example.nhs.uk',
    regionName: 'Staffordshire', siteName: 'Stafford Community Health Hub', buildingName: 'Alder House',
    startLocal: '2030-03-04T09:00:00', endLocal: '2030-03-04T12:00:00',
    sinkRequired: false, clinicalCouchRequired: false, additionalRequirements: null,
    termsAcceptedAtUtc: '2030-03-01T10:00:00Z', status: 'Submitted',
    decidedByName: null, decidedAtUtc: null, decisionComment: null,
    createdAtUtc: '2030-03-01T10:00:00Z', updatedAtUtc: '2030-03-01T10:00:00Z',
    ...overrides,
  }
}
