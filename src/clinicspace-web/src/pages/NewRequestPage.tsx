import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { api, ApiError, type FieldErrors } from '../api/client'
import type { LookupItem, RequestDetail } from '../api/types'
import ErrorSummary from '../components/ErrorSummary'
import { SelectField, TextField, YesNoField } from '../components/FormFields'
import { card, focusRing, link, primaryButton } from '../components/styles'

// Everything the user types is kept as text until we send it.
interface FormState {
  costCode: string
  budgetHolderName: string
  budgetHolderEmail: string
  regionId: string
  siteId: string
  buildingId: string
  startLocal: string
  endLocal: string
  sinkRequired: '' | 'yes' | 'no'
  clinicalCouchRequired: '' | 'yes' | 'no'
  additionalRequirements: string
  termsAccepted: boolean
}

const emptyForm: FormState = {
  costCode: '',
  budgetHolderName: '',
  budgetHolderEmail: '',
  regionId: '',
  siteId: '',
  buildingId: '',
  startLocal: '',
  endLocal: '',
  sinkRequired: '',
  clinicalCouchRequired: '',
  additionalRequirements: '',
  termsAccepted: false,
}

// Quick checks in the browser. The API checks all of this again (and more).
function validate(form: FormState): FieldErrors {
  const errors: FieldErrors = {}
  if (!form.costCode.trim()) errors.costCode = 'Enter a cost code'
  else if (!/^[A-Za-z0-9-]{3,20}$/.test(form.costCode.trim()))
    errors.costCode = 'Cost code must be 3 to 20 letters, numbers or hyphens'
  if (!form.budgetHolderName.trim()) errors.budgetHolderName = "Enter the budget holder's name"
  if (!form.budgetHolderEmail.trim()) errors.budgetHolderEmail = "Enter the budget holder's email address"
  else if (!/^\S+@\S+\.\S+$/.test(form.budgetHolderEmail.trim()))
    errors.budgetHolderEmail = 'Enter an email address in the correct format, like name@example.nhs.uk'
  if (!form.regionId) errors.regionId = 'Select a region'
  if (!form.siteId) errors.siteId = 'Select a site'
  if (!form.buildingId) errors.buildingId = 'Select a building'
  if (!form.startLocal) errors.startLocal = 'Enter the start date and time'
  if (!form.endLocal) errors.endLocal = 'Enter the end date and time'
  else if (form.startLocal && form.endLocal <= form.startLocal)
    errors.endLocal = 'End date and time must be after the start date and time'
  if (!form.sinkRequired) errors.sinkRequired = 'Select whether a sink is required'
  if (!form.clinicalCouchRequired) errors.clinicalCouchRequired = 'Select whether a clinical couch is required'
  if (form.additionalRequirements.length > 2000)
    errors.additionalRequirements = 'Additional requirements must be 2000 characters or fewer'
  if (!form.termsAccepted) errors.termsAccepted = 'You must accept the terms and conditions'
  return errors
}

export default function NewRequestPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState<FormState>(emptyForm)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)

  const [regions, setRegions] = useState<LookupItem[]>([])
  const [sites, setSites] = useState<LookupItem[]>([])
  const [buildings, setBuildings] = useState<LookupItem[]>([])

  // Changes one field and leaves the rest as they were.
  function update<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  // Load regions once when the page opens.
  useEffect(() => {
    api<LookupItem[]>('/api/locations/regions').then(setRegions)
  }, [])

  // Picking a region clears the site and building, then loads that region's sites.
  function changeRegion(regionId: string) {
    setForm((current) => ({ ...current, regionId, siteId: '', buildingId: '' }))
    setSites([])
    setBuildings([])
    if (regionId) api<LookupItem[]>(`/api/locations/regions/${regionId}/sites`).then(setSites)
  }

  // Picking a site clears the building, then loads that site's buildings.
  function changeSite(siteId: string) {
    setForm((current) => ({ ...current, siteId, buildingId: '' }))
    setBuildings([])
    if (siteId) api<LookupItem[]>(`/api/locations/sites/${siteId}/buildings`).then(setBuildings)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSubmitting(true)
    try {
      const created = await api<RequestDetail>('/api/requests', {
        method: 'POST',
        body: {
          costCode: form.costCode.trim(),
          budgetHolderName: form.budgetHolderName.trim(),
          budgetHolderEmail: form.budgetHolderEmail.trim(),
          regionId: Number(form.regionId),
          siteId: Number(form.siteId),
          buildingId: Number(form.buildingId),
          startLocal: form.startLocal,
          endLocal: form.endLocal,
          sinkRequired: form.sinkRequired === 'yes',
          clinicalCouchRequired: form.clinicalCouchRequired === 'yes',
          additionalRequirements: form.additionalRequirements.trim() || null,
          termsAccepted: form.termsAccepted,
        },
      })
      navigate(`/requests/${created.id}`, { state: { justSubmitted: true } })
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) setErrors(err.fieldErrors)
      else if (err instanceof ApiError) setErrors({ '': err.message })
      else setErrors({ '': 'Could not reach the server. Try again.' })
    } finally {
      setSubmitting(false)
    }
  }

  const section = 'text-xl font-bold mt-2 mb-4'

  return (
    <div className="max-w-2xl">
      <Link to="/requests" className={link}>Back to my requests</Link>
      <h1 className="text-3xl font-bold my-6">Request clinic space</h1>

      <ErrorSummary errors={errors} />

      <form onSubmit={handleSubmit} noValidate className={card}>
        <h2 className={section}>Your details</h2>
        <dl className="mb-6 grid grid-cols-[8rem_1fr] gap-y-1">
          <dt className="font-semibold">Name</dt>
          <dd>{user?.name}</dd>
          <dt className="font-semibold">Email</dt>
          <dd>{user?.email}</dd>
        </dl>

        <h2 className={section}>Budget</h2>
        <TextField id="costCode" label="Cost code" hint="For example, MPFT-4410"
          value={form.costCode} onChange={(v) => update('costCode', v)} error={errors.costCode} />
        <TextField id="budgetHolderName" label="Budget holder name"
          value={form.budgetHolderName} onChange={(v) => update('budgetHolderName', v)} error={errors.budgetHolderName} />
        <TextField id="budgetHolderEmail" label="Budget holder email" type="email"
          value={form.budgetHolderEmail} onChange={(v) => update('budgetHolderEmail', v)} error={errors.budgetHolderEmail} />

        <h2 className={section}>Location</h2>
        <SelectField id="regionId" label="Region" options={regions}
          value={form.regionId} onChange={changeRegion} error={errors.regionId} />
        <SelectField id="siteId" label="Site" options={sites} disabled={!form.regionId}
          value={form.siteId} onChange={changeSite} error={errors.siteId} />
        <SelectField id="buildingId" label="Building" options={buildings} disabled={!form.siteId}
          value={form.buildingId} onChange={(v) => update('buildingId', v)} error={errors.buildingId} />

        <h2 className={section}>When (UK time)</h2>
        <TextField id="startLocal" label="Start date and time" type="datetime-local"
          value={form.startLocal} onChange={(v) => update('startLocal', v)} error={errors.startLocal} />
        <TextField id="endLocal" label="End date and time" type="datetime-local"
          value={form.endLocal} onChange={(v) => update('endLocal', v)} error={errors.endLocal} />

        <h2 className={section}>Requirements</h2>
        <YesNoField id="sinkRequired" label="Do you need a sink?"
          value={form.sinkRequired} onChange={(v) => update('sinkRequired', v)} error={errors.sinkRequired} />
        <YesNoField id="clinicalCouchRequired" label="Do you need a clinical couch?"
          value={form.clinicalCouchRequired} onChange={(v) => update('clinicalCouchRequired', v)} error={errors.clinicalCouchRequired} />

        <div className="mb-5">
          <label htmlFor="additionalRequirements" className="block font-semibold mb-1">
            Anything else we need to know? (optional)
          </label>
          <p className="text-sm text-nhs-secondary mb-1">Do not include any patient information.</p>
          {errors.additionalRequirements && (
            <p className="text-nhs-red font-semibold mb-1">{errors.additionalRequirements}</p>
          )}
          <textarea id="additionalRequirements" rows={4} maxLength={2000}
            value={form.additionalRequirements}
            onChange={(e) => update('additionalRequirements', e.target.value)}
            className={'block w-full border-2 border-nhs-text px-2 py-1.5 ' + focusRing} />
        </div>

        <h2 className={section}>Terms and conditions</h2>
        <div className={'mb-6 ' + (errors.termsAccepted ? 'border-l-4 border-nhs-red pl-3' : '')}>
          {errors.termsAccepted && <p className="text-nhs-red font-semibold mb-1">{errors.termsAccepted}</p>}
          <label className="flex items-start gap-3">
            <input id="termsAccepted" type="checkbox" checked={form.termsAccepted}
              onChange={(e) => update('termsAccepted', e.target.checked)}
              className={'mt-1 h-5 w-5 ' + focusRing} />
            <span>
              I accept the{' '}
              <Link to="/terms" target="_blank" className={link}>terms and conditions</Link>{' '}
              for using clinic space
            </span>
          </label>
        </div>

        <button type="submit" disabled={submitting} className={primaryButton}>
          {submitting ? 'Submitting…' : 'Submit request'}
        </button>
      </form>
    </div>
  )
}
