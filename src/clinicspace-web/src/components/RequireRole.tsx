import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import type { Role } from '../api/types'

// Wraps a page that needs a signed-in user (and optionally a role).
// This is only for a nicer experience: the API checks roles again on every call.
export default function RequireRole({ role, children }: { role?: Role; children: ReactNode }) {
  const { user, loading } = useAuth()

  if (loading) return <p>Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (role && user.role !== role) return <Navigate to="/" replace />

  return children
}
