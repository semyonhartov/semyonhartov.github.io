import { useMemo, useState } from 'react';
import { useContent } from '../shared/content/ContentProvider';
import { BentoExpandCard } from '../shared/ui/BentoExpandCard';
import { FavoriteButton } from '../shared/ui/FavoriteButton';
import { Icon } from '../shared/ui/Icon';

export function LinksPage() {
  const { usefulLinks, isFavorite, toggleFavorite } = useContent();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of usefulLinks) set.add(item.category);
    return Array.from(set);
  }, [usefulLinks]);

  const filtered = useMemo(() => {
    return usefulLinks.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (onlyFavorites && !isFavorite('link', item.id)) return false;
      return true;
    });
  }, [usefulLinks, selectedCategory, onlyFavorites, isFavorite]);

  function copyLink(id: string, url: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(url).then(() => {
        setCopiedId(id);
        window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
      });
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h1 className="m-0 font-display text-2xl font-bold text-on-surface sm:text-3xl">
          Полезные ссылки
        </h1>
        <p className="m-0 max-w-[60ch] text-sm text-on-surface-variant">
          Личная подборка инструментов, сервисов и документации, которыми я пользуюсь каждый день.
          Нажмите на блок, чтобы раскрыть заметку и быстрые действия.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Фильтр ссылок по категориям">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          aria-pressed={selectedCategory === 'all'}
          className={`inline-flex min-h-[40px] items-center rounded-m3-full px-4 text-xs font-medium transition-[background-color,color,border-radius] duration-150 active:rounded-m3-sm sm:text-sm ${
            selectedCategory === 'all'
              ? 'bg-primary text-on-primary'
              : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
          }`}
        >
          Все
        </button>

        {categories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              aria-pressed={active}
              className={`inline-flex min-h-[40px] items-center rounded-m3-full px-3.5 text-xs font-medium transition-[background-color,color,border-radius] duration-150 active:rounded-m3-sm sm:text-sm ${
                active
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {cat}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setOnlyFavorites((prev) => !prev)}
          aria-pressed={onlyFavorites}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-m3-full border px-3.5 text-xs font-medium transition-[background-color,color,border-color] duration-150 sm:ml-auto sm:text-sm ${
            onlyFavorites
              ? 'border-primary bg-secondary-container text-on-secondary-container'
              : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <Icon name="bookmark" filled={onlyFavorites} size={17} />
          <span>Избранное</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low p-6">
          <p className="m-0 text-sm text-on-surface-variant">
            {onlyFavorites
              ? 'В избранном пока нет сохранённых ссылок.'
              : 'Ссылки по выбранной категории не найдены.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setOnlyFavorites(false);
            }}
            className="inline-flex min-h-[40px] items-center rounded-m3-full bg-secondary-container px-4 text-xs font-medium text-on-secondary-container"
          >
            Сбросить фильтры
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-3.5 md:grid-cols-2">
          {filtered.map((item) => (
            <BentoExpandCard
              key={item.id}
              title={item.title}
              badge={item.category}
              subtitle={item.description}
              icon="bookmarks"
              headerAction={
                <div className="flex items-center gap-1.5">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Открыть ${item.title}`}
                    title={`Открыть ${item.title}`}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-m3-full border border-outline-subtle bg-surface-container text-primary transition-[background-color,border-radius] duration-150 hover:bg-surface-container-high active:rounded-m3-md"
                  >
                    <Icon name="open_in_new" size={19} />
                  </a>
                  <FavoriteButton
                    active={isFavorite('link', item.id)}
                    onToggle={() => toggleFavorite('link', item.id)}
                    label={`Сохранить ${item.title} в избранное`}
                  />
                </div>
              }
            >
              <div className="flex flex-col gap-3">
                {item.details && (
                  <p className="m-0 text-sm leading-relaxed text-on-surface-variant">
                    {item.details}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-m3-full bg-primary px-4 py-2 text-xs font-medium text-on-primary transition-[border-radius] duration-150 active:rounded-m3-md"
                  >
                    <Icon name="open_in_new" size={16} />
                    <span>Открыть ресурс</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => copyLink(item.id, item.url)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-m3-full border border-outline-variant bg-surface-container-low px-4 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-high"
                  >
                    <Icon name={copiedId === item.id ? 'check' : 'content_copy'} size={16} />
                    <span>{copiedId === item.id ? 'Скопировано' : 'Копировать URL'}</span>
                  </button>
                </div>

                <span className="truncate font-mono text-xs text-on-surface-variant">
                  {item.url}
                </span>
              </div>
            </BentoExpandCard>
          ))}
        </div>
      )}
    </div>
  );
}
