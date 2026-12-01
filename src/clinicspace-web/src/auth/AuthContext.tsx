import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, refreshCsrfToken } from '../api/client'
import type { User } from '../api/types'

// Keeps track of who is signed in, so any component can call useAuth().

interface AuthState {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // On first load (or a page refresh) ask the API whether the auth cookie is still valid.
  useEffect(() => {
    api<User>('/api/auth/me')
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  async function login(email: string, password: string) {
    await refreshCsrfToken()
    const signedIn = await api<User>('/api/auth/login', { method: 'POST', body: { email, password } })
    await refreshCsrfToken() // the token is tied to the user, so get a new one after signing in
    setUser(signedIn)
    return signedIn
  }

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' })
    await refreshCsrfToken()
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
