import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, Minus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import AuthShell, { inputClass, labelClass, buttonClass } from '../components/AuthShell'
import {
  PASSWORD_RULES,
  checkPassword,
  isStrongPassword,
  normalizeEmail,
  normalizeName,
  signupErrorMessage,
} from '../utils/authValidation'

export default function Signup() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { signup } = useAuth()
  const navigate = useNavigate()

  const checks = useMemo(() => checkPassword(password), [password])
  const strong = checks.every(Boolean)
  const mismatch = confirm.length > 0 && confirm !== password

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    setError('')
    const cleanName = normalizeName(name)
    const cleanEmail = normalizeEmail(email)
    if (cleanName.length < 2) {
      setError('Enter your name (at least 2 characters).')
      return
    }
    if (!cleanEmail) {
      setError('Enter your email address.')
      return
    }
    if (!isStrongPassword(password)) {
      setError('Your password does not meet all the rules below yet.')
      return
    }
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }
    if (!agreed) {
      setError('Please accept the Terms of Service and Privacy Policy.')
      return
    }
    setBusy(true)
    try {
      await signup(cleanName, cleanEmail, password)
      navigate('/home')
    } catch (err) {
      setError(signupErrorMessage(err?.code))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="It takes less than a minute. We will send a link to confirm your email."
      image="/auth/sign-up.webp"
      imageAlt="Anime characters celebrating at a shrine on New Year's Day"
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary-light hover:text-primary">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="signup-name" className={labelClass}>Name</label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            maxLength={30}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="signup-email" className={labelClass}>Email</label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="signup-password" className={labelClass}>Password</label>
          <div className="relative">
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password"
              aria-describedby="signup-password-rules"
              className={`${inputClass} pr-16`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-medium text-gray-400 hover:text-white"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          <ul id="signup-password-rules" className="mt-2.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
            {PASSWORD_RULES.map((rule, i) => (
              <li
                key={rule.label}
                className={`flex items-center gap-1.5 text-xs ${checks[i] ? 'text-emerald-400' : 'text-gray-500'}`}
              >
                {checks[i] ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Minus className="h-3.5 w-3.5 shrink-0 opacity-50" />}
                {rule.label}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <label htmlFor="signup-confirm" className={labelClass}>Confirm password</label>
          <input
            id="signup-confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Type it again"
            aria-invalid={mismatch}
            className={inputClass}
          />
          {mismatch && <p className="mt-1.5 text-xs text-red-400">Passwords do not match.</p>}
        </div>

        <label className="flex items-start gap-2.5 text-sm text-gray-400 cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/5 accent-primary"
          />
          <span>
            I agree to the{' '}
            <Link to="/terms" className="text-primary-light hover:text-primary underline underline-offset-2">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link to="/privacy" className="text-primary-light hover:text-primary underline underline-offset-2">
              Privacy Policy
            </Link>
            .
          </span>
        </label>

        {error && (
          <p role="alert" className="rounded-lg border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy || !strong || mismatch} className={buttonClass}>
          {busy ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  )
}
