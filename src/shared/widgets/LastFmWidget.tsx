import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon';

interface RecentTrack {
  name: string;
  artist: string;
  album: string;
  coverUrl: string | null;
  url: string;
  nowPlaying: boolean;
}

interface CachedLastFm {
  fetchedAt: number;
  track: RecentTrack | null;
}

const CACHE_KEY = 'hartov-lastfm-recent-v1';
const CACHE_TTL_MS = 60 * 1000;
const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
const LASTFM_API_KEY = env?.VITE_LASTFM_API_KEY?.trim() ?? '';
const LASTFM_USER = env?.VITE_LASTFM_USER?.trim() || 'semyonhartov';

function readCache(): CachedLastFm | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedLastFm;
    if (Date.now() - parsed.fetchedAt < CACHE_TTL_MS) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeCache(track: RecentTrack | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), track }));
  } catch {
    // ignore
  }
}

export function LastFmWidget() {
  const [track, setTrack] = useState<RecentTrack | null>(() => readCache()?.track ?? null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(LASTFM_API_KEY) && readCache() === null);

  useEffect(() => {
    if (!LASTFM_API_KEY || readCache() !== null) return;
    let active = true;

    async function load() {
      try {
        const url = `https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&user=${encodeURIComponent(
          LASTFM_USER,
        )}&api_key=${encodeURIComponent(LASTFM_API_KEY)}&format=json&limit=1`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as {
          recenttracks?: {
            track?: Array<{
              name?: string;
              artist?: { '#text'?: string };
              album?: { '#text'?: string };
              url?: string;
              image?: Array<{ '#text'?: string; size?: string }>;
              '@attr'?: { nowplaying?: string };
            }>;
          };
        };
        const raw = json.recenttracks?.track?.[0];
        if (!active) return;
        if (!raw?.name) {
          setTrack(null);
          writeCache(null);
          return;
        }
        const cover =
          raw.image?.find((i) => i.size === 'large')?.['#text'] ||
          raw.image?.[raw.image.length - 1]?.['#text'] ||
          null;
        const parsed: RecentTrack = {
          name: raw.name,
          artist: raw.artist?.['#text'] ?? 'Исполнитель',
          album: raw.album?.['#text'] ?? '',
          coverUrl: cover && !cover.includes('2a96cbd8b46e442fc41c2b86b821562f') ? cover : null,
          url: raw.url ?? `https://www.last.fm/user/${LASTFM_USER}`,
          nowPlaying: raw['@attr']?.nowplaying === 'true',
        };
        setTrack(parsed);
        writeCache(parsed);
      } catch {
        if (!active) return;
        setTrack(null);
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
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-m3-sm bg-primary-container text-on-primary-container">
            <Icon name={track?.nowPlaying ? 'graphic_eq' : 'headphones'} size={19} />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold text-on-surface">Last.fm</h2>
            <p className="truncate text-xs text-on-surface-variant">
              {track?.nowPlaying
                ? 'Сейчас играет'
                : track
                  ? 'Последний трек'
                  : 'Музыка и плейлисты'}
            </p>
          </div>
        </div>
        <a
          href={`https://www.last.fm/user/${LASTFM_USER}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Открыть профиль Last.fm"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-full text-on-surface-variant transition-[background-color,color] duration-150 hover:bg-surface-container-high hover:text-on-surface"
        >
          <Icon name="open_in_new" size={18} />
        </a>
      </div>

      {loading ? (
        <div className="flex items-center gap-3" aria-label="Загрузка последнего трека Last.fm">
          <div className="h-12 w-12 shrink-0 animate-pulse rounded-m3-sm bg-surface-container-high" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-4 w-3/4 animate-pulse rounded-m3-xs bg-surface-container-high" />
            <div className="h-3.5 w-1/2 animate-pulse rounded-m3-xs bg-surface-container-high" />
          </div>
        </div>
      ) : track ? (
        <a
          href={track.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-m3-md bg-surface-container p-2.5 transition-[background-color] duration-150 hover:bg-surface-container-high"
        >
          {track.coverUrl ? (
            <img
              src={track.coverUrl}
              alt={track.name}
              loading="lazy"
              className="h-12 w-12 shrink-0 rounded-m3-sm object-cover bg-surface-container-highest"
            />
          ) : (
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-m3-sm bg-surface-container-high text-on-surface-variant">
              <Icon name="album" size={22} />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-on-surface">{track.name}</span>
            <span className="block truncate text-xs text-on-surface-variant">{track.artist}</span>
          </span>
        </a>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="https://music.yandex.ru/users/semyonhartov/playlists/1044"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] flex-1 items-center justify-between gap-2 rounded-m3-md bg-surface-container px-3 py-2 text-xs font-medium text-on-surface transition-[background-color] duration-150 hover:bg-surface-container-high"
          >
            <span className="truncate">Плейлист @mybgstrat</span>
            <Icon name="library_music" size={16} className="text-primary" />
          </a>
          <Link
            to="/trackadvent"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-m3-md bg-secondary-container px-3 py-2 text-xs font-medium text-on-secondary-container transition-[border-radius] duration-150 active:rounded-m3-sm"
          >
            <Icon name="calendar_month" size={16} />
            <span>Календарь</span>
          </Link>
        </div>
      )}
    </section>
  );
}
