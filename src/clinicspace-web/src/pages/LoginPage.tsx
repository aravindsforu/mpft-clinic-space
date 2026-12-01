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
    <div className="max-w-md">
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
  )
}
