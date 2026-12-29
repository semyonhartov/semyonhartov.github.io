import { useMemo, useState } from 'react';
import { useContent } from '../shared/content/ContentProvider';
import { ENERGY_REACTION_OPTIONS, formatEnergyRating } from '../shared/content/seedData';
import type { EnergyDrinkItem } from '../shared/content/types';
import { FavoriteButton } from '../shared/ui/FavoriteButton';
import { Icon } from '../shared/ui/Icon';
import { ReactionBar } from '../shared/ui/ReactionBar';

type RatingScale = 'litenergy' | 'ten';
type SortMode = 'best' | 'worst' | 'alpha';

function EnergyImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-28 w-20 shrink-0 items-center justify-center rounded-m3-md bg-surface-container-high text-on-surface-variant sm:h-32 sm:w-24">
        <Icon name="bolt" size={26} />
      </div>
    );
  }

  return (
    <div className="flex h-28 w-20 shrink-0 items-center justify-center overflow-hidden rounded-m3-md bg-surface-container-highest p-1.5 sm:h-32 sm:w-24">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="h-full w-full object-contain"
      />
    </div>
  );
}

export function EnergyPage() {
  const { energyDrinks, getReactions, toggleReaction, isFavorite, toggleFavorite } = useContent();

  const [query, setQuery] = useState('');
  const [scale, setScale] = useState<RatingScale>('litenergy');
  const [sort, setSort] = useState<SortMode>('best');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const visibleDrinks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = energyDrinks.filter((drink) => {
      if (onlyFavorites && !isFavorite('energy', drink.id)) return false;
      if (!q) return true;
      return (
        drink.name.toLowerCase().includes(q) || drink.brand.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a: EnergyDrinkItem, b: EnergyDrinkItem) => {
      if (sort === 'alpha') {
        return `${a.brand} ${a.name}`.localeCompare(`${b.brand} ${b.name}`, 'ru', {
          sensitivity: 'base',
        });
      }
      if (sort === 'worst') {
        return b.rating - a.rating;
      }
      // Best first in both scales (Litenergy stores smaller = better; 10-point is 10 - rating)
      return a.rating - b.rating;
    });
  }, [energyDrinks, query, sort, onlyFavorites, isFavorite]);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h1 className="m-0 font-display text-2xl font-bold text-on-surface sm:text-3xl">
          Рейтинг энергетиков
        </h1>
        <p className="m-0 max-w-[62ch] text-sm text-on-surface-variant">
          Каталог из {energyDrinks.length} напитков. Подробные обзоры открываются по ссылке в
          Telegram-канале @mybgstrat.
        </p>
      </header>

      {/* Controls bar */}
      <div className="flex flex-col gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low p-3.5 sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant">
              <Icon name="search" size={19} />
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Поиск по бренду или вкусу..."
              aria-label="Поиск энергетика"
              className="min-h-[44px] w-full rounded-m3-full border border-outline-variant bg-surface-container pl-10 pr-4 text-base text-on-surface placeholder:text-on-surface-variant placeholder:opacity-70 focus:border-primary focus:outline-none sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setScale((prev) => (prev === 'litenergy' ? 'ten' : 'litenergy'))}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full border border-outline-variant bg-surface-container px-3.5 text-xs font-medium text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-high active:rounded-m3-md"
            >
              <Icon name="swap_horiz" size={18} className="text-primary" />
              <span>
                {scale === 'litenergy'
                  ? 'Шкала Литэнерджи (меньше = лучше)'
                  : 'Обычная шкала (из 10)'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'best', label: 'Сначала лучшие' },
              { id: 'worst', label: 'Сначала худшие' },
              { id: 'alpha', label: 'По алфавиту' },
            ] as const
          ).map((item) => {
            const active = sort === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSort(item.id)}
                aria-pressed={active}
                className={`inline-flex min-h-[38px] items-center rounded-m3-full px-3.5 text-xs font-medium transition-[background-color,color,border-radius] duration-150 active:rounded-m3-sm ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setOnlyFavorites((prev) => !prev)}
            aria-pressed={onlyFavorites}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-m3-full border px-3.5 text-xs font-medium transition-[background-color,color,border-color] duration-150 sm:ml-auto ${
              onlyFavorites
                ? 'border-primary bg-secondary-container text-on-secondary-container'
                : 'border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Icon name="bookmark" filled={onlyFavorites} size={16} />
            <span>Избранное</span>
          </button>
        </div>
      </div>

      {/* Cards grid */}
      {visibleDrinks.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low p-6">
          <p className="m-0 text-sm text-on-surface-variant">
            {onlyFavorites
              ? 'В избранном пока нет энергетиков.'
              : 'По вашему запросу напитки не найдены.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setOnlyFavorites(false);
            }}
            className="inline-flex min-h-[40px] items-center rounded-m3-full bg-secondary-container px-4 text-xs font-medium text-on-secondary-container"
          >
            Сбросить поиск
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {visibleDrinks.map((drink) => {
            const formatted = formatEnergyRating(drink.rating, drink.note, scale);
            return (
              <article
                key={drink.id}
                className="flex min-w-0 flex-col justify-between gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low p-3.5 transition-[background-color] duration-150 hover:bg-surface-container sm:p-4"
              >
                <div className="flex items-start gap-3.5">
                  <EnergyImage src={drink.imageUrl} alt={`${drink.brand} ${drink.name}`} />

                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-xs font-medium text-on-surface-variant">
                        {drink.brand}
                      </span>
                      <span className="shrink-0 rounded-m3-sm bg-primary-container px-2.5 py-0.5 font-mono text-sm font-bold tabular-nums text-on-primary-container">
                        {formatted.valueText}
                      </span>
                    </div>

                    <h2 className="m-0 font-display text-sm font-semibold leading-snug text-on-surface sm:text-[15px]">
                      {drink.name}
                    </h2>

                    {formatted.noteText && (
                      <p className="m-0 text-xs text-on-surface-variant">{formatted.noteText}</p>
                    )}

                    {drink.externalUrl && (
                      <a
                        href={drink.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex min-h-[34px] items-center gap-1 self-start text-xs font-medium text-primary hover:underline"
                      >
                        <span>Обзор в Telegram</span>
                        <Icon name="open_in_new" size={14} />
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-subtle pt-2.5">
                  <ReactionBar
                    compact
                    reactions={getReactions('energy', drink.id, ENERGY_REACTION_OPTIONS)}
                    onToggle={(emoji) => toggleReaction('energy', drink.id, emoji)}
                  />
                  <FavoriteButton
                    active={isFavorite('energy', drink.id)}
                    onToggle={() => toggleFavorite('energy', drink.id)}
                    label={`Добавить ${drink.name} в избранное`}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
