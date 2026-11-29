import { useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Loader2 } from 'lucide-react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import Logo from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, ApiError, firstAllowedPath, pathAllowed } from '@/lib/api'
import { getToken, setToken } from '@/lib/auth'
import { cn } from '@/lib/utils'

/** Same wordmark treatment as the public site header, with logo mark. */
function LoginBrand({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const onDark = tone === 'dark'
  return (
    <div className="flex items-center gap-3">
      <Logo variant={onDark ? 'white' : 'colour'} decorative className="size-10" />
      <p
        className={cn(
          'm-0 font-serif text-[26px] font-semibold tracking-[-0.01em]',
          onDark ? 'text-white' : 'text-[#1A1A1A]',
        )}
      >
        Journalism Matters
      </p>
    </div>
  )
}

export default function DeskLogin() {
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  const destination = from && from.startsWith('/desk') && !from.startsWith('/desk/login') ? from : '/desk'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (getToken() && !submitting) return <Navigate to={destination} replace />

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const { token, permissions } = await api.login(email.trim(), password)
      setToken(token)
      const next = pathAllowed(destination, permissions.pages)
        ? destination
        : firstAllowedPath(permissions.pages)
      navigate(next, { replace: true })
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 400
          ? 'Enter a valid email address and your password.'
          : err instanceof Error
            ? err.message
            : 'Sign in failed. Please try again.',
      )
      setSubmitting(false)
    }
  }

  return (
    <div className="desk-login grid min-h-svh font-sans lg:grid-cols-[1.05fr_1fr]">
      {/* Ink panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#1A1A1A] p-14 lg:flex">
        <LoginBrand />

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
          className="max-w-lg"
        >
          <div className="mb-8 h-px w-12 bg-[#595959]" />
          <p className="m-0 font-serif text-[42px] font-normal leading-[1.12] tracking-[-0.02em] text-white">
            Reporting that changed something deserves a careful reading.
          </p>
        </motion.div>

        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-40 size-[34rem] rounded-full border border-[#2a2a2a]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-20 size-[26rem] rounded-full border border-[#2a2a2a]/70"
        />
      </div>

      {/* Form */}
      <div className="flex flex-col justify-center bg-white px-6 py-14 text-[#1A1A1A] sm:px-12">
        <div className="mb-10 lg:hidden">
          <LoginBrand tone="light" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto w-full max-w-sm"
        >
          <p className="mb-3 text-[13px] font-semibold uppercase tracking-[0.12em] text-[#B23A1E]">
            Editorial Desk
          </p>
          <h1 className="m-0 font-serif text-[40px] font-normal leading-[1.05] tracking-[-0.02em]">
            Sign in
          </h1>

          <form onSubmit={onSubmit} className="mt-9 space-y-5" noValidate>
            <div className="space-y-2">
              <Label htmlFor="email" className="text-[15px] font-medium text-[#1A1A1A]">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                autoFocus
                required
                placeholder="you@journalismmatters.world"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 rounded-[4px] border-[#8C8C8C] bg-white text-[16px] font-sans"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-[15px] font-medium text-[#1A1A1A]">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 rounded-[4px] border-[#8C8C8C] bg-white text-[16px] font-sans"
              />
            </div>

            {error && (
              <motion.p
                role="alert"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-[4px] border border-destructive/25 bg-destructive/5 px-3 py-2 text-[15px] text-destructive"
              >
                {error}
              </motion.p>
            )}

            <Button
              type="submit"
              size="lg"
              className="h-12 w-full rounded-[4px] bg-[#1A1A1A] text-[16px] font-medium text-white hover:bg-[#1A1A1A]/90"
              disabled={submitting || !email || !password}
            >
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" /> Signing in
                </>
              ) : (
                <>
                  Continue <ArrowRight />
                </>
              )}
            </Button>
          </form>
        </motion.div>
      </div>
    </div>
  )
}
