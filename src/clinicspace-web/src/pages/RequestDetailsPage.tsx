import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { api, ApiError } from '../api/client'
import type { DecisionResponse, RequestDetail } from '../api/types'
import { Check, CircleCheck, FileText, Gavel, MailCheck, CircleExclamationPoint, X } from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import StatusTag from '../components/StatusTag'
import { backLink, card, dangerButton, errorMessage, hint, input, label, primaryButton } from '../components/styles'
import { formatLocal, formatUtc } from '../format'

// One request. Requesters see their own; admins see any, plus the Accept / Reject panel.
export default function RequestDetailsPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const location = useLocation()
  const justSubmitted = location.state?.justSubmitted === true

  const [request, setRequest] = useState<RequestDetail | null>(null)
  const [loadError, setLoadError] = useState('')
  const [message, setMessage] = useState<{ text: string; warning: boolean } | null>(null)

  useEffect(() => {
    api<RequestDetail>(`/api/requests/${id}`)
      .then(setRequest)
      .catch((err) => setLoadError(err instanceof ApiError && err.status === 404
        ? 'Request not found.'
        : 'The request could not be loaded. Refresh the page to try again.'))
  }, [id])

  if (loadError) return <p className="nhs-error-message">{loadError}</p>
  if (!request) return <p>Loading…</p>

  const isAdmin = user?.role === 'Admin'
  const row = 'grid grid-cols-1 sm:grid-cols-[14rem_1fr] gap-1 py-3 border-b border-nhs-border'

  return (
    <div className="max-w-3xl">
      <Link to={isAdmin ? '/admin' : '/requests'} className={backLink}>
        {isAdmin ? 'Back to all requests' : 'Back to my requests'}
      </Link>

      <div className="flex flex-wrap items-center gap-4 mt-6 mb-8">
        <h1>{request.reference}</h1>
        <StatusTag status={request.status} />
      </div>

      {justSubmitted && (
        <div role="status" className="flex gap-4 border-4 border-nhs-green bg-white p-4 tablet:p-6 mb-8">
          <CircleCheck size={36} className="shrink-0 text-nhs-green" aria-hidden="true" />
          <div>
            <h2 className="text-xl tablet:text-2xl mb-1">Request submitted</h2>
            <p>We'll email you when an administrator has made a decision.</p>
          </div>
        </div>
      )}

      {message && (
        <div role="status" className={'flex items-center gap-3 border-4 bg-white p-4 mb-6 ' + (message.warning ? 'border-nhs-yellow' : 'border-nhs-green')}>
          {message.warning
            ? <CircleExclamationPoint size={28} className="shrink-0 text-nhs-text" aria-hidden="true" />
            : <MailCheck size={28} className="shrink-0 text-nhs-green" aria-hidden="true" />}
          <span>{message.text}</span>
        </div>
      )}

      {isAdmin && request.status === 'Submitted' && (
        <DecisionPanel
          request={request}
          onDecided={(result) => {
            setRequest(result.request)
            setMessage(result.notificationSent
              ? { text: `Request ${result.request.status.toLowerCase()}. ${result.request.requesterName} has been emailed.`, warning: false }
              : { text: `Request ${result.request.status.toLowerCase()}, but the email could not be sent. Please contact ${result.request.requesterName} directly.`, warning: true })
          }}
        />
      )}

      <section className={card + ' mb-6'}>
        <SectionHeading icon={FileText}>Request details</SectionHeading>
        <dl>
          <div className={row}><dt className="font-bold">Requested by</dt><dd>{request.requesterName} ({request.requesterEmail})</dd></div>
          <div className={row}><dt className="font-bold">Location</dt><dd>{request.buildingName}, {request.siteName}, {request.regionName}</dd></div>
          <div className={row}><dt className="font-bold">Start</dt><dd>{formatLocal(request.startLocal)}</dd></div>
          <div className={row}><dt className="font-bold">End</dt><dd>{formatLocal(request.endLocal)}</dd></div>
          <div className={row}><dt className="font-bold">Sink</dt><dd>{request.sinkRequired ? 'Yes' : 'No'}</dd></div>
          <div className={row}><dt className="font-bold">Clinical couch</dt><dd>{request.clinicalCouchRequired ? 'Yes' : 'No'}</dd></div>
          <div className={row}><dt className="font-bold">Other requirements</dt><dd className="whitespace-pre-wrap">{request.additionalRequirements ?? 'None'}</dd></div>
          <div className={row}><dt className="font-bold">Cost code</dt><dd>{request.costCode}</dd></div>
          <div className={row}><dt className="font-bold">Budget holder</dt><dd>{request.budgetHolderName} ({request.budgetHolderEmail})</dd></div>
          <div className={row}><dt className="font-bold">Submitted</dt><dd>{formatUtc(request.createdAtUtc)}</dd></div>
        </dl>
      </section>

      {request.status !== 'Submitted' && (
        <section className={card}>
          <SectionHeading icon={Gavel}>Decision</SectionHeading>
          <dl>
            <div className={row}><dt className="font-bold">Outcome</dt><dd><StatusTag status={request.status} /></dd></div>
            <div className={row}><dt className="font-bold">Decided by</dt><dd>{request.decidedByName}</dd></div>
            {request.decidedAtUtc && (
              <div className={row}><dt className="font-bold">Decided on</dt><dd>{formatUtc(request.decidedAtUtc)}</dd></div>
            )}
            <div className={row}><dt className="font-bold">Comments</dt><dd className="whitespace-pre-wrap">{request.decisionComment ?? 'None'}</dd></div>
          </dl>
        </section>
      )}
    </div>
  )
}

function DecisionPanel(props: { request: RequestDetail; onDecided: (result: DecisionResponse) => void }) {
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function decide(decision: 'Accepted' | 'Rejected') {
    if (decision === 'Rejected' && !comment.trim()) {
      setError('Give a reason for rejecting the request')
      return
    }
    setError('')
    setSaving(true)
    try {
      const result = await api<DecisionResponse>(`/api/admin/requests/${props.request.id}/decision`, {
        method: 'POST',
        body: { decision, comment: comment.trim() || null },
      })
      props.onDecided(result)
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setError('Another administrator has already decided this request. Refresh the page to see the outcome.')
      else if (err instanceof ApiError) setError(err.fieldErrors.comment ?? err.message)
      else setError('Could not reach the server. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={card + ' mb-6 border-l-8 border-l-nhs-blue'}>
      <SectionHeading icon={Gavel}>Make a decision</SectionHeading>
      <label htmlFor="comment" className={label}>Comments</label>
      <p className={hint}>Optional when accepting. Required when rejecting. The requester will see this.</p>
      {error && <p role="alert" className={errorMessage}>{error}</p>}
      <textarea id="comment" rows={3} maxLength={1000} value={comment}
        onChange={(e) => setComment(e.target.value)}
        className={input + ' mb-6' + (error ? ' nhs-input-error' : '')} />
      <div className="flex gap-4">
        <button type="button" disabled={saving} onClick={() => decide('Accepted')} className={primaryButton + ' inline-flex items-center gap-2'}><Check size={20} aria-hidden="true" />Accept</button>
        <button type="button" disabled={saving} onClick={() => decide('Rejected')} className={dangerButton + ' inline-flex items-center gap-2'}><X size={20} aria-hidden="true" />Reject</button>
      </div>
    </section>
  )
}
