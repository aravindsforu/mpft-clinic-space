import type { ReactNode } from 'react'
import type { LookupItem } from '../api/types'
import { errorGroup, errorMessage, hint, input, label } from './styles'

// Small building blocks for forms, in the NHS style: label, optional hint,
// then the error message in red, then the input. A field with an error gets a red bar on the left.
// The hint and error are linked to the input with aria-describedby, so a screen reader
// reads them out when the input gets focus.

export function describedBy(id: string, hasHint?: boolean, hasError?: boolean) {
  const ids = [hasHint ? `${id}-hint` : '', hasError ? `${id}-error` : ''].filter(Boolean).join(' ')
  return ids || undefined
}

export function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null
  return <p id={`${id}-error`} className={errorMessage}><span className="sr-only">Error: </span>{error}</p>
}

function FieldWrapper(props: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className={'mb-6 ' + (props.error ? errorGroup : '')}>
      <label htmlFor={props.id} className={label}>
        {props.label}
      </label>
      {props.hint && <p id={`${props.id}-hint`} className={hint}>{props.hint}</p>}
      <FieldError id={props.id} error={props.error} />
      {props.children}
    </div>
  )
}

export function TextField(props: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string
  type?: string
  autoComplete?: string
}) {
  return (
    <FieldWrapper id={props.id} label={props.label} hint={props.hint} error={props.error}>
      <input
        id={props.id}
        type={props.type ?? 'text'}
        value={props.value}
        autoComplete={props.autoComplete}
        onChange={(e) => props.onChange(e.target.value)}
        aria-invalid={props.error ? true : undefined}
        aria-describedby={describedBy(props.id, !!props.hint, !!props.error)}
        className={input + ' max-w-md' + (props.error ? ' nhs-input-error' : '')}
      />
    </FieldWrapper>
  )
}

export function SelectField(props: {
  id: string
  label: string
  value: string
  options: LookupItem[]
  onChange: (value: string) => void
  error?: string
  disabled?: boolean
}) {
  return (
    <FieldWrapper id={props.id} label={props.label} error={props.error}>
      <select
        id={props.id}
        value={props.value}
        disabled={props.disabled}
        onChange={(e) => props.onChange(e.target.value)}
        aria-invalid={props.error ? true : undefined}
        aria-describedby={describedBy(props.id, false, !!props.error)}
        className={input + ' max-w-md' + (props.error ? ' nhs-input-error' : '')}
      >
        <option value="">Choose…</option>
        {props.options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </FieldWrapper>
  )
}

// Yes / No radio buttons. The starting value comes from the form (the new request form starts on No).
export function YesNoField(props: {
  id: string
  label: string
  value: '' | 'yes' | 'no'
  onChange: (value: 'yes' | 'no') => void
  error?: string
}) {
  return (
    <fieldset className={'mb-6 ' + (props.error ? errorGroup : '')}>
      <legend className={label}>{props.label}</legend>
      <FieldError id={props.id} error={props.error} />
      <div className="flex gap-8">
        {(['yes', 'no'] as const).map((option) => (
          <label key={option} className="flex items-center gap-3 cursor-pointer">
            <input
              // The first radio gets the field id, so the error summary link can jump to it.
              id={option === 'yes' ? props.id : undefined}
              type="radio"
              name={props.id}
              checked={props.value === option}
              onChange={() => props.onChange(option)}
              aria-describedby={describedBy(props.id, false, !!props.error)}
              className="nhs-radio"
            />
            {option === 'yes' ? 'Yes' : 'No'}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
