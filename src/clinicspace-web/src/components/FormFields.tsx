import type { ReactNode } from 'react'
import type { LookupItem } from '../api/types'
import { errorGroup, errorMessage, hint, input, label } from './styles'

// Small building blocks for forms, in the NHS style: label, optional hint,
// then the error message in red, then the input. A field with an error gets a red bar on the left.

function FieldWrapper(props: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className={'mb-6 ' + (props.error ? errorGroup : '')}>
      <label htmlFor={props.id} className={label}>
        {props.label}
      </label>
      {props.hint && <p className={hint}>{props.hint}</p>}
      {props.error && <p className={errorMessage}><span className="sr-only">Error: </span>{props.error}</p>}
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

// Yes / No radio buttons. Nothing is selected to start with, so the user has to choose.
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
      {props.error && <p className={errorMessage}><span className="sr-only">Error: </span>{props.error}</p>}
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
              className="nhs-radio"
            />
            {option === 'yes' ? 'Yes' : 'No'}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
