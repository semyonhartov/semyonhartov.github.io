import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useContent } from '../shared/content/ContentProvider';
import {
  formatRuDate,
  POST_REACTION_OPTIONS,
  selectPinnedProjects,
} from '../shared/content/seedData';
import type { NewsPost } from '../shared/content/types';
import { SITE } from '../shared/data/site';
import { M3_SPRING_SPATIAL } from '../shared/theme/motion';
import { Icon } from '../shared/ui/Icon';
import { PostDetailModal } from '../shared/ui/PostDetailModal';
import { ReactionBar } from '../shared/ui/ReactionBar';
import { GitHubWidget } from '../shared/widgets/GitHubWidget';
import { LastFmWidget } from '../shared/widgets/LastFmWidget';

const CORE_TOPICS = ['C++', 'Python', 'Linux', 'SQL', 'Музыка'] as const;

export function HomePage() {
  const { posts, projects, getReactions, toggleReaction } = useContent();
  const [activePost, setActivePost] = useState<NewsPost | null>(null);

  const pinnedProjects = selectPinnedProjects(projects);
  const recentPosts = posts.slice(0, 3);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Author Hero Visor */}
        <section className="flex min-w-0 flex-col justify-between gap-5 rounded-m3-lg border border-outline-variant bg-surface-container-low p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-col gap-3">
            <h1 className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
              {SITE.author}
            </h1>
            <p className="m-0 max-w-[56ch] text-sm leading-relaxed text-on-surface-variant sm:text-base">
              Учусь на 4 курсе ФИИТ Алтайского госуниверситета, пишу код на C++, Python и SQL,
              сижу на CachyOS с Niri и собираю личные веб-инструменты вокруг музыки, медиа и обзоров.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {CORE_TOPICS.map((topic) => (
                <span
                  key={topic}
                  className="rounded-m3-sm bg-surface-container-high px-2.5 py-1 text-xs font-medium text-on-surface-variant"
                >
                  {topic}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/projects"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition-[border-radius,opacity] duration-150 hover:opacity-95 active:rounded-m3-md"
            >
              <Icon name="deployed_code" size={18} />
              <span>Открыть проекты</span>
            </Link>
            <a
              href={SITE.telegram}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-secondary-container px-5 py-2.5 text-sm font-medium text-on-secondary-container transition-[border-radius] duration-150 active:rounded-m3-md"
            >
              <Icon name="send" size={18} />
              <span>Написать в Telegram</span>
            </a>
          </div>
        </section>

        {/* Live External Widgets Stack */}
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          <LastFmWidget />
          <GitHubWidget />
        </div>

        {/* Pinned Projects Tile */}
        <section className="flex min-w-0 flex-col gap-3.5 rounded-m3-lg border border-outline-variant bg-surface-container-low p-4 sm:p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="min-w-0 font-display text-base font-semibold text-on-surface">
              Закреплённые проекты
            </h2>
            <Link
              to="/projects"
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-m3-full px-3 text-xs font-medium text-primary transition-[background-color] duration-150 hover:bg-surface-container-high"
            >
              <span>Все проекты</span>
              <Icon name="chevron_right" size={16} />
            </Link>
          </div>

          <div className="flex flex-col gap-2.5">
            {pinnedProjects.length === 0 ? (
              <div className="rounded-m3-md bg-surface-container p-4 text-xs leading-relaxed text-on-surface-variant">
                Закреплённых проектов пока нет — откройте полный каталог проектов.
              </div>
            ) : (
              pinnedProjects.map((project) => {
                const externalUrl = project.demoUrl || project.repoUrl;
                const cardContent = (
                  <>
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-md bg-primary-container text-on-primary-container">
                      <Icon name={project.icon} size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-sm font-semibold text-on-surface">
                        {project.title}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-xs text-on-surface-variant">
                        {project.summary}
                      </span>
                    </span>
                    <Icon
                      name={project.internalPath || !externalUrl ? 'chevron_right' : 'open_in_new'}
                      size={18}
                      className="shrink-0 text-on-surface-variant"
                    />
                  </>
                );

                if (project.internalPath) {
                  return (
                    <Link
                      key={project.id}
                      to={project.internalPath}
                      className="flex min-h-[64px] items-center gap-3 rounded-m3-md bg-surface-container p-3 transition-[background-color,border-radius] duration-150 hover:bg-surface-container-high active:rounded-m3-sm"
                    >
                      {cardContent}
                    </Link>
                  );
                }

                if (externalUrl) {
                  return (
                    <a
                      key={project.id}
                      href={externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[64px] items-center gap-3 rounded-m3-md bg-surface-container p-3 transition-[background-color,border-radius] duration-150 hover:bg-surface-container-high active:rounded-m3-sm"
                    >
                      {cardContent}
                    </a>
                  );
                }

                return (
                  <Link
                    key={project.id}
                    to="/projects"
                    className="flex min-h-[64px] items-center gap-3 rounded-m3-md bg-surface-container p-3 transition-[background-color,border-radius] duration-150 hover:bg-surface-container-high active:rounded-m3-sm"
                  >
                    {cardContent}
                  </Link>
                );
              })
            )}
          </div>
        </section>

        {/* Latest News Bento Tile */}
        <section className="flex min-w-0 flex-col gap-3.5 rounded-m3-lg border border-outline-variant bg-surface-container-low p-4 sm:p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="min-w-0 font-display text-base font-semibold text-on-surface">
              Последние записи
            </h2>
            <Link
              to="/news"
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-m3-full px-3 text-xs font-medium text-primary transition-[background-color] duration-150 hover:bg-surface-container-high"
            >
              <span>Вся лента</span>
              <Icon name="chevron_right" size={16} />
            </Link>
          </div>

          <div className="flex flex-col gap-2.5">
            {recentPosts.length === 0 ? (
              <div className="rounded-m3-md bg-surface-container p-5 text-sm leading-relaxed text-on-surface-variant">
                Публикаций пока нет — новые записи появятся здесь сразу после публикации.
              </div>
            ) : (
              recentPosts.map((post) => (
                <motion.article
                  key={post.id}
                  layoutId={`home-post-${post.id}`}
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
                  className="flex cursor-pointer flex-col gap-2.5 rounded-m3-md border border-outline-subtle bg-surface-container p-4 transition-[background-color,border-radius] duration-150 hover:bg-surface-container-high active:rounded-m3-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-m3-xs bg-secondary-container px-2 py-0.5 text-[11px] font-medium text-on-secondary-container"
                        >
                          {tag}
                        </span>
                      ))}
                      {post.pollOptions && (
                        <span className="inline-flex items-center gap-1 rounded-m3-xs bg-tertiary-container px-2 py-0.5 text-[11px] font-medium text-on-tertiary-container">
                          <Icon name="poll" size={13} />
                          <span>Опрос</span>
                        </span>
                      )}
                    </div>
                    <time className="text-xs text-on-surface-variant" dateTime={post.createdAt}>
                      {formatRuDate(post.createdAt)}
                    </time>
                  </div>

                  <h3 className="m-0 font-display text-sm font-semibold text-on-surface sm:text-base">
                    {post.title}
                  </h3>
                  <p className="m-0 line-clamp-2 text-xs leading-relaxed text-on-surface-variant sm:text-sm">
                    {post.summary}
                  </p>

                  <div className="pt-1">
                    <ReactionBar
                      compact
                      reactions={getReactions('post', post.id, POST_REACTION_OPTIONS)}
                      onToggle={(emoji) => toggleReaction('post', post.id, emoji)}
                    />
                  </div>
                </motion.article>
              ))
            )}
          </div>
        </section>
      </div>

      <PostDetailModal
        post={activePost}
        layoutIdPrefix="home-post"
        onClose={() => setActivePost(null)}
      />
    </div>
  );
}
