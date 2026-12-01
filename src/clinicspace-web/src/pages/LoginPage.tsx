import { CalendarPlus, ClipboardCheck, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { ApiError, type FieldErrors } from '../api/client'
import ErrorSummary from '../components/ErrorSummary'
import { TextField } from '../components/FormFields'
import { card, primaryButton } from '../components/styles'

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function handleSubmit(e: FormEvent) {
    e.preventDefault() // stop the browser doing a full page post

    const found: FieldErrors = {}
    if (!email.trim()) found.email = 'Enter your email address'
    if (!password) found.password = 'Enter your password'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSubmitting(true)
    try {
      const signedIn = await login(email, password)
      navigate(signedIn.role === 'Admin' ? '/admin' : '/requests')
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) setErrors(err.fieldErrors)
      else if (err instanceof ApiError && err.status === 429) setErrors({ '': 'Too many attempts. Wait a minute and try again.' })
      else if (err instanceof ApiError) setErrors({ '': err.message })
      else setErrors({ '': 'Could not reach the server. Try again.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid gap-8 tablet:grid-cols-[minmax(0,26rem)_1fr] items-start">
      <div>
      <h1 className="mb-8">Sign in</h1>
      <ErrorSummary errors={errors} title="You could not be signed in" />
      <form onSubmit={handleSubmit} noValidate className={card}>
        <TextField id="email" label="Email address" type="email" autoComplete="username"
          value={email} onChange={setEmail} error={errors.email} />
        <TextField id="password" label="Password" type="password" autoComplete="current-password"
          value={password} onChange={setPassword} error={errors.password} />
        <button type="submit" disabled={submitting} className={primaryButton}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      </div>

      <WelcomePanel />
    </div>
  )
}

// Explains the service to people arriving at the sign-in page.
function WelcomePanel() {
  const steps = [
    { Icon: CalendarPlus, title: 'Request a clinic room', text: 'Choose the region, site and building, and the dates and times you need.' },
    { Icon: ClipboardCheck, title: 'Track your request', text: 'See whether each request is submitted, accepted or rejected.' },
    { Icon: Mail, title: 'Get an email with the decision', text: 'You will be emailed as soon as an administrator accepts or rejects it.' },
  ]
  return (
    <aside className="bg-white border border-nhs-border border-t-4 border-t-nhs-blue p-6 tablet:p-8 tablet:mt-[5.5rem]">
      <ClinicIllustration />
      <h2 className="text-xl tablet:text-2xl mt-6 mb-4">Book clinical space across the Trust</h2>
      <ul className="space-y-5">
        {steps.map(({ Icon, title, text }) => (
          <li key={title} className="flex gap-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-nhs-blue text-white">
              <Icon size={20} aria-hidden="true" />
            </span>
            <span>
              <strong className="block">{title}</strong>
              <span className="text-nhs-secondary text-base">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  )
}

// A simple drawing of a clinic building with a confirmed booking. Decorative only.
function ClinicIllustration() {
  return (
    <svg viewBox="0 0 320 150" className="w-full h-auto" aria-hidden="true" focusable="false">
      <rect x="0" y="132" width="320" height="6" rx="3" fill="#d8dde0" />
      <rect x="40" y="38" width="150" height="96" rx="4" fill="#e8f1fa" stroke="#005eb8" strokeWidth="3" />
      <rect x="28" y="28" width="174" height="14" rx="3" fill="#005eb8" />
      <rect x="98" y="8" width="34" height="34" rx="4" fill="#005eb8" />
      <path d="M115 15v20M105 25h20" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      {[56, 96, 144].map((x) => (
        <rect key={x} x={x} y="56" width="28" height="22" rx="2" fill="#fff" stroke="#005eb8" strokeWidth="2.5" />
      ))}
      <rect x="56" y="92" width="28" height="22" rx="2" fill="#fff" stroke="#005eb8" strokeWidth="2.5" />
      <rect x="144" y="92" width="28" height="22" rx="2" fill="#fff" stroke="#005eb8" strokeWidth="2.5" />
      <rect x="100" y="94" width="30" height="40" rx="2" fill="#005eb8" />
      <circle cx="123" cy="115" r="2.5" fill="#fff" />
      <g transform="translate(212 46)">
        <rect width="88" height="80" rx="6" fill="#fff" stroke="#212b32" strokeWidth="3" />
        <rect width="88" height="20" rx="6" fill="#4c6272" />
        <rect x="0" y="14" width="88" height="6" fill="#4c6272" />
        <rect x="18" y="-8" width="6" height="16" rx="3" fill="#212b32" />
        <rect x="64" y="-8" width="6" height="16" rx="3" fill="#212b32" />
        <circle cx="44" cy="50" r="20" fill="#007f3b" />
        <path d="M34 50l7 7 13-14" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  )
}
