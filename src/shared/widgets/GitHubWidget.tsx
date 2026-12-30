import { useEffect, useState } from 'react';
import { Icon } from '../ui/Icon';

interface GitHubActivity {
  repo: string;
  repoUrl: string;
  actionLabel: string;
  detail: string | null;
  createdAt: string;
}

interface CachedGitHub {
  fetchedAt: number;
  activity: GitHubActivity | null;
}

const CACHE_KEY = 'hartov-github-activity-v1';
const CACHE_TTL_MS = 10 * 60 * 1000;
const GITHUB_USER = 'semyonhartov';

function readCache(): CachedGitHub | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedGitHub;
    if (Date.now() - parsed.fetchedAt < CACHE_TTL_MS) {
      return parsed;
    }
  } catch {
    // ignore cache errors
  }
  return null;
}

function writeCache(activity: GitHubActivity | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), activity }));
  } catch {
    // ignore storage quota errors
  }
}

function translateEvent(event: {
  type?: string;
  repo?: { name?: string };
  created_at?: string;
  payload?: { commits?: Array<{ message?: string }>; ref_type?: string; action?: string };
}): GitHubActivity | null {
  const repoFull = event.repo?.name;
  if (!repoFull) return null;
  const repoShort = repoFull.replace(/^semyonhartov\//i, '');
  const repoUrl = `https://github.com/${repoFull}`;
  const createdAt = event.created_at ?? '';

  if (event.type === 'PushEvent') {
    const commitMsg = event.payload?.commits?.[0]?.message?.split('\n')[0] ?? null;
    return { repo: repoShort, repoUrl, actionLabel: 'Новый коммит', detail: commitMsg, createdAt };
  }
  if (event.type === 'CreateEvent') {
    return {
      repo: repoShort,
      repoUrl,
      actionLabel: event.payload?.ref_type === 'repository' ? 'Новый репозиторий' : 'Новая ветка',
      detail: null,
      createdAt,
    };
  }
  if (event.type === 'PullRequestEvent') {
    return { repo: repoShort, repoUrl, actionLabel: 'Pull Request', detail: null, createdAt };
  }
  return { repo: repoShort, repoUrl, actionLabel: 'Активность в коде', detail: null, createdAt };
}

function formatShortDate(iso: string): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function GitHubWidget() {
  const [activity, setActivity] = useState<GitHubActivity | null>(() => readCache()?.activity ?? null);
  const [loading, setLoading] = useState<boolean>(() => readCache() === null);

  useEffect(() => {
    if (readCache() !== null) return;
    let active = true;

    async function load() {
      try {
        const res = await fetch(
          `https://api.github.com/users/${GITHUB_USER}/events/public?per_page=5`,
          { headers: { Accept: 'application/vnd.github+json' } },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const events = (await res.json()) as Array<{
          type?: string;
          repo?: { name?: string };
          created_at?: string;
          payload?: { commits?: Array<{ message?: string }>; ref_type?: string; action?: string };
        }>;
        const parsed = Array.isArray(events)
          ? events.map(translateEvent).find((item): item is GitHubActivity => item !== null) ?? null
          : null;
        if (!active) return;
        setActivity(parsed);
        writeCache(parsed);
      } catch {
        if (!active) return;
        setActivity(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="flex min-w-0 flex-col justify-between gap-3 rounded-m3-lg border border-outline-variant bg-surface-container-low p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-m3-sm bg-secondary-container text-on-secondary-container">
            <Icon name="code" size={19} />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold text-on-surface">GitHub</h2>
            <p className="truncate font-mono text-xs text-on-surface-variant">@{GITHUB_USER}</p>
          </div>
        </div>
        <a
          href={`https://github.com/${GITHUB_USER}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Открыть профиль GitHub"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-full text-on-surface-variant transition-[background-color,color] duration-150 hover:bg-surface-container-high hover:text-on-surface"
        >
          <Icon name="open_in_new" size={18} />
        </a>
      </div>

      {loading ? (
        <div className="flex flex-col gap-2" aria-label="Загрузка активности GitHub">
          <div className="h-4 w-3/4 animate-pulse rounded-m3-xs bg-surface-container-high" />
          <div className="h-3.5 w-1/2 animate-pulse rounded-m3-xs bg-surface-container-high" />
        </div>
      ) : activity ? (
        <a
          href={activity.repoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col gap-1 rounded-m3-md bg-surface-container px-3 py-2.5 transition-[background-color] duration-150 hover:bg-surface-container-high"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-xs font-medium text-primary">
              {activity.repo}
            </span>
            {activity.createdAt && (
              <span className="shrink-0 text-[11px] text-on-surface-variant">
                {formatShortDate(activity.createdAt)}
              </span>
            )}
          </div>
          <span className="truncate text-xs text-on-surface">
            {activity.detail ?? activity.actionLabel}
          </span>
        </a>
      ) : (
        <a
          href={`https://github.com/${GITHUB_USER}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 rounded-m3-md bg-surface-container px-3 py-2.5 text-xs text-on-surface-variant transition-[background-color,color] duration-150 hover:bg-surface-container-high hover:text-on-surface"
        >
          <span className="truncate">Открыть репозитории и историю коммитов</span>
          <Icon name="chevron_right" size={16} />
        </a>
      )}
    </section>
  );
}
