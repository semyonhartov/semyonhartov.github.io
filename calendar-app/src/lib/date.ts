export function moscowToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}
export function fromHash(): string | null {
  const match = location.hash.match(/^#\/day\/(\d{4}-\d{2}-\d{2})$/)
  return match?.[1] ?? null
}
