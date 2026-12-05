import { createClient, SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

const hasValidUrl = Boolean(
  rawUrl &&
    /^https?:\/\//i.test(rawUrl) &&
    !rawUrl.includes('your-project-ref')
);

const hasValidAnonKey = Boolean(
  rawAnonKey &&
    !rawAnonKey.includes('your-supabase-anon')
);

export const isSupabaseConfigured = hasValidUrl && hasValidAnonKey;

export function getSupabaseConfigDiagnostic(): string {
  const missing: string[] = [];
  if (!hasValidUrl) missing.push('VITE_SUPABASE_URL');
  if (!hasValidAnonKey) missing.push('VITE_SUPABASE_ANON_KEY');
  if (missing.length === 0) return '';
  return `Authentication service is not configured (missing build environment variable: ${missing.join(', ')}).`;
}

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl!, rawAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
