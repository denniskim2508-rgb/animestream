import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AuthShell, { inputClass, labelClass, buttonClass } from '../components/AuthShell'
import { normalizeEmail, resetErrorMessage } from '../utils/authValidation'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { resetPassword } = useAuth()

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    setError('')
    const cleanEmail = normalizeEmail(email)
    if (!cleanEmail) {
      setError('Enter your email address.')
      return
    }
    setBusy(true)
    try {
      await resetPassword(cleanEmail)
      setSent(true)
    } catch (err) {
      const code = err?.code
      // Never reveal whether an email is registered: the same "check your
      // inbox" screen appears either way.
      if (code === 'auth/user-not-found') {
        setSent(true)
      } else {
        setError(resetErrorMessage(code))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your email and we will send you a link to choose a new password."
      footer={
        <Link to="/login" className="text-primary-light hover:text-primary">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div>
          <p className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-300">
            If an account exists for <span className="font-medium">{normalizeEmail(email)}</span>, the reset link is on its way. Check your spam folder too.
          </p>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="mt-4 text-sm text-gray-400 hover:text-white"
          >
            Use a different email
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="reset-email" className={labelClass}>Email</label>
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoFocus
              className={inputClass}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
              {error}
            </p>
          )}

          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? 'Sending...' : 'Send reset link'}
          </button>
        </form>
      )}
    </AuthShell>
  )
}
