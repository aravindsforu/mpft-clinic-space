import type { RequestStatus } from '../api/types'

// NHS tag. Colour and text together, so the status doesn't rely on colour alone.
const colours: Record<RequestStatus, string> = {
  Submitted: 'nhs-tag-blue',
  Accepted: 'nhs-tag-green',
  Rejected: 'nhs-tag-red',
}

export default function StatusTag({ status }: { status: RequestStatus }) {
  return <strong className={'nhs-tag ' + colours[status]}>{status}</strong>
}
