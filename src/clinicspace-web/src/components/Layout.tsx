import { ClipboardList, CirclePlus, Hospital, Inbox, LogOut, ShieldCheck, User } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'

// The NHS-style header shown on every page. <Outlet /> is where the current page goes.
// Content sits in a 960px-wide container, as in the NHS design system.
// Icons are decorative (aria-hidden): the text next to each one says what it is.
export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleSignOut() {
    await logout()
    navigate('/login')
  }

  const container = 'max-w-[60rem] mx-auto px-4 tablet:px-8'
  const isAdmin = user?.role === 'Admin'

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main-content"
        className="sr-only focus:not-sr-only focus:block focus:bg-nhs-yellow focus:text-nhs-text focus:px-4 focus:py-2 focus:underline">
        Skip to main content
      </a>

      <header className="bg-nhs-blue text-white">
        <div className={container + ' py-4 flex flex-wrap items-center gap-x-8 gap-y-3'}>
          <Link to="/" className="nhs-header-link flex items-center gap-3 text-xl tablet:text-[1.375rem] font-bold">
            <span className="flex h-10 w-10 items-center justify-center rounded bg-white text-nhs-blue">
              <Hospital size={24} strokeWidth={2.25} aria-hidden="true" />
            </span>
            MPFT Clinic Space
          </Link>

          {user && (
            <div className="ml-auto flex flex-wrap items-center gap-x-6 gap-y-1 text-base">
              <span className="flex items-center gap-2">
                {user.name}
                <span className="flex items-center gap-1 border border-white px-2 text-sm font-semibold leading-6">
                  {isAdmin ? <ShieldCheck size={14} aria-hidden="true" /> : <User size={14} aria-hidden="true" />}
                  <span className="sr-only">Role: </span>
                  {isAdmin ? 'Administrator' : 'Requester'}
                </span>
              </span>
              <button onClick={handleSignOut} className="nhs-header-link flex items-center gap-1 underline cursor-pointer">
                <LogOut size={16} aria-hidden="true" />
                Sign out
              </button>
            </div>
          )}
        </div>

        {user && (
          <nav aria-label="Main" className="border-t border-white/20">
            <ul className={container + ' flex flex-wrap gap-x-8 font-semibold text-base'}>
              {isAdmin ? (
                <NavItem to="/admin" icon={<Inbox size={18} aria-hidden="true" />}>All requests</NavItem>
              ) : (
                <>
                  <NavItem to="/requests" end icon={<ClipboardList size={18} aria-hidden="true" />}>My requests</NavItem>
                  <NavItem to="/requests/new" icon={<CirclePlus size={18} aria-hidden="true" />}>New request</NavItem>
                </>
              )}
            </ul>
          </nav>
        )}
      </header>

      <main id="main-content" className={container + ' flex-1 w-full py-8 tablet:py-12'}>
        <Outlet />
      </main>

      <footer className="border-t-4 border-nhs-blue bg-white">
        <div className={container + ' py-6 text-base text-nhs-secondary'}>
          Midlands Partnership University Foundation Trust
        </div>
      </footer>
    </div>
  )
}

// A header link. The current page gets a white bar underneath (NavLink also sets aria-current="page").
function NavItem(props: { to: string; end?: boolean; icon: ReactNode; children: ReactNode }) {
  return (
    <li>
      <NavLink to={props.to} end={props.end}
        className={({ isActive }) =>
          'nhs-header-link flex items-center gap-2 py-3 border-b-4 ' + (isActive ? 'border-white' : 'border-transparent')}>
        {props.icon}
        {props.children}
      </NavLink>
    </li>
  )
}
