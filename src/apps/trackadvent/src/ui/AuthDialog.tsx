import { useState, type FormEvent } from 'react'
import { formatAuthErrorRu, getAuthRedirectUrl } from '../lib/auth'
import { configured, supabase } from '../lib/supabase'
import { Expandable } from './Expandable'
import { Modal } from './Modal'

interface Props { onClose: () => void; onDone: (message?: string) => void }

export function AuthDialog({ onClose, onDone }: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [pendingEmail, setPendingEmail] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(kind: 'in' | 'up', e?: FormEvent) {
    e?.preventDefault()
    if (!supabase) return
    const cleanEmail = email.trim()
    if (!cleanEmail || !password) return
    setBusy(true); setError(''); setInfo('')
    try {
      if (kind === 'in') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: cleanEmail, password })
        if (err) {
          setError(formatAuthErrorRu(err.message))
          if (err.message.toLowerCase().includes('email not confirmed')) {
            setPendingEmail(cleanEmail)
          }
          return
        }
        onDone()
        return
      }

      const { data, error: err } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { emailRedirectTo: getAuthRedirectUrl() },
      })
      if (err) {
        setError(formatAuthErrorRu(err.message))
        return
      }
      const confirmed = Boolean(data.user?.email_confirmed_at)
      if (!confirmed) {
        setPendingEmail(cleanEmail)
        setInfo(
          data.session
            ? 'Аккаунт создан. Проверьте почту и перейдите по ссылке для подтверждения email.'
            : 'Письмо с подтверждением отправлено. Перейдите по ссылке в письме, чтобы завершить регистрацию.',
        )
        return
      }
      onDone('Аккаунт создан и подтверждён')
    } finally {
      setBusy(false)
    }
  }

  async function resendConfirmation() {
    if (!supabase || !pendingEmail) return
    setBusy(true); setError(''); setInfo('')
    try {
      const { error: err } = await supabase.auth.resend({
        type: 'signup',
        email: pendingEmail,
        options: { emailRedirectTo: getAuthRedirectUrl() },
      })
      if (err) {
        setError(formatAuthErrorRu(err.message))
        return
      }
      setInfo(`Новое письмо для подтверждения отправлено на ${pendingEmail}.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal label="Вход" onClose={onClose} size="narrow">
      <p className="eyebrow">TrackAdvent</p>
      <h2 className="modal-title">{pendingEmail ? 'Подтвердите email' : 'Вход в аккаунт'}</h2>
      {pendingEmail ? (
        <div className="stack">
          <p className="muted small">
            Мы отправили письмо со ссылкой подтверждения на <strong>{pendingEmail}</strong>.
            Адрес не считается подтверждённым до перехода по ссылке.
          </p>
          <Expandable open={Boolean(info)}>
            {info ? <p className="status-banner is-info" role="status">{info}</p> : null}
          </Expandable>
          <Expandable open={Boolean(error)}>
            {error ? <p className="alert" role="alert">{error}</p> : null}
          </Expandable>
          <div className="btn-row">
            <button type="button" className="btn primary" disabled={busy} onClick={() => void resendConfirmation()}>
              {busy ? 'Отправляем…' : 'Отправить письмо повторно'}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => { setPendingEmail(null); setInfo(''); setError('') }}>
              Назад ко входу
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="muted small">Чтобы добавлять треки, ставить лайки и управлять профилем. Новые адреса требуют подтверждения по email.</p>
          <form className="stack" onSubmit={(e) => void submit('in', e)}>
            <label className="field"><span>Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
            <label className="field"><span>Пароль</span>
              <input type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></label>
            <Expandable open={Boolean(error)}>
              {error ? <p className="alert" role="alert">{error}</p> : null}
            </Expandable>
            <div className="btn-row">
              <button type="submit" className="btn primary" disabled={!configured || busy}>Войти</button>
              <button type="button" className="btn" disabled={!configured || busy} onClick={() => void submit('up')}>Создать аккаунт</button>
            </div>
          </form>
        </>
      )}
    </Modal>
  )
}
