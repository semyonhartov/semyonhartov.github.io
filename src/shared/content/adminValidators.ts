import type { CreativeItem, ProjectItem } from './types';

export interface PostDraft {
  title: string;
  content: string;
  tags: string[];
  hasPoll: boolean;
  pollOptions: string[];
  isPublished: boolean;
}

export interface EnergyDraft {
  brand: string;
  name: string;
  imageUrl: string;
  rating: number;
  note: string;
  externalUrl: string;
}

export interface LinkDraft {
  title: string;
  url: string;
  category: string;
  description: string;
  details: string;
}

export interface ProjectDraft {
  title: string;
  summary: string;
  details: string;
  tags: string[];
  status: ProjectItem['status'];
  year: number;
  icon: string;
  internalPath: string;
  demoUrl: string;
  repoUrl: string;
  pinned: boolean;
  sortOrder: number;
}

export interface PlatformDraft {
  name: string;
  username: string;
  url: string;
  description: string;
  icon: string;
  sortOrder: number;
}

export interface SetupDraft {
  category: string;
  icon: string;
  summary: string;
  items: Array<{ label: string; value: string }>;
  sortOrder: number;
}

export interface CreativeDraft {
  title: string;
  category: CreativeItem['category'];
  description: string;
  provider: string;
  url: string;
  icon: string;
  embedUrl: string;
  sortOrder: number;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value.trim());
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidPlatformUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

export function validatePostDraft(draft: PostDraft): string | null {
  if (!draft.title.trim()) return 'Введите заголовок записи';
  if (draft.title.trim().length > 200) return 'Заголовок не должен превышать 200 символов';
  if (!draft.content.trim()) return 'Введите текст записи';
  if (draft.hasPoll) {
    const cleanOptions = draft.pollOptions.map((o) => o.trim()).filter(Boolean);
    if (cleanOptions.length < 2) return 'Для опроса нужно минимум 2 варианта ответа';
    if (new Set(cleanOptions.map((o) => o.toLowerCase())).size !== cleanOptions.length) {
      return 'Варианты ответа в опросе не должны повторяться';
    }
  }
  return null;
}

export function validateEnergyDraft(draft: EnergyDraft): string | null {
  if (!draft.name.trim()) return 'Введите название вкуса';
  if (!Number.isFinite(draft.rating) || draft.rating < 0 || draft.rating > 10) {
    return 'Оценка должна быть числом от 0 до 10';
  }
  if (draft.imageUrl.trim() && !isValidHttpUrl(draft.imageUrl.trim())) {
    return 'Ссылка на фото должна начинаться с https:// или http://';
  }
  if (draft.externalUrl.trim() && !isValidHttpUrl(draft.externalUrl.trim())) {
    return 'Ссылка на обзор должна начинаться с https:// или http://';
  }
  return null;
}

export function validateLinkDraft(draft: LinkDraft): string | null {
  if (!draft.title.trim()) return 'Введите название ресурса';
  if (!draft.category.trim()) return 'Укажите категорию';
  if (!isValidHttpUrl(draft.url.trim())) {
    return 'Укажите корректную ссылку (https:// или http://)';
  }
  return null;
}

export function validateProjectDraft(draft: ProjectDraft): string | null {
  if (!draft.title.trim()) return 'Введите название проекта';
  if (!draft.summary.trim()) return 'Введите краткое описание проекта';
  if (!Number.isInteger(draft.year) || draft.year < 2000 || draft.year > 2100) {
    return 'Укажите корректный год проекта';
  }
  if (draft.internalPath.trim() && !draft.internalPath.trim().startsWith('/')) {
    return 'Внутренний маршрут должен начинаться с /';
  }
  if (draft.demoUrl.trim() && !isValidHttpUrl(draft.demoUrl.trim())) {
    return 'Ссылка на демо должна начинаться с https:// или http://';
  }
  if (draft.repoUrl.trim() && !isValidHttpUrl(draft.repoUrl.trim())) {
    return 'Ссылка на репозиторий должна начинаться с https:// или http://';
  }
  return null;
}

export function validatePlatformDraft(draft: PlatformDraft): string | null {
  if (!draft.name.trim()) return 'Введите название площадки';
  if (!draft.username.trim()) return 'Введите никнейм или подпись';
  if (!isValidPlatformUrl(draft.url.trim())) {
    return 'Укажите корректную ссылку (https://, http:// или mailto:)';
  }
  return null;
}

export function validateSetupDraft(draft: SetupDraft): string | null {
  if (!draft.category.trim()) return 'Введите название категории сетапа';
  const validItems = draft.items.filter((i) => i.label.trim() && i.value.trim());
  if (validItems.length === 0) return 'Добавьте хотя бы одну позицию в категорию';
  return null;
}

export function validateCreativeDraft(draft: CreativeDraft): string | null {
  if (!draft.title.trim()) return 'Введите название материала';
  if (!draft.provider.trim()) return 'Укажите площадку';
  if (!isValidHttpUrl(draft.url.trim())) {
    return 'Укажите корректную ссылку (https:// или http://)';
  }
  if (draft.embedUrl.trim() && !isValidHttpUrl(draft.embedUrl.trim())) {
    return 'Embed URL должен начинаться с https:// или http://';
  }
  return null;
}

const NOTE_MARKER_RE = /\s*\[\[note:(.+?)\]\]\s*$/;

export function serializeEnergyName(brand: string, name: string, note: string | null): string {
  const cleanBrand = brand.trim();
  const cleanName = name.trim();
  const cleanNote = note?.trim() ?? '';
  const base = cleanBrand ? `${cleanBrand} — ${cleanName}` : cleanName;
  return cleanNote ? `${base} [[note:${cleanNote}]]` : base;
}

export function parseEnergyName(rawName: string): {
  brand: string;
  name: string;
  note: string | null;
} {
  let base = rawName.trim();
  let note: string | null = null;
  const noteMatch = base.match(NOTE_MARKER_RE);
  if (noteMatch) {
    note = noteMatch[1].trim() || null;
    base = base.replace(NOTE_MARKER_RE, '').trim();
  }
  const parts = base.split(' — ');
  if (parts.length > 1) {
    return {
      brand: parts[0].trim() || 'Энергетик',
      name: parts.slice(1).join(' — ').trim(),
      note,
    };
  }
  return { brand: 'Энергетик', name: base, note };
}

export function serializeLinkDescription(description: string, details?: string): string {
  const cleanDesc = description.trim();
  const cleanDetails = details?.trim() ?? '';
  return cleanDetails ? `${cleanDesc}\n\n${cleanDetails}` : cleanDesc;
}

export function parseLinkDescription(raw: string): {
  description: string;
  details?: string;
} {
  const parts = raw
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    return { description: parts[0] ?? '' };
  }
  return {
    description: parts[0],
    details: parts.slice(1).join('\n\n'),
  };
}
