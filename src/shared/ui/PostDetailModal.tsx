import { useAuth } from '../auth/AuthProvider';
import { useContent } from '../content/ContentProvider';
import {
  computePollPercentages,
  formatRuDate,
  POST_REACTION_OPTIONS,
} from '../content/seedData';
import type { NewsPost } from '../content/types';
import { ContainerTransformModal } from './ContainerTransformModal';
import { FavoriteButton } from './FavoriteButton';
import { Icon } from './Icon';
import { ReactionBar } from './ReactionBar';

export interface PostDetailModalProps {
  post: NewsPost | null;
  layoutIdPrefix: string;
  onClose: () => void;
}

export function PostDetailModal({ post, layoutIdPrefix, onClose }: PostDetailModalProps) {
  const { userProfile } = useAuth();
  const {
    getReactions,
    toggleReaction,
    isFavorite,
    toggleFavorite,
    getPollState,
    voteInPoll,
  } = useContent();

  const reactions = post ? getReactions('post', post.id, POST_REACTION_OPTIONS) : [];
  const fav = post ? isFavorite('post', post.id) : false;
  const poll =
    post && post.pollOptions
      ? getPollState(post.id, post.pollOptions.length)
      : null;
  const percentages = poll ? computePollPercentages(poll.counts) : [];
  const paragraphs = post
    ? post.content
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  return (
    <ContainerTransformModal
      open={Boolean(post)}
      layoutId={post ? `${layoutIdPrefix}-${post.id}` : undefined}
      title={post?.title ?? ''}
      subtitle={post ? formatRuDate(post.createdAt) : undefined}
      badges={
        post?.tags.map((tag) => (
          <span
            key={tag}
            className="rounded-m3-xs bg-secondary-container px-2.5 py-0.5 text-xs font-medium text-on-secondary-container"
          >
            {tag}
          </span>
        ))
      }
      onClose={onClose}
      footer={
        post && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ReactionBar
              reactions={reactions}
              onToggle={(emoji) => toggleReaction('post', post.id, emoji)}
            />
            <FavoriteButton
              active={fav}
              onToggle={() => toggleFavorite('post', post.id)}
              label="Сохранить запись в избранное"
            />
          </div>
        )
      }
    >
      {post && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-3.5 text-sm leading-relaxed text-on-surface sm:text-[15px]">
            {paragraphs.map((paragraph, index) => (
              <p key={index} className="m-0 max-w-[65ch]">
                {paragraph}
              </p>
            ))}
          </div>

          {post.pollOptions && poll && (
            <section className="flex flex-col gap-3 rounded-m3-lg border border-outline-subtle bg-surface-container-low p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-display text-sm font-semibold text-on-surface">
                  <Icon name="poll" size={18} className="text-primary" />
                  <span>Голосование</span>
                </span>
                <span className="text-xs text-on-surface-variant">
                  {poll.total === 0
                    ? 'Пока нет голосов'
                    : `Голосов: ${poll.total}`}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {post.pollOptions.map((option, idx) => {
                  const chosen = poll.userChoice === idx;
                  const percent = percentages[idx] ?? 0;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => voteInPoll(post.id, idx)}
                      aria-pressed={chosen}
                      className={`relative min-h-[46px] w-full overflow-hidden rounded-m3-md border px-3.5 py-2.5 text-left text-sm transition-[border-color,background-color] duration-150 ${
                        chosen
                          ? 'border-primary bg-surface-container-high font-medium text-on-surface'
                          : 'border-outline-subtle bg-surface-container text-on-surface hover:bg-surface-container-high'
                      }`}
                    >
                      {poll.total > 0 && (
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-y-0 left-0 transition-[opacity] duration-200 ${
                            chosen ? 'bg-primary-container' : 'bg-surface-container-highest'
                          }`}
                          style={{ width: `${percent}%`, opacity: 0.65 }}
                        />
                      )}
                      <span className="relative z-10 flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2">
                          <Icon
                            name={chosen ? 'check_circle' : 'radio_button_unchecked'}
                            filled={chosen}
                            size={18}
                            className={chosen ? 'text-primary' : 'text-on-surface-variant'}
                          />
                          <span className="break-words">{option}</span>
                        </span>
                        {poll.total > 0 && (
                          <span className="shrink-0 font-mono text-xs tabular-nums text-on-surface-variant">
                            {percent}%
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {!userProfile && (
                <p className="m-0 text-xs text-on-surface-variant">
                  Для участия в голосовании и реакциях нужен аккаунт hartov.ru.
                </p>
              )}
            </section>
          )}
        </div>
      )}
    </ContainerTransformModal>
  );
}
