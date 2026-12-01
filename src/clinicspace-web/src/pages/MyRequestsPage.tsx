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
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold">My requests</h1>
        <Link to="/requests/new" className={primaryButton}>New request</Link>
      </div>

      {error && <p className="text-nhs-red font-semibold">{error}</p>}
      {!requests && !error && <p>Loading…</p>}
      {requests?.length === 0 && <p>You haven't made any requests yet.</p>}

      {requests && requests.length > 0 && (
        <div className="overflow-x-auto bg-white border border-nhs-border">
          <table className="w-full text-left">
            <thead className="border-b-2 border-nhs-text">
              <tr>
                <th className="p-3">Reference</th>
                <th className="p-3">Location</th>
                <th className="p-3">Start</th>
                <th className="p-3">End</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id} className="border-b border-nhs-border">
                  <td className="p-3 whitespace-nowrap">
                    <Link to={`/requests/${r.id}`} className={link}>{r.reference}</Link>
                  </td>
                  <td className="p-3">
                    {r.buildingName}
                    <div className="text-sm text-nhs-secondary">{r.siteName}, {r.regionName}</div>
                  </td>
                  <td className="p-3">{formatLocal(r.startLocal)}</td>
                  <td className="p-3">{formatLocal(r.endLocal)}</td>
                  <td className="p-3"><StatusTag status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
