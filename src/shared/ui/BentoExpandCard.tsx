import { useId, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { M3_SPRING_SPATIAL } from '../theme/motion';
import { Icon } from './Icon';

export interface BentoExpandCardProps {
  title: ReactNode;
  subtitle?: string;
  badge?: string;
  icon?: string;
  defaultExpanded?: boolean;
  headerAction?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * M3 Expressive In-place Accordion / Bento Expand pattern.
 * Expands inside the grid with spring layout physics, gently shifting neighbors.
 */
export function BentoExpandCard({
  title,
  subtitle,
  badge,
  icon,
  defaultExpanded = false,
  headerAction,
  children,
  className = '',
}: BentoExpandCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const panelId = useId();

  return (
    <motion.article
      layout
      transition={M3_SPRING_SPATIAL}
      className={`min-w-0 border border-outline-variant transition-[background-color,border-radius] duration-200 ${
        expanded
          ? 'rounded-m3-xl bg-surface-container'
          : 'rounded-m3-lg bg-surface-container-low hover:bg-surface-container'
      } ${className}`.trim()}
    >
      <div className="p-3.5 sm:p-4">
        <div className="flex items-start gap-2">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            aria-controls={panelId}
            className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 text-left"
          >
            {icon && (
              <span
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-md transition-[background-color,color] duration-150 ${
                  expanded
                    ? 'bg-primary text-on-primary'
                    : 'bg-secondary-container text-on-secondary-container'
                }`}
              >
                <Icon name={icon} filled={expanded} size={20} />
              </span>
            )}

            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="font-display text-sm font-semibold text-on-surface sm:text-base">
                  {title}
                </span>
                {badge && (
                  <span className="rounded-m3-xs bg-surface-container-high px-2 py-0.5 text-xs font-medium text-on-surface-variant">
                    {badge}
                  </span>
                )}
              </span>
            </span>

            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-m3-full text-on-surface-variant"
            >
              <Icon
                name="expand_more"
                size={20}
                className={`transition-transform duration-200 ${expanded ? 'rotate-180 text-primary' : ''}`}
              />
            </span>
          </button>

          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>

        {subtitle && (
          <p className="mb-0 mt-2.5 text-xs leading-relaxed text-on-surface-variant sm:text-sm">
            {subtitle}
          </p>
        )}
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            id={panelId}
            key="bento-expand-body"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-outline-subtle px-4 pb-4 pt-3.5 text-sm text-on-surface">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
