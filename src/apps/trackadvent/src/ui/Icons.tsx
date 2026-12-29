import type { CSSProperties, SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function MsIcon({
  name,
  size = 16,
  filled = false,
  className,
}: {
  name: string
  size?: number
  filled?: boolean
  className?: string
}) {
  const style = {
    fontSize: `${size}px`,
    '--ms-fill': filled ? 1 : 0,
    '--ms-opsz': size <= 20 ? 20 : 24,
  } as CSSProperties

  return (
    <span
      aria-hidden="true"
      className={['material-symbols-rounded', 'ui-icon', className].filter(Boolean).join(' ')}
      style={style}
    >
      {name}
    </span>
  )
}

function Svg({ size = 16, children, className, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={['ui-icon', className].filter(Boolean).join(' ')}
      {...rest}
    >
      {children}
    </svg>
  )
}

export function IconDownload({ size = 16, className }: IconProps) {
  return <MsIcon name="download" size={size} className={className} />
}

export function IconEdit({ size = 16, className }: IconProps) {
  return <MsIcon name="edit" size={size} className={className} />
}

export function IconTrash({ size = 16, className }: IconProps) {
  return <MsIcon name="delete" size={size} className={className} />
}

export function IconHeart({ filled = false, size = 16, className }: IconProps & { filled?: boolean }) {
  return <MsIcon name="favorite" size={size} filled={filled} className={className} />
}

export function IconReorder({ size = 16, className }: IconProps) {
  return <MsIcon name="swap_vert" size={size} className={className} />
}

export function IconGrip({ size = 16, className }: IconProps) {
  return <MsIcon name="drag_indicator" size={size} className={className} />
}

export function IconArrowUp({ size = 16, className }: IconProps) {
  return <MsIcon name="arrow_upward" size={size} className={className} />
}

export function IconArrowDown({ size = 16, className }: IconProps) {
  return <MsIcon name="arrow_downward" size={size} className={className} />
}

export function IconArrowLeft({ size = 16, className }: IconProps) {
  return <MsIcon name="arrow_back" size={size} className={className} />
}

export function IconArrowRight({ size = 16, className }: IconProps) {
  return <MsIcon name="arrow_forward" size={size} className={className} />
}

export function IconCheck({ size = 16, className }: IconProps) {
  return <MsIcon name="check" size={size} className={className} />
}

export function IconClose({ size = 16, className }: IconProps) {
  return <MsIcon name="close" size={size} className={className} />
}

export function IconExternal({ size = 16, className }: IconProps) {
  return <MsIcon name="open_in_new" size={size} className={className} />
}

export function IconZoom({ size = 16, className }: IconProps) {
  return <MsIcon name="open_in_full" size={size} className={className} />
}

export function IconChevronDown({ size = 16, className }: IconProps) {
  return <MsIcon name="expand_more" size={size} className={className} />
}

export function IconSun({ size = 16, className }: IconProps) {
  return <MsIcon name="light_mode" size={size} className={className} />
}

export function IconMoon({ size = 16, className }: IconProps) {
  return <MsIcon name="dark_mode" size={size} className={className} />
}

export function IconLock({ size = 16, className }: IconProps) {
  return <MsIcon name="lock" size={size} className={className} />
}

export function IconMusic({ size = 16, className }: IconProps) {
  return <MsIcon name="music_note" size={size} className={className} />
}

export function IconDisc({ size = 16, className }: IconProps) {
  return <MsIcon name="album" size={size} className={className} />
}

export function IconSliders({ size = 16, className }: IconProps) {
  return <MsIcon name="tune" size={size} className={className} />
}

export function IconSparkle({ size = 16, className }: IconProps) {
  return <MsIcon name="auto_awesome" size={size} className={className} />
}

export function IconListMusic({ size = 16, className }: IconProps) {
  return <MsIcon name="queue_music" size={size} className={className} />
}

export function IconSearch({ size = 16, className }: IconProps) {
  return <MsIcon name="search" size={size} className={className} />
}

export function IconLink({ size = 16, className }: IconProps) {
  return <MsIcon name="link" size={size} className={className} />
}

export function IconPlus({ size = 16, className }: IconProps) {
  return <MsIcon name="add" size={size} className={className} />
}

export function IconPlay({ size = 16, className }: IconProps) {
  return <MsIcon name="play_arrow" size={size} filled className={className} />
}

export function IconTikTok({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={['ui-icon', className].filter(Boolean).join(' ')}
      {...rest}
    >
      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
    </svg>
  )
}

export function IconTelegram({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={['ui-icon', className].filter(Boolean).join(' ')}
      {...rest}
    >
      <path d="M21.93 3.45c.26-1.08-.4-1.5-1.12-1.23L2.63 9.23c-1.24.48-1.23 1.17-.22 1.48l4.65 1.45 10.8-6.81c.51-.31.97-.14.59.2l-8.75 7.9-.33 4.86c.48 0 .69-.22.96-.48l2.31-2.24 4.8 3.54c.88.49 1.52.24 1.74-.82l3.15-14.86Z" />
    </svg>
  )
}

export function IconMail(props: IconProps) {
  return (
    <Svg {...props}>
      <rect width="20" height="16" x="2" y="4" rx="2.5" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </Svg>
  )
}

export function IconUser({ size = 16, className }: IconProps) {
  return <MsIcon name="person" size={size} className={className} />
}

export function IconLogOut({ size = 16, className }: IconProps) {
  return <MsIcon name="logout" size={size} className={className} />
}
