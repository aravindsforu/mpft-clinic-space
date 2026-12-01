import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { RequestSummary } from '../api/types'
import StatusTag from '../components/StatusTag'
import { link, primaryButton } from '../components/styles'
import { formatLocal } from '../format'

export default function MyRequestsPage() {
  const [requests, setRequests] = useState<RequestSummary[] | null>(null)
  const [error, setError] = useState('')

  // Runs once when the page opens.
  useEffect(() => {
    api<RequestSummary[]>('/api/requests/mine')
      .then(setRequests)
      .catch(() => setError('Your requests could not be loaded. Refresh the page to try again.'))
  }, [])

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <h1>My requests</h1>
        <Link to="/requests/new" className={primaryButton}>New request</Link>
      </div>

      {error && <p className="nhs-error-message">{error}</p>}
      {!requests && !error && <p>Loading…</p>}
      {requests?.length === 0 && <p>You haven't made any requests yet.</p>}

      {requests && requests.length > 0 && (
        <div className="overflow-x-auto bg-white border border-nhs-border">
          <table className="nhs-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Location</th>
                <th>Start</th>
                <th>End</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">
                    <Link to={`/requests/${r.id}`} className={link}>{r.reference}</Link>
                  </td>
                  <td>
                    {r.buildingName}
                    <div className="text-base text-nhs-secondary">{r.siteName}, {r.regionName}</div>
                  </td>
                  <td>{formatLocal(r.startLocal)}</td>
                  <td>{formatLocal(r.endLocal)}</td>
                  <td><StatusTag status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
