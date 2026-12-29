import type { ReactionSummary } from '../content/types';

export interface ReactionBarProps {
  reactions: readonly ReactionSummary[];
  onToggle: (emoji: string) => void;
  compact?: boolean;
}

export function ReactionBar({ reactions, onToggle, compact = false }: ReactionBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Реакции">
      {reactions.map((item) => (
        <button
          key={item.emoji}
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onToggle(item.emoji);
          }}
          aria-pressed={item.reacted}
          aria-label={`Реакция ${item.emoji}, количество: ${item.count}`}
          className={`inline-flex items-center gap-1.5 rounded-m3-full border text-xs font-medium transition-[background-color,border-color,color,border-radius] duration-150 active:rounded-m3-sm ${
            compact ? 'min-h-[36px] px-2.5 py-1' : 'min-h-[40px] px-3 py-1.5'
          } ${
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
    </div>
  );
}
