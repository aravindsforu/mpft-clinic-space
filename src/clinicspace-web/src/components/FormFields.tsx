import type { ReactNode } from 'react'
import type { LookupItem } from '../api/types'
import { focusRing } from './styles'

// Small building blocks for forms. Each field gets a label, an optional hint,
// and shows its error message in red underneath the label.

const inputClass = 'block w-full max-w-md border-2 px-2 py-1.5 bg-white ' + focusRing

function FieldWrapper(props: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className={'mb-5 ' + (props.error ? 'border-l-4 border-nhs-red pl-3' : '')}>
      <label htmlFor={props.id} className="block font-semibold mb-1">
        {props.label}
      </label>
      {props.hint && <p className="text-sm text-nhs-secondary mb-1">{props.hint}</p>}
      {props.error && <p className="text-nhs-red font-semibold mb-1">{props.error}</p>}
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
        className={inputClass + (props.error ? ' border-nhs-red' : ' border-nhs-text')}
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
        className={inputClass + ' disabled:bg-nhs-pale' + (props.error ? ' border-nhs-red' : ' border-nhs-text')}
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
    <fieldset className={'mb-5 ' + (props.error ? 'border-l-4 border-nhs-red pl-3' : '')}>
      <legend className="font-semibold mb-1">{props.label}</legend>
      {props.error && <p className="text-nhs-red font-semibold mb-1">{props.error}</p>}
      <div className="flex gap-6">
        {(['yes', 'no'] as const).map((option) => (
          <label key={option} className="flex items-center gap-2">
            <input
              // The first radio gets the field id, so the error summary link can jump to it.
              id={option === 'yes' ? props.id : undefined}
              type="radio"
              name={props.id}
              checked={props.value === option}
              onChange={() => props.onChange(option)}
              className={'h-5 w-5 ' + focusRing}
            />
            {option === 'yes' ? 'Yes' : 'No'}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
