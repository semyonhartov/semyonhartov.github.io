import type { User } from '@supabase/supabase-js';
import type { ThemePreference } from '../theme/seasonal';

export type UserRole = 'user' | 'admin';
export type OAuthProvider = 'google' | 'github';

export interface UserProfile {
  id: string;
  email: string | null;
  emailVerified: boolean;
  pendingNewEmail: string | null;
  username: string | null;
  nickname: string | null;
  avatarUrl: string | null;
  role: UserRole;
  themePreference: ThemePreference | null;
  notificationsEnabled: boolean;
}

export const RESERVED_NICKNAMES: ReadonlySet<string> = new Set([
  'admin',
  'administrator',
  'root',
  'system',
  'sysadmin',
  'support',
  'help',
  'moderator',
  'mod',
  'moderation',
  'security',
  'official',
  'trackadvent',
  'track_advent',
  'hartov',
  'semyonhartov',
  'semyon_hartov',
  'supabase',
  'auth',
  'api',
  'bot',
  'null',
  'undefined',
  'none',
  'anon',
  'anonymous',
  'deleted',
  'user',
  'profile',
  'account',
  'settings',
  'mail',
  'email',
  'info',
  'contact',
  'privacy',
  'terms',
  'админ',
  'администратор',
  'модератор',
  'поддержка',
  'система',
  'официальный',
  'удаленный',
  'удалённый',
  'профиль',
  'аккаунт',
]);

const CONTROL_RE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202F\uFEFF]/;
const MARKUP_RE = /[<>&"'`\\/]/;
const URL_HINT_RE =
  /(?:https?:\/\/|www\.|t\.me\/|mailto:|\.(?:ru|com|net|org|io|me|gg|app|dev|site|xyz)\b)/i;
const URL_PREFIX_RE = /^(?:https?|www|ftp|mailto)(?:_|$)/i;
const EMAIL_BASIC_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asThemePreference(value: unknown): ThemePreference | null {
  if (value === 'system' || value === 'light' || value === 'dark') {
    return value;
  }
  return null;
}

/**
 * Normalizes Supabase Auth user + public.profiles row with dual compatibility:
 * works both with the live TrackAdvent profiles columns (`nickname`, `is_admin`)
 * and with extended site columns (`username`, `avatar_url`, `role`, `theme_preference`, `notifications_enabled`).
 */
export function normalizeUserProfile(
  user: Pick<User, 'id' | 'email' | 'email_confirmed_at' | 'new_email' | 'user_metadata'>,
  row: Record<string, unknown> | null,
  rpcIsAdmin = false,
): UserProfile {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;

  const rowNickname = asNonEmptyString(row?.nickname);
  const rowUsername = asNonEmptyString(row?.username);
  const metaDisplay =
    asNonEmptyString(meta.nickname) ??
    asNonEmptyString(meta.username) ??
    asNonEmptyString(meta.display_name) ??
    asNonEmptyString(meta.preferred_username) ??
    asNonEmptyString(meta.user_name) ??
    asNonEmptyString(meta.full_name) ??
    asNonEmptyString(meta.name);

  const username = rowUsername ?? rowNickname ?? metaDisplay;
  const nickname = rowNickname ?? rowUsername;

  const avatarUrl =
    asNonEmptyString(row?.avatar_url) ??
    asNonEmptyString(meta.avatar_url) ??
    asNonEmptyString(meta.picture);

  const role: UserRole =
    row?.role === 'admin' || row?.is_admin === true || rpcIsAdmin === true ? 'admin' : 'user';

  const themePreference =
    asThemePreference(row?.theme_preference) ?? asThemePreference(meta.theme_preference);

  const notificationsEnabled =
    typeof row?.notifications_enabled === 'boolean'
      ? row.notifications_enabled
      : typeof meta.notifications_enabled === 'boolean'
        ? meta.notifications_enabled
        : true;

  const email = user.email ?? null;
  const pendingNewEmail =
    user.new_email && user.new_email !== email ? user.new_email : null;

  return {
    id: user.id,
    email,
    emailVerified: Boolean(user.email_confirmed_at),
    pendingNewEmail,
    username,
    nickname,
    avatarUrl,
    role,
    themePreference,
    notificationsEnabled,
  };
}

export function validateUsernameInput(raw: string): string | null {
  const value = raw.trim().normalize('NFC');
  if (!value) return 'Введите никнейм';
  if (CONTROL_RE.test(value)) {
    return 'Никнейм не должен содержать невидимых или управляющих символов';
  }
  if (/\s/.test(value)) {
    return 'Никнейм не должен содержать пробелов';
  }
  if (MARKUP_RE.test(value)) {
    return 'Никнейм не должен содержать HTML-символы или спецсимволы разметки';
  }
  if (URL_HINT_RE.test(value)) {
    return 'Никнейм не может содержать ссылки или адреса сайтов';
  }
  if (value.length < 3 || value.length > 24) {
    return 'Никнейм должен содержать от 3 до 24 символов';
  }
  if (!/^[A-Za-zА-Яа-яЁё0-9_]+$/.test(value)) {
    return 'Допустимы латиница, кириллица, цифры и символ _';
  }
  if (!/^[A-Za-zА-Яа-яЁё0-9]+(_[A-Za-zА-Яа-яЁё0-9]+)*$/.test(value)) {
    return 'Символ _ нельзя ставить в начале, конце или дважды подряд';
  }
  if (URL_PREFIX_RE.test(value)) {
    return 'Никнейм не может начинаться как ссылка (http, https, www, mailto)';
  }
  const lower = value.toLowerCase();
  const folded = lower.replace(/ё/g, 'е');
  if (RESERVED_NICKNAMES.has(lower) || RESERVED_NICKNAMES.has(folded)) {
    return 'Этот никнейм зарезервирован';
  }
  return null;
}

export function validateEmailInput(raw: string): string | null {
  const value = raw.trim();
  if (!value) return 'Введите электронную почту';
  if (!EMAIL_BASIC_RE.test(value)) {
    return 'Укажите корректный адрес электронной почты';
  }
  return null;
}

export type LoginIdentifierResult =
  | { kind: 'email'; value: string }
  | { kind: 'nickname'; value: string }
  | { kind: 'invalid'; error: string };

export function classifyLoginIdentifier(raw: string): LoginIdentifierResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { kind: 'invalid', error: 'Введите почту или никнейм' };
  }
  if (trimmed.includes('@')) {
    const emailErr = validateEmailInput(trimmed);
    if (emailErr) return { kind: 'invalid', error: emailErr };
    return { kind: 'email', value: trimmed };
  }
  const nfc = trimmed.normalize('NFC');
  if (nfc.length < 3 || nfc.length > 24 || !/^[A-Za-zА-Яа-яЁё0-9_]+$/.test(nfc)) {
    return { kind: 'invalid', error: 'Укажите корректную почту или никнейм (3–24 символа)' };
  }
  return { kind: 'nickname', value: nfc };
}

export function normalizeOtpCode(raw: string): string {
  return raw.replace(/[\s-]+/g, '').trim();
}

export function validateOtpCodeInput(raw: string): string | null {
  const code = normalizeOtpCode(raw);
  if (!code) return 'Введите код подтверждения из письма';
  if (!/^\d{6,10}$/.test(code)) {
    return 'Код должен состоять из 6–10 цифр без букв';
  }
  return null;
}

export function validateAvatarUrlInput(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return 'Ссылка на аватар должна начинаться с https:// или http://';
    }
    return null;
  } catch {
    return 'Укажите корректный URL изображения';
  }
}

export function getSiteAuthRedirectUrl(
  loc?: Pick<Location, 'hostname' | 'origin' | 'pathname'>,
): string {
  const target = loc ?? (typeof window !== 'undefined' ? window.location : null);
  if (!target) return 'https://hartov.ru/';
  const cleanPath = target.pathname && target.pathname.startsWith('/') ? target.pathname : '/';
  const host = target.hostname.toLowerCase();
  if (host === 'hartov.ru' || host === 'www.hartov.ru') {
    return `https://hartov.ru${cleanPath}`;
  }
  return `${target.origin}${cleanPath}`;
}

export function formatSiteAuthErrorRu(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Неверный email, никнейм или пароль';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email ещё не подтверждён. Введите код из письма или запросите его повторно.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'Аккаунт с этим email уже зарегистрирован';
  }
  if (lower.includes('password should be at least')) {
    return 'Пароль должен содержать минимум 6 символов';
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'Этот способ входа пока не активирован в настройках Supabase';
  }
  if (lower.includes('rate limit') || lower.includes('too many') || lower.includes('security purposes')) {
    return 'Слишком много попыток. Подождите минуту и повторите.';
  }
  if (
    lower.includes('token has expired or is invalid') ||
    lower.includes('token is invalid') ||
    lower.includes('otp_expired') ||
    lower.includes('expired')
  ) {
    return 'Код подтверждения неверен или устарел. Проверьте цифры или запросите новый код.';
  }
  if (lower.includes('unique_violation') || lower.includes('уже занят')) {
    return 'Этот никнейм уже занят';
  }
  return raw;
}

export type TemplateAccessDecision = 'allow' | 'wait' | 'redirect';

export function resolveTemplateRouteAccess(params: {
  isDev: boolean;
  authLoading: boolean;
  hasStoredSession: boolean;
  role: UserRole | null;
}): TemplateAccessDecision {
  if (params.isDev) return 'allow';
  if (params.role === 'admin') return 'allow';
  if (params.authLoading && params.hasStoredSession) return 'wait';
  return 'redirect';
}

export function resolveAdminRouteAccess(params: {
  authLoading: boolean;
  hasStoredSession: boolean;
  role: UserRole | null;
}): TemplateAccessDecision {
  if (params.role === 'admin') return 'allow';
  if (params.authLoading && params.hasStoredSession) return 'wait';
  return 'redirect';
}
