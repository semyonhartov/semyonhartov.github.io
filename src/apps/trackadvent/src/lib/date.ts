export function moscowToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}
/** True only for a real calendar date in YYYY-MM-DD form (rejects 2026-02-31 and timestamps). */
export function isRealDate(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const [y, m, d] = v.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}
export function parseDayHash(hash: string): string | null {
  const match = hash.match(/^#\/day\/(\d{4}-\d{2}-\d{2})$/)
  return match && isRealDate(match[1]) ? match[1] : null
}
export function fromHash(): string | null {
  return typeof location !== 'undefined' ? parseDayHash(location.hash) : null
}
export const pad = (n: number) => String(n).padStart(2, '0')
export const ymd = (y: number, m0: number, d: number) => `${y}-${pad(m0 + 1)}-${pad(d)}`
export const monthStart = (d: Date) => ymd(d.getFullYear(), d.getMonth(), 1)
export const monthEnd = (d: Date) => ymd(d.getFullYear(), d.getMonth(), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())
export function formatLongDate(date: string) {
  return new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00Z`))
}
