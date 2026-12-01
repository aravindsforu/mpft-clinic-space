import { Link, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { focusRing } from './styles'

// The header and footer shown on every page. <Outlet /> is where the current page goes.
export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleSignOut() {
    await logout()
    navigate('/login')
  }

  const navLink = 'text-white underline-offset-4 hover:underline ' + focusRing

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-nhs-blue text-white">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-wrap items-center gap-6">
          <Link to="/" className={'text-xl font-bold ' + focusRing}>
            MPFT Clinic Space
          </Link>

          {user && (
            <nav className="flex gap-4" aria-label="Main">
              {user.role === 'Requester' && (
                <>
                  <Link to="/requests" className={navLink}>My requests</Link>
                  <Link to="/requests/new" className={navLink}>New request</Link>
                </>
              )}
              {user.role === 'Admin' && (
                <Link to="/admin" className={navLink}>All requests</Link>
              )}
            </nav>
          )}

          {user && (
            <div className="ml-auto flex items-center gap-4 text-sm">
              <span>
                {user.name} ({user.role})
              </span>
              <button onClick={handleSignOut} className={'underline ' + focusRing}>
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-nhs-border bg-white">
        <div className="max-w-5xl mx-auto px-4 py-4 text-sm text-nhs-secondary">
          Midlands Partnership University NHS Foundation Trust
        </div>
      </footer>
    </div>
  )
}
