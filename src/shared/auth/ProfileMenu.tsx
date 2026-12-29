import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import { M3_SPRING_SNAPPY } from '../theme/motion';
import { useTheme, type ThemePreference } from '../theme/ThemeProvider';
import { Icon } from '../ui/Icon';
import { useAuth } from './AuthProvider';

const THEME_ITEMS: ReadonlyArray<{ value: ThemePreference; label: string; icon: string }> = [
  { value: 'system', label: 'Авто', icon: 'contrast' },
  { value: 'light', label: 'Светлая', icon: 'light_mode' },
  { value: 'dark', label: 'Тёмная', icon: 'dark_mode' },
];

const THEME_LABELS_FULL: Record<ThemePreference, string> = {
  system: 'Системная тема',
  light: 'Светлая тема',
  dark: 'Тёмная тема',
};

const THEME_ICONS: Record<ThemePreference, string> = {
  system: 'contrast',
  light: 'light_mode',
  dark: 'dark_mode',
};

function UserAvatar({
  src,
  name,
  sizeClass,
}: {
  src: string | null;
  name: string;
  sizeClass: string;
}) {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [src]);

  const initial = (name.trim()[0] ?? 'U').toUpperCase();

  if (src && !broken) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setBroken(true)}
        className={`${sizeClass} shrink-0 rounded-m3-full object-cover bg-surface-container-highest`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-m3-full bg-primary-container font-display text-xs font-semibold text-on-primary-container`}
    >
      {initial}
    </span>
  );
}

export function ProfileMenu() {
  const { pathname } = useLocation();
  const { preference, cyclePreference } = useTheme();
  const {
    userProfile,
    authLoading,
    isAdmin,
    openAuthModal,
    signOut,
    updateNickname,
    updatePreferences,
  } = useAuth();

  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [nicknameDraft, setNicknameDraft] = useState('');
  const [avatarDraft, setAvatarDraft] = useState('');
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);

  // Close popover on navigation
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Sync edit form values with active profile
  useEffect(() => {
    setNicknameDraft(userProfile?.nickname ?? userProfile?.username ?? '');
    setAvatarDraft(userProfile?.avatarUrl ?? '');
  }, [userProfile?.nickname, userProfile?.username, userProfile?.avatarUrl]);

  // Close on Escape or outside pointer click
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    const handleWindowBlur = () => {
      if (document.activeElement?.tagName === 'IFRAME') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [open]);

  if (authLoading) {
    return (
      <div className="flex items-center gap-2">
        <div
          aria-hidden="true"
          className="h-11 w-11 animate-pulse rounded-m3-full bg-surface-container-high"
        />
        <div
          aria-hidden="true"
          className="h-11 w-24 animate-pulse rounded-m3-full bg-surface-container-high"
        />
      </div>
    );
  }

  // Guest view: quick theme toggle + expressive Sign In pill
  if (!userProfile) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={cyclePreference}
          title={`${THEME_LABELS_FULL[preference]} — нажать для смены`}
          aria-label={`${THEME_LABELS_FULL[preference]}. Переключить тему`}
          className="inline-flex h-11 w-11 items-center justify-center rounded-m3-full border border-outline-variant bg-surface-container-high text-on-surface-variant transition-[background-color,color,border-radius] duration-150 hover:bg-surface-container-highest hover:text-on-surface active:rounded-m3-md"
        >
          <Icon name={THEME_ICONS[preference]} size={20} />
        </button>

        <button
          type="button"
          onClick={openAuthModal}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-[border-radius,opacity] duration-150 hover:opacity-95 active:rounded-m3-md"
        >
          <Icon name="login" size={18} />
          <span>Войти</span>
        </button>
      </div>
    );
  }

  const displayName =
    userProfile.username ?? userProfile.email?.split('@')[0] ?? 'Пользователь';

  const accountNotifications: Array<{ id: string; text: string; icon: string }> = [];
  if (userProfile.email && !userProfile.emailVerified) {
    accountNotifications.push({
      id: 'verify-email',
      text: 'Подтвердите адрес электронной почты по ссылке из письма.',
      icon: 'mark_email_unread',
    });
  }
  if (!userProfile.nickname) {
    accountNotifications.push({
      id: 'set-nickname',
      text: 'Задайте никнейм в настройках аккаунта для отображения на сайте.',
      icon: 'badge',
    });
  }

  async function handleSaveSettings(event: FormEvent) {
    event.preventDefault();
    setSaveBusy(true);
    setSaveError(null);
    setSaveSuccess(null);
    try {
      const trimmedNick = nicknameDraft.trim();
      const currentNick = userProfile?.nickname ?? '';
      if (trimmedNick && trimmedNick !== currentNick) {
        const nickRes = await updateNickname(trimmedNick);
        if (nickRes.error) {
          setSaveError(nickRes.error);
          return;
        }
      }

      const trimmedAvatar = avatarDraft.trim();
      const currentAvatar = userProfile?.avatarUrl ?? '';
      if (trimmedAvatar !== currentAvatar) {
        const prefRes = await updatePreferences({
          avatarUrl: trimmedAvatar || null,
        });
        if (prefRes.error) {
          setSaveError(prefRes.error);
          return;
        }
      }

      setSaveSuccess('Настройки сохранены');
    } finally {
      setSaveBusy(false);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Меню профиля: ${displayName}`}
        className="inline-flex min-h-[44px] max-w-[200px] items-center gap-2 rounded-m3-full border border-outline-variant bg-surface-container-high py-1.5 pl-1.5 pr-3 text-left text-sm font-medium text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-highest active:rounded-m3-md"
      >
        <UserAvatar src={userProfile.avatarUrl} name={displayName} sizeClass="h-8 w-8" />
        <span className="hidden max-w-[108px] truncate sm:inline">{displayName}</span>
        <Icon
          name="expand_more"
          size={18}
          className={`text-on-surface-variant transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="profile-menu-mobile-scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 bg-scrim-overlay backdrop-blur-[2px] sm:hidden"
            />
            <motion.div
              key="profile-menu-panel"
              role="dialog"
              aria-label="Меню аккаунта"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={M3_SPRING_SNAPPY}
              className="fixed left-3 right-3 top-[64px] z-50 flex max-h-[calc(100dvh-76px)] flex-col gap-3 overflow-y-auto rounded-m3-xl border border-outline-variant bg-surface-container-high p-4 text-on-surface sm:absolute sm:left-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-[340px]"
            >
            {/* User header */}
            <div className="flex items-center gap-3 rounded-m3-lg bg-surface-container-low p-3">
              <UserAvatar src={userProfile.avatarUrl} name={displayName} sizeClass="h-11 w-11" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate font-display text-sm font-semibold text-on-surface">
                    {displayName}
                  </span>
                  {isAdmin && (
                    <span className="shrink-0 rounded-m3-xs bg-tertiary-container px-2 py-0.5 text-[11px] font-medium text-on-tertiary-container">
                      Админ
                    </span>
                  )}
                </div>
                {userProfile.email && (
                  <p className="truncate text-xs text-on-surface-variant">{userProfile.email}</p>
                )}
              </div>
            </div>

            {/* Theme switcher */}
            <div className="flex flex-col gap-2 rounded-m3-lg bg-surface-container-low p-3">
              <div className="flex items-center justify-between text-xs font-medium text-on-surface-variant">
                <span>Тема оформления</span>
                <span>{THEME_LABELS_FULL[preference]}</span>
              </div>
              <div
                className="grid grid-cols-3 rounded-m3-full bg-surface-container p-1"
                role="radiogroup"
                aria-label="Переключатель темы оформления"
              >
                {THEME_ITEMS.map((item) => {
                  const active = preference === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => void updatePreferences({ themePreference: item.value })}
                      className={`relative inline-flex min-h-[38px] items-center justify-center gap-1 rounded-m3-full px-2 text-xs font-medium transition-[color] duration-150 ${
                        active ? 'text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="profile-theme-pill"
                          transition={M3_SPRING_SNAPPY}
                          className="absolute inset-0 rounded-m3-full bg-primary"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1">
                        <Icon name={item.icon} filled={active} size={15} />
                        <span>{item.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Notifications toggle & panel */}
            <div className="flex flex-col gap-2 rounded-m3-lg bg-surface-container-low p-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((prev) => !prev)}
                  aria-expanded={notificationsOpen}
                  className="inline-flex min-h-[40px] flex-1 items-center gap-2 text-left text-sm font-medium text-on-surface"
                >
                  <Icon
                    name={accountNotifications.length > 0 ? 'notifications_active' : 'notifications'}
                    size={19}
                    className="text-on-surface-variant"
                  />
                  <span>Уведомления</span>
                  {accountNotifications.length > 0 && (
                    <span className="rounded-m3-full bg-primary-container px-2 py-0.5 text-xs font-medium text-on-primary-container">
                      {accountNotifications.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={userProfile.notificationsEnabled}
                  aria-label="Включить уведомления"
                  onClick={() =>
                    void updatePreferences({
                      notificationsEnabled: !userProfile.notificationsEnabled,
                    })
                  }
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-m3-full border transition-[background-color,border-color] duration-150 ${
                    userProfile.notificationsEnabled
                      ? 'border-primary bg-primary'
                      : 'border-outline bg-surface-container-highest'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-m3-full transition-transform duration-150 ${
                      userProfile.notificationsEnabled
                        ? 'translate-x-[22px] bg-on-primary'
                        : 'translate-x-[3px] bg-outline'
                    }`}
                  />
                </button>
              </div>

              {notificationsOpen && (
                <div className="flex flex-col gap-2 border-t border-outline-subtle pt-2.5">
                  {accountNotifications.length > 0 ? (
                    accountNotifications.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start gap-2 rounded-m3-sm bg-surface-container px-2.5 py-2 text-xs text-on-surface-variant"
                      >
                        <Icon name={item.icon} size={16} className="mt-0.5 text-primary" />
                        <span>{item.text}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-on-surface-variant">Новых уведомлений нет.</p>
                  )}
                </div>
              )}
            </div>

            {/* Account settings accordion */}
            <div className="flex flex-col gap-2 rounded-m3-lg bg-surface-container-low p-3">
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen((prev) => !prev);
                  setSaveError(null);
                  setSaveSuccess(null);
                }}
                aria-expanded={settingsOpen}
                className="flex min-h-[40px] w-full items-center justify-between gap-2 text-left text-sm font-medium text-on-surface"
              >
                <span className="inline-flex items-center gap-2">
                  <Icon name="manage_accounts" size={19} className="text-on-surface-variant" />
                  <span>Настройки аккаунта</span>
                </span>
                <Icon
                  name="expand_more"
                  size={18}
                  className={`text-on-surface-variant transition-transform duration-150 ${settingsOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {settingsOpen && (
                <form
                  onSubmit={(event) => void handleSaveSettings(event)}
                  className="flex flex-col gap-2.5 border-t border-outline-subtle pt-3"
                >
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-on-surface-variant">Никнейм</span>
                    <input
                      type="text"
                      value={nicknameDraft}
                      onChange={(event) => setNicknameDraft(event.target.value)}
                      placeholder="3–24 символа"
                      className="min-h-[44px] w-full rounded-m3-sm border border-outline-variant bg-surface-container px-3 text-base text-on-surface focus:border-primary focus:outline-none sm:text-sm"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-on-surface-variant">Ссылка на аватар</span>
                    <input
                      type="url"
                      value={avatarDraft}
                      onChange={(event) => setAvatarDraft(event.target.value)}
                      placeholder="https://..."
                      className="min-h-[44px] w-full rounded-m3-sm border border-outline-variant bg-surface-container px-3 text-base text-on-surface focus:border-primary focus:outline-none sm:text-sm"
                    />
                  </label>

                  {saveError && (
                    <p role="alert" className="text-xs text-error">
                      {saveError}
                    </p>
                  )}
                  {saveSuccess && (
                    <p role="status" className="text-xs text-primary">
                      {saveSuccess}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={saveBusy}
                    className="inline-flex min-h-[42px] items-center justify-center rounded-m3-full bg-secondary-container px-4 py-2 text-xs font-medium text-on-secondary-container transition-[border-radius,opacity] duration-150 active:rounded-m3-md disabled:opacity-50"
                  >
                    {saveBusy ? 'Сохраняем...' : 'Сохранить изменения'}
                  </button>
                </form>
              )}
            </div>

            {/* Admin shortcuts */}
            {isAdmin && (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/admin"
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-m3-md bg-surface-container-low px-3 text-xs font-medium text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-highest active:rounded-m3-sm"
                >
                  <Icon name="admin_panel_settings" size={16} />
                  <span>Админка</span>
                </Link>
                <Link
                  to="/_template"
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-m3-md bg-surface-container-low px-3 text-xs font-medium text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-highest active:rounded-m3-sm"
                >
                  <Icon name="widgets" size={16} />
                  <span>Шаблон</span>
                </Link>
              </div>
            )}

            {/* Sign out */}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                void signOut();
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-m3-full border border-outline-variant bg-surface-container-low px-4 py-2 text-sm font-medium text-error transition-[background-color,border-radius] duration-150 hover:bg-error-container hover:text-on-error-container active:rounded-m3-md"
            >
              <Icon name="logout" size={18} />
              <span>Выйти из аккаунта</span>
            </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
