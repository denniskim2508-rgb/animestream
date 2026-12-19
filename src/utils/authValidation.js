// Shared rules for the sign-up, sign-in, and password-reset pages.

export const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'One uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter', test: (p) => /[a-z]/.test(p) },
  { label: 'One number', test: (p) => /\d/.test(p) },
  { label: 'One symbol (like ! or @)', test: (p) => /[^A-Za-z0-9]/.test(p) },
]

export function checkPassword(password) {
  return PASSWORD_RULES.map((rule) => rule.test(password))
}

export function isStrongPassword(password) {
  return checkPassword(password).every(Boolean)
}

export function normalizeEmail(email) {
  return String(email || '').trim()
}

export function normalizeName(name) {
  return String(name || '').trim().slice(0, 30)
}

// Generic messages on purpose: sign-in never says whether an email is
// registered, so the form cannot be used to find out who has an account.
export function loginErrorMessage(code) {
  if (code === 'auth/invalid-email') return 'Enter a valid email address.'
  if (code === 'auth/too-many-requests') return 'Too many attempts. Wait a few minutes, then try again.'
  if (code === 'auth/network-request-failed') return 'Could not reach the server. Check your connection and try again.'
  return 'Incorrect email or password.'
}

export function signupErrorMessage(code) {
  if (code === 'auth/email-already-in-use') return 'An account with this email already exists. Sign in instead.'
  if (code === 'auth/invalid-email') return 'Enter a valid email address.'
  if (code === 'auth/weak-password') return 'That password is too weak. Use a longer one.'
  if (code === 'auth/too-many-requests') return 'Too many attempts. Wait a few minutes, then try again.'
  if (code === 'auth/network-request-failed') return 'Could not reach the server. Check your connection and try again.'
  return 'Could not create the account. Try again.'
}

export function resetErrorMessage(code) {
  if (code === 'auth/invalid-email') return 'Enter a valid email address.'
  if (code === 'auth/too-many-requests') return 'Too many attempts. Wait a few minutes, then try again.'
  if (code === 'auth/network-request-failed') return 'Could not reach the server. Check your connection and try again.'
  return 'Could not send the email. Try again.'
}
