import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { RequestSummary } from '../api/types'
import StatusTag from '../components/StatusTag'
import { focusRing, link, secondaryButton } from '../components/styles'
import { formatLocal, formatUtc } from '../format'

export default function AdminRequestsPage() {
  const [requests, setRequests] = useState<RequestSummary[] | null>(null)
  const [error, setError] = useState('')

  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('NewestFirst')
  const [searchText, setSearchText] = useState('') // what's in the box
  const [search, setSearch] = useState('')         // what we last searched for

  // Reload whenever a filter changes.
  useEffect(() => {
    const query = new URLSearchParams({ sort })
    if (status) query.set('status', status)
    if (search) query.set('search', search)

    api<RequestSummary[]>(`/api/admin/requests?${query}`)
      .then((data) => { setRequests(data); setError('') })
      .catch(() => setError('Requests could not be loaded. Refresh the page to try again.'))
  }, [status, sort, search])

  function handleSearch(e: FormEvent) {
    e.preventDefault()
    setSearch(searchText.trim())
  }

  const control = 'border-2 border-nhs-text px-2 py-1.5 bg-white ' + focusRing

  return (
    <>
      <h1 className="text-3xl font-bold mb-6">All requests</h1>

      <form onSubmit={handleSearch} className="flex flex-wrap items-end gap-4 mb-6 bg-white border border-nhs-border p-4">
        <div>
          <label htmlFor="search" className="block font-semibold mb-1">Search</label>
          <input id="search" type="search" value={searchText} onChange={(e) => setSearchText(e.target.value)}
            placeholder="Name, reference, cost code, location" className={control + ' w-72'} />
        </div>
        <button type="submit" className={secondaryButton}>Search</button>

        <div>
          <label htmlFor="status" className="block font-semibold mb-1">Status</label>
          <select id="status" value={status} onChange={(e) => setStatus(e.target.value)} className={control}>
            <option value="">All</option>
            <option value="Submitted">Submitted</option>
            <option value="Accepted">Accepted</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        <div>
          <label htmlFor="sort" className="block font-semibold mb-1">Sort by</label>
          <select id="sort" value={sort} onChange={(e) => setSort(e.target.value)} className={control}>
            <option value="NewestFirst">Newest first</option>
            <option value="OldestFirst">Oldest first</option>
            <option value="StartSoonest">Start date (soonest)</option>
          </select>
        </div>
      </form>

      {error && <p className="text-nhs-red font-semibold">{error}</p>}
      {!requests && !error && <p>Loading…</p>}
      {requests?.length === 0 && <p>No requests match.</p>}

      {requests && requests.length > 0 && (
        <div className="overflow-x-auto bg-white border border-nhs-border">
          <table className="w-full text-left">
            <thead className="border-b-2 border-nhs-text">
              <tr>
                <th className="p-3">Reference</th>
                <th className="p-3">Requester</th>
                <th className="p-3">Location</th>
                <th className="p-3">Start</th>
                <th className="p-3">Submitted</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id} className="border-b border-nhs-border">
                  <td className="p-3 whitespace-nowrap">
                    <Link to={`/requests/${r.id}`} className={link}>{r.reference}</Link>
                  </td>
                  <td className="p-3">{r.requesterName}</td>
                  <td className="p-3">
                    {r.buildingName}
                    <div className="text-sm text-nhs-secondary">{r.siteName}, {r.regionName}</div>
                  </td>
                  <td className="p-3">{formatLocal(r.startLocal)}</td>
                  <td className="p-3">{formatUtc(r.createdAtUtc)}</td>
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
