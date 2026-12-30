import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon } from '../ui/Icon';
import { useViewportScrollLock } from '../ui/scrollLock';
import {
  classifyLoginIdentifier,
  normalizeOtpCode,
  validateEmailInput,
  validateOtpCodeInput,
  validateUsernameInput,
  type OAuthProvider,
} from './authHelpers';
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

type AuthStep = 'credentials' | 'otp';

export function AuthModal() {
  const {
    authModalOpen,
    closeAuthModal,
    isConfigured,
    signInWithIdentifier,
    signUpWithEmail,
    verifySignupOtp,
    resendSignupConfirmation,
    signInWithOAuth,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [step, setStep] = useState<AuthStep>('credentials');
  const [identifier, setIdentifier] = useState('');
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpEmail, setOtpEmail] = useState('');
  const [otpEmailEditable, setOtpEmailEditable] = useState(false);
  const [otpNickname, setOtpNickname] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const otpInputRef = useRef<HTMLInputElement>(null);

  useViewportScrollLock(authModalOpen);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [authModalOpen, closeAuthModal]);

  useEffect(() => {
    if (!authModalOpen) {
      setStep('credentials');
      setError(null);
      setInfo(null);
      setPassword('');
      setShowPassword(false);
      setOtpCode('');
      setOtpEmail('');
      setOtpEmailEditable(false);
      setOtpNickname('');
      setResendCooldown(0);
      setBusy(false);
    }
  }, [authModalOpen]);

  useEffect(() => {
    if (!authModalOpen || step !== 'otp' || resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [authModalOpen, step, resendCooldown]);

  useEffect(() => {
    if (authModalOpen && step === 'otp' && !otpEmailEditable) {
      otpInputRef.current?.focus();
    }
  }, [authModalOpen, step, otpEmailEditable]);

  // Immediately unmount when closed so zero fixed overlays or inputs can remain in DOM.
  if (!authModalOpen) {
    return null;
  }

  function enterOtpStep(params: {
    targetEmail: string;
    targetNickname?: string;
    editableEmail?: boolean;
    startCooldown?: boolean;
    notice?: string | null;
  }) {
    setOtpEmail(params.targetEmail);
    setOtpNickname(params.targetNickname ?? '');
    setOtpEmailEditable(Boolean(params.editableEmail));
    setOtpCode('');
    setStep('otp');
    setError(null);
    setInfo(params.notice ?? null);
    setResendCooldown(params.startCooldown ? 60 : 0);
  }

  async function handleCredentialsSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setInfo(null);

    if (mode === 'signin') {
      const parsed = classifyLoginIdentifier(identifier);
      if (parsed.kind === 'invalid') {
        setError(parsed.error);
        return;
      }
      if (!password) {
        setError('Введите пароль');
        return;
      }

      setBusy(true);
      try {
        const res = await signInWithIdentifier(identifier, password);
        if (res.error) {
          if (res.needsEmailConfirmation) {
            enterOtpStep({
              targetEmail: res.resolvedEmail ?? (parsed.kind === 'email' ? parsed.value : ''),
              editableEmail: !res.resolvedEmail && parsed.kind !== 'email',
              startCooldown: false,
              notice: 'Введите код из письма или отправьте его повторно.',
            });
            setError(res.error);
            return;
          }
          setError(res.error);
          return;
        }
        closeAuthModal();
      } finally {
        setBusy(false);
      }
      return;
    }

    const nickError = validateUsernameInput(nickname);
    if (nickError) {
      setError(nickError);
      return;
    }
    const emailError = validateEmailInput(email);
    if (emailError) {
      setError(emailError);
      return;
    }
    if (!password || password.length < 6) {
      setError('Пароль должен содержать минимум 6 символов');
      return;
    }

    setBusy(true);
    try {
      const cleanEmail = email.trim();
      const cleanNick = nickname.trim().normalize('NFC');
      const res = await signUpWithEmail(cleanEmail, password, cleanNick);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.needsEmailConfirmation) {
        enterOtpStep({
          targetEmail: cleanEmail,
          targetNickname: cleanNick,
          editableEmail: false,
          startCooldown: true,
          notice: `Код подтверждения отправлен на ${cleanEmail}.`,
        });
        return;
      }
      closeAuthModal();
    } finally {
      setBusy(false);
    }
  }

  async function handleOtpSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setInfo(null);

    const emailErr = validateEmailInput(otpEmail);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    const codeErr = validateOtpCodeInput(otpCode);
    if (codeErr) {
      setError(codeErr);
      return;
    }

    setBusy(true);
    try {
      const res = await verifySignupOtp(otpEmail, otpCode, otpNickname || undefined);
      if (res.error) {
        setError(res.error);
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
    const emailErr = validateEmailInput(otpEmail);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const res = await resendSignupConfirmation(otpEmail);
      if (res.error) {
        setError(res.error);
      } else {
        setResendCooldown(60);
        setInfo(`Новый код отправлен на ${otpEmail.trim()}.`);
      }
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    'min-h-[46px] w-full rounded-m3-md border border-outline-variant bg-surface-container-low px-3.5 text-base text-on-surface placeholder:text-on-surface-variant placeholder:opacity-65 transition-[border-color] duration-150 focus:border-primary focus:outline-none';

  return (
    <div
      className="m3-scrim-animate fixed inset-0 z-50 flex items-end justify-center bg-scrim-overlay p-3 sm:items-center sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeAuthModal();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="m3-dialog-animate flex max-h-[92dvh] w-full max-w-[432px] flex-col gap-5 overflow-y-auto rounded-m3-xl border border-outline-variant bg-surface-container-high p-5 text-on-surface sm:p-6"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="auth-modal-title"
              className="font-display text-lg font-semibold text-on-surface sm:text-xl"
            >
              {step === 'otp'
                ? 'Подтверждение почты'
                : mode === 'signin'
                  ? 'Вход в hartov.ru'
                  : 'Создание аккаунта'}
            </h2>
            <p className="mt-1 text-sm text-on-surface-variant">
              {step === 'otp'
                ? 'Введите цифровой код из письма, отправленного на вашу почту.'
                : 'Единый аккаунт для основного сайта, TrackAdvent и будущих проектов.'}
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
            className="rounded-m3-md border border-error bg-error-container px-3.5 py-3 text-sm text-on-error-container"
          >
            Supabase не настроен в окружении. Укажите VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY.
          </div>
        )}

        {step === 'otp' ? (
          <form
            noValidate
            onSubmit={(event) => void handleOtpSubmit(event)}
            className="flex flex-col gap-4"
          >
            {otpEmailEditable ? (
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface-variant">
                  Электронная почта
                </span>
                <input
                  type="email"
                  name="otp-email"
                  value={otpEmail}
                  onChange={(event) => setOtpEmail(event.target.value)}
                  autoComplete="email"
                  placeholder="name@example.com"
                  className={inputClass}
                />
              </label>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-m3-md bg-surface-container-low px-3.5 py-2.5 text-sm">
                <span className="truncate font-medium text-on-surface">{otpEmail}</span>
                <button
                  type="button"
                  onClick={() => setOtpEmailEditable(true)}
                  className="shrink-0 text-xs font-medium text-primary hover:underline"
                >
                  Изменить
                </button>
              </div>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-on-surface-variant">Код из письма</span>
              <input
                ref={otpInputRef}
                type="text"
                name="otp-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={12}
                value={otpCode}
                onChange={(event) => {
                  const cleaned = normalizeOtpCode(event.target.value).replace(/[^\d]/g, '');
                  setOtpCode(cleaned.slice(0, 10));
                }}
                placeholder="000000"
                className="min-h-[52px] w-full rounded-m3-md border border-outline-variant bg-surface-container-low px-4 text-center font-mono text-xl font-semibold tracking-[0.26em] text-on-surface placeholder:text-on-surface-variant placeholder:opacity-45 transition-[border-color] duration-150 focus:border-primary focus:outline-none"
              />
              <span className="text-xs text-on-surface-variant">
                Можно вставить код целиком (например, 123 456). Если в письме есть ссылка, переход по
                ней тоже активирует аккаунт.
              </span>
            </label>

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

            <button
              type="submit"
              disabled={busy || !isConfigured}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-m3-full bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition-[border-radius,opacity] duration-150 active:rounded-m3-md disabled:opacity-50"
            >
              <Icon name="verified" size={18} />
              <span>{busy ? 'Проверяем код...' : 'Подтвердить почту'}</span>
            </button>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={busy || !isConfigured || resendCooldown > 0}
                onClick={() => void handleResend()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-m3-full bg-secondary-container px-4 py-2.5 text-sm font-medium text-on-secondary-container transition-[border-radius,opacity] duration-150 active:rounded-m3-md disabled:opacity-50"
              >
                <Icon name="forward_to_inbox" size={18} />
                <span>
                  {resendCooldown > 0
                    ? `Повторно через ${resendCooldown} с`
                    : 'Отправить код ещё раз'}
                </span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setStep('credentials');
                  setError(null);
                  setInfo(null);
                }}
                className="inline-flex min-h-[44px] items-center justify-center rounded-m3-full border border-outline bg-transparent px-4 py-2.5 text-sm font-medium text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-highest active:rounded-m3-md"
              >
                Назад
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Mode switcher (pure CSS GPU pill) */}
            <div
              className="relative grid grid-cols-2 rounded-m3-full bg-surface-container p-1"
              role="tablist"
              aria-label="Режим авторизации"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/2)] rounded-m3-full bg-secondary-container transition-transform duration-150 ease-[cubic-bezier(0.2,0,0,1)]"
                style={{ transform: `translateX(${mode === 'signup' ? 100 : 0}%)` }}
              />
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
                    className={`relative z-10 min-h-[40px] rounded-m3-full px-3 text-sm font-medium transition-[color] duration-150 ${
                      active ? 'text-on-secondary-container' : 'text-on-surface-variant'
                    }`}
                  >
                    {tab.label}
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
              <span>{mode === 'signin' ? 'или с паролем' : 'или по почте'}</span>
              <span className="h-px flex-1 bg-outline-variant" />
            </div>

            {/* Credentials form (noValidate prevents stuck native browser tooltips) */}
            <form
              noValidate
              onSubmit={(event) => void handleCredentialsSubmit(event)}
              className="flex flex-col gap-3.5"
            >
              {mode === 'signin' ? (
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Почта или никнейм
                  </span>
                  <input
                    type="text"
                    name="identifier"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    autoComplete="username"
                    placeholder="name@example.com или никнейм"
                    className={inputClass}
                  />
                </label>
              ) : (
                <>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-on-surface-variant">Никнейм</span>
                    <input
                      type="text"
                      name="nickname"
                      autoCapitalize="none"
                      autoCorrect="off"
                      maxLength={24}
                      value={nickname}
                      onChange={(event) => setNickname(event.target.value)}
                      autoComplete="username"
                      placeholder="Например, music_lover"
                      className={inputClass}
                    />
                    <span className="text-xs text-on-surface-variant">
                      3–24 символа: латиница, кириллица, цифры и _
                    </span>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-on-surface-variant">
                      Электронная почта
                    </span>
                    <input
                      type="email"
                      name="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      autoComplete="email"
                      placeholder="name@example.com"
                      className={inputClass}
                    />
                  </label>
                </>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface-variant">Пароль</span>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    placeholder="Минимум 6 символов"
                    className={`${inputClass} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                    className="absolute right-1 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-m3-full text-on-surface-variant transition-[background-color,color] duration-150 hover:bg-surface-container-highest hover:text-on-surface"
                  >
                    <Icon name={showPassword ? 'visibility_off' : 'visibility'} size={20} />
                  </button>
                </div>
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
                      : 'Создать аккаунт и получить код'}
                </span>
              </button>

              {mode === 'signup' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    enterOtpStep({
                      targetEmail: email.trim(),
                      targetNickname: nickname.trim(),
                      editableEmail: !email.trim(),
                      startCooldown: false,
                      notice: null,
                    })
                  }
                  className="inline-flex min-h-[40px] w-full items-center justify-center rounded-m3-full text-xs font-medium text-primary transition-[background-color] duration-150 hover:bg-surface-container-highest"
                >
                  Уже есть код из письма? Ввести код подтверждения
                </button>
              )}
            </form>
          </>
        )}
      </div>
    </div>
  );
}
