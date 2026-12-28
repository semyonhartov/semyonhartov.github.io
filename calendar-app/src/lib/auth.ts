import type { SupabaseClient, User } from '@supabase/supabase-js'

export interface EmailVerificationState {
  email: string | null
  verified: boolean
  pendingNewEmail: string | null
  confirmationSentAt: string | null
  emailChangeSentAt: string | null
}

/**
 * Computes authoritative verification state from Supabase Auth's User record.
 * Never marks an address verified solely because `user.email` is populated.
 */
export function getEmailVerificationState(user: Pick<
  User,
  'email' | 'email_confirmed_at' | 'new_email' | 'confirmation_sent_at' | 'email_change_sent_at'
> | null | undefined): EmailVerificationState {
  if (!user) {
    return {
      email: null,
      verified: false,
      pendingNewEmail: null,
      confirmationSentAt: null,
      emailChangeSentAt: null,
    }
  }
  return {
    email: user.email ?? null,
    verified: Boolean(user.email_confirmed_at),
    pendingNewEmail: user.new_email && user.new_email !== user.email ? user.new_email : null,
    confirmationSentAt: user.confirmation_sent_at ?? null,
    emailChangeSentAt: user.email_change_sent_at ?? null,
  }
}

/** Canonical redirect destination matching production `https://hartov.ru/trackadvent/` and local `/trackadvent/`. */
export function getAuthRedirectUrl(loc?: Pick<Location, 'hostname' | 'origin' | 'pathname'>): string {
  const target = loc ?? (typeof window !== 'undefined' ? window.location : null)
  if (!target) return 'https://hartov.ru/trackadvent/'
  const host = target.hostname.toLowerCase()
  if (host === 'hartov.ru' || host === 'www.hartov.ru') {
    return 'https://hartov.ru/trackadvent/'
  }
  if (target.pathname.startsWith('/trackadvent')) {
    return `${target.origin}/trackadvent/`
  }
  return `${target.origin}/`
}

export interface AuthCallbackFeedback {
  kind: 'success' | 'info' | 'error'
  message: string
  openProfileSettings?: boolean
}

export function translateAuthCallbackError(errorCode: string | null, description: string | null): string {
  const code = (errorCode ?? '').toLowerCase()
  const desc = (description ?? '').toLowerCase()
  if (code === 'otp_expired' || desc.includes('expired')) {
    return 'Ссылка подтверждения email устарела или уже была использована. Запросите новое письмо в профиле.'
  }
  if (code === 'access_denied' || desc.includes('invalid') || desc.includes('not found') || desc.includes('already')) {
    return 'Ссылка подтверждения недействительна или уже использована.'
  }
  if (description) return `Ошибка подтверждения email: ${description}`
  return 'Не удалось подтвердить email по ссылке.'
}

/**
 * Inspects URL query/hash callback parameters produced by Supabase Auth email confirmation & email-change redirects,
 * handles `token_hash` verification when present, translates expired/invalid link errors, and cleans auth tokens
 * from the address bar while leaving `#/day/YYYY-MM-DD` hash routes untouched.
 */
export async function consumeAuthRedirectFeedback(
  client: SupabaseClient | null,
): Promise<AuthCallbackFeedback | null> {
  if (typeof window === 'undefined') return null
  const url = new URL(window.location.href)
  const search = url.searchParams
  const rawHash = url.hash.startsWith('#') ? url.hash.slice(1) : ''
  const isAppRouteHash = rawHash.startsWith('/')
  const hashParams = !isAppRouteHash && rawHash.includes('=') ? new URLSearchParams(rawHash) : null

  const errorCode = search.get('error_code') ?? hashParams?.get('error_code') ?? null
  const errorParam = search.get('error') ?? hashParams?.get('error') ?? null
  const errorDesc = search.get('error_description') ?? hashParams?.get('error_description') ?? null
  const tokenHash = search.get('token_hash')
  const authType = (search.get('type') ?? hashParams?.get('type') ?? '').toLowerCase()
  const authMessage = search.get('message') ?? hashParams?.get('message') ?? null
  const hasAccessToken = Boolean(hashParams?.get('access_token'))
  const hasCode = Boolean(search.get('code'))

  const shouldCleanUrl = Boolean(errorCode || errorParam || tokenHash || authMessage || hasAccessToken || hasCode)
  const cleanUrl = () => {
    if (!shouldCleanUrl) return
    const nextHash = isAppRouteHash ? url.hash : ''
    window.history.replaceState(null, '', `${url.pathname}${nextHash}`)
  }

  if (errorCode || errorParam) {
    cleanUrl()
    return {
      kind: 'error',
      message: translateAuthCallbackError(errorCode ?? errorParam, errorDesc),
      openProfileSettings: true,
    }
  }

  if (tokenHash && client && (authType === 'signup' || authType === 'email' || authType === 'email_change')) {
    const { error } = await client.auth.verifyOtp({
      token_hash: tokenHash,
      type: authType,
    })
    cleanUrl()
    if (error) {
      return {
        kind: 'error',
        message: translateAuthCallbackError(error.code ?? null, error.message),
        openProfileSettings: true,
      }
    }
    return {
      kind: 'success',
      message: authType === 'email_change' ? 'Адрес электронной почты подтверждён и обновлён' : 'Email успешно подтверждён',
    }
  }

  if (authMessage) {
    cleanUrl()
    const lower = authMessage.toLowerCase()
    if (lower.includes('proceed to confirm') || lower.includes('other email')) {
      return {
        kind: 'info',
        message: 'Первая ссылка подтверждена. Перейдите по ссылке во втором почтовом ящике для завершения смены email.',
        openProfileSettings: true,
      }
    }
    return { kind: 'info', message: authMessage }
  }

  if (hasAccessToken || hasCode) {
    if (authType === 'email_change') {
      return { kind: 'success', message: 'Адрес электронной почты подтверждён и обновлён' }
    }
    if (authType === 'signup' || authType === 'email') {
      return { kind: 'success', message: 'Email успешно подтверждён' }
    }
  }

  return null
}

export function formatAuthErrorRu(raw: string): string {
  const lower = raw.toLowerCase()
  if (lower.includes('invalid login credentials')) return 'Неверный email или пароль'
  if (lower.includes('email not confirmed')) {
    return 'Email ещё не подтверждён. Проверьте почту или запросите повторную отправку письма.'
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'Пользователь с таким email уже зарегистрирован'
  }
  if (lower.includes('rate limit') || lower.includes('security purposes') || lower.includes('too many')) {
    return 'Слишком много запросов. Подождите минуту и попробуйте снова.'
  }
  if (lower.includes('same email')) return 'Новый email совпадает с текущим'
  return raw
}
