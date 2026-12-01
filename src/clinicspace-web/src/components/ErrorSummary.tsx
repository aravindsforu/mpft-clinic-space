import { useEffect, useRef } from 'react'
import type { FieldErrors } from '../api/client'

// The red box at the top of a form. Each message links to the field with the problem.
// It takes focus when it appears, so screen reader users hear about the errors straight away.
export default function ErrorSummary({ errors }: { errors: FieldErrors }) {
  const box = useRef<HTMLDivElement>(null)
  const entries = Object.entries(errors)

  useEffect(() => {
    if (Object.keys(errors).length > 0) box.current?.focus()
  }, [errors])

  if (entries.length === 0) return null

  return (
    <div
      ref={box}
      tabIndex={-1}
      role="alert"
      className="border-4 border-nhs-red bg-white p-4 mb-6 focus:outline-none focus:ring-4 focus:ring-nhs-yellow"
    >
      <h2 className="text-lg font-bold mb-2">There is a problem</h2>
      <ul className="list-none space-y-1">
        {entries.map(([field, message]) => (
          <li key={field}>
            {field ? (
              <a href={'#' + field} className="text-nhs-red font-semibold underline">
                {message}
              </a>
            ) : (
              <span className="text-nhs-red font-semibold">{message}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
