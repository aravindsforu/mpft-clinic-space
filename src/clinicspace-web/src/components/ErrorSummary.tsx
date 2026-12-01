import { useEffect, useRef } from 'react'
import type { FieldErrors } from '../api/client'

// Shows form errors without repeating them.
// - Errors for a field are shown next to that field (see FormFields). When they appear, focus moves
//   to the first field with a problem, which scrolls it into view and makes screen readers read its error.
// - Errors that don't belong to a field (wrong password, server unreachable) have nowhere else to go,
//   so they are shown in a red box at the top, which takes focus.
export default function ErrorSummary({ errors, title }: { errors: FieldErrors; title: string }) {
  const box = useRef<HTMLDivElement>(null)
  const general = errors[''] // the error with no field
  const firstField = Object.keys(errors).find((field) => field !== '')

  useEffect(() => {
    if (general) box.current?.focus()
    else if (firstField) document.getElementById(firstField)?.focus()
  }, [errors, general, firstField])

  if (!general) return null

  return (
    <div ref={box} tabIndex={-1} role="alert" className="nhs-error-summary" aria-labelledby="error-summary-title">
      <h2 id="error-summary-title" className="text-xl tablet:text-2xl mb-2">{title}</h2>
      <p className="text-nhs-red font-bold">{general}</p>
    </div>
  )
}
