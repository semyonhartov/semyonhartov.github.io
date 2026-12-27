export interface FooterSocialLink {
  readonly id: 'tiktok' | 'telegram' | 'email'
  readonly label: string
  readonly ariaLabel: string
  readonly href: string
  readonly external: boolean
}

/**
 * Verified author social & contact destinations sourced directly from `semyonhartov.github.io`
 * (`public/widgets/kimi.html`, `src/data/site.ts`, and `src/data/platforms.json`).
 */
export const FOOTER_SOCIAL_LINKS: readonly FooterSocialLink[] = [
  {
    id: 'tiktok',
    label: 'TikTok',
    ariaLabel: 'TikTok (@semyonhartov)',
    href: 'https://www.tiktok.com/@semyonhartov',
    external: true,
  },
  {
    id: 'telegram',
    label: 'Telegram',
    ariaLabel: 'Telegram (@semyonhartov)',
    href: 'https://t.me/semyonhartov',
    external: true,
  },
  {
    id: 'email',
    label: 'Почта',
    ariaLabel: 'Написать на почту semyonhartov@gmail.com',
    href: 'mailto:semyonhartov@gmail.com',
    external: false,
  },
] as const
