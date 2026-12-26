import { ClientResponseError } from 'pocketbase'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { login, useUser } from '@/lib/auth'

function errorMessage(err: unknown): string {
  // PocketBase answers 400 to wrong credentials. Anything else means it didn't handle
  // the request: no connection (0), or Nginx answering for it while it's down (5xx).
  if (err instanceof ClientResponseError && err.status === 400) {
    return 'Wrong email or password.'
  }
  return "Can't reach the server. Check your connection and try again."
}

export default function LoginPage() {
  const user = useUser()
  const from = useLocation().state?.from?.pathname ?? '/'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(email, password)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  // Already signed in (or just logged in): go back to where the user was headed.
  if (user) return <Navigate to={from} replace />

  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <form onSubmit={onSubmit} className="flex w-full max-w-sm flex-col gap-4">
        <h1 className="mb-4 text-center font-heading text-3xl font-semibold">foxeats</h1>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          Log in
        </Button>
      </form>
    </main>
  )
}
