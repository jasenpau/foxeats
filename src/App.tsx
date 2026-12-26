import { Navigate, Route, Routes } from 'react-router'
import { AppLayout } from '@/components/app-layout'
import { AuthGate } from '@/components/auth-gate'
import AddPage from '@/pages/add'
import EntryPage from '@/pages/entry'
import HistoryPage from '@/pages/history'
import LibraryPage from '@/pages/library'
import LoginPage from '@/pages/login'
import SettingsPage from '@/pages/settings'
import TodayPage from '@/pages/today'

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<AuthGate />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<TodayPage />} />
          <Route path="/add" element={<AddPage />} />
          <Route path="/entry/:id" element={<EntryPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>
      {/* Unknown paths go home (or to /login when signed out). */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
