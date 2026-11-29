import { Navigate, Outlet, useLocation } from 'react-router'
import { useUser } from '@/lib/auth'

/** Layout route: renders the nested routes while signed in, otherwise redirects to /login (remembering where the user was headed). */
export function AuthGate() {
  const user = useUser()
  const location = useLocation()
  return user ? <Outlet /> : <Navigate to="/login" state={{ from: location }} replace />
}
