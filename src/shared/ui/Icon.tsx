import type { CSSProperties } from 'react';

export interface IconProps {
  name: string;
  filled?: boolean;
  size?: number;
  weight?: 300 | 400 | 500 | 600;
  className?: string;
  label?: string;
}

export function Icon({
  name,
  filled = false,
  size = 20,
  weight = 400,
  className = '',
  label,
}: IconProps) {
  const style = {
    fontSize: `${size}px`,
    '--ms-fill': filled ? 1 : 0,
    '--ms-wght': weight,
    '--ms-opsz': Math.max(20, Math.min(48, size)),
  } as CSSProperties;

  return (
    <span
      className={`material-symbols-rounded ${className}`.trim()}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {name}
    </span>
  );
}
