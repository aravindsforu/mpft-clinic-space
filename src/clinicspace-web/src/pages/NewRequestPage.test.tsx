import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fakeApi, renderApp, requestDetail, requester } from '../test/testApp'
import { markTermsViewed } from '../termsViewed'

// The New request form: the rules the requester sees before anything reaches the API.

async function openForm() {
  const app = renderApp('/requests/new')
  await screen.findByRole('heading', { name: 'Request clinic space' })
  return app
}

const submitButton = () => screen.getByRole('button', { name: 'Submit request' })
const termsBox = () => screen.getByRole('checkbox', { name: 'I accept the terms and conditions' })

describe('New request form', () => {
  it('starts with sink and clinical couch set to No', async () => {
    fakeApi(requester)
    await openForm()

    for (const question of ['Do you need a sink?', 'Do you need a clinical couch?']) {
      const group = screen.getByRole('group', { name: question })
      expect(within(group).getByRole('radio', { name: 'No' })).toBeChecked()
      expect(within(group).getByRole('radio', { name: 'Yes' })).not.toBeChecked()
    }
  })

  it('only enables Submit once the terms have been opened and the box ticked', async () => {
    fakeApi(requester)
    const { user } = await openForm()

    // Nothing done yet.
    expect(submitButton()).toBeDisabled()
    expect(screen.getByText('Open the terms and conditions, then tick the box to submit your request.')).toBeInTheDocument()

    // Ticking alone is not enough.
    await user.click(termsBox())
    expect(submitButton()).toBeDisabled()
    expect(screen.getByText('Open the terms and conditions to submit your request.')).toBeInTheDocument()

    // Open the terms, then come back with the Back link: the tick is kept and Submit is enabled.
    await user.click(screen.getByRole('link', { name: 'terms and conditions' }))
    await user.click(await screen.findByRole('button', { name: 'Back' }))
    await screen.findByText('You have opened the terms and conditions')
    expect(termsBox()).toBeChecked()
    expect(submitButton()).toBeEnabled()

    // Unticking disables it again.
    await user.click(termsBox())
    expect(submitButton()).toBeDisabled()
    expect(screen.getByText('Tick the box to accept the terms and conditions.')).toBeInTheDocument()
  })

  it('loads sites for the chosen region, and clears site and building when the region changes', async () => {
    fakeApi(requester)
    const { user } = await openForm()
    const region = screen.getByLabelText('Region')
    const site = screen.getByLabelText('Site')
    const building = screen.getByLabelText('Building')

    // Site and building can't be chosen before their parent.
    expect(site).toBeDisabled()
    expect(building).toBeDisabled()

    await user.selectOptions(region, await screen.findByRole('option', { name: 'Staffordshire' }))
    await user.selectOptions(site, await screen.findByRole('option', { name: 'Stafford Community Health Hub' }))
    await user.selectOptions(building, await screen.findByRole('option', { name: 'Birch House' }))
    expect(building).toHaveValue('2')

    // A different region: only its own sites, and the old site and building are cleared.
    await user.selectOptions(region, 'Shropshire')
    expect(await screen.findByRole('option', { name: 'Shrewsbury Integrated Care Centre' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Stafford Community Health Hub' })).not.toBeInTheDocument()
    expect(site).toHaveValue('')
    expect(building).toHaveValue('')
    expect(building).toBeDisabled()
  })

  it('shows each error next to its field, focuses the first one, and sends nothing', async () => {
    markTermsViewed()
    const fetchMock = fakeApi(requester)
    const { user } = await openForm()

    await user.click(termsBox())
    await user.click(submitButton())

    expect(screen.getByText('Enter a cost code')).toBeInTheDocument()
    expect(screen.getByText("Enter the budget holder's name")).toBeInTheDocument()
    expect(screen.getByText('Select a region')).toBeInTheDocument()
    expect(screen.getByText('Enter the start date and time')).toBeInTheDocument()

    // The first field with a problem gets focus, and its error is linked to it for screen readers.
    const costCode = screen.getByLabelText('Cost code')
    expect(costCode).toHaveFocus()
    expect(costCode).toHaveAccessibleDescription(expect.stringContaining('Enter a cost code'))

    // No duplicate list of errors at the top, and nothing was posted.
    expect(screen.queryByText('Your request could not be submitted')).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalledWith('/api/requests', expect.objectContaining({ method: 'POST' }))
  })

  it('sends a complete request to the API and shows the confirmation', async () => {
    markTermsViewed()
    let sent: Record<string, unknown> | undefined
    fakeApi(requester, {
      'POST /api/requests': (body) => {
        sent = body as Record<string, unknown>
        return { status: 201, body: requestDetail({ id: 7, reference: 'CSR-00007' }) }
      },
      'GET /api/requests/7': () => ({ body: requestDetail({ id: 7, reference: 'CSR-00007' }) }),
    })
    const { user } = await openForm()

    await user.type(screen.getByLabelText('Cost code'), 'MPFT-4520')
    await user.type(screen.getByLabelText('Budget holder name'), 'Dr Helen Carter')
    await user.type(screen.getByLabelText('Budget holder email'), 'helen.carter@example.nhs.uk')
    await user.selectOptions(screen.getByLabelText('Region'), await screen.findByRole('option', { name: 'Staffordshire' }))
    await user.selectOptions(screen.getByLabelText('Site'), await screen.findByRole('option', { name: 'Stafford Community Health Hub' }))
    await user.selectOptions(screen.getByLabelText('Building'), await screen.findByRole('option', { name: 'Birch House' }))
    fireEvent.change(screen.getByLabelText('Start date and time'), { target: { value: '2030-03-04T09:30' } })
    fireEvent.change(screen.getByLabelText('End date and time'), { target: { value: '2030-03-04T12:30' } })
    await user.click(within(screen.getByRole('group', { name: 'Do you need a sink?' })).getByRole('radio', { name: 'Yes' }))
    await user.click(termsBox())
    await user.click(submitButton())

    expect(await screen.findByText('Request submitted')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'CSR-00007' })).toBeInTheDocument()
    await waitFor(() => expect(sent).toBeDefined())
    expect(sent).toMatchObject({
      costCode: 'MPFT-4520',
      budgetHolderEmail: 'helen.carter@example.nhs.uk',
      regionId: 1, siteId: 1, buildingId: 2,
      startLocal: '2030-03-04T09:30', endLocal: '2030-03-04T12:30',
      sinkRequired: true,
      clinicalCouchRequired: false, // left on the default No
      termsAccepted: true,
    })
  })
})
