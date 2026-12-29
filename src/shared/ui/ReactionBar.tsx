import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { filterActiveReactions } from '../content/seedData';
import type { ReactionSummary } from '../content/types';
import { Icon } from './Icon';

export interface ReactionBarProps {
  reactions: readonly ReactionSummary[];
  onToggle: (emoji: string) => void;
  compact?: boolean;
}

const POPOVER_WIDTH = 244;
const POPOVER_FALLBACK_HEIGHT = 114;

export function ReactionBar({ reactions, onToggle, compact = false }: ReactionBarProps) {
  const activeReactions = filterActiveReactions(reactions);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number; openBelow: boolean } | null>(
    null,
  );

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const popHeight = popoverRef.current?.offsetHeight || POPOVER_FALLBACK_HEIGHT;
    const maxLeft = Math.max(12, window.innerWidth - POPOVER_WIDTH - 12);
    const left = Math.min(Math.max(12, rect.left), maxLeft);
    const openBelow = rect.top < popHeight + 16;
    const top = openBelow
      ? Math.min(window.innerHeight - popHeight - 12, rect.bottom + 8)
      : Math.max(12, rect.top - popHeight - 8);
    setPosition({ top, left, openBelow });
  }, []);

  useLayoutEffect(() => {
    if (!pickerOpen) {
      setPosition(null);
      return;
    }
    updatePosition();
  }, [pickerOpen, updatePosition]);

  useEffect(() => {
    if (!pickerOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setPickerOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setPickerOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleViewportChange = () => setPickerOpen(false);

    document.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('scroll', handleViewportChange, { capture: true, passive: true });
    window.addEventListener('resize', handleViewportChange, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('scroll', handleViewportChange, true);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, [pickerOpen]);

  const pillSizeClass = compact ? 'min-h-[36px] px-2.5 py-1' : 'min-h-[40px] px-3 py-1.5';
  const showEmptyLabel = activeReactions.length === 0 && !compact;

  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Реакции">
      {activeReactions.map((item) => (
        <button
          key={item.emoji}
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onToggle(item.emoji);
          }}
          title={item.label}
          aria-pressed={item.reacted}
          aria-label={`Реакция «${item.label}» (${item.emoji}), количество: ${item.count}`}
          className={`inline-flex items-center gap-1.5 rounded-m3-full border text-xs font-medium transition-[background-color,border-color,color,border-radius] duration-150 active:rounded-m3-sm ${pillSizeClass} ${
            item.reacted
              ? 'border-primary bg-secondary-container text-on-secondary-container'
              : 'border-outline-subtle bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
          }`}
        >
          <span aria-hidden="true" className="text-sm leading-none">
            {item.emoji}
          </span>
          <span className="tabular-nums">{item.count}</span>
        </button>
      ))}

      <button
        ref={triggerRef}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setPickerOpen((prev) => !prev);
        }}
        aria-haspopup="dialog"
        aria-expanded={pickerOpen}
        aria-label="Добавить реакцию"
        title="Выбрать реакцию"
        className={`inline-flex items-center justify-center gap-1.5 rounded-m3-full border text-xs font-medium transition-[background-color,border-color,color,border-radius] duration-150 active:rounded-m3-sm ${pillSizeClass} ${
          pickerOpen
            ? 'border-primary bg-secondary-container text-on-secondary-container'
            : 'border-outline-subtle bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
        }`}
      >
        <Icon name="add_reaction" size={compact ? 17 : 18} />
        {showEmptyLabel && <span>Реакция</span>}
      </button>

      {pickerOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Выбор реакции"
            data-reaction-picker="true"
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            style={{
              position: 'fixed',
              top: position ? `${position.top}px` : '-9999px',
              left: position ? `${position.left}px` : '-9999px',
              width: `${POPOVER_WIDTH}px`,
              transformOrigin: position?.openBelow ? 'top left' : 'bottom left',
            }}
            className="m3-popover-animate z-[70] grid grid-cols-5 gap-1 rounded-m3-lg border border-outline-variant bg-surface-container-high p-2 shadow-lg"
          >
            {reactions.map((option) => (
              <button
                key={option.emoji}
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onToggle(option.emoji);
                  setPickerOpen(false);
                }}
                title={option.label}
                aria-pressed={option.reacted}
                aria-label={`${option.label} (${option.emoji})${option.count > 0 ? `, уже: ${option.count}` : ''}`}
                className={`relative inline-flex h-10 w-10 items-center justify-center rounded-m3-md border text-lg leading-none transition-[background-color,border-color,border-radius] duration-150 active:rounded-m3-sm ${
                  option.reacted
                    ? 'border-primary bg-secondary-container text-on-secondary-container'
                    : 'border-transparent bg-surface-container-low hover:bg-surface-container-highest'
                }`}
              >
                <span aria-hidden="true">{option.emoji}</span>
                {option.count > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -right-0.5 min-w-[16px] rounded-m3-full bg-primary px-1 text-center text-[10px] font-semibold leading-4 tabular-nums text-on-primary"
                  >
                    {option.count}
                  </span>
                )}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
