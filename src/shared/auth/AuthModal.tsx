import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { M3_SPRING_SNAPPY } from '../theme/motion';
import { Icon } from '../ui/Icon';
import type { OAuthProvider } from './authHelpers';
import { useAuth } from './AuthProvider';

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.14-4.06 1.14-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.99-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

function GitHubMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.11.79-.25.79-.55v-2.14c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.39-5.26 5.67.42.36.78 1.06.78 2.13v3.16c0 .31.21.67.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

export function AuthModal() {
  const {
    authModalOpen,
    closeAuthModal,
    isConfigured,
    signInWithEmail,
    signUpWithEmail,
    resendSignupConfirmation,
    signInWithOAuth,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!authModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [authModalOpen, closeAuthModal]);

  useEffect(() => {
    if (!authModalOpen) {
      setError(null);
      setInfo(null);
      setPendingEmail(null);
      setPassword('');
      setBusy(false);
    }
  }, [authModalOpen]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === 'signin') {
        const res = await signInWithEmail(cleanEmail, password);
        if (res.error) {
          setError(res.error);
          if (res.needsEmailConfirmation) {
            setPendingEmail(cleanEmail);
          }
          return;
        }
        closeAuthModal();
        return;
      }

      const res = await signUpWithEmail(cleanEmail, password);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.needsEmailConfirmation) {
        setPendingEmail(cleanEmail);
        setInfo('Письмо со ссылкой подтверждения отправлено. Перейдите по ссылке в письме.');
        return;
      }
      closeAuthModal();
    } finally {
      setBusy(false);
    }
  }

  async function handleOAuth(provider: OAuthProvider) {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const res = await signInWithOAuth(provider);
      if (res.error) {
        setError(res.error);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (!pendingEmail) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const res = await resendSignupConfirmation(pendingEmail);
      if (res.error) {
        setError(res.error);
      } else {
        setInfo(`Повторное письмо отправлено на ${pendingEmail}.`);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AnimatePresence>
      {authModalOpen && (
        <motion.div
          key="auth-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-scrim-overlay p-3 backdrop-blur-[2px] sm:items-center sm:p-6"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeAuthModal();
          }}
        >
          <motion.div
            key="auth-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={M3_SPRING_SNAPPY}
            className="flex max-h-[92dvh] w-full max-w-[420px] flex-col gap-5 overflow-y-auto rounded-m3-xl border border-outline-variant bg-surface-container-high p-5 text-on-surface sm:p-6"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="auth-modal-title"
                  className="font-display text-lg font-semibold text-on-surface sm:text-xl"
                >
                  {pendingEmail
                    ? 'Подтвердите email'
                    : mode === 'signin'
                      ? 'Вход в hartov.ru'
                      : 'Создание аккаунта'}
                </h2>
                <p className="mt-1 text-sm text-on-surface-variant">
                  Единый аккаунт для основного сайта, TrackAdvent и будущих проектов.
                </p>
              </div>
              <button
                type="button"
                onClick={closeAuthModal}
                aria-label="Закрыть окно входа"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-m3-full text-on-surface-variant transition-[background-color,color,border-radius] duration-150 hover:bg-surface-container-highest hover:text-on-surface active:rounded-m3-md"
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            {!isConfigured && (
              <div
                role="alert"
                className="rounded-m3-md border border-error/40 bg-error-container px-3.5 py-3 text-sm text-on-error-container"
              >
                Supabase не настроен в окружении. Укажите VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY.
              </div>
            )}

            {pendingEmail ? (
              <div className="flex flex-col gap-4">
                <p className="text-sm text-on-surface-variant">
                  Ссылка подтверждения отправлена на{' '}
                  <strong className="font-medium text-on-surface">{pendingEmail}</strong>. После
                  перехода по ссылке аккаунт активируется на всём домене hartov.ru.
                </p>

                {info && (
                  <div
                    role="status"
                    className="rounded-m3-md bg-secondary-container px-3.5 py-2.5 text-sm text-on-secondary-container"
                  >
                    {info}
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-m3-md bg-error-container px-3.5 py-2.5 text-sm text-on-error-container"
                  >
                    {error}
                  </div>
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    disabled={busy || !isConfigured}
                    onClick={() => void handleResend()}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-m3-full bg-primary px-4 py-2.5 text-sm font-medium text-on-primary transition-[border-radius,opacity] duration-150 active:rounded-m3-md disabled:opacity-50"
                  >
                    <Icon name="forward_to_inbox" size={18} />
                    <span>{busy ? 'Отправляем...' : 'Отправить повторно'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setPendingEmail(null);
                      setError(null);
                      setInfo(null);
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-m3-full border border-outline bg-transparent px-4 py-2.5 text-sm font-medium text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-highest active:rounded-m3-md"
                  >
                    Назад
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Mode switcher */}
                <div
                  className="grid grid-cols-2 rounded-m3-full bg-surface-container p-1"
                  role="tablist"
                  aria-label="Режим авторизации"
                >
                  {(
                    [
                      { id: 'signin', label: 'Вход' },
                      { id: 'signup', label: 'Регистрация' },
                    ] as const
                  ).map((tab) => {
                    const active = mode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setMode(tab.id);
                          setError(null);
                          setInfo(null);
                        }}
                        className={`relative min-h-[40px] rounded-m3-full px-3 text-sm font-medium transition-[color] duration-150 ${
                          active ? 'text-on-secondary-container' : 'text-on-surface-variant'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="auth-mode-pill"
                            transition={M3_SPRING_SNAPPY}
                            className="absolute inset-0 rounded-m3-full bg-secondary-container"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* OAuth providers */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={busy || !isConfigured}
                    onClick={() => void handleOAuth('google')}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-m3-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-sm font-medium text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-highest active:rounded-m3-sm disabled:opacity-50"
                  >
                    <GoogleMark />
                    <span>Google</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy || !isConfigured}
                    onClick={() => void handleOAuth('github')}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-m3-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-sm font-medium text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-highest active:rounded-m3-sm disabled:opacity-50"
                  >
                    <GitHubMark />
                    <span>GitHub</span>
                  </button>
                </div>

                <div className="flex items-center gap-3 text-xs text-on-surface-variant">
                  <span className="h-px flex-1 bg-outline-variant" />
                  <span>или по email</span>
                  <span className="h-px flex-1 bg-outline-variant" />
                </div>

                {/* Email + password form */}
                <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-3.5">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-on-surface-variant">Электронная почта</span>
                    <input
                      type="email"
                      name="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                      autoComplete="email"
                      placeholder="name@example.com"
                      className="min-h-[46px] w-full rounded-m3-md border border-outline-variant bg-surface-container-low px-3.5 text-base text-on-surface placeholder:text-on-surface-variant/60 transition-[border-color] duration-150 focus:border-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-on-surface-variant">Пароль</span>
                    <input
                      type="password"
                      name="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                      minLength={6}
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      placeholder="Минимум 6 символов"
                      className="min-h-[46px] w-full rounded-m3-md border border-outline-variant bg-surface-container-low px-3.5 text-base text-on-surface placeholder:text-on-surface-variant/60 transition-[border-color] duration-150 focus:border-primary focus:outline-none"
                    />
                  </label>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-m3-md bg-error-container px-3.5 py-2.5 text-sm text-on-error-container"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy || !isConfigured}
                    className="mt-1 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-m3-full bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition-[border-radius,opacity] duration-150 active:rounded-m3-md disabled:opacity-50"
                  >
                    <Icon name={mode === 'signin' ? 'login' : 'person_add'} size={18} />
                    <span>
                      {busy
                        ? 'Подождите...'
                        : mode === 'signin'
                          ? 'Войти в аккаунт'
                          : 'Создать аккаунт'}
                    </span>
                  </button>
                </form>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
