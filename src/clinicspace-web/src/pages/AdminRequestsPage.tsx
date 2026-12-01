import { useEffect, useState, type FormEvent } from 'react'
import { Inbox, Search } from 'lucide-react'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { RequestSummary } from '../api/types'
import StatusTag from '../components/StatusTag'
import { card, input, label, link, secondaryButton } from '../components/styles'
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

  return (
    <>
      <h1 className="mb-8">All requests</h1>

      <form onSubmit={handleSearch} className={card + ' flex flex-wrap items-end gap-x-6 gap-y-4 mb-8'}>
        <div>
          <label htmlFor="search" className={label}>Search</label>
          <input id="search" type="search" value={searchText} onChange={(e) => setSearchText(e.target.value)}
            placeholder="Name, reference or cost code" className={input + ' w-80 max-w-full'} />
        </div>
        <button type="submit" className={secondaryButton + ' !mb-0 inline-flex items-center gap-2'}><Search size={20} aria-hidden="true" />Search</button>

        <div>
          <label htmlFor="status" className={label}>Status</label>
          <select id="status" value={status} onChange={(e) => setStatus(e.target.value)} className={input}>
            <option value="">All</option>
            <option value="Submitted">Submitted</option>
            <option value="Accepted">Accepted</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        <div>
          <label htmlFor="sort" className={label}>Sort by</label>
          <select id="sort" value={sort} onChange={(e) => setSort(e.target.value)} className={input}>
            <option value="NewestFirst">Newest first</option>
            <option value="OldestFirst">Oldest first</option>
            <option value="StartSoonest">Start date (soonest)</option>
          </select>
        </div>
      </form>

      {error && <p className="nhs-error-message">{error}</p>}
      {!requests && !error && <p>Loading…</p>}
      {requests?.length === 0 && (
        <div className="nhs-card flex flex-col items-center text-center gap-3 py-12">
          <Inbox size={48} className="text-nhs-blue" aria-hidden="true" />
          <p className="font-bold">No requests match</p>
          <p className="text-nhs-secondary">Try a different search or status.</p>
        </div>
      )}

      {requests && requests.length > 0 && (
        <div className="overflow-x-auto bg-white border border-nhs-border">
          <table className="nhs-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Requester</th>
                <th>Location</th>
                <th>Start</th>
                <th>Submitted</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">
                    <Link to={`/requests/${r.id}`} className={link}>{r.reference}</Link>
                  </td>
                  <td>{r.requesterName}</td>
                  <td>
                    {r.buildingName}
                    <div className="text-base text-nhs-secondary">{r.siteName}, {r.regionName}</div>
                  </td>
                  <td>{formatLocal(r.startLocal)}</td>
                  <td>{formatUtc(r.createdAtUtc)}</td>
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
