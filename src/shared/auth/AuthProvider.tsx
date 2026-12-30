import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { useTheme, type ThemePreference } from '../theme/ThemeProvider';
import {
  formatSiteAuthErrorRu,
  getSiteAuthRedirectUrl,
  normalizeUserProfile,
  validateAvatarUrlInput,
  validateUsernameInput,
  type OAuthProvider,
  type UserProfile,
} from './authHelpers';
import { AuthModal } from './AuthModal';
import { isSupabaseConfigured, supabaseClient } from './supabaseClient';

export type { OAuthProvider, UserProfile, UserRole } from './authHelpers';

export interface AuthNotice {
  kind: 'info' | 'success' | 'error';
  message: string;
}

interface AuthContextValue {
  isConfigured: boolean;
  session: Session | null;
  user: User | null;
  userProfile: UserProfile | null;
  authLoading: boolean;
  isAdmin: boolean;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  authNotice: AuthNotice | null;
  clearAuthNotice: () => void;
  signInWithEmail: (
    email: string,
    password: string,
  ) => Promise<{ error: string | null; needsEmailConfirmation?: boolean }>;
  signUpWithEmail: (
    email: string,
    password: string,
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  resendSignupConfirmation: (email: string) => Promise<{ error: string | null }>;
  signInWithOAuth: (provider: OAuthProvider) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  updateNickname: (nickname: string) => Promise<{ error: string | null }>;
  updatePreferences: (patch: {
    themePreference?: ThemePreference;
    notificationsEnabled?: boolean;
    avatarUrl?: string | null;
  }) => Promise<{ error: string | null }>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readDevPreviewProfile(): UserProfile | null {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem('__hartov_dev_preview_user');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (!parsed || typeof parsed.id !== 'string') return null;
    return {
      id: parsed.id,
      email: parsed.email ?? 'dev@hartov.ru',
      emailVerified: parsed.emailVerified ?? true,
      pendingNewEmail: null,
      username: parsed.username ?? 'semyonhartov',
      nickname: parsed.nickname ?? 'semyonhartov',
      avatarUrl: parsed.avatarUrl ?? null,
      role: parsed.role === 'admin' ? 'admin' : 'user',
      themePreference: parsed.themePreference ?? 'system',
      notificationsEnabled: parsed.notificationsEnabled ?? true,
    };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setPreference } = useTheme();
  const [devPreviewProfile, setDevPreviewProfile] = useState<UserProfile | null>(readDevPreviewProfile);

  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(devPreviewProfile);
  const [authLoading, setAuthLoading] = useState<boolean>(() => Boolean(supabaseClient) && !devPreviewProfile);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState<AuthNotice | null>(null);

  const profileReqRef = useRef(0);
  const themeSyncedForUserRef = useRef<string | null>(null);
  const loadedUserIdRef = useRef<string | null>(null);
  const loadedEmailConfirmedRef = useRef<string | null>(null);

  const loadUserProfile = useCallback(
    async (targetUser: User | null) => {
      if (!targetUser || !supabaseClient) {
        if (!devPreviewProfile) {
          setUserProfile(null);
        }
        return;
      }

      const reqId = ++profileReqRef.current;
      try {
        const [profileResult, adminResult] = await Promise.all([
          supabaseClient
            .from('profiles')
            .select('*')
            .eq('id', targetUser.id)
            .maybeSingle(),
          supabaseClient.rpc('is_admin').then(
            (res) => Boolean(res.data === true),
            () => false,
          ),
        ]);

        if (reqId !== profileReqRef.current) return;

        const row =
          !profileResult.error && profileResult.data
            ? (profileResult.data as Record<string, unknown>)
            : null;

        const normalized = normalizeUserProfile(targetUser, row, adminResult);
        loadedUserIdRef.current = targetUser.id;
        loadedEmailConfirmedRef.current = targetUser.email_confirmed_at ?? null;
        setUserProfile(normalized);

        if (
          normalized.themePreference &&
          themeSyncedForUserRef.current !== targetUser.id
        ) {
          themeSyncedForUserRef.current = targetUser.id;
          setPreference(normalized.themePreference);
        }
      } catch {
        if (reqId !== profileReqRef.current) return;
        setUserProfile(normalizeUserProfile(targetUser, null, false));
      }
    },
    [devPreviewProfile, setPreference],
  );

  // Process email confirmation / OAuth redirect errors without breaking #/day/... subproject hashes
  useEffect(() => {
    if (!supabaseClient || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const rawHash = url.hash.startsWith('#') ? url.hash.slice(1) : '';
    const isRouteHash = rawHash.startsWith('/');
    const hashParams = !isRouteHash && rawHash.includes('=') ? new URLSearchParams(rawHash) : null;

    const errorCode = url.searchParams.get('error_code') ?? hashParams?.get('error_code');
    const errorParam = url.searchParams.get('error') ?? hashParams?.get('error');
    const errorDesc = url.searchParams.get('error_description') ?? hashParams?.get('error_description');
    const tokenHash = url.searchParams.get('token_hash');
    const authType = (url.searchParams.get('type') ?? hashParams?.get('type') ?? '').toLowerCase();

    const cleanUrl = () => {
      const preservedHash = isRouteHash ? url.hash : '';
      window.history.replaceState(null, '', `${url.pathname}${preservedHash}`);
    };

    if (errorCode || errorParam) {
      cleanUrl();
      setAuthNotice({
        kind: 'error',
        message: formatSiteAuthErrorRu(errorDesc || errorCode || errorParam || 'Ошибка авторизации'),
      });
      return;
    }

    if (
      tokenHash &&
      (authType === 'signup' || authType === 'email' || authType === 'email_change')
    ) {
      void supabaseClient.auth
        .verifyOtp({ token_hash: tokenHash, type: authType })
        .then(({ error }) => {
          cleanUrl();
          if (error) {
            setAuthNotice({ kind: 'error', message: formatSiteAuthErrorRu(error.message) });
          } else {
            setAuthNotice({
              kind: 'success',
              message:
                authType === 'email_change'
                  ? 'Электронная почта обновлена и подтверждена.'
                  : 'Электронная почта подтверждена.',
            });
          }
        });
    }
  }, []);

  useEffect(() => {
    if (devPreviewProfile) {
      setUserProfile(devPreviewProfile);
      setAuthLoading(false);
      return;
    }

    if (!supabaseClient) {
      setAuthLoading(false);
      return;
    }

    let active = true;

    void supabaseClient.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        const nextSession = data.session ?? null;
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        if (nextSession?.user) {
          await loadUserProfile(nextSession.user);
        } else {
          setUserProfile(null);
        }
        if (active) setAuthLoading(false);
      })
      .catch(() => {
        if (active) setAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabaseClient.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        const sameLoadedUser =
          event === 'USER_UPDATED' &&
          nextSession.user.id === loadedUserIdRef.current &&
          (nextSession.user.email_confirmed_at ?? null) === loadedEmailConfirmedRef.current;
        if (sameLoadedUser) {
          if (active) setAuthLoading(false);
          return;
        }
        void loadUserProfile(nextSession.user).finally(() => {
          if (active) setAuthLoading(false);
        });
      } else {
        themeSyncedForUserRef.current = null;
        loadedUserIdRef.current = null;
        loadedEmailConfirmedRef.current = null;
        setUserProfile(null);
        setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [devPreviewProfile, loadUserProfile]);

  const openAuthModal = useCallback(() => setAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);
  const clearAuthNotice = useCallback(() => setAuthNotice(null), []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!supabaseClient) {
      return { error: 'Supabase не настроен в окружении' };
    }
    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      const needsEmailConfirmation = error.message.toLowerCase().includes('email not confirmed');
      return { error: formatSiteAuthErrorRu(error.message), needsEmailConfirmation };
    }
    return { error: null };
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string) => {
    if (!supabaseClient) {
      return { error: 'Supabase не настроен в окружении', needsEmailConfirmation: false };
    }
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: getSiteAuthRedirectUrl() },
    });
    if (error) {
      return { error: formatSiteAuthErrorRu(error.message), needsEmailConfirmation: false };
    }
    const confirmed = Boolean(data.user?.email_confirmed_at);
    return { error: null, needsEmailConfirmation: !confirmed };
  }, []);

  const resendSignupConfirmation = useCallback(async (email: string) => {
    if (!supabaseClient) return { error: 'Supabase не настроен в окружении' };
    const { error } = await supabaseClient.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: getSiteAuthRedirectUrl() },
    });
    return { error: error ? formatSiteAuthErrorRu(error.message) : null };
  }, []);

  const signInWithOAuth = useCallback(async (provider: OAuthProvider) => {
    if (!supabaseClient) return { error: 'Supabase не настроен в окружении' };
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: getSiteAuthRedirectUrl(),
      },
    });
    return { error: error ? formatSiteAuthErrorRu(error.message) : null };
  }, []);

  const signOut = useCallback(async () => {
    if (devPreviewProfile) {
      try {
        window.sessionStorage.removeItem('__hartov_dev_preview_user');
      } catch {
        // ignore
      }
      setDevPreviewProfile(null);
      setUserProfile(null);
      return;
    }
    if (!supabaseClient) return;
    await supabaseClient.auth.signOut();
    themeSyncedForUserRef.current = null;
    setSession(null);
    setUser(null);
    setUserProfile(null);
    setAuthNotice({ kind: 'info', message: 'Вы вышли из аккаунта.' });
  }, [devPreviewProfile]);

  const updateNickname = useCallback(
    async (rawNickname: string) => {
      const validationError = validateUsernameInput(rawNickname);
      if (validationError) return { error: validationError };
      const clean = rawNickname.trim().normalize('NFC');

      if (devPreviewProfile) {
        setDevPreviewProfile((prev) => (prev ? { ...prev, username: clean, nickname: clean } : prev));
        setUserProfile((prev) => (prev ? { ...prev, username: clean, nickname: clean } : prev));
        return { error: null };
      }

      if (!supabaseClient || !user) return { error: 'Войдите в аккаунт для изменения профиля' };

      const { error } = await supabaseClient.rpc('set_nickname', { p_nickname: clean });
      if (error) {
        return { error: formatSiteAuthErrorRu(error.message) };
      }

      setUserProfile((prev) => (prev ? { ...prev, username: clean, nickname: clean } : prev));
      return { error: null };
    },
    [devPreviewProfile, user],
  );

  const updatePreferences = useCallback(
    async (patch: {
      themePreference?: ThemePreference;
      notificationsEnabled?: boolean;
      avatarUrl?: string | null;
    }) => {
      if (patch.avatarUrl !== undefined && patch.avatarUrl !== null) {
        const avatarError = validateAvatarUrlInput(patch.avatarUrl);
        if (avatarError) return { error: avatarError };
      }

      if (patch.themePreference) {
        setPreference(patch.themePreference);
      }

      const nextAvatar =
        patch.avatarUrl !== undefined ? (patch.avatarUrl?.trim() || null) : undefined;

      setUserProfile((prev) =>
        prev
          ? {
              ...prev,
              themePreference: patch.themePreference ?? prev.themePreference,
              notificationsEnabled: patch.notificationsEnabled ?? prev.notificationsEnabled,
              avatarUrl: nextAvatar !== undefined ? nextAvatar : prev.avatarUrl,
            }
          : prev,
      );

      if (devPreviewProfile) {
        setDevPreviewProfile((prev) =>
          prev
            ? {
                ...prev,
                themePreference: patch.themePreference ?? prev.themePreference,
                notificationsEnabled: patch.notificationsEnabled ?? prev.notificationsEnabled,
                avatarUrl: nextAvatar !== undefined ? nextAvatar : prev.avatarUrl,
              }
            : prev,
        );
        return { error: null };
      }

      if (!supabaseClient || !user) {
        return { error: null };
      }

      const metadataPatch: Record<string, unknown> = {};
      if (patch.themePreference !== undefined) {
        metadataPatch.theme_preference = patch.themePreference;
      }
      if (patch.notificationsEnabled !== undefined) {
        metadataPatch.notifications_enabled = patch.notificationsEnabled;
      }
      if (nextAvatar !== undefined) {
        metadataPatch.avatar_url = nextAvatar;
      }

      const { data, error } = await supabaseClient.auth.updateUser({ data: metadataPatch });
      if (error) {
        return { error: formatSiteAuthErrorRu(error.message) };
      }
      if (data.user) {
        setUser(data.user);
      }
      return { error: null };
    },
    [devPreviewProfile, setPreference, user],
  );

  const refreshProfile = useCallback(async () => {
    if (!supabaseClient) return;
    const { data } = await supabaseClient.auth.getUser();
    if (data.user) {
      setUser(data.user);
      await loadUserProfile(data.user);
    }
  }, [loadUserProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isConfigured: isSupabaseConfigured,
      session,
      user,
      userProfile,
      authLoading,
      isAdmin: userProfile?.role === 'admin',
      authModalOpen,
      openAuthModal,
      closeAuthModal,
      authNotice,
      clearAuthNotice,
      signInWithEmail,
      signUpWithEmail,
      resendSignupConfirmation,
      signInWithOAuth,
      signOut,
      updateNickname,
      updatePreferences,
      refreshProfile,
    }),
    [
      session,
      user,
      userProfile,
      authLoading,
      authModalOpen,
      openAuthModal,
      closeAuthModal,
      authNotice,
      clearAuthNotice,
      signInWithEmail,
      signUpWithEmail,
      resendSignupConfirmation,
      signInWithOAuth,
      signOut,
      updateNickname,
      updatePreferences,
      refreshProfile,
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <AuthModal />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
