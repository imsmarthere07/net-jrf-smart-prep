import { getSupabaseConfigDiagnostic, isSupabaseConfigured } from './supabase';

export const SESSION_TOKEN_STORAGE_KEY = 'netjrf_secure_session_token';

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/**
 * Generates a high-entropy random student access code (NJ-XXXX-XXXX-XXXX, ~60 bits).
 */
export function generateStrongAccessCode(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]);
  return `NJ-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface CodeAuthResponse {
  ok: boolean;
  error?: string;
  token?: string;
  subjectId?: string;
  fullName?: string;
  role?: 'student' | 'admin';
  expiresAt?: string;
  studentId?: string;
  accessCode?: string;
  isActive?: boolean;
  students?: Array<{
    student_id: string;
    full_name: string;
    is_active: boolean;
    created_at: string;
    last_login_at?: string | null;
  }>;
}

export async function callCodeAuthApi(
  action: string,
  payload: Record<string, unknown> = {},
  sessionToken?: string | null
): Promise<CodeAuthResponse> {
  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

  if (!isSupabaseConfigured || !supabaseUrl || !anonKey) {
    return {
      ok: false,
      error: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.',
    };
  }

  try {
    const res = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/functions/v1/auth-code-login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
      },
      body: JSON.stringify({ action, ...payload }),
    });

    const data = (await res.json()) as CodeAuthResponse;
    return data;
  } catch {
    return {
      ok: false,
      error: 'Unable to reach authentication server. Please check your connection.',
    };
  }
}

export function getStoredSessionToken(): string | null {
  try {
    return localStorage.getItem(SESSION_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredSessionToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(SESSION_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(SESSION_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage failures
  }
}
