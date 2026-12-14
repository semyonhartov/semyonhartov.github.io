/** Quick client-side check; the Edge Function re-parses and is the source of truth. */
export function checkYandexUrl(raw: string): string | null {
  let url: URL
  try { url = new URL(raw.trim()) } catch { return 'Это не похоже на ссылку' }
  if (!/^(www\.)?music\.yandex\.[a-z.]{2,10}$/i.test(url.hostname)) return null // other providers are validated server-side
  const parts = url.pathname.split('/').filter(Boolean).filter((p, i) => !(i === 0 && /^[a-z]{2}$/i.test(p)))
  const ok = (parts[0] === 'track' && /^\d+$/.test(parts[1] ?? '')) || (parts[0] === 'album' && /^\d+$/.test(parts[1] ?? '') && (parts.length === 2 || (parts[2] === 'track' && /^\d+$/.test(parts[3] ?? ''))))
  return ok ? null : 'Поддерживаются ссылки на трек или альбом Яндекс Музыки'
}
