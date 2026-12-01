import { Link, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'

// The NHS-style header shown on every page. <Outlet /> is where the current page goes.
// Content sits in a 960px-wide container, as in the NHS design system.
export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleSignOut() {
    await logout()
    navigate('/login')
  }

  const container = 'max-w-[60rem] mx-auto px-4 tablet:px-8'

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main-content"
        className="sr-only focus:not-sr-only focus:block focus:bg-nhs-yellow focus:text-nhs-text focus:px-4 focus:py-2 focus:underline">
        Skip to main content
      </a>

      <header className="bg-nhs-blue text-white">
        <div className={container + ' py-4 flex flex-wrap items-center gap-x-8 gap-y-2'}>
          <Link to="/" className="nhs-header-link text-xl tablet:text-[1.375rem] font-bold">
            MPFT Clinic Space
          </Link>

          {user && (
            <div className="ml-auto flex flex-wrap items-center gap-x-6 gap-y-1 text-base">
              <span>{user.name}</span>
              <button onClick={handleSignOut} className="nhs-header-link underline cursor-pointer">
                Sign out
              </button>
            </div>
          )}
        </div>

        {user && (
          <nav aria-label="Main" className="border-t border-white/20">
            <ul className={container + ' flex flex-wrap gap-x-8 py-3 font-semibold text-base'}>
              {user.role === 'Requester' && (
                <>
                  <li><Link to="/requests" className="nhs-header-link">My requests</Link></li>
                  <li><Link to="/requests/new" className="nhs-header-link">New request</Link></li>
                </>
              )}
              {user.role === 'Admin' && (
                <li><Link to="/admin" className="nhs-header-link">All requests</Link></li>
              )}
            </ul>
          </nav>
        )}
      </header>

      <main id="main-content" className={container + ' flex-1 w-full py-8 tablet:py-12'}>
        <Outlet />
      </main>
    </div>
  )
}
