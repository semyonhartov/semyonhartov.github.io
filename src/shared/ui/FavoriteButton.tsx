import { Icon } from './Icon';

export interface FavoriteButtonProps {
  active: boolean;
  onToggle: () => void;
  label?: string;
}

export function FavoriteButton({
  active,
  onToggle,
  label = 'Добавить в избранное',
}: FavoriteButtonProps) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      aria-pressed={active}
      aria-label={active ? 'Убрать из избранного' : label}
      title={active ? 'В избранном' : label}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-m3-full border transition-[background-color,color,border-color,border-radius] duration-150 active:rounded-m3-md ${
        active
          ? 'border-primary bg-primary-container text-on-primary-container'
          : 'border-outline-subtle bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
      }`}
    >
      <Icon name="bookmark" filled={active} size={20} />
    </button>
  );
}
