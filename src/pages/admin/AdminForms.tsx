import { useState, type FormEvent } from 'react';
import type {
  CreativeDraft,
  EnergyDraft,
  LinkDraft,
  PlatformDraft,
  PostDraft,
  ProjectDraft,
  SetupDraft,
} from '../../shared/content/adminValidators';
import type { CrudResult } from '../../shared/content/ContentProvider';
import { Icon } from '../../shared/ui/Icon';

const FIELD_CLS =
  'min-h-[44px] w-full rounded-m3-md border border-outline-variant bg-surface-container-low px-3.5 py-2 text-base text-on-surface placeholder:text-on-surface-variant placeholder:opacity-65 transition-[border-color] duration-150 focus:border-primary focus:outline-none sm:text-sm';

const TEXTAREA_CLS =
  'w-full rounded-m3-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-base leading-relaxed text-on-surface placeholder:text-on-surface-variant placeholder:opacity-65 transition-[border-color] duration-150 focus:border-primary focus:outline-none sm:text-sm';

const PRESET_POST_TAGS = ['Новости', 'Музыка', 'Рекомендую', 'Видео'] as const;
const PRESET_LINK_CATEGORIES = ['Linux и окружение', 'Разработка', 'Музыка и обзоры'] as const;

function FormActions({
  busy,
  error,
  onCancel,
  submitLabel,
}: {
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  submitLabel: string;
}) {
  return (
    <div className="flex flex-col gap-3 pt-2">
      {error && (
        <div
          role="alert"
          className="rounded-m3-md bg-error-container px-3.5 py-2.5 text-sm text-on-error-container"
        >
          {error}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="inline-flex min-h-[44px] items-center justify-center rounded-m3-full border border-outline-variant bg-surface-container-low px-5 text-sm font-medium text-on-surface hover:bg-surface-container-high disabled:opacity-50"
        >
          Отмена
        </button>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-m3-full bg-primary px-5 text-sm font-medium text-on-primary transition-[border-radius,opacity] duration-150 active:rounded-m3-md disabled:opacity-50"
        >
          <Icon name="save" size={18} />
          <span>{busy ? 'Сохранение...' : submitLabel}</span>
        </button>
      </div>
    </div>
  );
}

export function PostEditorForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: PostDraft;
  onSubmit: (draft: PostDraft) => Promise<CrudResult>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [content, setContent] = useState(initial.content);
  const [tags, setTags] = useState<string[]>(initial.tags);
  const [extraTags, setExtraTags] = useState('');
  const [hasPoll, setHasPoll] = useState(initial.hasPoll);
  const [pollOptions, setPollOptions] = useState<string[]>(
    initial.pollOptions.length >= 2 ? initial.pollOptions : ['', ''],
  );
  const [isPublished, setIsPublished] = useState(initial.isPublished);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleTag(tag: string) {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  }

  async function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const mergedTags = [
      ...tags,
      ...extraTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    ];
    try {
      const res = await onSubmit({
        title,
        content,
        tags: Array.from(new Set(mergedTags)),
        hasPoll,
        pollOptions,
        isPublished,
      });
      if (res.error) setError(res.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleFormSubmit(e)} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Заголовок</span>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Короткий и ясный заголовок записи"
          required
          className={FIELD_CLS}
        />
      </label>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-on-surface-variant">Теги</span>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_POST_TAGS.map((tag) => {
            const active = tags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                aria-pressed={active}
                className={`inline-flex min-h-[38px] items-center rounded-m3-full px-3.5 text-xs font-medium transition-[background-color,color] duration-150 ${
                  active
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
        <input
          type="text"
          value={extraTags}
          onChange={(e) => setExtraTags(e.target.value)}
          placeholder="Дополнительные теги через запятую"
          className={FIELD_CLS}
        />
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">
          Текст записи (абзацы разделяются пустой строкой)
        </span>
        <textarea
          rows={6}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Основной текст новости или рекомендации..."
          required
          className={TEXTAREA_CLS}
        />
      </label>

      {/* Poll builder */}
      <div className="flex flex-col gap-3 rounded-m3-lg border border-outline-subtle bg-surface-container-low p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-sm font-medium text-on-surface">
            <Icon name="poll" size={18} className="text-primary" />
            <span>Опрос в посте</span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={hasPoll}
            aria-label="Включить опрос"
            onClick={() => setHasPoll((prev) => !prev)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-m3-full border transition-[background-color,border-color] duration-150 ${
              hasPoll
                ? 'border-primary bg-primary'
                : 'border-outline bg-surface-container-highest'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-m3-full transition-transform duration-150 ${
                hasPoll ? 'translate-x-[22px] bg-on-primary' : 'translate-x-[3px] bg-outline'
              }`}
            />
          </button>
        </div>

        {hasPoll && (
          <div className="flex flex-col gap-2">
            {pollOptions.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={opt}
                  onChange={(e) =>
                    setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                  }
                  placeholder={`Вариант ${idx + 1}`}
                  className={FIELD_CLS}
                />
                {pollOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label={`Удалить вариант ${idx + 1}`}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-m3-full text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                  >
                    <Icon name="delete" size={18} />
                  </button>
                )}
              </div>
            ))}
            {pollOptions.length < 6 && (
              <button
                type="button"
                onClick={() => setPollOptions((prev) => [...prev, ''])}
                className="inline-flex min-h-[40px] items-center gap-1.5 self-start rounded-m3-full bg-surface-container px-3.5 text-xs font-medium text-primary hover:bg-surface-container-highest"
              >
                <Icon name="add" size={16} />
                <span>Добавить вариант</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Publish toggle */}
      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-m3-md bg-surface-container-low px-3.5 py-2">
        <span className="text-sm font-medium text-on-surface">
          {isPublished ? 'Опубликовано в ленте' : 'Сохранить как черновик'}
        </span>
        <input
          type="checkbox"
          checked={isPublished}
          onChange={(e) => setIsPublished(e.target.checked)}
          className="h-5 w-5 accent-[var(--md-sys-color-primary)]"
        />
      </label>

      <FormActions busy={busy} error={error} onCancel={onCancel} submitLabel="Сохранить пост" />
    </form>
  );
}

export function EnergyEditorForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: EnergyDraft;
  onSubmit: (draft: EnergyDraft) => Promise<CrudResult>;
  onCancel: () => void;
}) {
  const [brand, setBrand] = useState(initial.brand);
  const [name, setName] = useState(initial.name);
  const [rating, setRating] = useState(String(initial.rating));
  const [note, setNote] = useState(initial.note);
  const [imageUrl, setImageUrl] = useState(initial.imageUrl);
  const [externalUrl, setExternalUrl] = useState(initial.externalUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await onSubmit({
        brand,
        name,
        rating: Number(rating.replace(',', '.')),
        note,
        imageUrl,
        externalUrl,
      });
      if (res.error) setError(res.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleFormSubmit(e)} className="flex flex-col gap-3.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Бренд</span>
          <input
            type="text"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="Flash Up, Burn, Volt..."
            className={FIELD_CLS}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Вкус / название</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Original Zero Sugar"
            className={FIELD_CLS}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">
            Оценка по шкале Литэнерджи (0–10)
          </span>
          <input
            type="number"
            step="0.01"
            min="0"
            max="10"
            value={rating}
            onChange={(e) => setRating(e.target.value)}
            required
            className={FIELD_CLS}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Примечание (опционально)</span>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="(например, совместная оценка)"
            className={FIELD_CLS}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">URL фотографии банки</span>
        <input
          type="url"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          placeholder="https://iili.io/..."
          className={FIELD_CLS}
        />
      </label>

      {imageUrl.trim() && (
        <div className="flex items-center gap-3 rounded-m3-md bg-surface-container-low p-2.5">
          <img
            src={imageUrl.trim()}
            alt="Предпросмотр"
            className="h-16 w-12 rounded-m3-xs object-contain bg-surface-container-highest"
          />
          <span className="text-xs text-on-surface-variant">Предпросмотр обложки</span>
        </div>
      )}

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">
          Ссылка на подробный обзор (Telegram / Canrush)
        </span>
        <input
          type="url"
          value={externalUrl}
          onChange={(e) => setExternalUrl(e.target.value)}
          placeholder="https://t.me/mybgstrat/..."
          className={FIELD_CLS}
        />
      </label>

      <FormActions busy={busy} error={error} onCancel={onCancel} submitLabel="Сохранить напиток" />
    </form>
  );
}

export function LinkEditorForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: LinkDraft;
  onSubmit: (draft: LinkDraft) => Promise<CrudResult>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [url, setUrl] = useState(initial.url);
  const [category, setCategory] = useState(initial.category);
  const [description, setDescription] = useState(initial.description);
  const [details, setDetails] = useState(initial.details);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await onSubmit({ title, url, category, description, details });
      if (res.error) setError(res.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleFormSubmit(e)} className="flex flex-col gap-3.5">
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Название сайта / инструмента</span>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          placeholder="CachyOS, Supabase..."
          className={FIELD_CLS}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">URL ресурса</span>
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
          placeholder="https://..."
          className={FIELD_CLS}
        />
      </label>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Категория</span>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_LINK_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[34px] rounded-m3-full px-3 text-xs font-medium ${
                category === cat
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'bg-surface-container-low text-on-surface-variant'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          required
          placeholder="Название категории"
          className={FIELD_CLS}
        />
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Краткое описание</span>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Зачем нужен этот ресурс"
          className={TEXTAREA_CLS}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">
          Подробная заметка при раскрытии (опционально)
        </span>
        <textarea
          rows={3}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Контекст использования..."
          className={TEXTAREA_CLS}
        />
      </label>

      <FormActions busy={busy} error={error} onCancel={onCancel} submitLabel="Сохранить ссылку" />
    </form>
  );
}

export function ProjectEditorForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: ProjectDraft;
  onSubmit: (draft: ProjectDraft) => Promise<CrudResult>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [summary, setSummary] = useState(initial.summary);
  const [details, setDetails] = useState(initial.details);
  const [tagsText, setTagsText] = useState(initial.tags.join(', '));
  const [status, setStatus] = useState(initial.status);
  const [year, setYear] = useState(String(initial.year));
  const [icon, setIcon] = useState(initial.icon);
  const [internalPath, setInternalPath] = useState(initial.internalPath);
  const [demoUrl, setDemoUrl] = useState(initial.demoUrl);
  const [repoUrl, setRepoUrl] = useState(initial.repoUrl);
  const [pinned, setPinned] = useState(initial.pinned);
  const [sortOrder, setSortOrder] = useState(String(initial.sortOrder));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await onSubmit({
        title,
        summary,
        details,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        status,
        year: Number(year),
        icon,
        internalPath,
        demoUrl,
        repoUrl,
        pinned,
        sortOrder: Number(sortOrder) || 0,
      });
      if (res.error) setError(res.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleFormSubmit(e)} className="flex flex-col gap-3.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Название проекта</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className={FIELD_CLS}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Статус</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ProjectDraft['status'])}
            className={FIELD_CLS}
          >
            <option value="completed">Завершён</option>
            <option value="in-progress">В работе</option>
            <option value="archived">Архив</option>
          </select>
        </label>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Год</span>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            required
            className={FIELD_CLS}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Иконка M3</span>
          <input
            type="text"
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            placeholder="deployed_code"
            className={FIELD_CLS}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Порядок</span>
          <input
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className={FIELD_CLS}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Краткое описание</span>
        <textarea
          rows={2}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          required
          className={TEXTAREA_CLS}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">
          Подробное описание (в окне Container Transform)
        </span>
        <textarea
          rows={4}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          className={TEXTAREA_CLS}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Стек / теги через запятую</span>
        <input
          type="text"
          value={tagsText}
          onChange={(e) => setTagsText(e.target.value)}
          placeholder="React, TypeScript, Supabase"
          className={FIELD_CLS}
        />
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Внутренний путь SPA</span>
          <input
            type="text"
            value={internalPath}
            onChange={(e) => setInternalPath(e.target.value)}
            placeholder="/trackadvent"
            className={FIELD_CLS}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">GitHub репозиторий</span>
          <input
            type="url"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="https://github.com/..."
            className={FIELD_CLS}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Внешнее демо (опционально)</span>
        <input
          type="url"
          value={demoUrl}
          onChange={(e) => setDemoUrl(e.target.value)}
          placeholder="https://..."
          className={FIELD_CLS}
        />
      </label>

      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-m3-md bg-surface-container-low px-3.5 py-2">
        <span className="text-sm font-medium text-on-surface">Закрепить на главной странице</span>
        <input
          type="checkbox"
          checked={pinned}
          onChange={(e) => setPinned(e.target.checked)}
          className="h-5 w-5 accent-[var(--md-sys-color-primary)]"
        />
      </label>

      <FormActions busy={busy} error={error} onCancel={onCancel} submitLabel="Сохранить проект" />
    </form>
  );
}

export function PlatformEditorForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: PlatformDraft;
  onSubmit: (draft: PlatformDraft) => Promise<CrudResult>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial.name);
  const [username, setUsername] = useState(initial.username);
  const [url, setUrl] = useState(initial.url);
  const [description, setDescription] = useState(initial.description);
  const [icon, setIcon] = useState(initial.icon);
  const [sortOrder, setSortOrder] = useState(String(initial.sortOrder));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await onSubmit({
        name,
        username,
        url,
        description,
        icon,
        sortOrder: Number(sortOrder) || 0,
      });
      if (res.error) setError(res.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleFormSubmit(e)} className="flex flex-col gap-3.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Площадка</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Telegram, GitHub, YouTube..."
            className={FIELD_CLS}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Никнейм / контакт</span>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            placeholder="@semyonhartov"
            className={FIELD_CLS}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Ссылка (https:// или mailto:)</span>
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
          placeholder="https://t.me/semyonhartov"
          className={FIELD_CLS}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Иконка Material Symbols</span>
          <input
            type="text"
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            placeholder="send"
            className={FIELD_CLS}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Порядок</span>
          <input
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className={FIELD_CLS}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Короткая подпись</span>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Основной канал / проекты / почта"
          className={FIELD_CLS}
        />
      </label>

      <FormActions busy={busy} error={error} onCancel={onCancel} submitLabel="Сохранить платформу" />
    </form>
  );
}

export function SetupEditorForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: SetupDraft;
  onSubmit: (draft: SetupDraft) => Promise<CrudResult>;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState(initial.category);
  const [icon, setIcon] = useState(initial.icon);
  const [summary, setSummary] = useState(initial.summary);
  const [sortOrder, setSortOrder] = useState(String(initial.sortOrder));
  const [items, setItems] = useState<Array<{ label: string; value: string }>>(
    initial.items.length > 0 ? initial.items : [{ label: '', value: '' }],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await onSubmit({
        category,
        icon,
        summary,
        items,
        sortOrder: Number(sortOrder) || 0,
      });
      if (res.error) setError(res.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleFormSubmit(e)} className="flex flex-col gap-3.5">
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Категория сетапа</span>
        <input
          type="text"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          required
          placeholder="ПК — Hardware, Периферия, Софт / Окружение"
          className={FIELD_CLS}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Иконка</span>
          <input
            type="text"
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            placeholder="memory, keyboard, terminal"
            className={FIELD_CLS}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Порядок</span>
          <input
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className={FIELD_CLS}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Краткая сводка в свёрнутом виде</span>
        <input
          type="text"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Короткий список ключевых компонентов"
          className={FIELD_CLS}
        />
      </label>

      <div className="flex flex-col gap-2.5 rounded-m3-lg border border-outline-subtle bg-surface-container-low p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-on-surface-variant">
            Позиции ({items.length})
          </span>
          <button
            type="button"
            onClick={() => setItems((prev) => [...prev, { label: '', value: '' }])}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-m3-full bg-surface-container px-3 text-xs font-medium text-primary hover:bg-surface-container-highest"
          >
            <Icon name="add" size={16} />
            <span>Добавить строку</span>
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          {items.map((row, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 gap-2 rounded-m3-md bg-surface-container p-2.5 sm:grid-cols-[1fr_1.4fr_auto]"
            >
              <input
                type="text"
                value={row.label}
                onChange={(e) =>
                  setItems((prev) =>
                    prev.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it)),
                  )
                }
                placeholder="Параметр (напр. ОС)"
                className={FIELD_CLS}
              />
              <input
                type="text"
                value={row.value}
                onChange={(e) =>
                  setItems((prev) =>
                    prev.map((it, i) => (i === idx ? { ...it, value: e.target.value } : it)),
                  )
                }
                placeholder="Значение (напр. CachyOS)"
                className={FIELD_CLS}
              />
              {items.length > 1 && (
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={`Удалить строку ${idx + 1}`}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center justify-self-end rounded-m3-full text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                >
                  <Icon name="delete" size={18} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <FormActions busy={busy} error={error} onCancel={onCancel} submitLabel="Сохранить сетап" />
    </form>
  );
}

export function CreativeEditorForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: CreativeDraft;
  onSubmit: (draft: CreativeDraft) => Promise<CrudResult>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [category, setCategory] = useState(initial.category);
  const [provider, setProvider] = useState(initial.provider);
  const [url, setUrl] = useState(initial.url);
  const [embedUrl, setEmbedUrl] = useState(initial.embedUrl);
  const [icon, setIcon] = useState(initial.icon);
  const [description, setDescription] = useState(initial.description);
  const [sortOrder, setSortOrder] = useState(String(initial.sortOrder));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await onSubmit({
        title,
        category,
        provider,
        url,
        embedUrl,
        icon,
        description,
        sortOrder: Number(sortOrder) || 0,
      });
      if (res.error) setError(res.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleFormSubmit(e)} className="flex flex-col gap-3.5">
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Название</span>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          className={FIELD_CLS}
        />
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Формат</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as CreativeDraft['category'])}
            className={FIELD_CLS}
          >
            <option value="video">Видео</option>
            <option value="playlist">Плейлист</option>
            <option value="stream">Стрим</option>
            <option value="music">Музыка</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Площадка</span>
          <input
            type="text"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            required
            placeholder="YouTube, Яндекс Музыка..."
            className={FIELD_CLS}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Ссылка</span>
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
          placeholder="https://..."
          className={FIELD_CLS}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Иконка</span>
          <input
            type="text"
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            placeholder="smart_display"
            className={FIELD_CLS}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface-variant">Порядок</span>
          <input
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className={FIELD_CLS}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Embed URL (опционально)</span>
        <input
          type="url"
          value={embedUrl}
          onChange={(e) => setEmbedUrl(e.target.value)}
          placeholder="https://www.youtube.com/embed/..."
          className={FIELD_CLS}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-on-surface-variant">Описание</span>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={TEXTAREA_CLS}
        />
      </label>

      <FormActions busy={busy} error={error} onCancel={onCancel} submitLabel="Сохранить материал" />
    </form>
  );
}
