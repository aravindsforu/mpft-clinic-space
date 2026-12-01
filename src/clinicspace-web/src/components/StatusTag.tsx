import type { RequestStatus } from '../api/types'

// Colour and text together, so the status doesn't rely on colour alone.
const colours: Record<RequestStatus, string> = {
  Submitted: 'bg-blue-100 text-nhs-dark-blue border-nhs-blue',
  Accepted: 'bg-green-100 text-green-900 border-nhs-green',
  Rejected: 'bg-red-100 text-red-900 border-nhs-red',
}

export default function StatusTag({ status }: { status: RequestStatus }) {
  return (
    <strong className={'inline-block border px-2 py-0.5 text-sm font-semibold ' + colours[status]}>
      {status}
    </strong>
  )
}
