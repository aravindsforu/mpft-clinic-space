import { useEffect, useRef } from 'react'
import type { FieldErrors } from '../api/client'

// The red box at the top of a form. The heading says what went wrong (for example
// "Your request could not be submitted"), and each message links to the field with the problem.
// It takes focus when it appears, so screen reader users hear about the errors straight away.
export default function ErrorSummary({ errors, title }: { errors: FieldErrors; title: string }) {
  const box = useRef<HTMLDivElement>(null)
  const entries = Object.entries(errors)

  useEffect(() => {
    if (Object.keys(errors).length > 0) box.current?.focus()
  }, [errors])

  if (entries.length === 0) return null

  const fieldCount = entries.filter(([field]) => field).length
  const intro = fieldCount === 0
    ? 'Try again in a moment.'
    : fieldCount === 1
      ? 'Fix the answer below, then try again.'
      : `Fix the ${fieldCount} answers below, then try again.`

  return (
    <div
      ref={box}
      tabIndex={-1}
      role="alert"
      className="nhs-error-summary"
      aria-labelledby="error-summary-title"
    >
      <h2 id="error-summary-title" className="text-xl tablet:text-2xl mb-2">{title}</h2>
      <p className="mb-4">{intro}</p>
      <ul className="list-none space-y-2">
        {entries.map(([field, message]) => (
          <li key={field}>
            {field ? (
              <a href={'#' + field}>{message}</a>
            ) : (
              <span className="text-nhs-red font-bold">{message}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
