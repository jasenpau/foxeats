import { Navigate, Route, Routes } from 'react-router'
import { AuthGate } from '@/components/auth-gate'
import { Button } from '@/components/ui/button'
import { logout } from '@/lib/auth'
import LoginPage from '@/pages/login'

function Home() {
  return (
    <main className="p-4">
      <Button onClick={logout}>Logout</Button>
    </main>
  )
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<AuthGate />}>
        <Route path="/" element={<Home />} />
      </Route>
      {/* Unknown paths go home (or to /login when signed out). /api/ and /_/ never reach here (service worker denylist). */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
