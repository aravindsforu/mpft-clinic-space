import { CircleCheck, CircleX, Clock } from 'lucide-react'
import type { RequestStatus } from '../api/types'

// NHS tag. Colour, icon and text together, so the status never relies on colour alone.
const styles: Record<RequestStatus, { className: string; Icon: typeof Clock }> = {
  Submitted: { className: 'nhs-tag-blue', Icon: Clock },
  Accepted: { className: 'nhs-tag-green', Icon: CircleCheck },
  Rejected: { className: 'nhs-tag-red', Icon: CircleX },
}

export default function StatusTag({ status }: { status: RequestStatus }) {
  const { className, Icon } = styles[status]
  return (
    <strong className={'nhs-tag inline-flex items-center gap-1 ' + className}>
      <Icon size={16} strokeWidth={2.5} aria-hidden="true" />
      {status}
    </strong>
  )
}
