import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '../auth/AuthProvider';
import { supabaseClient } from '../auth/supabaseClient';
import {
  isUuid,
  parseEnergyName,
  parseLinkDescription,
  serializeEnergyName,
  serializeLinkDescription,
  validateCreativeDraft,
  validateEnergyDraft,
  validateLinkDraft,
  validatePlatformDraft,
  validatePostDraft,
  validateProjectDraft,
  validateSetupDraft,
  type CreativeDraft,
  type EnergyDraft,
  type LinkDraft,
  type PlatformDraft,
  type PostDraft,
  type ProjectDraft,
  type SetupDraft,
} from './adminValidators';
import {
  aggregateReactions,
  SEED_CREATIVE,
  SEED_ENERGY_DRINKS,
  SEED_LINKS,
  SEED_PLATFORMS,
  SEED_POSTS,
  SEED_PROJECTS,
  SEED_SETUP,
} from './seedData';
import type {
  CreativeItem,
  EnergyDrinkItem,
  FavoriteTargetType,
  NewsPost,
  PlatformItem,
  ProjectItem,
  RawReactionRow,
  RawVoteRow,
  ReactionSummary,
  ReactionTargetType,
  SetupGroup,
  UsefulLinkItem,
} from './types';

interface StoredUserInteractions {
  reactions: Array<{ targetType: ReactionTargetType; targetId: string; emoji: string }>;
  favorites: Array<{ targetType: FavoriteTargetType; targetId: string }>;
  votes: Record<string, number>;
}

export interface DbSourceStatus {
  posts: boolean;
  energyDrinks: boolean;
  usefulLinks: boolean;
  projects: boolean;
  platforms: boolean;
  setupGroups: boolean;
  creative: boolean;
}

export interface CrudResult {
  error: string | null;
}

interface ContentContextValue {
  posts: readonly NewsPost[];
  allPosts: readonly NewsPost[];
  projects: readonly ProjectItem[];
  creative: readonly CreativeItem[];
  energyDrinks: readonly EnergyDrinkItem[];
  usefulLinks: readonly UsefulLinkItem[];
  platforms: readonly PlatformItem[];
  setupGroups: readonly SetupGroup[];
  dbSourceStatus: DbSourceStatus;
  loading: boolean;
  refreshContent: () => Promise<void>;
  getReactions: (
    targetType: ReactionTargetType,
    targetId: string,
    palette: readonly string[],
  ) => ReactionSummary[];
  toggleReaction: (targetType: ReactionTargetType, targetId: string, emoji: string) => void;
  isFavorite: (targetType: FavoriteTargetType, targetId: string) => boolean;
  toggleFavorite: (targetType: FavoriteTargetType, targetId: string) => void;
  getPollState: (postId: string, optionCount: number) => {
    counts: number[];
    total: number;
    userChoice: number | null;
  };
  voteInPoll: (postId: string, optionIndex: number) => void;
  savePost: (draft: PostDraft, existingId?: string) => Promise<CrudResult>;
  deletePost: (id: string) => Promise<CrudResult>;
  saveEnergyDrink: (draft: EnergyDraft, existingId?: string) => Promise<CrudResult>;
  deleteEnergyDrink: (id: string) => Promise<CrudResult>;
  saveUsefulLink: (draft: LinkDraft, existingId?: string) => Promise<CrudResult>;
  deleteUsefulLink: (id: string) => Promise<CrudResult>;
  saveProject: (draft: ProjectDraft, existingId?: string) => Promise<CrudResult>;
  deleteProject: (id: string) => Promise<CrudResult>;
  savePlatform: (draft: PlatformDraft, existingId?: string) => Promise<CrudResult>;
  deletePlatform: (id: string) => Promise<CrudResult>;
  saveSetupGroup: (draft: SetupDraft, existingId?: string) => Promise<CrudResult>;
  deleteSetupGroup: (id: string) => Promise<CrudResult>;
  saveCreativeItem: (draft: CreativeDraft, existingId?: string) => Promise<CrudResult>;
  deleteCreativeItem: (id: string) => Promise<CrudResult>;
  seedDatabaseFromLocal: () => Promise<{ inserted: number; error: string | null }>;
}

const ContentContext = createContext<ContentContextValue | null>(null);

function storageKey(userId: string): string {
  return `hartov-interactions-${userId}`;
}

function readLocalInteractions(userId: string | null): StoredUserInteractions {
  if (!userId || typeof window === 'undefined') {
    return { reactions: [], favorites: [], votes: {} };
  }
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return { reactions: [], favorites: [], votes: {} };
    const parsed = JSON.parse(raw) as Partial<StoredUserInteractions>;
    return {
      reactions: Array.isArray(parsed.reactions) ? parsed.reactions : [],
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      votes: parsed.votes && typeof parsed.votes === 'object' ? parsed.votes : {},
    };
  } catch {
    return { reactions: [], favorites: [], votes: {} };
  }
}

function writeLocalInteractions(userId: string, data: StoredUserInteractions): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

function favoriteKey(targetType: FavoriteTargetType, targetId: string): string {
  return `${targetType}:${targetId}`;
}

function buildPostSummary(content: string): string {
  const firstPara = content.split(/\n{2,}/)[0]?.trim() ?? content.trim();
  return firstPara.length > 160 ? `${firstPara.slice(0, 157)}...` : firstPara;
}

function localId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function ContentProvider({ children }: { children: ReactNode }) {
  const { userProfile, session, isAdmin, openAuthModal } = useAuth();
  const currentUserId = userProfile?.id ?? null;
  const useLiveSupabase = Boolean(supabaseClient && session);

  const [allPosts, setAllPosts] = useState<readonly NewsPost[]>(SEED_POSTS);
  const [projects, setProjects] = useState<readonly ProjectItem[]>(SEED_PROJECTS);
  const [creative, setCreative] = useState<readonly CreativeItem[]>(SEED_CREATIVE);
  const [energyDrinks, setEnergyDrinks] = useState<readonly EnergyDrinkItem[]>(SEED_ENERGY_DRINKS);
  const [usefulLinks, setUsefulLinks] = useState<readonly UsefulLinkItem[]>(SEED_LINKS);
  const [platforms, setPlatforms] = useState<readonly PlatformItem[]>(SEED_PLATFORMS);
  const [setupGroups, setSetupGroups] = useState<readonly SetupGroup[]>(SEED_SETUP);

  const [dbSourceStatus, setDbSourceStatus] = useState<DbSourceStatus>({
    posts: false,
    energyDrinks: false,
    usefulLinks: false,
    projects: false,
    platforms: false,
    setupGroups: false,
    creative: false,
  });

  const [reactionRows, setReactionRows] = useState<RawReactionRow[]>([]);
  const [voteRows, setVoteRows] = useState<RawVoteRow[]>([]);
  const [favoriteSet, setFavoriteSet] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(false);

  const hydrateFromSupabase = useCallback(async () => {
    if (!supabaseClient) return;
    setLoading(true);
    const sb = supabaseClient;

    try {
      const postsQuery = isAdmin
        ? sb
            .from('posts')
            .select('id, title, content, tags, poll_options, created_at, is_published')
            .order('created_at', { ascending: false })
        : sb
            .from('posts')
            .select('id, title, content, tags, poll_options, created_at, is_published')
            .eq('is_published', true)
            .order('created_at', { ascending: false });

      const [postsRes, drinksRes, linksRes, blocksRes, reactionsRes, votesRes] = await Promise.all([
        postsQuery.then((r) => r, () => ({ data: null, error: true })),
        sb
          .from('energy_drinks')
          .select('id, name, image_url, rating, external_url, created_at')
          .order('rating', { ascending: true })
          .then((r) => r, () => ({ data: null, error: true })),
        sb
          .from('useful_links')
          .select('id, title, url, category, description, created_at')
          .order('created_at', { ascending: false })
          .then((r) => r, () => ({ data: null, error: true })),
        sb
          .from('site_blocks')
          .select('id, section, title, payload, sort_order')
          .order('sort_order', { ascending: true })
          .then((r) => r, () => ({ data: null, error: true })),
        sb
          .from('reactions')
          .select('target_type, target_id, user_id, emoji')
          .then((r) => r, () => ({ data: null, error: true })),
        sb
          .from('post_votes')
          .select('post_id, user_id, option_index')
          .then((r) => r, () => ({ data: null, error: true })),
      ]);

      const nextStatus: DbSourceStatus = {
        posts: false,
        energyDrinks: false,
        usefulLinks: false,
        projects: false,
        platforms: false,
        setupGroups: false,
        creative: false,
      };

      if (!postsRes.error && Array.isArray(postsRes.data) && postsRes.data.length > 0) {
        nextStatus.posts = true;
        setAllPosts(
          postsRes.data.map((row) => {
            const content = String(row.content ?? '');
            const rawPoll = row.poll_options;
            const pollOptions = Array.isArray(rawPoll)
              ? rawPoll.map((opt) =>
                  typeof opt === 'string'
                    ? opt
                    : typeof opt === 'object' && opt && 'label' in opt
                      ? String((opt as { label: unknown }).label)
                      : String(opt),
                )
              : null;
            return {
              id: String(row.id),
              title: String(row.title),
              summary: buildPostSummary(content),
              content,
              tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
              pollOptions: pollOptions && pollOptions.length >= 2 ? pollOptions : null,
              createdAt: String(row.created_at ?? new Date().toISOString()),
              isPublished: Boolean(row.is_published ?? true),
            };
          }),
        );
      }

      if (!drinksRes.error && Array.isArray(drinksRes.data) && drinksRes.data.length > 0) {
        nextStatus.energyDrinks = true;
        setEnergyDrinks(
          drinksRes.data.map((row) => {
            const parsed = parseEnergyName(String(row.name ?? ''));
            return {
              id: String(row.id),
              brand: parsed.brand,
              name: parsed.name,
              imageUrl: String(row.image_url ?? ''),
              rating: Number(row.rating ?? 0),
              note: parsed.note,
              externalUrl: row.external_url ? String(row.external_url) : null,
            };
          }),
        );
      }

      if (!linksRes.error && Array.isArray(linksRes.data) && linksRes.data.length > 0) {
        nextStatus.usefulLinks = true;
        setUsefulLinks(
          linksRes.data.map((row) => {
            const parsedDesc = parseLinkDescription(String(row.description ?? ''));
            return {
              id: String(row.id),
              title: String(row.title ?? ''),
              url: String(row.url ?? ''),
              category: String(row.category ?? 'Другое'),
              description: parsedDesc.description,
              details: parsedDesc.details,
            };
          }),
        );
      }

      if (!blocksRes.error && Array.isArray(blocksRes.data) && blocksRes.data.length > 0) {
        const bySection = (sec: string) =>
          blocksRes.data!.filter((b) => String(b.section) === sec);

        const dbProjects = bySection('projects');
        if (dbProjects.length > 0) {
          nextStatus.projects = true;
          setProjects(
            dbProjects.map((b) => {
              const p = (b.payload ?? {}) as Record<string, unknown>;
              return {
                id: String(b.id),
                title: String(b.title),
                summary: String(p.summary ?? p.description ?? ''),
                details: String(p.details ?? p.description ?? ''),
                tags: Array.isArray(p.tags) ? p.tags.map(String) : [],
                status:
                  p.status === 'completed' || p.status === 'archived' ? p.status : 'in-progress',
                year: Number(p.year ?? 2026),
                icon: String(p.icon ?? 'deployed_code'),
                internalPath: typeof p.internalPath === 'string' && p.internalPath ? p.internalPath : undefined,
                demoUrl: typeof p.demoUrl === 'string' && p.demoUrl ? p.demoUrl : null,
                repoUrl: typeof p.repoUrl === 'string' && p.repoUrl ? p.repoUrl : null,
                pinned: Boolean(p.pinned),
              };
            }),
          );
        }

        const dbCreative = bySection('creative');
        if (dbCreative.length > 0) {
          nextStatus.creative = true;
          setCreative(
            dbCreative.map((b) => {
              const p = (b.payload ?? {}) as Record<string, unknown>;
              const cat = p.category;
              return {
                id: String(b.id),
                category:
                  cat === 'video' || cat === 'music' || cat === 'playlist' || cat === 'stream'
                    ? cat
                    : 'video',
                title: String(b.title),
                description: String(p.description ?? ''),
                provider: String(p.provider ?? 'Медиа'),
                url: String(p.url ?? '#'),
                icon: String(p.icon ?? 'play_circle'),
                embedUrl: typeof p.embedUrl === 'string' && p.embedUrl ? p.embedUrl : null,
              };
            }),
          );
        }

        const dbPlatforms = bySection('about_platforms');
        if (dbPlatforms.length > 0) {
          nextStatus.platforms = true;
          setPlatforms(
            dbPlatforms.map((b) => {
              const p = (b.payload ?? {}) as Record<string, unknown>;
              return {
                id: String(b.id),
                name: String(b.title),
                username: String(p.username ?? ''),
                url: String(p.url ?? '#'),
                description: String(p.description ?? ''),
                icon: String(p.icon ?? 'link'),
              };
            }),
          );
        }

        const dbSetup = bySection('about_setup');
        if (dbSetup.length > 0) {
          nextStatus.setupGroups = true;
          setSetupGroups(
            dbSetup.map((b) => {
              const p = (b.payload ?? {}) as Record<string, unknown>;
              const rawItems = Array.isArray(p.items) ? p.items : [];
              return {
                id: String(b.id),
                category: String(b.title),
                icon: String(p.icon ?? 'computer'),
                summary: String(p.summary ?? `${rawItems.length} позиций`),
                items: rawItems.map((it) => {
                  const rec = (it ?? {}) as Record<string, unknown>;
                  return { label: String(rec.label ?? ''), value: String(rec.value ?? '') };
                }),
              };
            }),
          );
        }
      }

      if (!reactionsRes.error && Array.isArray(reactionsRes.data)) {
        setReactionRows(reactionsRes.data as RawReactionRow[]);
      }

      if (!votesRes.error && Array.isArray(votesRes.data)) {
        setVoteRows(votesRes.data as RawVoteRow[]);
      }

      setDbSourceStatus(nextStatus);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void hydrateFromSupabase();
  }, [hydrateFromSupabase]);

  // Load user-specific favorites and local interaction cache when authenticated user changes
  useEffect(() => {
    if (!currentUserId) {
      setFavoriteSet(new Set());
      return;
    }

    const local = readLocalInteractions(currentUserId);
    setFavoriteSet(new Set(local.favorites.map((f) => favoriteKey(f.targetType, f.targetId))));

    if (local.reactions.length > 0) {
      setReactionRows((prev) => {
        const next = [...prev];
        for (const r of local.reactions) {
          const exists = next.some(
            (row) =>
              row.user_id === currentUserId &&
              row.target_type === r.targetType &&
              row.target_id === r.targetId &&
              row.emoji === r.emoji,
          );
          if (!exists) {
            next.push({
              target_type: r.targetType,
              target_id: r.targetId,
              user_id: currentUserId,
              emoji: r.emoji,
            });
          }
        }
        return next;
      });
    }

    if (Object.keys(local.votes).length > 0) {
      setVoteRows((prev) => {
        const next = [...prev];
        for (const [postId, optionIndex] of Object.entries(local.votes)) {
          const exists = next.some(
            (row) => row.user_id === currentUserId && row.post_id === postId,
          );
          if (!exists) {
            next.push({ post_id: postId, user_id: currentUserId, option_index: optionIndex });
          }
        }
        return next;
      });
    }

    if (!supabaseClient) return;
    let active = true;
    void supabaseClient
      .from('favorites')
      .select('target_type, target_id')
      .eq('user_id', currentUserId)
      .then(
        ({ data, error }) => {
          if (!active || error || !Array.isArray(data)) return;
          setFavoriteSet((prev) => {
            const merged = new Set(prev);
            for (const row of data) {
              merged.add(
                favoriteKey(row.target_type as FavoriteTargetType, String(row.target_id)),
              );
            }
            return merged;
          });
        },
        () => undefined,
      );

    return () => {
      active = false;
    };
  }, [currentUserId]);

  const publishedPosts = useMemo(
    () => allPosts.filter((p) => p.isPublished),
    [allPosts],
  );

  // ---------------- Interactive user mutations ----------------

  const getReactions = useCallback(
    (targetType: ReactionTargetType, targetId: string, palette: readonly string[]) =>
      aggregateReactions(reactionRows, targetType, targetId, palette, currentUserId),
    [reactionRows, currentUserId],
  );

  const toggleReaction = useCallback(
    (targetType: ReactionTargetType, targetId: string, emoji: string) => {
      if (!currentUserId) {
        openAuthModal();
        return;
      }

      let removed = false;
      setReactionRows((prev) => {
        const exists = prev.some(
          (row) =>
            row.user_id === currentUserId &&
            row.target_type === targetType &&
            row.target_id === targetId &&
            row.emoji === emoji,
        );
        removed = exists;
        const next = exists
          ? prev.filter(
              (row) =>
                !(
                  row.user_id === currentUserId &&
                  row.target_type === targetType &&
                  row.target_id === targetId &&
                  row.emoji === emoji
                ),
            )
          : [...prev, { target_type: targetType, target_id: targetId, user_id: currentUserId, emoji }];

        const local = readLocalInteractions(currentUserId);
        const nextLocalReactions = exists
          ? local.reactions.filter(
              (r) => !(r.targetType === targetType && r.targetId === targetId && r.emoji === emoji),
            )
          : [...local.reactions, { targetType, targetId, emoji }];
        writeLocalInteractions(currentUserId, { ...local, reactions: nextLocalReactions });
        return next;
      });

      if (supabaseClient) {
        const req = removed
          ? supabaseClient.from('reactions').delete().match({
              target_type: targetType,
              target_id: targetId,
              user_id: currentUserId,
              emoji,
            })
          : supabaseClient.from('reactions').insert({
              target_type: targetType,
              target_id: targetId,
              user_id: currentUserId,
              emoji,
            });
        void req.then(
          () => undefined,
          () => undefined,
        );
      }
    },
    [currentUserId, openAuthModal],
  );

  const isFavorite = useCallback(
    (targetType: FavoriteTargetType, targetId: string) =>
      favoriteSet.has(favoriteKey(targetType, targetId)),
    [favoriteSet],
  );

  const toggleFavorite = useCallback(
    (targetType: FavoriteTargetType, targetId: string) => {
      if (!currentUserId) {
        openAuthModal();
        return;
      }

      const key = favoriteKey(targetType, targetId);
      const currentlyFav = favoriteSet.has(key);

      setFavoriteSet((prev) => {
        const next = new Set(prev);
        if (currentlyFav) next.delete(key);
        else next.add(key);

        const local = readLocalInteractions(currentUserId);
        const nextFavs = currentlyFav
          ? local.favorites.filter((f) => !(f.targetType === targetType && f.targetId === targetId))
          : [...local.favorites, { targetType, targetId }];
        writeLocalInteractions(currentUserId, { ...local, favorites: nextFavs });
        return next;
      });

      if (supabaseClient) {
        const req = currentlyFav
          ? supabaseClient.from('favorites').delete().match({
              user_id: currentUserId,
              target_type: targetType,
              target_id: targetId,
            })
          : supabaseClient.from('favorites').insert({
              user_id: currentUserId,
              target_type: targetType,
              target_id: targetId,
            });
        void req.then(
          () => undefined,
          () => undefined,
        );
      }
    },
    [currentUserId, favoriteSet, openAuthModal],
  );

  const getPollState = useCallback(
    (postId: string, optionCount: number) => {
      const counts = Array.from({ length: optionCount }, () => 0);
      let userChoice: number | null = null;
      for (const row of voteRows) {
        if (row.post_id !== postId) continue;
        if (row.option_index >= 0 && row.option_index < optionCount) {
          counts[row.option_index] += 1;
        }
        if (currentUserId && row.user_id === currentUserId) {
          userChoice = row.option_index;
        }
      }
      const total = counts.reduce((sum, v) => sum + v, 0);
      return { counts, total, userChoice };
    },
    [voteRows, currentUserId],
  );

  const voteInPoll = useCallback(
    (postId: string, optionIndex: number) => {
      if (!currentUserId) {
        openAuthModal();
        return;
      }

      setVoteRows((prev) => {
        const filtered = prev.filter(
          (row) => !(row.post_id === postId && row.user_id === currentUserId),
        );
        const next = [...filtered, { post_id: postId, user_id: currentUserId, option_index: optionIndex }];

        const local = readLocalInteractions(currentUserId);
        writeLocalInteractions(currentUserId, {
          ...local,
          votes: { ...local.votes, [postId]: optionIndex },
        });
        return next;
      });

      if (supabaseClient && isUuid(postId)) {
        void supabaseClient
          .from('post_votes')
          .upsert(
            { post_id: postId, user_id: currentUserId, option_index: optionIndex },
            { onConflict: 'post_id,user_id' },
          )
          .then(
            () => undefined,
            () => undefined,
          );
      }
    },
    [currentUserId, openAuthModal],
  );

  // ---------------- Admin CRUD operations ----------------

  const savePost = useCallback(
    async (draft: PostDraft, existingId?: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      const err = validatePostDraft(draft);
      if (err) return { error: err };

      const cleanTitle = draft.title.trim();
      const cleanContent = draft.content.trim();
      const cleanTags = Array.from(new Set(draft.tags.map((t) => t.trim()).filter(Boolean)));
      const cleanPoll = draft.hasPoll
        ? draft.pollOptions.map((o) => o.trim()).filter(Boolean)
        : null;

      if (useLiveSupabase && supabaseClient) {
        const rowPayload = {
          title: cleanTitle,
          content: cleanContent,
          tags: cleanTags,
          poll_options: cleanPoll,
          is_published: draft.isPublished,
        };
        const res =
          existingId && isUuid(existingId)
            ? await supabaseClient.from('posts').update(rowPayload).eq('id', existingId)
            : await supabaseClient.from('posts').insert(rowPayload);
        if (res.error) return { error: res.error.message };
        await hydrateFromSupabase();
        return { error: null };
      }

      // Local DEV preview fallback when Supabase env is not set
      const item: NewsPost = {
        id: existingId ?? localId('post'),
        title: cleanTitle,
        summary: buildPostSummary(cleanContent),
        content: cleanContent,
        tags: cleanTags,
        pollOptions: cleanPoll,
        createdAt: existingId
          ? allPosts.find((p) => p.id === existingId)?.createdAt ?? new Date().toISOString()
          : new Date().toISOString(),
        isPublished: draft.isPublished,
      };
      setAllPosts((prev) =>
        existingId ? prev.map((p) => (p.id === existingId ? item : p)) : [item, ...prev],
      );
      return { error: null };
    },
    [isAdmin, useLiveSupabase, hydrateFromSupabase, allPosts],
  );

  const deletePost = useCallback(
    async (id: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      if (useLiveSupabase && supabaseClient && isUuid(id)) {
        const { error } = await supabaseClient.from('posts').delete().eq('id', id);
        if (error) return { error: error.message };
        await hydrateFromSupabase();
        return { error: null };
      }
      setAllPosts((prev) => prev.filter((p) => p.id !== id));
      return { error: null };
    },
    [isAdmin, useLiveSupabase, hydrateFromSupabase],
  );

  const saveEnergyDrink = useCallback(
    async (draft: EnergyDraft, existingId?: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      const err = validateEnergyDraft(draft);
      if (err) return { error: err };

      const serializedName = serializeEnergyName(draft.brand, draft.name, draft.note || null);

      if (useLiveSupabase && supabaseClient) {
        const rowPayload = {
          name: serializedName,
          image_url: draft.imageUrl.trim(),
          rating: draft.rating,
          external_url: draft.externalUrl.trim() || null,
        };
        const res =
          existingId && isUuid(existingId)
            ? await supabaseClient.from('energy_drinks').update(rowPayload).eq('id', existingId)
            : await supabaseClient.from('energy_drinks').insert(rowPayload);
        if (res.error) return { error: res.error.message };
        await hydrateFromSupabase();
        return { error: null };
      }

      const item: EnergyDrinkItem = {
        id: existingId ?? localId('energy'),
        brand: draft.brand.trim() || 'Энергетик',
        name: draft.name.trim(),
        imageUrl: draft.imageUrl.trim(),
        rating: draft.rating,
        note: draft.note.trim() || null,
        externalUrl: draft.externalUrl.trim() || null,
      };
      setEnergyDrinks((prev) =>
        existingId ? prev.map((d) => (d.id === existingId ? item : d)) : [item, ...prev],
      );
      return { error: null };
    },
    [isAdmin, useLiveSupabase, hydrateFromSupabase],
  );

  const deleteEnergyDrink = useCallback(
    async (id: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      if (useLiveSupabase && supabaseClient && isUuid(id)) {
        const { error } = await supabaseClient.from('energy_drinks').delete().eq('id', id);
        if (error) return { error: error.message };
        await hydrateFromSupabase();
        return { error: null };
      }
      setEnergyDrinks((prev) => prev.filter((d) => d.id !== id));
      return { error: null };
    },
    [isAdmin, useLiveSupabase, hydrateFromSupabase],
  );

  const saveUsefulLink = useCallback(
    async (draft: LinkDraft, existingId?: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      const err = validateLinkDraft(draft);
      if (err) return { error: err };

      const fullDesc = serializeLinkDescription(draft.description, draft.details);

      if (useLiveSupabase && supabaseClient) {
        const rowPayload = {
          title: draft.title.trim(),
          url: draft.url.trim(),
          category: draft.category.trim(),
          description: fullDesc,
        };
        const res =
          existingId && isUuid(existingId)
            ? await supabaseClient.from('useful_links').update(rowPayload).eq('id', existingId)
            : await supabaseClient.from('useful_links').insert(rowPayload);
        if (res.error) return { error: res.error.message };
        await hydrateFromSupabase();
        return { error: null };
      }

      const item: UsefulLinkItem = {
        id: existingId ?? localId('link'),
        title: draft.title.trim(),
        url: draft.url.trim(),
        category: draft.category.trim(),
        description: draft.description.trim(),
        details: draft.details.trim() || undefined,
      };
      setUsefulLinks((prev) =>
        existingId ? prev.map((l) => (l.id === existingId ? item : l)) : [item, ...prev],
      );
      return { error: null };
    },
    [isAdmin, useLiveSupabase, hydrateFromSupabase],
  );

  const deleteUsefulLink = useCallback(
    async (id: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      if (useLiveSupabase && supabaseClient && isUuid(id)) {
        const { error } = await supabaseClient.from('useful_links').delete().eq('id', id);
        if (error) return { error: error.message };
        await hydrateFromSupabase();
        return { error: null };
      }
      setUsefulLinks((prev) => prev.filter((l) => l.id !== id));
      return { error: null };
    },
    [isAdmin, useLiveSupabase, hydrateFromSupabase],
  );

  const saveSiteBlock = useCallback(
    async (
      section: 'projects' | 'about_platforms' | 'about_setup' | 'creative',
      title: string,
      payload: Record<string, unknown>,
      sortOrder: number,
      existingId?: string,
    ): Promise<CrudResult> => {
      if (!supabaseClient) return { error: null };
      const rowPayload = {
        section,
        title,
        payload,
        sort_order: sortOrder,
      };
      const res =
        existingId && isUuid(existingId)
          ? await supabaseClient.from('site_blocks').update(rowPayload).eq('id', existingId)
          : await supabaseClient.from('site_blocks').insert(rowPayload);
      if (res.error) return { error: res.error.message };
      await hydrateFromSupabase();
      return { error: null };
    },
    [hydrateFromSupabase],
  );

  const deleteSiteBlock = useCallback(
    async (id: string): Promise<CrudResult> => {
      if (!supabaseClient || !isUuid(id)) return { error: null };
      const { error } = await supabaseClient.from('site_blocks').delete().eq('id', id);
      if (error) return { error: error.message };
      await hydrateFromSupabase();
      return { error: null };
    },
    [hydrateFromSupabase],
  );

  const saveProject = useCallback(
    async (draft: ProjectDraft, existingId?: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      const err = validateProjectDraft(draft);
      if (err) return { error: err };

      const payload = {
        summary: draft.summary.trim(),
        details: draft.details.trim() || draft.summary.trim(),
        tags: Array.from(new Set(draft.tags.map((t) => t.trim()).filter(Boolean))),
        status: draft.status,
        year: draft.year,
        icon: draft.icon.trim() || 'deployed_code',
        internalPath: draft.internalPath.trim() || undefined,
        demoUrl: draft.demoUrl.trim() || null,
        repoUrl: draft.repoUrl.trim() || null,
        pinned: draft.pinned,
      };

      if (useLiveSupabase && supabaseClient) {
        return saveSiteBlock('projects', draft.title.trim(), payload, draft.sortOrder, existingId);
      }

      const item: ProjectItem = {
        id: existingId ?? localId('proj'),
        title: draft.title.trim(),
        ...payload,
      };
      setProjects((prev) =>
        existingId ? prev.map((p) => (p.id === existingId ? item : p)) : [item, ...prev],
      );
      return { error: null };
    },
    [isAdmin, useLiveSupabase, saveSiteBlock],
  );

  const deleteProject = useCallback(
    async (id: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      if (useLiveSupabase && supabaseClient && isUuid(id)) return deleteSiteBlock(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      return { error: null };
    },
    [isAdmin, useLiveSupabase, deleteSiteBlock],
  );

  const savePlatform = useCallback(
    async (draft: PlatformDraft, existingId?: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      const err = validatePlatformDraft(draft);
      if (err) return { error: err };

      const payload = {
        username: draft.username.trim(),
        url: draft.url.trim(),
        description: draft.description.trim(),
        icon: draft.icon.trim() || 'link',
      };

      if (useLiveSupabase && supabaseClient) {
        return saveSiteBlock('about_platforms', draft.name.trim(), payload, draft.sortOrder, existingId);
      }

      const item: PlatformItem = {
        id: existingId ?? localId('plat'),
        name: draft.name.trim(),
        ...payload,
      };
      setPlatforms((prev) =>
        existingId ? prev.map((p) => (p.id === existingId ? item : p)) : [...prev, item],
      );
      return { error: null };
    },
    [isAdmin, useLiveSupabase, saveSiteBlock],
  );

  const deletePlatform = useCallback(
    async (id: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      if (useLiveSupabase && supabaseClient && isUuid(id)) return deleteSiteBlock(id);
      setPlatforms((prev) => prev.filter((p) => p.id !== id));
      return { error: null };
    },
    [isAdmin, useLiveSupabase, deleteSiteBlock],
  );

  const saveSetupGroup = useCallback(
    async (draft: SetupDraft, existingId?: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      const err = validateSetupDraft(draft);
      if (err) return { error: err };

      const cleanItems = draft.items
        .map((it) => ({ label: it.label.trim(), value: it.value.trim() }))
        .filter((it) => it.label && it.value);
      const payload = {
        icon: draft.icon.trim() || 'computer',
        summary: draft.summary.trim() || `${cleanItems.length} позиций`,
        items: cleanItems,
      };

      if (useLiveSupabase && supabaseClient) {
        return saveSiteBlock('about_setup', draft.category.trim(), payload, draft.sortOrder, existingId);
      }

      const item: SetupGroup = {
        id: existingId ?? localId('setup'),
        category: draft.category.trim(),
        ...payload,
      };
      setSetupGroups((prev) =>
        existingId ? prev.map((g) => (g.id === existingId ? item : g)) : [...prev, item],
      );
      return { error: null };
    },
    [isAdmin, useLiveSupabase, saveSiteBlock],
  );

  const deleteSetupGroup = useCallback(
    async (id: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      if (useLiveSupabase && supabaseClient && isUuid(id)) return deleteSiteBlock(id);
      setSetupGroups((prev) => prev.filter((g) => g.id !== id));
      return { error: null };
    },
    [isAdmin, useLiveSupabase, deleteSiteBlock],
  );

  const saveCreativeItem = useCallback(
    async (draft: CreativeDraft, existingId?: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      const err = validateCreativeDraft(draft);
      if (err) return { error: err };

      const payload = {
        category: draft.category,
        description: draft.description.trim(),
        provider: draft.provider.trim(),
        url: draft.url.trim(),
        icon: draft.icon.trim() || 'play_circle',
        embedUrl: draft.embedUrl.trim() || null,
      };

      if (useLiveSupabase && supabaseClient) {
        return saveSiteBlock('creative', draft.title.trim(), payload, draft.sortOrder, existingId);
      }

      const item: CreativeItem = {
        id: existingId ?? localId('creative'),
        title: draft.title.trim(),
        ...payload,
      };
      setCreative((prev) =>
        existingId ? prev.map((c) => (c.id === existingId ? item : c)) : [item, ...prev],
      );
      return { error: null };
    },
    [isAdmin, useLiveSupabase, saveSiteBlock],
  );

  const deleteCreativeItem = useCallback(
    async (id: string): Promise<CrudResult> => {
      if (!isAdmin) return { error: 'Недостаточно прав' };
      if (useLiveSupabase && supabaseClient && isUuid(id)) return deleteSiteBlock(id);
      setCreative((prev) => prev.filter((c) => c.id !== id));
      return { error: null };
    },
    [isAdmin, useLiveSupabase, deleteSiteBlock],
  );

  const seedDatabaseFromLocal = useCallback(async () => {
    if (!isAdmin) return { inserted: 0, error: 'Недостаточно прав' };
    if (!useLiveSupabase || !supabaseClient) {
      return { inserted: 0, error: 'Требуется активная сессия Supabase администратора' };
    }

    let inserted = 0;
    const sb = supabaseClient;

    if (!dbSourceStatus.posts) {
      const { error } = await sb.from('posts').insert(
        SEED_POSTS.map((p) => ({
          title: p.title,
          content: p.content,
          tags: p.tags,
          poll_options: p.pollOptions,
          created_at: p.createdAt,
          is_published: p.isPublished,
        })),
      );
      if (error) return { inserted, error: `posts: ${error.message}` };
      inserted += SEED_POSTS.length;
    }

    if (!dbSourceStatus.energyDrinks) {
      const { error } = await sb.from('energy_drinks').insert(
        SEED_ENERGY_DRINKS.map((d) => ({
          name: serializeEnergyName(d.brand, d.name, d.note),
          image_url: d.imageUrl,
          rating: d.rating,
          external_url: d.externalUrl,
        })),
      );
      if (error) return { inserted, error: `energy_drinks: ${error.message}` };
      inserted += SEED_ENERGY_DRINKS.length;
    }

    if (!dbSourceStatus.usefulLinks) {
      const { error } = await sb.from('useful_links').insert(
        SEED_LINKS.map((l) => ({
          title: l.title,
          url: l.url,
          category: l.category,
          description: serializeLinkDescription(l.description, l.details),
        })),
      );
      if (error) return { inserted, error: `useful_links: ${error.message}` };
      inserted += SEED_LINKS.length;
    }

    const blockRows: Array<{
      section: string;
      title: string;
      payload: Record<string, unknown>;
      sort_order: number;
    }> = [];

    if (!dbSourceStatus.projects) {
      SEED_PROJECTS.forEach((p, idx) => {
        blockRows.push({
          section: 'projects',
          title: p.title,
          sort_order: idx,
          payload: {
            summary: p.summary,
            details: p.details,
            tags: p.tags,
            status: p.status,
            year: p.year,
            icon: p.icon,
            internalPath: p.internalPath ?? null,
            demoUrl: p.demoUrl ?? null,
            repoUrl: p.repoUrl ?? null,
            pinned: Boolean(p.pinned),
          },
        });
      });
    }

    if (!dbSourceStatus.platforms) {
      SEED_PLATFORMS.forEach((p, idx) => {
        blockRows.push({
          section: 'about_platforms',
          title: p.name,
          sort_order: idx,
          payload: {
            username: p.username,
            url: p.url,
            description: p.description,
            icon: p.icon,
          },
        });
      });
    }

    if (!dbSourceStatus.setupGroups) {
      SEED_SETUP.forEach((g, idx) => {
        blockRows.push({
          section: 'about_setup',
          title: g.category,
          sort_order: idx,
          payload: {
            icon: g.icon,
            summary: g.summary,
            items: g.items,
          },
        });
      });
    }

    if (!dbSourceStatus.creative) {
      SEED_CREATIVE.forEach((c, idx) => {
        blockRows.push({
          section: 'creative',
          title: c.title,
          sort_order: idx,
          payload: {
            category: c.category,
            description: c.description,
            provider: c.provider,
            url: c.url,
            icon: c.icon,
            embedUrl: c.embedUrl ?? null,
          },
        });
      });
    }

    if (blockRows.length > 0) {
      const { error } = await sb.from('site_blocks').insert(blockRows);
      if (error) return { inserted, error: `site_blocks: ${error.message}` };
      inserted += blockRows.length;
    }

    await hydrateFromSupabase();
    return { inserted, error: null };
  }, [isAdmin, useLiveSupabase, dbSourceStatus, hydrateFromSupabase]);

  const value = useMemo<ContentContextValue>(
    () => ({
      posts: publishedPosts,
      allPosts,
      projects,
      creative,
      energyDrinks,
      usefulLinks,
      platforms,
      setupGroups,
      dbSourceStatus,
      loading,
      refreshContent: hydrateFromSupabase,
      getReactions,
      toggleReaction,
      isFavorite,
      toggleFavorite,
      getPollState,
      voteInPoll,
      savePost,
      deletePost,
      saveEnergyDrink,
      deleteEnergyDrink,
      saveUsefulLink,
      deleteUsefulLink,
      saveProject,
      deleteProject,
      savePlatform,
      deletePlatform,
      saveSetupGroup,
      deleteSetupGroup,
      saveCreativeItem,
      deleteCreativeItem,
      seedDatabaseFromLocal,
    }),
    [
      publishedPosts,
      allPosts,
      projects,
      creative,
      energyDrinks,
      usefulLinks,
      platforms,
      setupGroups,
      dbSourceStatus,
      loading,
      hydrateFromSupabase,
      getReactions,
      toggleReaction,
      isFavorite,
      toggleFavorite,
      getPollState,
      voteInPoll,
      savePost,
      deletePost,
      saveEnergyDrink,
      deleteEnergyDrink,
      saveUsefulLink,
      deleteUsefulLink,
      saveProject,
      deleteProject,
      savePlatform,
      deletePlatform,
      saveSetupGroup,
      deleteSetupGroup,
      saveCreativeItem,
      deleteCreativeItem,
      seedDatabaseFromLocal,
    ],
  );

  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}

export function useContent(): ContentContextValue {
  const ctx = useContext(ContentContext);
  if (!ctx) {
    throw new Error('useContent must be used within a ContentProvider');
  }
  return ctx;
}
