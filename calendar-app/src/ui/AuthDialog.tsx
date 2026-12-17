import { useState, type FormEvent } from 'react'
import { configured, supabase } from '../lib/supabase'
import { Expandable } from './Expandable'
import { Modal } from './Modal'

interface Props { onClose: () => void; onDone: (message?: string) => void }

export function AuthDialog({ onClose, onDone }: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(kind: 'in' | 'up', e?: FormEvent) {
    e?.preventDefault()
    if (!supabase) return
    setBusy(true); setError('')
    const { error: err } = kind === 'in'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (err) { setError(err.message); return }
    onDone(kind === 'up' ? 'Аккаунт создан. Email не подтверждён.' : undefined)
  }

  return (
    <Modal label="Вход" onClose={onClose} size="narrow">
      <p className="eyebrow">TrackAdvent</p>
      <h2 className="modal-title">Вход в аккаунт</h2>
      <p className="muted">Чтобы добавлять треки и ставить лайки. Email не подтверждается.</p>
      <form className="stack" onSubmit={(e) => submit('in', e)}>
        <label className="field"><span>Email</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
        <label className="field"><span>Пароль</span>
          <input type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></label>
        <Expandable open={Boolean(error)}>
          {error ? <p className="alert" role="alert">{error}</p> : null}
        </Expandable>
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={!configured || busy}>Войти</button>
          <button type="button" className="btn" disabled={!configured || busy} onClick={() => submit('up')}>Создать аккаунт</button>
        </div>
      </form>
    </Modal>
  )
}
