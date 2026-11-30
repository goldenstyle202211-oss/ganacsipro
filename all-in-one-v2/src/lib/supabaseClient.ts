import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = String(import.meta.env?.VITE_SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = String(
  import.meta.env?.VITE_SUPABASE_ANON_KEY ||
    import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env?.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
    ''
).trim();

let client: SupabaseClient | null = null;

if (SUPABASE_URL && SUPABASE_ANON_KEY) {
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}

export const supabase: SupabaseClient | null = client;

export function isSupabaseConfigured(): boolean {
  return Boolean(client);
}

export function getSupabaseStatus() {
  return {
    configured: Boolean(client),
    url: SUPABASE_URL || null,
  };
}
