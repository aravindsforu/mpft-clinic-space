import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

// A form or page section heading with a small decorative icon in front.
export default function SectionHeading({ icon: Icon, children, className = '' }:
  { icon: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <h2 className={'flex items-center gap-3 text-xl tablet:text-2xl mb-4 ' + className}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-nhs-pale text-nhs-blue">
        <Icon size={20} aria-hidden="true" />
      </span>
      {children}
    </h2>
  )
}
