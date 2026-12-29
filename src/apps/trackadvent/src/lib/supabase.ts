import { isSupabaseConfigured, supabaseClient } from '../../../../shared/auth/supabaseClient'

export const configured = isSupabaseConfigured
export const supabase = supabaseClient
