// Client-side mirror of authoritative PostgreSQL & Edge Function nickname rules.
// Never silently modifies invalid input (only applies canonical Unicode NFC normalization).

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
])

const CONTROL_RE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202F\uFEFF]/
const MARKUP_RE = /[<>&"'`\\/]/
const URL_HINT_RE = /(?:https?:\/\/|www\.|t\.me\/|mailto:|\.(?:ru|com|net|org|io|me|gg|app|dev|site|xyz)\b)/i
const URL_PREFIX_RE = /^(?:https?|www|ftp|mailto)(?:_|$)/i
const ALLOWLIST_RE = /^[A-Za-zА-Яа-яЁё0-9_]+$/
const STRUCTURE_RE = /^[A-Za-zА-Яа-яЁё0-9]+(?:_[A-Za-zА-Яа-яЁё0-9]+)*$/

export type NicknameValidationResult =
  | { ok: true; value: string }
  | { ok: false; error: string }

export function validateNicknameClient(raw: string): NicknameValidationResult {
  if (!raw) return { ok: false, error: 'Введите никнейм' }
  const nfc = raw.normalize('NFC')
  if (CONTROL_RE.test(nfc)) {
    return { ok: false, error: 'Никнейм не должен содержать невидимых или управляющих символов' }
  }
  if (/\s/.test(nfc)) {
    return { ok: false, error: 'Никнейм не должен содержать пробелов' }
  }
  if (MARKUP_RE.test(nfc)) {
    return { ok: false, error: 'Никнейм не должен содержать HTML-символы или спецсимволы разметки' }
  }
  if (URL_HINT_RE.test(nfc)) {
    return { ok: false, error: 'Никнейм не может содержать ссылки или адреса сайтов' }
  }
  if (nfc.length < 3 || nfc.length > 24) {
    return { ok: false, error: 'Никнейм должен содержать от 3 до 24 символов' }
  }
  if (!ALLOWLIST_RE.test(nfc)) {
    return { ok: false, error: 'Разрешены только латинские и кириллические буквы, цифры и _' }
  }
  if (!STRUCTURE_RE.test(nfc)) {
    return { ok: false, error: 'Символ _ нельзя ставить в начале, в конце или дважды подряд' }
  }
  if (URL_PREFIX_RE.test(nfc)) {
    return { ok: false, error: 'Никнейм не может начинаться как ссылка (http, https, www, mailto)' }
  }
  const lower = nfc.toLowerCase()
  const folded = lower.replace(/ё/g, 'е')
  if (RESERVED_NICKNAMES.has(lower) || RESERVED_NICKNAMES.has(folded)) {
    return { ok: false, error: 'Этот никнейм зарезервирован' }
  }
  return { ok: true, value: nfc }
}
