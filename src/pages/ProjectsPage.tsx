import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useContent } from '../shared/content/ContentProvider';
import type { ProjectItem } from '../shared/content/types';
import { M3_SPRING_SPATIAL } from '../shared/theme/motion';
import { ContainerTransformModal } from '../shared/ui/ContainerTransformModal';
import { Icon } from '../shared/ui/Icon';

const STATUS_FILTERS: ReadonlyArray<{
  key: 'all' | ProjectItem['status'];
  label: string;
}> = [
  { key: 'all', label: 'Все' },
  { key: 'completed', label: 'Завершён' },
  { key: 'in-progress', label: 'В работе' },
  { key: 'archived', label: 'Архив' },
];

const STATUS_META: Record<ProjectItem['status'], { label: string; className: string }> = {
  completed: {
    label: 'Завершён',
    className: 'bg-primary-container text-on-primary-container',
  },
  'in-progress': {
    label: 'В работе',
    className: 'bg-tertiary-container text-on-tertiary-container',
  },
  archived: {
    label: 'Архив',
    className: 'bg-surface-container-highest text-on-surface-variant',
  },
};

export function ProjectsPage() {
  const { projects } = useContent();
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectItem['status']>('all');
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return projects;
    return projects.filter((p) => p.status === statusFilter);
  }, [projects, statusFilter]);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h1 className="m-0 font-display text-2xl font-bold text-on-surface sm:text-3xl">
          Проекты
        </h1>
        <p className="m-0 max-w-[60ch] text-sm text-on-surface-variant">
          Веб-приложения и сервисы экосистемы hartov.ru, включая TrackAdvent и MusRoulette. Нажмите
          на карточку, чтобы открыть подробное описание.
        </p>
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Фильтр проектов по статусу">
        {STATUS_FILTERS.map((item) => {
          const active = statusFilter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              aria-pressed={active}
              className={`inline-flex min-h-[40px] items-center rounded-m3-full px-4 text-xs font-medium transition-[background-color,color,border-radius] duration-150 active:rounded-m3-sm sm:text-sm ${
                active
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-m3-lg border border-outline-variant bg-surface-container-low p-6 text-sm text-on-surface-variant">
          Проектов с выбранным статусом пока нет.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => {
            const statusInfo = STATUS_META[project.status];
            return (
              <motion.article
                key={project.id}
                layoutId={`project-card-${project.id}`}
                transition={M3_SPRING_SPATIAL}
                onClick={() => setActiveProject(project)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setActiveProject(project);
                  }
                }}
                className="flex min-w-0 cursor-pointer flex-col justify-between gap-4 rounded-m3-lg border border-outline-variant bg-surface-container-low p-5 transition-[background-color,border-radius] duration-150 hover:bg-surface-container active:rounded-m3-md"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-m3-md bg-primary-container text-on-primary-container">
                      <Icon name={project.icon} size={22} />
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-m3-full px-2.5 py-0.5 text-xs font-medium ${statusInfo.className}`}
                      >
                        {statusInfo.label}
                      </span>
                      <span className="font-mono text-xs text-on-surface-variant">
                        {project.year}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h2 className="m-0 font-display text-lg font-semibold text-on-surface">
                      {project.title}
                    </h2>
                    <p className="mt-1.5 m-0 text-sm leading-relaxed text-on-surface-variant">
                      {project.summary}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {project.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-m3-xs bg-surface-container-high px-2.5 py-0.5 text-xs text-on-surface-variant"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-outline-subtle pt-3.5">
                  {project.internalPath && (
                    <Link
                      to={project.internalPath}
                      onClick={(event) => event.stopPropagation()}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-m3-full bg-primary px-4 py-2 text-xs font-medium text-on-primary transition-[border-radius] duration-150 active:rounded-m3-md"
                    >
                      <Icon name="open_in_browser" size={17} />
                      <span>Открыть</span>
                    </Link>
                  )}

                  {project.demoUrl && (
                    <a
                      href={project.demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(event) => event.stopPropagation()}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-m3-full bg-secondary-container px-4 py-2 text-xs font-medium text-on-secondary-container"
                    >
                      <Icon name="open_in_new" size={16} />
                      <span>Демо</span>
                    </a>
                  )}

                  {project.repoUrl && (
                    <a
                      href={project.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(event) => event.stopPropagation()}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-m3-full border border-outline-variant bg-surface-container px-4 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-high"
                    >
                      <Icon name="code" size={16} />
                      <span>Код</span>
                    </a>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* M3 Container Transform modal for full project details */}
      <ContainerTransformModal
        open={Boolean(activeProject)}
        layoutId={activeProject ? `project-card-${activeProject.id}` : undefined}
        title={activeProject?.title ?? ''}
        subtitle={activeProject ? `${activeProject.year}` : undefined}
        badges={
          activeProject && (
            <>
              <span
                className={`rounded-m3-full px-2.5 py-0.5 text-xs font-medium ${STATUS_META[activeProject.status].className}`}
              >
                {STATUS_META[activeProject.status].label}
              </span>
              {activeProject.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-m3-xs bg-surface-container-highest px-2 py-0.5 text-xs text-on-surface-variant"
                >
                  {tag}
                </span>
              ))}
            </>
          )
        }
        onClose={() => setActiveProject(null)}
        footer={
          activeProject && (
            <div className="flex flex-wrap items-center gap-2.5">
              {activeProject.internalPath && (
                <Link
                  to={activeProject.internalPath}
                  onClick={() => setActiveProject(null)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-primary px-5 py-2 text-sm font-medium text-on-primary transition-[border-radius] duration-150 active:rounded-m3-md"
                >
                  <Icon name="open_in_browser" size={18} />
                  <span>Запустить {activeProject.title}</span>
                </Link>
              )}
              {activeProject.repoUrl && (
                <a
                  href={activeProject.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full border border-outline-variant bg-surface-container-low px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-high"
                >
                  <Icon name="code" size={18} />
                  <span>Репозиторий на GitHub</span>
                </a>
              )}
            </div>
          )
        }
      >
        {activeProject && (
          <div className="flex flex-col gap-3.5 text-sm leading-relaxed text-on-surface sm:text-[15px]">
            {activeProject.details
              .split(/\n{2,}/)
              .map((paragraph) => paragraph.trim())
              .filter(Boolean)
              .map((paragraph, index) => (
                <p key={index} className="m-0 max-w-[65ch]">
                  {paragraph}
                </p>
              ))}
          </div>
        )}
      </ContainerTransformModal>
    </div>
  );
}
