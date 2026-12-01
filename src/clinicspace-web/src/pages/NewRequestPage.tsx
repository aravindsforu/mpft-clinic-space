import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { api, ApiError, type FieldErrors } from '../api/client'
import type { LookupItem, RequestDetail } from '../api/types'
import { CalendarClock, CircleCheck, ClipboardCheck, FileText, MapPin, User, Wallet } from 'lucide-react'
import { clearTermsViewed, hasViewedTerms } from '../termsViewed'
import ErrorSummary from '../components/ErrorSummary'
import SectionHeading from '../components/SectionHeading'
import { describedBy, FieldError, SelectField, TextField, YesNoField } from '../components/FormFields'
import { backLink, card, errorGroup, hint, input, label, link, primaryButton } from '../components/styles'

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
  // Most rooms don't need a sink or couch, so both start as No. The user can change either to Yes.
  sinkRequired: 'no',
  clinicalCouchRequired: 'no',
  additionalRequirements: '',
  termsAccepted: false,
}

// The half-filled form is kept in this browser tab's session storage, so it survives
// going to the terms and conditions page and coming back. It's cleared once submitted.
const draftKey = 'clinicspace.newRequestDraft'

function loadDraft(): FormState {
  try {
    const saved = sessionStorage.getItem(draftKey)
    if (saved) return { ...emptyForm, ...JSON.parse(saved) }
  } catch {
    // Storage unavailable or unreadable: start with an empty form.
  }
  return emptyForm
}

function saveDraft(form: FormState) {
  try { sessionStorage.setItem(draftKey, JSON.stringify(form)) } catch { /* ignore */ }
}

function clearDraft() {
  try { sessionStorage.removeItem(draftKey) } catch { /* ignore */ }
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
  const [form, setForm] = useState<FormState>(loadDraft)
  // Set by the terms page when it is opened; read again each time this page loads.
  const [termsViewed] = useState(hasViewedTerms)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)

  const [regions, setRegions] = useState<LookupItem[]>([])
  const [sites, setSites] = useState<LookupItem[]>([])
  const [buildings, setBuildings] = useState<LookupItem[]>([])

  // Changes one field and leaves the rest as they were.
  function update<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  // Save the draft whenever the form changes.
  useEffect(() => saveDraft(form), [form])

  // Load regions once when the page opens. If a draft was restored, reload its sites and buildings too.
  useEffect(() => {
    api<LookupItem[]>('/api/locations/regions').then(setRegions)
    const draft = loadDraft()
    if (draft.regionId) api<LookupItem[]>(`/api/locations/regions/${draft.regionId}/sites`).then(setSites)
    if (draft.siteId) api<LookupItem[]>(`/api/locations/sites/${draft.siteId}/buildings`).then(setBuildings)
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
      clearDraft()
      clearTermsViewed()
      navigate(`/requests/${created.id}`, { state: { justSubmitted: true } })
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) setErrors(err.fieldErrors)
      else if (err instanceof ApiError) setErrors({ '': err.message })
      else setErrors({ '': 'Could not reach the server. Try again.' })
    } finally {
      setSubmitting(false)
    }
  }

  const divider = 'pt-6 border-t border-nhs-border'

  // Submit needs both: the terms page opened, and the box ticked.
  const canSubmit = termsViewed && form.termsAccepted
  const submitHint = canSubmit ? ''
    : !termsViewed && !form.termsAccepted ? 'Open the terms and conditions, then tick the box to submit your request.'
    : !termsViewed ? 'Open the terms and conditions to submit your request.'
    : 'Tick the box to accept the terms and conditions.'

  return (
    <div className="max-w-2xl">
      <Link to="/requests" className={backLink}>Back to my requests</Link>
      <h1 className="mt-6 mb-8">Request clinic space</h1>

      <ErrorSummary errors={errors} title="Your request could not be submitted" />

      <form onSubmit={handleSubmit} noValidate className={card}>
        <SectionHeading icon={User}>Your details</SectionHeading>
        <dl className="mb-8 grid grid-cols-[6rem_1fr] gap-y-1">
          <dt className="font-bold">Name</dt>
          <dd>{user?.name}</dd>
          <dt className="font-bold">Email</dt>
          <dd>{user?.email}</dd>
        </dl>

        <SectionHeading icon={Wallet} className={divider}>Budget</SectionHeading>
        <TextField id="costCode" label="Cost code" hint="For example, MPFT-4410"
          value={form.costCode} onChange={(v) => update('costCode', v)} error={errors.costCode} />
        <TextField id="budgetHolderName" label="Budget holder name"
          value={form.budgetHolderName} onChange={(v) => update('budgetHolderName', v)} error={errors.budgetHolderName} />
        <TextField id="budgetHolderEmail" label="Budget holder email" type="email"
          value={form.budgetHolderEmail} onChange={(v) => update('budgetHolderEmail', v)} error={errors.budgetHolderEmail} />

        <SectionHeading icon={MapPin} className={divider}>Location</SectionHeading>
        <SelectField id="regionId" label="Region" options={regions}
          value={form.regionId} onChange={changeRegion} error={errors.regionId} />
        <SelectField id="siteId" label="Site" options={sites} disabled={!form.regionId}
          value={form.siteId} onChange={changeSite} error={errors.siteId} />
        <SelectField id="buildingId" label="Building" options={buildings} disabled={!form.siteId}
          value={form.buildingId} onChange={(v) => update('buildingId', v)} error={errors.buildingId} />

        <SectionHeading icon={CalendarClock} className={divider}>When (UK time)</SectionHeading>
        <TextField id="startLocal" label="Start date and time" type="datetime-local"
          value={form.startLocal} onChange={(v) => update('startLocal', v)} error={errors.startLocal} />
        <TextField id="endLocal" label="End date and time" type="datetime-local"
          value={form.endLocal} onChange={(v) => update('endLocal', v)} error={errors.endLocal} />

        <SectionHeading icon={ClipboardCheck} className={divider}>Requirements</SectionHeading>
        <YesNoField id="sinkRequired" label="Do you need a sink?"
          value={form.sinkRequired} onChange={(v) => update('sinkRequired', v)} error={errors.sinkRequired} />
        <YesNoField id="clinicalCouchRequired" label="Do you need a clinical couch?"
          value={form.clinicalCouchRequired} onChange={(v) => update('clinicalCouchRequired', v)} error={errors.clinicalCouchRequired} />

        <div className={'mb-6 ' + (errors.additionalRequirements ? errorGroup : '')}>
          <label htmlFor="additionalRequirements" className={label}>
            Anything else we need to know? (optional)
          </label>
          <p id="additionalRequirements-hint" className={hint}>Do not include any patient information.</p>
          <FieldError id="additionalRequirements" error={errors.additionalRequirements} />
          <textarea id="additionalRequirements" rows={4} maxLength={2000}
            value={form.additionalRequirements}
            onChange={(e) => update('additionalRequirements', e.target.value)}
            aria-describedby={describedBy('additionalRequirements', true, !!errors.additionalRequirements)}
            className={input + (errors.additionalRequirements ? ' nhs-input-error' : '')} />
        </div>

        <SectionHeading icon={FileText} className={divider}>Terms and conditions</SectionHeading>
        <div className={'mb-8 ' + (errors.termsAccepted ? errorGroup : '')}>
          <p className="mb-4">
            Read the <Link to="/terms" className={link}>terms and conditions</Link> for using clinic space.
            Your answers so far will be kept.
          </p>
          {termsViewed && (
            <p className="mb-4 flex items-center gap-2 text-nhs-green font-bold">
              <CircleCheck size={20} aria-hidden="true" />
              You have opened the terms and conditions
            </p>
          )}
          <FieldError id="termsAccepted" error={errors.termsAccepted} />
          <label className="flex items-center gap-3 cursor-pointer">
            <input id="termsAccepted" type="checkbox" checked={form.termsAccepted}
              onChange={(e) => update('termsAccepted', e.target.checked)}
              aria-describedby={describedBy('termsAccepted', false, !!errors.termsAccepted)}
              className="nhs-checkbox" />
            <span>I accept the terms and conditions</span>
          </label>
        </div>

        {/* Submit stays disabled until the terms have been opened AND accepted (FR-09).
            The API checks acceptance again. */}
        {submitHint && <p id="submit-hint" className={hint}>{submitHint}</p>}
        <button type="submit" disabled={submitting || !canSubmit}
          aria-describedby={submitHint ? 'submit-hint' : undefined} className={primaryButton}>
          {submitting ? 'Submitting…' : 'Submit request'}
        </button>
      </form>
    </div>
  )
}
