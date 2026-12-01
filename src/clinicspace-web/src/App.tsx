import { Navigate, Route, Routes } from 'react-router'
import { useAuth } from './auth/AuthContext'
import Layout from './components/Layout'
import RequireRole from './components/RequireRole'
import LoginPage from './pages/LoginPage'
import MyRequestsPage from './pages/MyRequestsPage'
import NewRequestPage from './pages/NewRequestPage'
import RequestDetailsPage from './pages/RequestDetailsPage'
import AdminRequestsPage from './pages/AdminRequestsPage'
import TermsPage from './pages/TermsPage'

// "/" sends each user to their own start page.
function Home() {
  const { user, loading } = useAuth()
  if (loading) return <p>Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={user.role === 'Admin' ? '/admin' : '/requests'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/terms" element={<TermsPage />} />

        <Route path="/requests" element={<RequireRole role="Requester"><MyRequestsPage /></RequireRole>} />
        <Route path="/requests/new" element={<RequireRole role="Requester"><NewRequestPage /></RequireRole>} />
        <Route path="/requests/:id" element={<RequireRole><RequestDetailsPage /></RequireRole>} />
        <Route path="/admin" element={<RequireRole role="Admin"><AdminRequestsPage /></RequireRole>} />

        <Route path="*" element={<h1 className="text-2xl font-bold">Page not found</h1>} />
      </Route>
    </Routes>
  )
}
