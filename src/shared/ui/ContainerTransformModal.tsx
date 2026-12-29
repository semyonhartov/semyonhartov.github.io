import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { M3_SPRING_SPATIAL } from '../theme/motion';
import { Icon } from './Icon';

export interface ContainerTransformModalProps {
  open: boolean;
  layoutId?: string;
  title: string;
  subtitle?: string;
  badges?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * M3 Container Transform Overlay:
 * - Desktop: centered expressive dialog morphing from card via shared layoutId.
 * - Mobile (< 640px): ergonomic Bottom Sheet anchored to viewport bottom with internal scroll.
 */
export function ContainerTransformModal({
  open,
  layoutId,
  title,
  subtitle,
  badges,
  onClose,
  children,
  footer,
}: ContainerTransformModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="m3-transform-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-scrim-overlay p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.div
            key="m3-transform-surface"
            layoutId={layoutId}
            transition={M3_SPRING_SPATIAL}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-m3-xl border-x border-t border-outline-variant bg-surface-container-high text-on-surface sm:max-h-[86dvh] sm:max-w-[680px] sm:rounded-m3-xl sm:border"
          >
            {/* Mobile Bottom Sheet drag visual handle */}
            <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
              <span className="h-1 w-10 rounded-m3-full bg-outline-variant" />
            </div>

            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-outline-subtle px-5 pb-4 pt-3.5 sm:px-6 sm:pt-5">
              <div className="min-w-0 flex-1">
                {badges && <div className="mb-2 flex flex-wrap items-center gap-1.5">{badges}</div>}
                <h2 className="font-display text-lg font-semibold leading-snug text-on-surface sm:text-xl">
                  {title}
                </h2>
                {subtitle && <p className="mt-1 text-xs text-on-surface-variant">{subtitle}</p>}
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть окно"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-m3-full text-on-surface-variant transition-[background-color,color,border-radius] duration-150 hover:bg-surface-container-highest hover:text-on-surface active:rounded-m3-md"
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            {/* Scrollable Body */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
              className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5"
            >
              {children}
            </motion.div>

            {/* Optional Sticky Footer */}
            {footer && (
              <div className="border-t border-outline-subtle bg-surface-container px-5 py-3.5 sm:px-6">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
