import creativityJson from '../data/creativity.json' with { type: 'json' };
import drinksJson from '../data/drinks.json' with { type: 'json' };
import platformsJson from '../data/platforms.json' with { type: 'json' };
import setupJson from '../data/setup.json' with { type: 'json' };
import type {
  CreativeItem,
  EnergyDrinkItem,
  NewsPost,
  PlatformItem,
  ProjectItem,
  RawReactionRow,
  ReactionOption,
  ReactionSummary,
  SetupGroup,
  UsefulLinkItem,
} from './types';

interface RawDrink {
  brand: string;
  name: string;
  url: string | null;
  image: string | null;
  rating: number;
  note: string | null;
}

interface RawPlatform {
  name: string;
  username: string;
  url: string;
  description: string;
  icon: string;
}

interface RawSetup {
  category: string;
  icon: string;
  items: Array<{ label: string; value: string }>;
}

function slugifyId(input: string, index: number): string {
  const clean = input
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean ? `${clean}-${index + 1}` : `item-${index + 1}`;
}

export const SEED_ENERGY_DRINKS: readonly EnergyDrinkItem[] = (drinksJson as RawDrink[]).map(
  (drink, index) => ({
    id: slugifyId(`${drink.brand}-${drink.name}`, index),
    brand: drink.brand,
    name: drink.name,
    imageUrl: drink.image ?? '',
    rating: drink.rating,
    note: drink.note ?? null,
    externalUrl: drink.url ?? null,
  }),
);

const PLATFORM_ICON_MAP: Record<string, string> = {
  telegram: 'send',
  github: 'code',
  'yandex-music': 'library_music',
  vinyl: 'album',
  youtube: 'smart_display',
  vk: 'public',
  email: 'mail',
};

export const SEED_PLATFORMS: readonly PlatformItem[] = (platformsJson as RawPlatform[]).map(
  (item, index) => ({
    id: slugifyId(`${item.name}-${item.username}`, index),
    name: item.name,
    username: item.username,
    url: item.url,
    description: item.description,
    icon: PLATFORM_ICON_MAP[item.icon] ?? 'link',
  }),
);

const SETUP_SUMMARIES: Record<string, string> = {
  memory: 'Ryzen 5 2600, RX 580 Nitro+ 8 ГБ, 16 ГБ ОЗУ, NVMe + SATA SSD',
  keyboard: 'Два монитора AOC (180 Гц + 60 Гц), AULA F87 PRO, Behringer UM2, Samson SR850',
  terminal: 'CachyOS + Niri + Noctalia, Windows 11 LTSC, Alacritty / Kitty, Sublime Text',
};

export const SEED_SETUP: readonly SetupGroup[] = (setupJson as RawSetup[]).map((group, index) => ({
  id: slugifyId(group.category, index),
  category: group.category.replace(/\s*·\s*/g, ' — '),
  icon: group.icon || 'computer',
  summary: SETUP_SUMMARIES[group.icon] ?? `${group.items.length} позиций`,
  items: group.items,
}));

export const SEED_PROJECTS: readonly ProjectItem[] = [
  {
    id: 'trackadvent',
    title: 'TrackAdvent',
    summary: 'Музыкальный адвент-календарь с ежедневными темами, поиском релизов и карточками PNG.',
    details:
      'Веб-приложение для совместного музыкального календаря: каждый день открывается новая тема, участники добавляют треки или альбомы из Яндекс Музыки, Spotify, Apple Music, YouTube и SoundCloud, ставят лайки, просматривают публичные профили и выгружают оформленные карточки дня в PNG.\n\nПодпроект использует индивидуальную генерацию палитры M3 Tonal Spot для карточек дней и синхронизацию сессии через Supabase Auth.',
    tags: ['React', 'TypeScript', 'Supabase', 'M3 Tonal Spot'],
    status: 'completed',
    year: 2026,
    icon: 'calendar_month',
    internalPath: '/trackadvent',
    repoUrl: 'https://github.com/semyonhartov/semyonhartov.github.io',
    pinned: true,
  },
  {
    id: 'musroulette',
    title: 'MusRoulette',
    summary: 'Музыкальная рулетка исполнителей с барабаном, звуком Web Audio и импортом плейлистов.',
    details:
      'Интерактивный барабан для выбора случайного исполнителя из собственного списка или открытого плейлиста Яндекс Музыки / Spotify. Внутри реализована физика вращения на кубических кривых Безье, синтез звука щелчков и победы через Web Audio API, виртуализация больших списков и импорт/экспорт в JSON и TXT.\n\nЛокальное состояние сохраняется в браузере, а загрузка плейлистов работает через выделенный API-парсер.',
    tags: ['JavaScript', 'Web Audio API', 'Canvas', 'Virtual Scroll'],
    status: 'completed',
    year: 2026,
    icon: 'casino',
    internalPath: '/roulette',
    pinned: true,
  },
  {
    id: 'hartov-ecosystem',
    title: 'Экосистема hartov.ru',
    summary: 'Единый SPA-сайт на Material Design 3 Expressive с сезонной палитрой и общим аккаунтом.',
    details:
      'Полная переработка личного сайта с переходом от Astro и @material/web на единый монорепозиторий Vite + React + TypeScript + Tailwind CSS + Framer Motion.\n\nВсе разделы и подпроекты работают на общем домене hartov.ru, делят сезонную цветовую систему в пространстве HCT (Зима, Весна, Лето, Осень) и единую авторизацию Supabase Auth.',
    tags: ['Vite', 'React', 'Tailwind CSS', 'Framer Motion', 'M3 Expressive'],
    status: 'in-progress',
    year: 2026,
    icon: 'hub',
    repoUrl: 'https://github.com/semyonhartov/semyonhartov.github.io',
    pinned: true,
  },
];

export const SEED_CREATIVE: readonly CreativeItem[] = creativityJson as CreativeItem[];

export const SEED_LINKS: readonly UsefulLinkItem[] = [
  {
    id: 'link-cachyos',
    title: 'CachyOS',
    url: 'https://cachyos.org',
    category: 'Linux и окружение',
    description: 'Основной дистрибутив на базе Arch Linux с оптимизированным ядром и пакетами.',
    details: 'Использую как основную систему на домашнем ПК в связке с Wayland и композитором Niri.',
  },
  {
    id: 'link-niri',
    title: 'Niri Wayland Compositor',
    url: 'https://github.com/YaLTeR/niri',
    category: 'Linux и окружение',
    description: 'Прокручиваемый тайлинговый Wayland-композитор с предсказуемой навигацией окон.',
    details: 'Работает в паре с оболочкой Noctalia и терминалами Alacritty / Kitty.',
  },
  {
    id: 'link-archwiki',
    title: 'ArchWiki',
    url: 'https://wiki.archlinux.org',
    category: 'Linux и окружение',
    description: 'Лучший справочник по настройке Linux, PipeWire, графики и системных сервисов.',
    details: 'Первая точка входа при отладке драйверов AMD, аудиокарт и Wayland-сессий.',
  },
  {
    id: 'link-supabase',
    title: 'Supabase',
    url: 'https://supabase.com',
    category: 'Разработка',
    description: 'PostgreSQL, Auth, Row Level Security и Edge Functions для TrackAdvent и hartov.ru.',
    details: 'Обеспечивает единый вход пользователей и безопасное хранение данных без отдельного сервера.',
  },
  {
    id: 'link-mcu',
    title: 'Material Color Utilities',
    url: 'https://github.com/material-foundation/material-color-utilities',
    category: 'Разработка',
    description: 'Алгоритмы генерации тональных палитр Material Design 3 в пространстве HCT.',
    details: 'Отвечает за сезонную цветовую схему hartov.ru и индивидуальные карточки дней в TrackAdvent.',
  },
  {
    id: 'link-mybgstrat',
    title: 'Telegram-канал @mybgstrat',
    url: 'https://t.me/mybgstrat',
    category: 'Музыка и обзоры',
    description: 'Личный канал с заметками, музыкальными треками и полными обзорами энергетиков.',
    details: 'Ссылки на подробные обзоры в разделе «Энергетики» ведут прямо на посты этого канала.',
  },
];

export const SEED_POSTS: readonly NewsPost[] = [
  {
    id: 'post-m3-expressive-launch',
    title: 'Перезапуск hartov.ru на Material Design 3 Expressive',
    summary:
      'Перевёл сайт на единый стек Vite + React + Tailwind, сезонную HCT-палитру и общую авторизацию Supabase.',
    content:
      'Основной сайт переехал с Astro и @material/web на единую SPA-архитектуру. Теперь навигация через левый Navigation Drawer, виджет профиля в правом верхнем углу и сезонная палитра (Зима, Весна, Лето, Осень) работают как цельная оболочка.\n\nПосты и карточки проектов открываются через M3 Container Transform, а справочные блоки вроде Сетапа и Полезных ссылок раскрываются на месте внутри сетки. Комментариев в ленте нет — оставил только быстрые реакции, опросы и избранное.',
    tags: ['Новости', 'Рекомендую'],
    pollOptions: [
      'Нравится плотная тёмная тема Dux Shell',
      'Предпочитаю светлую сезонную палитру',
      'Главное — быстрая работа с телефона',
    ],
    createdAt: '2026-12-29T18:00:00Z',
    isPublished: true,
  },
  {
    id: 'post-trackadvent-profiles',
    title: 'TrackAdvent переехал на /trackadvent и получил публичные профили',
    summary:
      'Календарь перенёс в раздел проектов, добавил профили участников, выбор любимой площадки и пагинацию поиска.',
    content:
      'TrackAdvent теперь живёт в каталоге проектов на адресе hartov.ru/trackadvent (со старого /calendar настроен автоматический редирект). В последнем обновлении появились публичные профили участников, строгая валидация никнеймов, выбор приоритетного музыкального сервиса и улучшенный экспорт карточек дня в PNG.\n\nБизнес-логика и таблицы календаря остаются нетронутыми — на следующем этапе календарь получит единую оболочку и сезонную палитру экосистемы.',
    tags: ['Новости', 'Музыка'],
    pollOptions: null,
    createdAt: '2026-12-25T14:30:00Z',
    isPublished: true,
  },
  {
    id: 'post-roulette-playlists',
    title: 'MusRoulette: импорт открытых плейлистов Яндекс Музыки и Spotify',
    summary:
      'В рулетке можно загрузить артистов напрямую по ссылке на плейлист и крутить барабан со звуком.',
    content:
      'Музыкальная рулетка доступна в каталоге проектов на hartov.ru/roulette. Помимо ручного ввода и импорта JSON/TXT, она умеет вытаскивать список исполнителей из открытых плейлистов Яндекс Музыки и Spotify, а встроенный виртуализированный список спокойно держит сотни артистов без тормозов.\n\nЕсли вы ищете, кого послушать вечером — отличный способ отдать выбор случаю.',
    tags: ['Музыка', 'Видео'],
    pollOptions: null,
    createdAt: '2026-12-18T11:15:00Z',
    isPublished: true,
  },
];

export const POST_REACTION_OPTIONS: readonly ReactionOption[] = [
  { emoji: '🔥', label: 'Огонь', tone: 'positive' },
  { emoji: '❤️', label: 'Нравится', tone: 'positive' },
  { emoji: '👍', label: 'Поддерживаю', tone: 'positive' },
  { emoji: '⚡', label: 'Мощно', tone: 'positive' },
  { emoji: '😂', label: 'Смешно', tone: 'positive' },
  { emoji: '👀', label: 'Любопытно', tone: 'neutral' },
  { emoji: '🤔', label: 'Спорно', tone: 'neutral' },
  { emoji: '😴', label: 'Скучно', tone: 'negative' },
  { emoji: '👎', label: 'Не зашло', tone: 'negative' },
  { emoji: '💀', label: 'Жёстко', tone: 'negative' },
];

export const ENERGY_REACTION_OPTIONS: readonly ReactionOption[] = [
  { emoji: '⚡', label: 'Бодрит', tone: 'positive' },
  { emoji: '🔥', label: 'Топ вкус', tone: 'positive' },
  { emoji: '❤️', label: 'Любимый', tone: 'positive' },
  { emoji: '👍', label: 'Годно', tone: 'positive' },
  { emoji: '😂', label: 'Угар', tone: 'positive' },
  { emoji: '👀', label: 'Надо пробовать', tone: 'neutral' },
  { emoji: '🤔', label: 'На любителя', tone: 'neutral' },
  { emoji: '🤢', label: 'Гадость', tone: 'negative' },
  { emoji: '👎', label: 'Слабо', tone: 'negative' },
  { emoji: '💀', label: 'Отрава', tone: 'negative' },
];

export const POST_REACTION_EMOJIS: readonly string[] = POST_REACTION_OPTIONS.map((o) => o.emoji);
export const ENERGY_REACTION_EMOJIS: readonly string[] = ENERGY_REACTION_OPTIONS.map((o) => o.emoji);

export function formatEnergyRating(
  litRating: number,
  note: string | null,
  scale: 'litenergy' | 'ten',
): { valueText: string; noteText: string | null } {
  if (scale === 'litenergy') {
    return { valueText: String(litRating), noteText: note };
  }
  const inverted = parseFloat((10 - litRating).toFixed(2));
  if (!note) {
    return { valueText: String(inverted), noteText: null };
  }
  const invertedNote = note.replace(/(\d+\.?\d*)/g, (match) => {
    const val = parseFloat((10 - parseFloat(match)).toFixed(2));
    return String(val);
  });
  return { valueText: String(inverted), noteText: invertedNote };
}

export function computePollPercentages(counts: readonly number[]): number[] {
  const total = counts.reduce((sum, item) => sum + Math.max(0, item), 0);
  if (total === 0) return counts.map(() => 0);
  return counts.map((item) => Math.round((Math.max(0, item) / total) * 100));
}

export function aggregateReactions(
  rows: readonly RawReactionRow[],
  targetType: 'post' | 'energy',
  targetId: string,
  palette: readonly (string | ReactionOption)[],
  currentUserId: string | null,
): ReactionSummary[] {
  const matching = rows.filter(
    (row) => row.target_type === targetType && row.target_id === targetId,
  );
  const normalizedPalette: ReactionOption[] = palette.map((entry) =>
    typeof entry === 'string'
      ? { emoji: entry, label: entry, tone: 'neutral' }
      : entry,
  );
  const knownEmojis = new Set(normalizedPalette.map((item) => item.emoji));
  for (const row of matching) {
    if (!knownEmojis.has(row.emoji)) {
      knownEmojis.add(row.emoji);
      normalizedPalette.push({ emoji: row.emoji, label: row.emoji, tone: 'neutral' });
    }
  }

  return normalizedPalette.map((option) => {
    const forEmoji = matching.filter((row) => row.emoji === option.emoji);
    return {
      emoji: option.emoji,
      label: option.label,
      tone: option.tone,
      count: forEmoji.length,
      reacted: Boolean(currentUserId && forEmoji.some((row) => row.user_id === currentUserId)),
    };
  });
}

export function filterActiveReactions(
  reactions: readonly ReactionSummary[],
): ReactionSummary[] {
  return reactions.filter((item) => item.count > 0);
}

export function buildPostInsertRow(input: {
  title: string;
  content: string;
  tags: string[];
  pollOptions: string[] | null;
  isPublished: boolean;
  createdAt?: string;
}) {
  return {
    title: input.title,
    content: input.content,
    tags: input.tags,
    poll_options: input.pollOptions,
    created_at: input.createdAt ?? new Date().toISOString(),
    is_published: input.isPublished,
  };
}

export function selectPinnedProjects(projects: readonly ProjectItem[]): ProjectItem[] {
  return projects.filter((p) => Boolean(p.pinned));
}

export function formatRuDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}
