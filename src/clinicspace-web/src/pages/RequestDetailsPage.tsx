import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { api, ApiError } from '../api/client'
import type { DecisionResponse, RequestDetail } from '../api/types'
import StatusTag from '../components/StatusTag'
import { card, dangerButton, focusRing, link, primaryButton } from '../components/styles'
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

  if (loadError) return <p className="text-nhs-red font-semibold">{loadError}</p>
  if (!request) return <p>Loading…</p>

  const isAdmin = user?.role === 'Admin'
  const row = 'grid grid-cols-1 sm:grid-cols-[14rem_1fr] gap-1 py-2 border-b border-nhs-border'

  return (
    <div className="max-w-3xl">
      <Link to={isAdmin ? '/admin' : '/requests'} className={link}>
        {isAdmin ? 'Back to all requests' : 'Back to my requests'}
      </Link>

      <div className="flex flex-wrap items-center gap-4 my-6">
        <h1 className="text-3xl font-bold">{request.reference}</h1>
        <StatusTag status={request.status} />
      </div>

      {justSubmitted && (
        <div role="status" className="border-4 border-nhs-green bg-white p-4 mb-6">
          <h2 className="font-bold text-lg">Request submitted</h2>
          <p>We'll email you when an administrator has made a decision.</p>
        </div>
      )}

      {message && (
        <div role="status" className={'border-4 bg-white p-4 mb-6 ' + (message.warning ? 'border-nhs-yellow' : 'border-nhs-green')}>
          {message.text}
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
        <h2 className="text-xl font-bold mb-2">Request details</h2>
        <dl>
          <div className={row}><dt className="font-semibold">Requested by</dt><dd>{request.requesterName} ({request.requesterEmail})</dd></div>
          <div className={row}><dt className="font-semibold">Location</dt><dd>{request.buildingName}, {request.siteName}, {request.regionName}</dd></div>
          <div className={row}><dt className="font-semibold">Start</dt><dd>{formatLocal(request.startLocal)}</dd></div>
          <div className={row}><dt className="font-semibold">End</dt><dd>{formatLocal(request.endLocal)}</dd></div>
          <div className={row}><dt className="font-semibold">Sink</dt><dd>{request.sinkRequired ? 'Yes' : 'No'}</dd></div>
          <div className={row}><dt className="font-semibold">Clinical couch</dt><dd>{request.clinicalCouchRequired ? 'Yes' : 'No'}</dd></div>
          <div className={row}><dt className="font-semibold">Other requirements</dt><dd className="whitespace-pre-wrap">{request.additionalRequirements ?? 'None'}</dd></div>
          <div className={row}><dt className="font-semibold">Cost code</dt><dd>{request.costCode}</dd></div>
          <div className={row}><dt className="font-semibold">Budget holder</dt><dd>{request.budgetHolderName} ({request.budgetHolderEmail})</dd></div>
          <div className={row}><dt className="font-semibold">Submitted</dt><dd>{formatUtc(request.createdAtUtc)}</dd></div>
        </dl>
      </section>

      {request.status !== 'Submitted' && (
        <section className={card}>
          <h2 className="text-xl font-bold mb-2">Decision</h2>
          <dl>
            <div className={row}><dt className="font-semibold">Outcome</dt><dd><StatusTag status={request.status} /></dd></div>
            <div className={row}><dt className="font-semibold">Decided by</dt><dd>{request.decidedByName}</dd></div>
            {request.decidedAtUtc && (
              <div className={row}><dt className="font-semibold">Decided on</dt><dd>{formatUtc(request.decidedAtUtc)}</dd></div>
            )}
            <div className={row}><dt className="font-semibold">Comments</dt><dd className="whitespace-pre-wrap">{request.decisionComment ?? 'None'}</dd></div>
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
      <h2 className="text-xl font-bold mb-4">Make a decision</h2>
      <label htmlFor="comment" className="block font-semibold mb-1">Comments</label>
      <p className="text-sm text-nhs-secondary mb-1">Optional when accepting. Required when rejecting. The requester will see this.</p>
      {error && <p role="alert" className="text-nhs-red font-semibold mb-1">{error}</p>}
      <textarea id="comment" rows={3} maxLength={1000} value={comment}
        onChange={(e) => setComment(e.target.value)}
        className={'block w-full border-2 px-2 py-1.5 mb-4 ' + (error ? 'border-nhs-red ' : 'border-nhs-text ') + focusRing} />
      <div className="flex gap-4">
        <button type="button" disabled={saving} onClick={() => decide('Accepted')} className={primaryButton}>Accept</button>
        <button type="button" disabled={saving} onClick={() => decide('Rejected')} className={dangerButton}>Reject</button>
      </div>
    </section>
  )
}
