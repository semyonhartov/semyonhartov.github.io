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

interface ContentContextValue {
  posts: readonly NewsPost[];
  projects: readonly ProjectItem[];
  creative: readonly CreativeItem[];
  energyDrinks: readonly EnergyDrinkItem[];
  usefulLinks: readonly UsefulLinkItem[];
  platforms: readonly PlatformItem[];
  setupGroups: readonly SetupGroup[];
  loading: boolean;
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

export function ContentProvider({ children }: { children: ReactNode }) {
  const { userProfile, openAuthModal } = useAuth();
  const currentUserId = userProfile?.id ?? null;

  const [posts, setPosts] = useState<readonly NewsPost[]>(SEED_POSTS);
  const [projects, setProjects] = useState<readonly ProjectItem[]>(SEED_PROJECTS);
  const [creative, setCreative] = useState<readonly CreativeItem[]>(SEED_CREATIVE);
  const [energyDrinks, setEnergyDrinks] = useState<readonly EnergyDrinkItem[]>(SEED_ENERGY_DRINKS);
  const [usefulLinks, setUsefulLinks] = useState<readonly UsefulLinkItem[]>(SEED_LINKS);
  const [platforms, setPlatforms] = useState<readonly PlatformItem[]>(SEED_PLATFORMS);
  const [setupGroups, setSetupGroups] = useState<readonly SetupGroup[]>(SEED_SETUP);

  const [reactionRows, setReactionRows] = useState<RawReactionRow[]>([]);
  const [voteRows, setVoteRows] = useState<RawVoteRow[]>([]);
  const [favoriteSet, setFavoriteSet] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(false);

  // Hydrate content from Supabase when tables exist, keeping authentic seed data as seamless fallback.
  useEffect(() => {
    if (!supabaseClient) return;
    let active = true;
    setLoading(true);

    const sb = supabaseClient;

    async function hydrateFromSupabase() {
      const [postsRes, drinksRes, linksRes, blocksRes, reactionsRes, votesRes] = await Promise.all([
        sb
          .from('posts')
          .select('id, title, content, tags, poll_options, created_at, is_published')
          .eq('is_published', true)
          .order('created_at', { ascending: false })
          .then((r) => r, () => ({ data: null, error: true })),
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

      if (!active) return;

      if (!postsRes.error && Array.isArray(postsRes.data) && postsRes.data.length > 0) {
        setPosts(
          postsRes.data.map((row) => {
            const content = String(row.content ?? '');
            const firstPara = content.split(/\n{2,}/)[0] ?? content;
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
              summary: firstPara.length > 160 ? `${firstPara.slice(0, 157)}...` : firstPara,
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
        setEnergyDrinks(
          drinksRes.data.map((row) => {
            const fullName = String(row.name ?? '');
            const [brand, ...rest] = fullName.split(' — ');
            return {
              id: String(row.id),
              brand: rest.length > 0 ? brand : 'Энергетик',
              name: rest.length > 0 ? rest.join(' — ') : fullName,
              imageUrl: String(row.image_url ?? ''),
              rating: Number(row.rating ?? 0),
              note: null,
              externalUrl: row.external_url ? String(row.external_url) : null,
            };
          }),
        );
      }

      if (!linksRes.error && Array.isArray(linksRes.data) && linksRes.data.length > 0) {
        setUsefulLinks(
          linksRes.data.map((row) => ({
            id: String(row.id),
            title: String(row.title ?? ''),
            url: String(row.url ?? ''),
            category: String(row.category ?? 'Другое'),
            description: String(row.description ?? ''),
          })),
        );
      }

      if (!blocksRes.error && Array.isArray(blocksRes.data) && blocksRes.data.length > 0) {
        const bySection = (sec: string) =>
          blocksRes.data!.filter((b) => String(b.section) === sec);

        const dbProjects = bySection('projects');
        if (dbProjects.length > 0) {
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
                internalPath: typeof p.internalPath === 'string' ? p.internalPath : undefined,
                demoUrl: typeof p.demoUrl === 'string' ? p.demoUrl : null,
                repoUrl: typeof p.repoUrl === 'string' ? p.repoUrl : null,
                pinned: Boolean(p.pinned),
              };
            }),
          );
        }

        const dbCreative = bySection('creative');
        if (dbCreative.length > 0) {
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
                embedUrl: typeof p.embedUrl === 'string' ? p.embedUrl : null,
              };
            }),
          );
        }

        const dbPlatforms = bySection('about_platforms');
        if (dbPlatforms.length > 0) {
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

      if (active) setLoading(false);
    }

    void hydrateFromSupabase();
    return () => {
      active = false;
    };
  }, []);

  // Load user-specific favorites and local interaction cache when authenticated user changes
  useEffect(() => {
    if (!currentUserId) {
      setFavoriteSet(new Set());
      return;
    }

    const local = readLocalInteractions(currentUserId);
    setFavoriteSet(new Set(local.favorites.map((f) => favoriteKey(f.targetType, f.targetId))));

    // Merge local reactions & votes for current user if DB tables aren't populated yet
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
        () => {
          // Table not yet created; local cache already active.
        },
      );

    return () => {
      active = false;
    };
  }, [currentUserId]);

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
        if (removed) {
          void supabaseClient
            .from('reactions')
            .delete()
            .match({
              target_type: targetType,
              target_id: targetId,
              user_id: currentUserId,
              emoji,
            })
            .then(
              () => undefined,
              () => undefined,
            );
        } else {
          void supabaseClient
            .from('reactions')
            .insert({
              target_type: targetType,
              target_id: targetId,
              user_id: currentUserId,
              emoji,
            })
            .then(
              () => undefined,
              () => undefined,
            );
        }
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
        if (currentlyFav) {
          void supabaseClient
            .from('favorites')
            .delete()
            .match({ user_id: currentUserId, target_type: targetType, target_id: targetId })
            .then(
              () => undefined,
              () => undefined,
            );
        } else {
          void supabaseClient
            .from('favorites')
            .insert({ user_id: currentUserId, target_type: targetType, target_id: targetId })
            .then(
              () => undefined,
              () => undefined,
            );
        }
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

      if (supabaseClient) {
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

  const value = useMemo<ContentContextValue>(
    () => ({
      posts,
      projects,
      creative,
      energyDrinks,
      usefulLinks,
      platforms,
      setupGroups,
      loading,
      getReactions,
      toggleReaction,
      isFavorite,
      toggleFavorite,
      getPollState,
      voteInPoll,
    }),
    [
      posts,
      projects,
      creative,
      energyDrinks,
      usefulLinks,
      platforms,
      setupGroups,
      loading,
      getReactions,
      toggleReaction,
      isFavorite,
      toggleFavorite,
      getPollState,
      voteInPoll,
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
