import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
const supabaseUrl = env?.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = env?.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const globalCache = globalThis as typeof globalThis & {
  __hartovSupabaseClient?: SupabaseClient | null;
};

function getOrCreateClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!globalCache.__hartovSupabaseClient) {
    globalCache.__hartovSupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return globalCache.__hartovSupabaseClient;
}

export const supabaseClient: SupabaseClient | null = getOrCreateClient();

/**
 * Synchronous check for an existing Supabase auth token in localStorage.
 * Allows instant 0ms redirects for guests on protected routes in production
 * without prematurely redirecting a signed-in admin while profile loads.
 */
export function hasStoredSupabaseSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && /^sb-[a-z0-9_-]+-auth-token$/i.test(key)) {
        const raw = window.localStorage.getItem(key);
        if (raw && raw.length > 2) return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}
