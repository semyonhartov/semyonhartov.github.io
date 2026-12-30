import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useContent } from '../shared/content/ContentProvider';
import { formatRuDate, POST_REACTION_OPTIONS } from '../shared/content/seedData';
import type { NewsPost } from '../shared/content/types';
import { M3_SPRING_SPATIAL } from '../shared/theme/motion';
import { FavoriteButton } from '../shared/ui/FavoriteButton';
import { Icon } from '../shared/ui/Icon';
import { PostDetailModal } from '../shared/ui/PostDetailModal';
import { ReactionBar } from '../shared/ui/ReactionBar';

const DEFAULT_TAGS = ['Новости', 'Музыка', 'Рекомендую', 'Видео'] as const;

export function NewsPage() {
  const { posts, getReactions, toggleReaction, isFavorite, toggleFavorite, getPollState } =
    useContent();

  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [activePost, setActivePost] = useState<NewsPost | null>(null);

  const allTags = useMemo(() => {
    const set = new Set<string>(DEFAULT_TAGS);
    for (const post of posts) {
      for (const tag of post.tags) set.add(tag);
    }
    return Array.from(set);
  }, [posts]);

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      if (selectedTag !== 'all' && !post.tags.includes(selectedTag)) return false;
      if (onlyFavorites && !isFavorite('post', post.id)) return false;
      return true;
    });
  }, [posts, selectedTag, onlyFavorites, isFavorite]);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h1 className="m-0 font-display text-2xl font-bold text-on-surface sm:text-3xl">
          Новости и заметки
        </h1>
        <p className="m-0 max-w-[60ch] text-sm text-on-surface-variant">
          Обновления проектов, музыкальные находки и рекомендации. Нажмите на карточку, чтобы
          открыть полный текст и поучаствовать в опросах.
        </p>
      </header>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Фильтр записей по тегам">
        <button
          type="button"
          onClick={() => setSelectedTag('all')}
          aria-pressed={selectedTag === 'all'}
          className={`inline-flex min-h-[40px] items-center rounded-m3-full px-4 text-xs font-medium transition-[background-color,color,border-radius] duration-150 active:rounded-m3-sm sm:text-sm ${
            selectedTag === 'all'
              ? 'bg-primary text-on-primary'
              : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
          }`}
        >
          Все
        </button>

        {allTags.map((tag) => {
          const active = selectedTag === tag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(tag)}
              aria-pressed={active}
              className={`inline-flex min-h-[40px] items-center rounded-m3-full px-3.5 text-xs font-medium transition-[background-color,color,border-radius] duration-150 active:rounded-m3-sm sm:text-sm ${
                active
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tag}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setOnlyFavorites((prev) => !prev)}
          aria-pressed={onlyFavorites}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-m3-full border px-3.5 text-xs font-medium transition-[background-color,color,border-color,border-radius] duration-150 active:rounded-m3-sm sm:ml-auto sm:text-sm ${
            onlyFavorites
              ? 'border-primary bg-secondary-container text-on-secondary-container'
              : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <Icon name="bookmark" filled={onlyFavorites} size={17} />
          <span>Избранное</span>
        </button>
      </div>

      {/* Posts list */}
      {filteredPosts.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low p-6">
          <Icon name="inbox" size={28} className="text-on-surface-variant" />
          <p className="m-0 text-sm text-on-surface-variant">
            {onlyFavorites
              ? 'В избранном пока нет сохранённых записей.'
              : 'По выбранному тегу пока нет публикаций.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedTag('all');
              setOnlyFavorites(false);
            }}
            className="inline-flex min-h-[40px] items-center rounded-m3-full bg-secondary-container px-4 text-xs font-medium text-on-secondary-container"
          >
            Сбросить фильтры
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredPosts.map((post) => {
            const pollState = post.pollOptions
              ? getPollState(post.id, post.pollOptions.length)
              : null;

            return (
              <motion.article
                key={post.id}
                layoutId={`news-post-${post.id}`}
                transition={M3_SPRING_SPATIAL}
                onClick={() => setActivePost(post)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setActivePost(post);
                  }
                }}
                className="flex min-w-0 cursor-pointer flex-col justify-between gap-4 rounded-m3-lg border border-outline-variant bg-surface-container-low p-4 transition-[background-color,border-radius] duration-150 hover:bg-surface-container active:rounded-m3-md sm:p-5"
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-m3-xs bg-secondary-container px-2.5 py-0.5 text-xs font-medium text-on-secondary-container"
                        >
                          {tag}
                        </span>
                      ))}
                      {post.pollOptions && pollState && (
                        <span className="inline-flex items-center gap-1 rounded-m3-xs bg-tertiary-container px-2.5 py-0.5 text-xs font-medium text-on-tertiary-container">
                          <Icon name="poll" size={14} />
                          <span>
                            {pollState.total > 0 ? `Опрос (${pollState.total})` : 'Опрос'}
                          </span>
                        </span>
                      )}
                    </div>
                    <time className="text-xs text-on-surface-variant" dateTime={post.createdAt}>
                      {formatRuDate(post.createdAt)}
                    </time>
                  </div>

                  <h2 className="m-0 font-display text-base font-semibold leading-snug text-on-surface sm:text-lg">
                    {post.title}
                  </h2>

                  <p className="m-0 text-sm leading-relaxed text-on-surface-variant">
                    {post.summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-subtle pt-3">
                  <ReactionBar
                    reactions={getReactions('post', post.id, POST_REACTION_OPTIONS)}
                    onToggle={(emoji) => toggleReaction('post', post.id, emoji)}
                  />
                  <FavoriteButton
                    active={isFavorite('post', post.id)}
                    onToggle={() => toggleFavorite('post', post.id)}
                    label="Сохранить запись в избранное"
                  />
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      <PostDetailModal
        post={activePost}
        layoutIdPrefix="news-post"
        onClose={() => setActivePost(null)}
      />
    </div>
  );
}
