import { getSupabaseConfigDiagnostic, isSupabaseConfigured, supabase } from './supabase';

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,40}$/;

export function validateUsernameFormat(username: string): string | null {
  const clean = username.trim();
  if (!USERNAME_REGEX.test(clean)) {
    return 'Username must be 3–40 characters (letters, numbers, ., _, -).';
  }
  return null;
}

export async function registerStudentByUsername(params: {
  fullName: string;
  username: string;
  password: string;
  acceptedPolicies: boolean;
}): Promise<{ ok: boolean; userId?: string; message: string }> {
  const cleanName = params.fullName.trim();
  const cleanUsername = params.username.trim();
  if (cleanName.length < 2) {
    return { ok: false, message: 'Please enter your full name (at least 2 characters).' };
  }
  const usernameErr = validateUsernameFormat(cleanUsername);
  if (usernameErr) {
    return { ok: false, message: usernameErr };
  }
  if (!params.acceptedPolicies) {
    return { ok: false, message: 'Please accept the Privacy Policy and Terms & Conditions.' };
  }
  if (params.password.length < 8) {
    return { ok: false, message: 'Password must be at least 8 characters long.' };
  }
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      message: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.',
    };
  }

  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string).trim().replace(/\/+$/, '');
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string).trim();

  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/student-username-auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: anonKey },
      body: JSON.stringify({
        action: 'signup',
        fullName: cleanName,
        username: cleanUsername,
        password: params.password,
      }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      error?: string;
      userId?: string;
      session?: { access_token: string; refresh_token: string };
    };

    if (!data.ok) {
      return { ok: false, message: data.error || 'Could not create student account.' };
    }

    if (data.session?.access_token && data.session?.refresh_token) {
      await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });
    }

    return { ok: true, userId: data.userId, message: 'Account created! Signing you in...' };
  } catch {
    return { ok: false, message: 'Unable to reach authentication server. Please try again.' };
  }
}

export async function loginStudentByUsername(params: {
  username: string;
  password: string;
}): Promise<{ ok: boolean; userId?: string; error?: string }> {
  const cleanUsername = params.username.trim();
  if (!cleanUsername || !params.password) {
    return { ok: false, error: 'Please enter your username and password.' };
  }
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      error: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.',
    };
  }

  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string).trim().replace(/\/+$/, '');
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string).trim();

  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/student-username-auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: anonKey },
      body: JSON.stringify({
        action: 'login',
        username: cleanUsername,
        password: params.password,
      }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      error?: string;
      userId?: string;
      session?: { access_token: string; refresh_token: string };
    };

    if (!data.ok || !data.session?.access_token || !data.session?.refresh_token) {
      return { ok: false, error: data.error || 'Invalid username or password.' };
    }

    const { error: sessErr } = await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
    if (sessErr) {
      return { ok: false, error: 'Session initialization failed. Please try again.' };
    }

    return { ok: true, userId: data.userId };
  } catch {
    return { ok: false, error: 'Unable to reach authentication server. Please try again.' };
  }
}

export async function adminResetStudentPasswordApi(
  studentId: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.' };
  }
  const { data: sessData } = await supabase.auth.getSession();
  const token = sessData.session?.access_token;
  if (!token) return { ok: false, error: 'Admin session required.' };

  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string).trim().replace(/\/+$/, '');
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string).trim();

  const res = await fetch(`${supabaseUrl}/functions/v1/student-username-auth`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      action: 'admin_reset_student_password',
      studentId,
      newPassword,
    }),
  });
  return (await res.json()) as { ok: boolean; error?: string };
}

export function parseAnswerKeyText(raw: string): Record<number, 'A' | 'B' | 'C' | 'D'> {
  const map: Record<number, 'A' | 'B' | 'C' | 'D'> = {};
  const regex = /(\d{1,3})\s*[:.\-\s)]\s*\(?([A-Da-d])\)?/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(raw)) !== null) {
    const qNum = Number(m[1]);
    const opt = m[2].toUpperCase() as 'A' | 'B' | 'C' | 'D';
    if (qNum > 0) map[qNum] = opt;
  }
  return map;
}
