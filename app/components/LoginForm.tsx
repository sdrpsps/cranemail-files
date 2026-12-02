'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react'

import { BrandMark } from '@/app/components/BrandMark'
import type { User } from '@/app/types/app'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { extractHostname } from '@/lib/format'

const US_SERVER_URL = 'https://us1.workspace.org'
const DEFAULT_SERVER_URL =
  normalizeServerUrl(process.env.NEXT_PUBLIC_SMARTERMAIL_URL ?? '') ?? US_SERVER_URL
const SERVER_OPTIONS = [...new Set([
  DEFAULT_SERVER_URL,
  US_SERVER_URL,
  'https://eu1.workspace.org',
])]
const SERVER_URL_STORAGE_KEY = 'cranemail_login_server_url'

function normalizeServerUrl(value: string): string | null {
  const address = value.trim()
  if (!address || /\s/.test(address)) return null

  try {
    const url = new URL(address.includes('://') ? address : `https://${address}`)
    if (!['https:', 'http:'].includes(url.protocol) ||
      url.username || url.password || url.search || url.hash) return null

    return url.href.replace(/\/+$/, '')
  } catch {
    return null
  }
}

function readServerUrl(): string {
  try {
    return normalizeServerUrl(window.localStorage.getItem(SERVER_URL_STORAGE_KEY) ?? '') ??
      DEFAULT_SERVER_URL
  } catch {
    return DEFAULT_SERVER_URL
  }
}

interface LoginFormProps {
  onSuccess: (user: User) => void
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [serverUrl, setServerUrl] = useState(readServerUrl)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  function rememberServerUrl(value: string) {
    setServerUrl(value)
    try {
      window.localStorage.setItem(SERVER_URL_STORAGE_KEY, value)
    } catch {
      // Sign-in still works when browser storage is unavailable.
    }
  }

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password) {
      setError('Enter both your email address and password.')
      return
    }

    const endpoint = normalizeServerUrl(serverUrl)
    if (!endpoint) {
      setError('Enter a valid server address.')
      return
    }

    rememberServerUrl(endpoint)
    setError('')
    setSubmitting(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: email.trim(),
          password,
          serverUrl: endpoint,
        }),
      })

      const data = await res.json()
      if (data.success && data.data) {
        onSuccess(data.data)
      } else {
        setError(
          data.message ||
            'Authentication failed. Check your credentials and try again.',
        )
      }
    } catch (err) {
      setError('Connection error. Unable to reach the authentication server.')
      console.error(err)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="rounded-2xl border border-border bg-card shadow-(--login-shadow) ring-0 [--card-spacing:--spacing(6)]">
      <CardHeader className="gap-3">
        <div className="flex items-center gap-3">
          <BrandMark className="size-10" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <CardTitle className="text-lg font-semibold tracking-tight">
              CraneMail Files
            </CardTitle>
            <CardDescription className="text-xs">
              Workspace file dispatch &amp; public link console
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {error && (
          <Alert
            variant="destructive"
            className="border-destructive/40 bg-destructive/10"
          >
            <AlertCircle />
            <AlertTitle>Authentication failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleLogin}>
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="email" className="text-xs">
                Email address
              </FieldLabel>
              <InputGroup className="h-10 bg-background">
                <InputGroupAddon>
                  <Mail />
                </InputGroupAddon>
                <InputGroupInput
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  placeholder="name@yourdomain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </InputGroup>
            </Field>

            <Field>
              <FieldLabel htmlFor="password" className="text-xs">
                Password
              </FieldLabel>
              <InputGroup className="h-10 bg-background">
                <InputGroupAddon>
                  <Lock />
                </InputGroupAddon>
                <InputGroupInput
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="Enter workspace password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff /> : <Eye />}
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            </Field>

            <Field>
              <FieldLabel htmlFor="server-url" className="text-xs">
                Server Endpoint
              </FieldLabel>
              <InputGroup className="h-10 bg-background">
                <InputGroupAddon>
                  <Globe />
                </InputGroupAddon>
                <InputGroupInput
                  id="server-url"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  required
                  placeholder="mail.example.com"
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  onBlur={(e) => {
                    const endpoint = normalizeServerUrl(e.currentTarget.value)
                    if (endpoint) rememberServerUrl(endpoint)
                  }}
                />
                <InputGroupAddon align="inline-end">
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      aria-label="Choose a server"
                      render={<InputGroupButton size="icon-xs" />}
                    >
                      <ChevronDown />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-auto">
                      <DropdownMenuGroup>
                        <DropdownMenuRadioGroup
                          value={serverUrl}
                          onValueChange={rememberServerUrl}
                        >
                          {SERVER_OPTIONS.map((url) => (
                            <DropdownMenuRadioItem key={url} value={url}>
                              {extractHostname(url)}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </InputGroupAddon>
              </InputGroup>
            </Field>

            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="h-10 w-full"
            >
              {submitting ? (
                <>
                  <Spinner data-icon="inline-start" />
                  <span>Signing in…</span>
                </>
              ) : (
                <>
                  <span>Sign in to Workspace</span>
                  <ArrowRight data-icon="inline-end" />
                </>
              )}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>

      <CardFooter className="gap-3 border-border/80 bg-muted/30 py-3.5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-primary">
          <ShieldCheck className="size-4" />
        </div>
        <div className="flex min-w-0 flex-col gap-0.5 text-left">
          <span className="text-xs font-medium text-foreground/90">
            Encrypted server-side credentials
          </span>
          <span className="text-[11px] leading-snug text-muted-foreground">
            Your sign-in session uses an HttpOnly cookie.
          </span>
        </div>
      </CardFooter>
    </Card>
  )
}
