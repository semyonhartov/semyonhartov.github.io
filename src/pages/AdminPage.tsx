import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Navigate } from 'react-router-dom';
import migrationSql from '../../sql/202612300001_main_site_cms.sql?raw';
import authSql from '../../sql/202612300002_auth_nickname_and_otp.sql?raw';
import restoreCreativeSql from '../../sql/restore_creative.sql?raw';
import { resolveAdminRouteAccess } from '../shared/auth/authHelpers';
import { useAuth } from '../shared/auth/AuthProvider';
import { hasStoredSupabaseSession, isSupabaseConfigured } from '../shared/auth/supabaseClient';
import {
  isUuid,
  type CreativeDraft,
  type EnergyDraft,
  type LinkDraft,
  type PlatformDraft,
  type PostDraft,
  type ProjectDraft,
  type SetupDraft,
} from '../shared/content/adminValidators';
import { useContent, type CrudResult } from '../shared/content/ContentProvider';
import { formatRuDate } from '../shared/content/seedData';
import type {
  CreativeItem,
  EnergyDrinkItem,
  NewsPost,
  PlatformItem,
  ProjectItem,
  SetupGroup,
  UsefulLinkItem,
} from '../shared/content/types';
import { M3_SPRING_SNAPPY } from '../shared/theme/motion';
import { ContainerTransformModal } from '../shared/ui/ContainerTransformModal';
import { Icon } from '../shared/ui/Icon';
import {
  CreativeEditorForm,
  EnergyEditorForm,
  LinkEditorForm,
  PlatformEditorForm,
  PostEditorForm,
  ProjectEditorForm,
  SetupEditorForm,
} from './admin/AdminForms';

type AdminTab = 'posts' | 'energy' | 'links' | 'projects' | 'about' | 'creative' | 'database';

type EditorState =
  | { kind: 'post'; existingId?: string; initial: PostDraft }
  | { kind: 'energy'; existingId?: string; initial: EnergyDraft }
  | { kind: 'link'; existingId?: string; initial: LinkDraft }
  | { kind: 'project'; existingId?: string; initial: ProjectDraft }
  | { kind: 'platform'; existingId?: string; initial: PlatformDraft }
  | { kind: 'setup'; existingId?: string; initial: SetupDraft }
  | { kind: 'creative'; existingId?: string; initial: CreativeDraft }
  | null;

const TABS: ReadonlyArray<{ id: AdminTab; label: string; icon: string }> = [
  { id: 'posts', label: 'Посты', icon: 'newspaper' },
  { id: 'energy', label: 'Энергетики', icon: 'bolt' },
  { id: 'links', label: 'Ссылки', icon: 'bookmarks' },
  { id: 'projects', label: 'Проекты', icon: 'deployed_code' },
  { id: 'about', label: 'О себе', icon: 'person' },
  { id: 'creative', label: 'Творчество', icon: 'palette' },
  { id: 'database', label: 'База данных', icon: 'database' },
];

function DeleteConfirmControl({
  itemId,
  confirmingId,
  onRequest,
  onCancel,
  onConfirm,
}: {
  itemId: string;
  confirmingId: string | null;
  onRequest: (id: string) => void;
  onCancel: () => void;
  onConfirm: (id: string) => void;
}) {
  if (confirmingId === itemId) {
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onConfirm(itemId)}
          className="inline-flex min-h-[40px] items-center rounded-m3-full bg-error px-3 text-xs font-medium text-on-error"
        >
          Удалить
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[40px] items-center rounded-m3-full bg-surface-container-high px-3 text-xs font-medium text-on-surface"
        >
          Отмена
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onRequest(itemId)}
      aria-label="Удалить запись"
      title="Удалить"
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-full text-on-surface-variant transition-[background-color,color] duration-150 hover:bg-error-container hover:text-on-error-container"
    >
      <Icon name="delete" size={19} />
    </button>
  );
}

export default function AdminPage() {
  const { userProfile, session, authLoading } = useAuth();
  const content = useContent();
  const hasLiveDbSession = Boolean(isSupabaseConfigured && session);

  const [activeTab, setActiveTab] = useState<AdminTab>('posts');
  const [aboutSubTab, setAboutSubTab] = useState<'platforms' | 'setup'>('platforms');
  const [searchQuery, setSearchQuery] = useState('');
  const [editor, setEditor] = useState<EditorState>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [seedBusy, setSeedBusy] = useState(false);
  const [restoreCreativeBusy, setRestoreCreativeBusy] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);
  const [authSqlCopied, setAuthSqlCopied] = useState(false);
  const [creativeSqlCopied, setCreativeSqlCopied] = useState(false);

  const access = resolveAdminRouteAccess({
    authLoading,
    hasStoredSession: hasStoredSupabaseSession(),
    role: userProfile?.role ?? null,
  });

  const filteredEnergy = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return content.energyDrinks;
    return content.energyDrinks.filter(
      (d) => d.name.toLowerCase().includes(q) || d.brand.toLowerCase().includes(q),
    );
  }, [content.energyDrinks, searchQuery]);

  if (access === 'redirect') {
    return <Navigate replace to="/" />;
  }

  if (access === 'wait') {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center text-sm text-on-surface-variant">
        Проверка прав доступа...
      </div>
    );
  }

  function showStatus(kind: 'success' | 'error' | 'info', text: string) {
    setStatusBanner({ kind, text });
  }

  async function runSave(action: Promise<CrudResult>, successText: string): Promise<CrudResult> {
    const res = await action;
    if (!res.error) {
      setEditor(null);
      showStatus('success', successText);
    }
    return res;
  }

  async function runDelete(action: Promise<CrudResult>, successText: string) {
    const res = await action;
    setConfirmDeleteId(null);
    if (res.error) {
      showStatus('error', res.error);
    } else {
      showStatus('info', successText);
    }
  }

  function openNewPost() {
    setEditor({
      kind: 'post',
      initial: {
        title: '',
        content: '',
        tags: ['Новости'],
        hasPoll: false,
        pollOptions: ['', ''],
        isPublished: true,
      },
    });
  }

  function openEditPost(post: NewsPost) {
    setEditor({
      kind: 'post',
      existingId: post.id,
      initial: {
        title: post.title,
        content: post.content,
        tags: post.tags,
        hasPoll: Boolean(post.pollOptions && post.pollOptions.length >= 2),
        pollOptions: post.pollOptions ? [...post.pollOptions] : ['', ''],
        isPublished: post.isPublished,
      },
    });
  }

  function openNewEnergy() {
    setEditor({
      kind: 'energy',
      initial: { brand: '', name: '', rating: 5, note: '', imageUrl: '', externalUrl: '' },
    });
  }

  function openEditEnergy(drink: EnergyDrinkItem) {
    setEditor({
      kind: 'energy',
      existingId: drink.id,
      initial: {
        brand: drink.brand,
        name: drink.name,
        rating: drink.rating,
        note: drink.note ?? '',
        imageUrl: drink.imageUrl,
        externalUrl: drink.externalUrl ?? '',
      },
    });
  }

  function openNewLink() {
    setEditor({
      kind: 'link',
      initial: { title: '', url: '', category: 'Разработка', description: '', details: '' },
    });
  }

  function openEditLink(link: UsefulLinkItem) {
    setEditor({
      kind: 'link',
      existingId: link.id,
      initial: {
        title: link.title,
        url: link.url,
        category: link.category,
        description: link.description,
        details: link.details ?? '',
      },
    });
  }

  function openNewProject() {
    setEditor({
      kind: 'project',
      initial: {
        title: '',
        summary: '',
        details: '',
        tags: [],
        status: 'in-progress',
        year: new Date().getFullYear(),
        icon: 'deployed_code',
        internalPath: '',
        demoUrl: '',
        repoUrl: '',
        pinned: false,
        sortOrder: content.projects.length,
      },
    });
  }

  function openEditProject(project: ProjectItem, index: number) {
    setEditor({
      kind: 'project',
      existingId: project.id,
      initial: {
        title: project.title,
        summary: project.summary,
        details: project.details,
        tags: project.tags,
        status: project.status,
        year: project.year,
        icon: project.icon,
        internalPath: project.internalPath ?? '',
        demoUrl: project.demoUrl ?? '',
        repoUrl: project.repoUrl ?? '',
        pinned: Boolean(project.pinned),
        sortOrder: index,
      },
    });
  }

  async function toggleProjectPinned(project: ProjectItem, index: number) {
    const nextPinned = !project.pinned;
    const res = await content.saveProject(
      {
        title: project.title,
        summary: project.summary,
        details: project.details,
        tags: project.tags,
        status: project.status,
        year: project.year,
        icon: project.icon,
        internalPath: project.internalPath ?? '',
        demoUrl: project.demoUrl ?? '',
        repoUrl: project.repoUrl ?? '',
        pinned: nextPinned,
        sortOrder: index,
      },
      project.id,
    );
    if (res.error) {
      showStatus('error', res.error);
    } else {
      showStatus(
        'success',
        nextPinned ? 'Проект закреплён на главной странице' : 'Проект убран с главной страницы',
      );
    }
  }

  function openNewPlatform() {
    setEditor({
      kind: 'platform',
      initial: {
        name: '',
        username: '',
        url: '',
        description: '',
        icon: 'link',
        sortOrder: content.platforms.length,
      },
    });
  }

  function openEditPlatform(platform: PlatformItem, index: number) {
    setEditor({
      kind: 'platform',
      existingId: platform.id,
      initial: {
        name: platform.name,
        username: platform.username,
        url: platform.url,
        description: platform.description,
        icon: platform.icon,
        sortOrder: index,
      },
    });
  }

  function openNewSetup() {
    setEditor({
      kind: 'setup',
      initial: {
        category: '',
        icon: 'computer',
        summary: '',
        items: [{ label: '', value: '' }],
        sortOrder: content.setupGroups.length,
      },
    });
  }

  function openEditSetup(group: SetupGroup, index: number) {
    setEditor({
      kind: 'setup',
      existingId: group.id,
      initial: {
        category: group.category,
        icon: group.icon,
        summary: group.summary,
        items: group.items.map((it) => ({ ...it })),
        sortOrder: index,
      },
    });
  }

  function openNewCreative() {
    setEditor({
      kind: 'creative',
      initial: {
        title: '',
        category: 'video',
        provider: 'YouTube',
        url: '',
        embedUrl: '',
        icon: 'smart_display',
        description: '',
        sortOrder: content.creative.length,
      },
    });
  }

  function openEditCreative(item: CreativeItem, index: number) {
    setEditor({
      kind: 'creative',
      existingId: item.id,
      initial: {
        title: item.title,
        category: item.category,
        provider: item.provider,
        url: item.url,
        embedUrl: item.embedUrl ?? '',
        icon: item.icon,
        description: item.description,
        sortOrder: index,
      },
    });
  }

  async function handleSeedDatabase() {
    setSeedBusy(true);
    try {
      const res = await content.seedDatabaseFromLocal();
      if (res.error) {
        showStatus('error', `Ошибка импорта: ${res.error}`);
      } else if (res.inserted === 0) {
        showStatus('info', 'Все таблицы Supabase уже заполнены.');
      } else {
        showStatus('success', `Импортировано записей в Supabase: ${res.inserted}`);
      }
    } finally {
      setSeedBusy(false);
    }
  }

  async function handleRestoreCreative() {
    setRestoreCreativeBusy(true);
    try {
      const res = await content.restoreCreativeFromSeed();
      if (res.error) {
        showStatus('error', `Ошибка восстановления: ${res.error}`);
      } else if (res.inserted === 0) {
        showStatus('info', 'Все стартовые материалы «Творчества» уже на месте.');
      } else {
        showStatus('success', `Восстановлено стартовых материалов: ${res.inserted}`);
      }
    } finally {
      setRestoreCreativeBusy(false);
    }
  }

  function copyMigrationSql() {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(migrationSql).then(() => {
        setSqlCopied(true);
        window.setTimeout(() => setSqlCopied(false), 2000);
      });
    }
  }

  function copyAuthSql() {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(authSql).then(() => {
        setAuthSqlCopied(true);
        window.setTimeout(() => setAuthSqlCopied(false), 2000);
      });
    }
  }

  function copyRestoreCreativeSql() {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(restoreCreativeSql).then(() => {
        setCreativeSqlCopied(true);
        window.setTimeout(() => setCreativeSqlCopied(false), 2000);
      });
    }
  }

  const editorTitle = !editor
    ? ''
    : editor.kind === 'post'
      ? editor.existingId
        ? 'Редактирование поста'
        : 'Новый пост'
      : editor.kind === 'energy'
        ? editor.existingId
          ? 'Редактирование энергетика'
          : 'Новый энергетик'
        : editor.kind === 'link'
          ? editor.existingId
            ? 'Редактирование ссылки'
            : 'Новая ссылка'
          : editor.kind === 'project'
            ? editor.existingId
              ? 'Редактирование проекта'
              : 'Новый проект'
            : editor.kind === 'platform'
              ? editor.existingId
                ? 'Редактирование платформы'
                : 'Новая платформа'
              : editor.kind === 'setup'
                ? editor.existingId
                  ? 'Редактирование сетапа'
                  : 'Новая категория сетапа'
                : editor.existingId
                  ? 'Редактирование материала'
                  : 'Новый материал';

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="m-0 font-display text-2xl font-bold text-on-surface sm:text-3xl">
            Админ-панель
          </h1>
          <p className="mt-1 m-0 text-sm text-on-surface-variant">
            Прямое управление контентом hartov.ru через Supabase без правки JSON и коммитов.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-m3-sm px-3 text-xs font-medium ${
              hasLiveDbSession
                ? 'bg-primary-container text-on-primary-container'
                : 'bg-tertiary-container text-on-tertiary-container'
            }`}
          >
            <Icon name={hasLiveDbSession ? 'cloud_done' : 'developer_mode'} size={16} />
            <span>{hasLiveDbSession ? 'Supabase подключён' : 'Локальный DEV-режим'}</span>
          </span>

          <button
            type="button"
            onClick={() => void content.refreshContent()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-m3-full border border-outline-variant bg-surface-container-low px-3.5 text-xs font-medium text-on-surface hover:bg-surface-container-high"
          >
            <Icon name="refresh" size={17} />
            <span>Обновить</span>
          </button>
        </div>
      </header>

      {/* Status notification */}
      {statusBanner && (
        <div
          role={statusBanner.kind === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-m3-md px-4 py-3 text-sm ${
            statusBanner.kind === 'error'
              ? 'bg-error-container text-on-error-container'
              : 'bg-secondary-container text-on-secondary-container'
          }`}
        >
          <span className="min-w-0 flex-1">{statusBanner.text}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            aria-label="Скрыть статус"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-m3-full hover:bg-surface-container-high"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      )}

      {/* Section Tabs */}
      <div
        className="flex flex-wrap gap-1.5 rounded-m3-lg border border-outline-variant bg-surface-container-low p-1.5"
        role="tablist"
        aria-label="Разделы админ-панели"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab.id);
                setConfirmDeleteId(null);
              }}
              className={`relative inline-flex min-h-[42px] items-center gap-1.5 rounded-m3-full px-3.5 text-xs font-medium transition-[color] duration-150 sm:text-sm ${
                active ? 'text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="admin-section-tab"
                  transition={M3_SPRING_SNAPPY}
                  className="absolute inset-0 rounded-m3-full bg-primary"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                <Icon name={tab.icon} filled={active} size={17} />
                <span>{tab.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB: POSTS */}
      {activeTab === 'posts' && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 font-display text-lg font-semibold text-on-surface">
              Посты новостей ({content.allPosts.length})
            </h2>
            <button
              type="button"
              onClick={openNewPost}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-primary px-5 text-sm font-medium text-on-primary transition-[border-radius] duration-150 active:rounded-m3-md"
            >
              <Icon name="add" size={18} />
              <span>Новый пост</span>
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            {content.allPosts.map((post) => (
              <article
                key={post.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    {!post.isPublished && (
                      <span className="rounded-m3-xs bg-tertiary-container px-2 py-0.5 text-[11px] font-medium text-on-tertiary-container">
                        Черновик
                      </span>
                    )}
                    {post.pollOptions && (
                      <span className="rounded-m3-xs bg-secondary-container px-2 py-0.5 text-[11px] font-medium text-on-secondary-container">
                        Опрос ({post.pollOptions.length})
                      </span>
                    )}
                    {post.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-m3-xs bg-surface-container-high px-2 py-0.5 text-[11px] text-on-surface-variant"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <h3 className="m-0 font-display text-sm font-semibold text-on-surface sm:text-base">
                    {post.title}
                  </h3>
                  <p className="mt-1 m-0 text-xs text-on-surface-variant">
                    {formatRuDate(post.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditPost(post)}
                    aria-label={`Редактировать ${post.title}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-m3-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                  >
                    <Icon name="edit" size={19} />
                  </button>
                  <DeleteConfirmControl
                    itemId={post.id}
                    confirmingId={confirmDeleteId}
                    onRequest={setConfirmDeleteId}
                    onCancel={() => setConfirmDeleteId(null)}
                    onConfirm={(id) => void runDelete(content.deletePost(id), 'Пост удалён')}
                  />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* TAB: ENERGY DRINKS */}
      {activeTab === 'energy' && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 font-display text-lg font-semibold text-on-surface">
              Энергетики ({content.energyDrinks.length})
            </h2>
            <button
              type="button"
              onClick={openNewEnergy}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-primary px-5 text-sm font-medium text-on-primary transition-[border-radius] duration-150 active:rounded-m3-md"
            >
              <Icon name="add" size={18} />
              <span>Добавить напиток</span>
            </button>
          </div>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Фильтр по бренду или названию..."
            aria-label="Фильтр энергетиков"
            className="min-h-[44px] w-full rounded-m3-full border border-outline-variant bg-surface-container-low px-4 text-base text-on-surface placeholder:text-on-surface-variant placeholder:opacity-65 focus:border-primary focus:outline-none sm:max-w-[380px] sm:text-sm"
          />

          <div className="flex flex-col gap-2">
            {filteredEnergy.map((drink) => (
              <article
                key={drink.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low px-4 py-3"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="shrink-0 rounded-m3-sm bg-primary-container px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-on-primary-container">
                    {drink.rating}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-on-surface">
                      {drink.brand} — {drink.name}
                    </div>
                    {drink.note && (
                      <div className="truncate text-xs text-on-surface-variant">{drink.note}</div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditEnergy(drink)}
                    aria-label={`Редактировать ${drink.name}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-m3-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                  >
                    <Icon name="edit" size={19} />
                  </button>
                  <DeleteConfirmControl
                    itemId={drink.id}
                    confirmingId={confirmDeleteId}
                    onRequest={setConfirmDeleteId}
                    onCancel={() => setConfirmDeleteId(null)}
                    onConfirm={(id) =>
                      void runDelete(content.deleteEnergyDrink(id), 'Напиток удалён')
                    }
                  />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* TAB: USEFUL LINKS */}
      {activeTab === 'links' && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 font-display text-lg font-semibold text-on-surface">
              Полезные ссылки ({content.usefulLinks.length})
            </h2>
            <button
              type="button"
              onClick={openNewLink}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-primary px-5 text-sm font-medium text-on-primary transition-[border-radius] duration-150 active:rounded-m3-md"
            >
              <Icon name="add" size={18} />
              <span>Добавить ссылку</span>
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            {content.usefulLinks.map((link) => (
              <article
                key={link.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-semibold text-on-surface">
                      {link.title}
                    </span>
                    <span className="rounded-m3-xs bg-surface-container-high px-2 py-0.5 text-xs text-on-surface-variant">
                      {link.category}
                    </span>
                  </div>
                  <p className="m-0 truncate font-mono text-xs text-primary">{link.url}</p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditLink(link)}
                    aria-label={`Редактировать ${link.title}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-m3-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                  >
                    <Icon name="edit" size={19} />
                  </button>
                  <DeleteConfirmControl
                    itemId={link.id}
                    confirmingId={confirmDeleteId}
                    onRequest={setConfirmDeleteId}
                    onCancel={() => setConfirmDeleteId(null)}
                    onConfirm={(id) =>
                      void runDelete(content.deleteUsefulLink(id), 'Ссылка удалена')
                    }
                  />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* TAB: PROJECTS */}
      {activeTab === 'projects' && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 font-display text-lg font-semibold text-on-surface">
              Проекты ({content.projects.length})
            </h2>
            <button
              type="button"
              onClick={openNewProject}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-primary px-5 text-sm font-medium text-on-primary transition-[border-radius] duration-150 active:rounded-m3-md"
            >
              <Icon name="add" size={18} />
              <span>Новый проект</span>
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            {content.projects.map((project, index) => (
              <article
                key={project.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low p-4"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-md bg-primary-container text-on-primary-container">
                    <Icon name={project.icon} size={20} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-semibold text-on-surface">
                        {project.title}
                      </span>
                      {project.pinned && (
                        <span className="rounded-m3-xs bg-secondary-container px-2 py-0.5 text-[11px] font-medium text-on-secondary-container">
                          На главной
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 m-0 line-clamp-2 text-xs text-on-surface-variant">
                      {project.summary}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void toggleProjectPinned(project, index)}
                    aria-pressed={Boolean(project.pinned)}
                    aria-label={
                      project.pinned
                        ? `Убрать ${project.title} с главной`
                        : `Закрепить ${project.title} на главной`
                    }
                    title={project.pinned ? 'Убрать с главной' : 'Закрепить на главной'}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-m3-full transition-[background-color,color] duration-150 ${
                      project.pinned
                        ? 'bg-secondary-container text-on-secondary-container hover:bg-primary-container hover:text-on-primary-container'
                        : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                    }`}
                  >
                    <Icon name="keep" filled={Boolean(project.pinned)} size={19} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditProject(project, index)}
                    aria-label={`Редактировать ${project.title}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-m3-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                  >
                    <Icon name="edit" size={19} />
                  </button>
                  <DeleteConfirmControl
                    itemId={project.id}
                    confirmingId={confirmDeleteId}
                    onRequest={setConfirmDeleteId}
                    onCancel={() => setConfirmDeleteId(null)}
                    onConfirm={(id) => void runDelete(content.deleteProject(id), 'Проект удалён')}
                  />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* TAB: ABOUT (PLATFORMS + SETUP) */}
      {activeTab === 'about' && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-m3-full bg-surface-container p-1">
              <button
                type="button"
                onClick={() => setAboutSubTab('platforms')}
                className={`min-h-[38px] rounded-m3-full px-4 text-xs font-medium transition-[background-color,color] duration-150 ${
                  aboutSubTab === 'platforms'
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'text-on-surface-variant'
                }`}
              >
                Платформы ({content.platforms.length})
              </button>
              <button
                type="button"
                onClick={() => setAboutSubTab('setup')}
                className={`min-h-[38px] rounded-m3-full px-4 text-xs font-medium transition-[background-color,color] duration-150 ${
                  aboutSubTab === 'setup'
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'text-on-surface-variant'
                }`}
              >
                Сетап ({content.setupGroups.length})
              </button>
            </div>

            <button
              type="button"
              onClick={aboutSubTab === 'platforms' ? openNewPlatform : openNewSetup}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-primary px-5 text-sm font-medium text-on-primary transition-[border-radius] duration-150 active:rounded-m3-md"
            >
              <Icon name="add" size={18} />
              <span>{aboutSubTab === 'platforms' ? 'Новая платформа' : 'Новая категория'}</span>
            </button>
          </div>

          {aboutSubTab === 'platforms' ? (
            <div className="flex flex-col gap-2.5">
              {content.platforms.map((platform, index) => (
                <article
                  key={platform.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low p-4"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-md bg-secondary-container text-on-secondary-container">
                      <Icon name={platform.icon} size={20} />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-on-surface">
                        {platform.name} ({platform.username})
                      </div>
                      <div className="truncate font-mono text-xs text-on-surface-variant">
                        {platform.url}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditPlatform(platform, index)}
                      aria-label={`Редактировать ${platform.name}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-m3-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                    >
                      <Icon name="edit" size={19} />
                    </button>
                    <DeleteConfirmControl
                      itemId={platform.id}
                      confirmingId={confirmDeleteId}
                      onRequest={setConfirmDeleteId}
                      onCancel={() => setConfirmDeleteId(null)}
                      onConfirm={(id) =>
                        void runDelete(content.deletePlatform(id), 'Платформа удалена')
                      }
                    />
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {content.setupGroups.map((group, index) => (
                <article
                  key={group.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low p-4"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-md bg-secondary-container text-on-secondary-container">
                      <Icon name={group.icon} size={20} />
                    </span>
                    <div className="min-w-0">
                      <div className="font-display text-sm font-semibold text-on-surface">
                        {group.category}
                      </div>
                      <div className="truncate text-xs text-on-surface-variant">
                        {group.items.length} позиций: {group.summary}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditSetup(group, index)}
                      aria-label={`Редактировать ${group.category}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-m3-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                    >
                      <Icon name="edit" size={19} />
                    </button>
                    <DeleteConfirmControl
                      itemId={group.id}
                      confirmingId={confirmDeleteId}
                      onRequest={setConfirmDeleteId}
                      onCancel={() => setConfirmDeleteId(null)}
                      onConfirm={(id) =>
                        void runDelete(content.deleteSetupGroup(id), 'Категория сетапа удалена')
                      }
                    />
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB: CREATIVE */}
      {activeTab === 'creative' && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 font-display text-lg font-semibold text-on-surface">
              Творчество ({content.creative.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={restoreCreativeBusy}
                onClick={() => void handleRestoreCreative()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full border border-outline-variant bg-surface-container px-4 text-xs font-medium text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-high active:rounded-m3-md disabled:opacity-50 sm:text-sm"
              >
                <Icon name="restore" size={18} />
                <span>
                  {restoreCreativeBusy ? 'Восстанавливаем...' : 'Восстановить стартовые материалы'}
                </span>
              </button>
              <button
                type="button"
                onClick={copyAuthSql}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full border border-outline-variant bg-surface-container px-4 text-sm font-medium text-on-surface hover:bg-surface-container-high"
              >
                <Icon name={authSqlCopied ? 'check' : 'content_copy'} size={18} />
                <span>
                  {authSqlCopied ? 'SQL скопирован' : 'Скопировать SQL для Auth (никнеймы)'}
                </span>
              </button>

              <button
                type="button"
                onClick={copyRestoreCreativeSql}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full border border-outline-variant bg-surface-container-low px-4 text-xs font-medium text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-high active:rounded-m3-md sm:text-sm"
              >
                <Icon name={creativeSqlCopied ? 'check' : 'content_copy'} size={17} />
                <span>
                  {creativeSqlCopied ? 'SQL скопирован' : 'Скопировать SQL для Творчества'}
                </span>
              </button>
              <button
                type="button"
                onClick={openNewCreative}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-primary px-5 text-sm font-medium text-on-primary transition-[border-radius] duration-150 active:rounded-m3-md"
              >
                <Icon name="add" size={18} />
                <span>Новый материал</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {content.creative.map((item, index) => (
              <article
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-semibold text-on-surface">
                      {item.title}
                    </span>
                    <span className="rounded-m3-xs bg-surface-container-high px-2 py-0.5 text-xs text-on-surface-variant">
                      {item.provider}
                    </span>
                  </div>
                  <p className="mt-0.5 m-0 truncate text-xs text-on-surface-variant">
                    {item.description}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditCreative(item, index)}
                    aria-label={`Редактировать ${item.title}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-m3-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                  >
                    <Icon name="edit" size={19} />
                  </button>
                  <DeleteConfirmControl
                    itemId={item.id}
                    confirmingId={confirmDeleteId}
                    onRequest={setConfirmDeleteId}
                    onCancel={() => setConfirmDeleteId(null)}
                    onConfirm={(id) =>
                      void runDelete(content.deleteCreativeItem(id), 'Материал удалён')
                    }
                  />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* TAB: DATABASE STATUS & MIGRATION */}
      {activeTab === 'database' && (
        <section className="flex flex-col gap-4">
          <div className="rounded-m3-lg border border-outline-variant bg-surface-container-low p-5">
            <h2 className="m-0 font-display text-base font-semibold text-on-surface">
              Статус таблиц Supabase основного сайта
            </h2>
            <p className="mt-1.5 m-0 text-sm text-on-surface-variant">
              Если таблица пуста или ещё не создана, сайт автоматически показывает встроенные
              стартовые данные без ошибок. Таблицы TrackAdvent не изменяются.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {(
                [
                  ['posts', 'Посты', content.dbSourceStatus.posts],
                  ['energy_drinks', 'Энергетики', content.dbSourceStatus.energyDrinks],
                  ['useful_links', 'Ссылки', content.dbSourceStatus.usefulLinks],
                  ['projects', 'Проекты', content.dbSourceStatus.projects],
                  ['about_platforms', 'Платформы', content.dbSourceStatus.platforms],
                  ['about_setup', 'Сетап', content.dbSourceStatus.setupGroups],
                  ['creative', 'Творчество', content.dbSourceStatus.creative],
                ] as const
              ).map(([key, label, fromDb]) => (
                <div
                  key={key}
                  className="flex flex-col gap-1 rounded-m3-md bg-surface-container p-3"
                >
                  <span className="text-xs font-medium text-on-surface">{label}</span>
                  <span
                    className={`font-mono text-[11px] ${
                      fromDb ? 'text-primary' : 'text-on-surface-variant'
                    }`}
                  >
                    {fromDb ? 'Supabase live' : 'Локальный seed'}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={seedBusy || !hasLiveDbSession}
                onClick={() => void handleSeedDatabase()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-primary px-5 text-sm font-medium text-on-primary transition-[border-radius,opacity] duration-150 active:rounded-m3-md disabled:opacity-50"
              >
                <Icon name="cloud_upload" size={18} />
                <span>
                  {seedBusy
                    ? 'Импортируем...'
                    : 'Импортировать стартовые данные в Supabase'}
                </span>
              </button>

              <button
                type="button"
                onClick={copyMigrationSql}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full border border-outline-variant bg-surface-container px-4 text-sm font-medium text-on-surface hover:bg-surface-container-high"
              >
                <Icon name={sqlCopied ? 'check' : 'content_copy'} size={18} />
                <span>{sqlCopied ? 'SQL скопирован' : 'Скопировать SQL-миграцию'}</span>
              </button>

              <button
                type="button"
                onClick={copyAuthSql}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full border border-outline-variant bg-surface-container px-4 text-sm font-medium text-on-surface hover:bg-surface-container-high"
              >
                <Icon name={authSqlCopied ? 'check' : 'content_copy'} size={18} />
                <span>
                  {authSqlCopied ? 'SQL скопирован' : 'Скопировать SQL для Auth (никнеймы)'}
                </span>
              </button>

              <button
                type="button"
                onClick={copyRestoreCreativeSql}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full border border-outline-variant bg-surface-container px-4 text-sm font-medium text-on-surface hover:bg-surface-container-high"
              >
                <Icon name={creativeSqlCopied ? 'check' : 'content_copy'} size={18} />
                <span>
                  {creativeSqlCopied ? 'SQL скопирован' : 'Скопировать SQL для Творчества'}
                </span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Unified Editor Modal / Mobile Bottom Sheet */}
      <ContainerTransformModal
        open={Boolean(editor)}
        title={editorTitle}
        subtitle={
          editor?.existingId && hasLiveDbSession && !isUuid(editor.existingId)
            ? 'Запись из локального seed — при сохранении будет создана новая строка в Supabase.'
            : undefined
        }
        onClose={() => setEditor(null)}
      >
        {editor?.kind === 'post' && (
          <PostEditorForm
            key={editor.existingId ?? 'new-post'}
            initial={editor.initial}
            onCancel={() => setEditor(null)}
            onSubmit={(draft) =>
              runSave(
                content.savePost(draft, editor.existingId),
                editor.existingId ? 'Пост обновлён' : 'Пост создан',
              )
            }
          />
        )}
        {editor?.kind === 'energy' && (
          <EnergyEditorForm
            key={editor.existingId ?? 'new-energy'}
            initial={editor.initial}
            onCancel={() => setEditor(null)}
            onSubmit={(draft) =>
              runSave(
                content.saveEnergyDrink(draft, editor.existingId),
                editor.existingId ? 'Напиток обновлён' : 'Напиток добавлен',
              )
            }
          />
        )}
        {editor?.kind === 'link' && (
          <LinkEditorForm
            key={editor.existingId ?? 'new-link'}
            initial={editor.initial}
            onCancel={() => setEditor(null)}
            onSubmit={(draft) =>
              runSave(
                content.saveUsefulLink(draft, editor.existingId),
                editor.existingId ? 'Ссылка обновлена' : 'Ссылка добавлена',
              )
            }
          />
        )}
        {editor?.kind === 'project' && (
          <ProjectEditorForm
            key={editor.existingId ?? 'new-project'}
            initial={editor.initial}
            onCancel={() => setEditor(null)}
            onSubmit={(draft) =>
              runSave(
                content.saveProject(draft, editor.existingId),
                editor.existingId ? 'Проект обновлён' : 'Проект добавлен',
              )
            }
          />
        )}
        {editor?.kind === 'platform' && (
          <PlatformEditorForm
            key={editor.existingId ?? 'new-platform'}
            initial={editor.initial}
            onCancel={() => setEditor(null)}
            onSubmit={(draft) =>
              runSave(
                content.savePlatform(draft, editor.existingId),
                editor.existingId ? 'Платформа обновлена' : 'Платформа добавлена',
              )
            }
          />
        )}
        {editor?.kind === 'setup' && (
          <SetupEditorForm
            key={editor.existingId ?? 'new-setup'}
            initial={editor.initial}
            onCancel={() => setEditor(null)}
            onSubmit={(draft) =>
              runSave(
                content.saveSetupGroup(draft, editor.existingId),
                editor.existingId ? 'Категория сетапа обновлена' : 'Категория сетапа добавлена',
              )
            }
          />
        )}
        {editor?.kind === 'creative' && (
          <CreativeEditorForm
            key={editor.existingId ?? 'new-creative'}
            initial={editor.initial}
            onCancel={() => setEditor(null)}
            onSubmit={(draft) =>
              runSave(
                content.saveCreativeItem(draft, editor.existingId),
                editor.existingId ? 'Материал обновлён' : 'Материал добавлен',
              )
            }
          />
        )}
      </ContainerTransformModal>
    </div>
  );
}
