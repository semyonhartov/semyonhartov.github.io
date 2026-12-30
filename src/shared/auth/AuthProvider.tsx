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
  classifyLoginIdentifier,
  formatSiteAuthErrorRu,
  getSiteAuthRedirectUrl,
  normalizeOtpCode,
  normalizeUserProfile,
  validateAvatarUrlInput,
  validateEmailInput,
  validateOtpCodeInput,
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

export interface SignInResult {
  error: string | null;
  needsEmailConfirmation?: boolean;
  resolvedEmail?: string;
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
  signInWithIdentifier: (identifier: string, password: string) => Promise<SignInResult>;
  signInWithEmail: (identifier: string, password: string) => Promise<SignInResult>;
  signUpWithEmail: (
    email: string,
    password: string,
    nickname: string,
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  verifySignupOtp: (
    email: string,
    code: string,
    nickname?: string,
  ) => Promise<{ error: string | null }>;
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

function isMissingRpcError(error: { code?: string; message?: string } | null | undefined, fnName: string): boolean {
  if (!error) return false;
  if (error.code === 'PGRST202' || error.code === '42883') return true;
  const msg = (error.message ?? '').toLowerCase();
  return msg.includes('could not find the function') || msg.includes(fnName.toLowerCase());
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
  const nicknameSyncedForUserRef = useRef<string | null>(null);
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

        let row =
          !profileResult.error && profileResult.data
            ? ({ ...(profileResult.data as Record<string, unknown>) } as Record<string, unknown>)
            : null;

        // If user chose a nickname during registration and DB trigger hasn't persisted it yet,
        // sync it once automatically via the authoritative set_nickname RPC.
        const rawMetaNick =
          typeof targetUser.user_metadata?.nickname === 'string'
            ? targetUser.user_metadata.nickname.trim().normalize('NFC')
            : '';
        if (
          (!row || !row.nickname) &&
          rawMetaNick &&
          !validateUsernameInput(rawMetaNick) &&
          nicknameSyncedForUserRef.current !== targetUser.id
        ) {
          nicknameSyncedForUserRef.current = targetUser.id;
          const syncRes = await supabaseClient.rpc('set_nickname', { p_nickname: rawMetaNick });
          if (reqId !== profileReqRef.current) return;
          if (!syncRes.error) {
            row = { ...(row ?? {}), nickname: rawMetaNick };
          }
        }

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
        nicknameSyncedForUserRef.current = null;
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

  const signInWithIdentifier = useCallback(
    async (rawIdentifier: string, password: string): Promise<SignInResult> => {
      const parsed = classifyLoginIdentifier(rawIdentifier);
      if (parsed.kind === 'invalid') {
        return { error: parsed.error };
      }
      if (!password) {
        return { error: 'Введите пароль' };
      }
      if (!supabaseClient) {
        return { error: 'Supabase не настроен в окружении' };
      }

      let targetEmail = parsed.value;
      if (parsed.kind === 'nickname') {
        const { data: resolved, error: resolveErr } = await supabaseClient.rpc(
          'resolve_email_by_nickname',
          { p_nickname: parsed.value },
        );
        if (resolveErr) {
          if (isMissingRpcError(resolveErr, 'resolve_email_by_nickname')) {
            return {
              error:
                'Для входа по никнейму выполните обновлённый SQL-скрипт для Auth в Supabase SQL Editor (или войдите по почте).',
            };
          }
          return { error: formatSiteAuthErrorRu(resolveErr.message) };
        }
        if (typeof resolved !== 'string' || !resolved.trim()) {
          return { error: 'Неверный email, никнейм или пароль' };
        }
        targetEmail = resolved.trim();
      }

      const { error } = await supabaseClient.auth.signInWithPassword({
        email: targetEmail,
        password,
      });
      if (error) {
        const needsEmailConfirmation = error.message.toLowerCase().includes('email not confirmed');
        return {
          error: formatSiteAuthErrorRu(error.message),
          needsEmailConfirmation,
          resolvedEmail: needsEmailConfirmation ? targetEmail : undefined,
        };
      }
      return { error: null };
    },
    [],
  );

  const signUpWithEmail = useCallback(
    async (rawEmail: string, password: string, rawNickname: string) => {
      const nicknameError = validateUsernameInput(rawNickname);
      if (nicknameError) {
        return { error: nicknameError, needsEmailConfirmation: false };
      }
      const emailError = validateEmailInput(rawEmail);
      if (emailError) {
        return { error: emailError, needsEmailConfirmation: false };
      }
      if (!password || password.length < 6) {
        return {
          error: 'Пароль должен содержать минимум 6 символов',
          needsEmailConfirmation: false,
        };
      }
      if (!supabaseClient) {
        return { error: 'Supabase не настроен в окружении', needsEmailConfirmation: false };
      }

      const cleanNickname = rawNickname.trim().normalize('NFC');
      const cleanEmail = rawEmail.trim();

      // Pre-check nickname availability when RPC is deployed so duplicate nicknames fail before sending email.
      const availRes = await supabaseClient.rpc('check_nickname_available', {
        p_nickname: cleanNickname,
      });
      if (!availRes.error && availRes.data === false) {
        return { error: 'Этот никнейм уже занят', needsEmailConfirmation: false };
      }

      const { data, error } = await supabaseClient.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: getSiteAuthRedirectUrl(),
          data: {
            nickname: cleanNickname,
            username: cleanNickname,
            display_name: cleanNickname,
          },
        },
      });
      if (error) {
        return { error: formatSiteAuthErrorRu(error.message), needsEmailConfirmation: false };
      }

      // Supabase returns identities: [] when Confirm Email is ON and the email is already registered.
      if (Array.isArray(data.user?.identities) && data.user.identities.length === 0) {
        return {
          error: 'Аккаунт с этим email уже зарегистрирован. Перейдите на вкладку «Вход».',
          needsEmailConfirmation: false,
        };
      }

      if (data.session && data.user) {
        nicknameSyncedForUserRef.current = data.user.id;
        await supabaseClient.rpc('set_nickname', { p_nickname: cleanNickname });
        await loadUserProfile(data.user);
        setAuthNotice({ kind: 'success', message: 'Аккаунт создан. Добро пожаловать!' });
        return { error: null, needsEmailConfirmation: false };
      }

      const confirmed = Boolean(data.user?.email_confirmed_at);
      return { error: null, needsEmailConfirmation: !confirmed };
    },
    [loadUserProfile],
  );

  const verifySignupOtp = useCallback(
    async (rawEmail: string, rawCode: string, pendingNickname?: string) => {
      const emailError = validateEmailInput(rawEmail);
      if (emailError) return { error: emailError };
      const codeError = validateOtpCodeInput(rawCode);
      if (codeError) return { error: codeError };
      if (!supabaseClient) {
        return { error: 'Supabase не настроен в окружении' };
      }

      const cleanEmail = rawEmail.trim();
      const cleanCode = normalizeOtpCode(rawCode);

      const { data, error } = await supabaseClient.auth.verifyOtp({
        email: cleanEmail,
        token: cleanCode,
        type: 'signup',
      });
      if (error) {
        return { error: formatSiteAuthErrorRu(error.message) };
      }

      const verifiedUser = data.user ?? data.session?.user ?? null;
      const candidateNick = (
        pendingNickname?.trim() ||
        (typeof verifiedUser?.user_metadata?.nickname === 'string'
          ? verifiedUser.user_metadata.nickname.trim()
          : '')
      ).normalize('NFC');

      let nicknameConflict = false;
      if (verifiedUser && candidateNick && !validateUsernameInput(candidateNick)) {
        nicknameSyncedForUserRef.current = verifiedUser.id;
        const nickRes = await supabaseClient.rpc('set_nickname', { p_nickname: candidateNick });
        if (nickRes.error && nickRes.error.message.toLowerCase().includes('занят')) {
          nicknameConflict = true;
        }
      }

      if (verifiedUser) {
        await loadUserProfile(verifiedUser);
      }

      setAuthNotice({
        kind: nicknameConflict ? 'info' : 'success',
        message: nicknameConflict
          ? 'Почта подтверждена, но выбранный никнейм уже заняли. Выберите другой в меню профиля.'
          : 'Почта подтверждена. Вы вошли в аккаунт.',
      });
      return { error: null };
    },
    [loadUserProfile],
  );

  const resendSignupConfirmation = useCallback(async (email: string) => {
    const emailError = validateEmailInput(email);
    if (emailError) return { error: emailError };
    if (!supabaseClient) return { error: 'Supabase не настроен в окружении' };
    const { error } = await supabaseClient.auth.resend({
      type: 'signup',
      email: email.trim(),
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
    nicknameSyncedForUserRef.current = null;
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
      signInWithIdentifier,
      signInWithEmail: signInWithIdentifier,
      signUpWithEmail,
      verifySignupOtp,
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
      signInWithIdentifier,
      signUpWithEmail,
      verifySignupOtp,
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
