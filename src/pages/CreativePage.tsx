import { useMemo, useState } from 'react';
import { useContent } from '../shared/content/ContentProvider';
import type { CreativeItem } from '../shared/content/types';
import { Icon } from '../shared/ui/Icon';

const CATEGORIES: ReadonlyArray<{
  key: 'all' | CreativeItem['category'];
  label: string;
  icon: string;
}> = [
  { key: 'all', label: 'Все', icon: 'grid_view' },
  { key: 'video', label: 'Видео', icon: 'smart_display' },
  { key: 'playlist', label: 'Плейлисты', icon: 'library_music' },
  { key: 'stream', label: 'Стримы', icon: 'live_tv' },
  { key: 'music', label: 'Музыка', icon: 'music_note' },
];

export function CreativePage() {
  const { creative } = useContent();
  const [category, setCategory] = useState<'all' | CreativeItem['category']>('all');

  const filtered = useMemo(() => {
    if (category === 'all') return creative;
    return creative.filter((item) => item.category === category);
  }, [creative, category]);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h1 className="m-0 font-display text-2xl font-bold text-on-surface sm:text-3xl">
          Творчество и медиа
        </h1>
        <p className="m-0 max-w-[60ch] text-sm text-on-surface-variant">
          Видеоканалы, музыкальные плейлисты и трансляции. Медиавстройки загружаются лениво.
        </p>
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Фильтр творчества по формату">
        {CATEGORIES.map((item) => {
          const active = category === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setCategory(item.key)}
              aria-pressed={active}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-m3-full px-3.5 text-xs font-medium transition-[background-color,color,border-radius] duration-150 active:rounded-m3-sm sm:text-sm ${
                active
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Icon name={item.icon} filled={active} size={17} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low p-6">
          <Icon name="palette" size={26} className="text-on-surface-variant" />
          <p className="m-0 text-sm text-on-surface-variant">
            В этой категории пока нет материалов.
          </p>
          <button
            type="button"
            onClick={() => setCategory('all')}
            className="inline-flex min-h-[40px] items-center rounded-m3-full bg-secondary-container px-4 text-xs font-medium text-on-secondary-container"
          >
            Показать все форматы
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="flex min-w-0 flex-col justify-between gap-4 rounded-m3-lg border border-outline-variant bg-surface-container-low p-5 transition-[background-color] duration-150 hover:bg-surface-container"
            >
              <div className="flex flex-col gap-3">
                {item.embedUrl && (
                  <div className="overflow-hidden rounded-m3-md border border-outline-subtle bg-surface-container-highest">
                    <iframe
                      src={item.embedUrl}
                      title={item.title}
                      loading="lazy"
                      className="aspect-video w-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-md bg-tertiary-container text-on-tertiary-container">
                    <Icon name={item.icon} size={20} />
                  </span>
                  <span className="rounded-m3-xs bg-surface-container-high px-2.5 py-1 text-xs font-medium text-on-surface-variant">
                    {item.provider}
                  </span>
                </div>

                <div>
                  <h2 className="m-0 font-display text-base font-semibold text-on-surface">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 m-0 text-sm leading-relaxed text-on-surface-variant">
                    {item.description}
                  </p>
                </div>
              </div>

              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center justify-center gap-2 self-start rounded-m3-full bg-secondary-container px-4 py-2 text-xs font-medium text-on-secondary-container transition-[border-radius] duration-150 active:rounded-m3-md"
              >
                <Icon name="open_in_new" size={16} />
                <span>Перейти на {item.provider}</span>
              </a>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
