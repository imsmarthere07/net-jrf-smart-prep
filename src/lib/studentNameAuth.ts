import { getSupabaseConfigDiagnostic, isSupabaseConfigured, supabase } from './supabase';

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,40}$/;

export function validateUsernameFormat(username: string): string | null {
  const clean = username.trim();
  if (!USERNAME_REGEX.test(clean)) {
    return 'Username must be 3–40 characters (letters, numbers, ., _, -).';
  }
  return null;
}

const STUDENT_DEVICE_TOKEN_KEY = 'net_jrf_student_device_token';

interface StudentAuthResponse {
  ok: boolean;
  code?: string;
  errorCode?: string;
  error?: string;
  message?: string;
  userId?: string;
  deviceToken?: string;
  isNew?: boolean;
  session?: { access_token: string; refresh_token: string };
}

export async function continueStudentByName(
  fullName: string
): Promise<{ ok: boolean; userId?: string; isNew?: boolean; error?: string }> {
  const cleanName = fullName.trim().replace(/\s+/g, ' ');
  if (cleanName.length < 2 || cleanName.length > 80) {
    return { ok: false, error: 'Please enter your full name (at least 2 characters).' };
  }
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      error: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.',
    };
  }

  let storedToken = '';
  try {
    storedToken = localStorage.getItem(STUDENT_DEVICE_TOKEN_KEY) || '';
  } catch {
    storedToken = '';
  }

  const result = await invokeStudentAuthFunction({
    action: 'name_continue',
    fullName: cleanName,
    deviceToken: storedToken || undefined,
  });

  if (!result.ok || !result.data?.session?.access_token || !result.data?.session?.refresh_token) {
    return { ok: false, error: result.errorMessage || 'Could not continue. Please try again.' };
  }

  if (result.data.deviceToken) {
    try {
      localStorage.setItem(STUDENT_DEVICE_TOKEN_KEY, result.data.deviceToken);
    } catch {
      // Non-fatal if storage is restricted
    }
  }

  const { error: sessErr } = await supabase.auth.setSession({
    access_token: result.data.session.access_token,
    refresh_token: result.data.session.refresh_token,
  });
  if (sessErr) {
    return { ok: false, error: 'Session initialization failed. Please try again.' };
  }

  return { ok: true, userId: result.data.userId, isNew: result.data.isNew };
}

export function mapStudentAuthError(params: {
  status?: number;
  data?: StudentAuthResponse | null;
  networkError?: unknown;
  isOffline?: boolean;
}): string {
  const { status, data, networkError, isOffline } = params;

  if (isOffline) {
    return 'Network unavailable. Please check your internet connection and try again.';
  }

  if (networkError) {
    return 'Student authentication service (student-username-auth) is unreachable or not deployed. If you are online, the Edge Function may not be deployed yet.';
  }

  if (status === 404 || data?.code === 'NOT_FOUND') {
    return 'Student authentication service (student-username-auth) is not deployed on Supabase yet. Please contact the administrator.';
  }

  if (status === 429 || data?.errorCode === 'RATE_LIMIT_EXCEEDED') {
    return data?.error || 'Too many failed login attempts. Please try again after 15 minutes.';
  }

  if (data?.errorCode === 'DB_MIGRATION_MISSING') {
    return 'Authentication database setup is incomplete (missing required migrations). Please contact the administrator.';
  }

  if (data?.errorCode === 'SERVER_CONFIG_ERROR') {
    return 'Authentication server configuration error. Please contact the administrator.';
  }

  if (status === 401 && (!data?.errorCode || data.errorCode === 'INVALID_CREDENTIALS')) {
    return data?.error || 'Invalid username or password.';
  }

  if (status && status >= 500) {
    return data?.error || `Authentication server error (HTTP ${status}). Please try again later.`;
  }

  return data?.error || 'Authentication failed. Please try again.';
}

async function invokeStudentAuthFunction(
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status?: number; data?: StudentAuthResponse; errorMessage?: string }> {
  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string).trim().replace(/\/+$/, '');
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string).trim();

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      errorMessage: mapStudentAuthError({ isOffline: true }),
    };
  }

  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/student-username-auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: anonKey },
      body: JSON.stringify(payload),
    });

    let data: StudentAuthResponse | null = null;
    try {
      data = (await res.json()) as StudentAuthResponse;
    } catch {
      data = null;
    }

    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        status: res.status,
        data: data || undefined,
        errorMessage: mapStudentAuthError({ status: res.status, data }),
      };
    }

    return { ok: true, status: res.status, data };
  } catch (err) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return {
      ok: false,
      errorMessage: mapStudentAuthError({ networkError: err, isOffline: offline }),
    };
  }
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

  const result = await invokeStudentAuthFunction({
    action: 'signup',
    fullName: cleanName,
    username: cleanUsername,
    password: params.password,
  });

  if (!result.ok || !result.data) {
    return { ok: false, message: result.errorMessage || 'Could not create student account.' };
  }

  if (result.data.session?.access_token && result.data.session?.refresh_token) {
    await supabase.auth.setSession({
      access_token: result.data.session.access_token,
      refresh_token: result.data.session.refresh_token,
    });
  }

  return { ok: true, userId: result.data.userId, message: 'Account created! Signing you in...' };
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

  const result = await invokeStudentAuthFunction({
    action: 'login',
    username: cleanUsername,
    password: params.password,
  });

  if (!result.ok || !result.data?.session?.access_token || !result.data?.session?.refresh_token) {
    return { ok: false, error: result.errorMessage || 'Invalid username or password.' };
  }

  const { error: sessErr } = await supabase.auth.setSession({
    access_token: result.data.session.access_token,
    refresh_token: result.data.session.refresh_token,
  });
  if (sessErr) {
    return { ok: false, error: 'Session initialization failed. Please try again.' };
  }

  return { ok: true, userId: result.data.userId };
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
