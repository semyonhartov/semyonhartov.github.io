export function moscowToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}
export function fromHash(): string | null {
  const match = location.hash.match(/^#\/day\/(\d{4}-\d{2}-\d{2})$/)
  return match?.[1] ?? null
}
export const pad = (n: number) => String(n).padStart(2, '0')
export const ymd = (y: number, m0: number, d: number) => `${y}-${pad(m0 + 1)}-${pad(d)}`
export const monthStart = (d: Date) => ymd(d.getFullYear(), d.getMonth(), 1)
export function formatLongDate(date: string) {
  return new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00Z`))
}
