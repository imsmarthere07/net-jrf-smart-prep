import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const ALLOWED_ORIGINS = [
  'https://imsmarthere07.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateToken(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateStrongCode(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
  return `NJ-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ ok: false, error: 'Server auth configuration missing.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const db = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  try {
    const body = await req.json();
    const action = String(body?.action || '');

    const checkRateLimit = async (scopeKey: string): Promise<boolean> => {
      const { data } = await db
        .from('login_rate_limits')
        .select('failed_attempts, locked_until')
        .eq('scope_key', scopeKey)
        .maybeSingle();
      if (data?.locked_until && new Date(data.locked_until).getTime() > Date.now()) {
        return false;
      }
      return true;
    };

    const recordFailure = async (scopeKey: string) => {
      const { data } = await db
        .from('login_rate_limits')
        .select('failed_attempts')
        .eq('scope_key', scopeKey)
        .maybeSingle();
      const next = (data?.failed_attempts || 0) + 1;
      const lockedUntil =
        next >= MAX_FAILED_ATTEMPTS
          ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString()
          : null;
      await db.from('login_rate_limits').upsert({
        scope_key: scopeKey,
        failed_attempts: next,
        first_failed_at: new Date().toISOString(),
        locked_until: lockedUntil,
      });
    };

    const clearRateLimit = async (scopeKey: string) => {
      await db.from('login_rate_limits').delete().eq('scope_key', scopeKey);
    };

    const requireAdminSession = async (): Promise<string | null> => {
      const authHeader = req.headers.get('authorization') || '';
      const token = authHeader.replace(/^Bearer\s+/i, '').trim() || String(body?.token || '').trim();
      if (!token) return null;
      const tokenHash = await sha256Hex(token);
      const { data } = await db
        .from('secure_sessions')
        .select('subject_id, role, expires_at, revoked_at')
        .eq('token_hash', tokenHash)
        .maybeSingle();
      if (!data || data.revoked_at || data.role !== 'admin') return null;
      if (new Date(data.expires_at).getTime() <= Date.now()) return null;
      return data.subject_id;
    };

    if (action === 'student_login') {
      const accessCode = String(body?.accessCode || '').trim().toUpperCase();
      const studentIdInput = String(body?.studentId || '').trim().toUpperCase();
      const scopeKey = `student:${studentIdInput || req.headers.get('x-forwarded-for') || 'global'}`;

      if (!(await checkRateLimit(scopeKey))) {
        return json({ ok: false, error: 'Too many failed attempts. Please wait 15 minutes and try again.' }, 429);
      }
      if (!accessCode) {
        return json({ ok: false, error: 'Invalid access code or account unavailable.' }, 401);
      }

      const codeHash = await sha256Hex(accessCode);
      const { data: cred } = await db
        .from('student_access_credentials')
        .select('student_id, is_revoked')
        .eq('code_hash', codeHash)
        .maybeSingle();

      if (!cred || cred.is_revoked || (studentIdInput && cred.student_id !== studentIdInput)) {
        await recordFailure(scopeKey);
        return json({ ok: false, error: 'Invalid access code or account unavailable.' }, 401);
      }

      const { data: acct } = await db
        .from('student_accounts')
        .select('student_id, full_name, is_active')
        .eq('student_id', cred.student_id)
        .maybeSingle();

      if (!acct || !acct.is_active) {
        await recordFailure(scopeKey);
        return json({ ok: false, error: 'Invalid access code or account unavailable.' }, 401);
      }

      await clearRateLimit(scopeKey);
      const token = generateToken(32);
      const tokenHash = await sha256Hex(token);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

      await db.from('secure_sessions').insert({
        token_hash: tokenHash,
        subject_id: acct.student_id,
        role: 'student',
        expires_at: expiresAt,
      });
      await db.from('student_accounts').update({ last_login_at: new Date().toISOString() }).eq('student_id', acct.student_id);
      await db.from('admin_audit_logs').insert({
        actor_id: acct.student_id,
        action: 'STUDENT_CODE_LOGIN',
        target_type: 'student_account',
        target_id: acct.student_id,
        metadata: {},
      });

      return json({
        ok: true,
        token,
        subjectId: acct.student_id,
        fullName: acct.full_name,
        role: 'student',
        expiresAt,
      });
    }

    if (action === 'admin_login') {
      const adminSecret = String(body?.adminSecret || '');
      const scopeKey = 'admin:owner';

      if (!(await checkRateLimit(scopeKey))) {
        return json({ ok: false, error: 'Too many failed attempts. Administrator login temporarily locked.' }, 429);
      }

      const expectedSecret = Deno.env.get('ADMIN_ACCESS_SECRET') || '';
      const expectedHash = Deno.env.get('ADMIN_SECRET_HASH') || '';
      if (!expectedSecret && !expectedHash) {
        return json({ ok: false, error: 'Administrator secret is not configured on the server.' }, 500);
      }

      const providedHash = await sha256Hex(adminSecret);
      const valid = expectedHash
        ? constantTimeEqual(providedHash, expectedHash.toLowerCase())
        : constantTimeEqual(adminSecret, expectedSecret);

      if (!adminSecret || !valid) {
        await recordFailure(scopeKey);
        await db.from('admin_audit_logs').insert({
          actor_id: 'unknown',
          action: 'ADMIN_LOGIN_FAILED',
          target_type: 'auth',
          target_id: 'owner-admin',
          metadata: {},
        });
        return json({ ok: false, error: 'Invalid administrator credentials.' }, 401);
      }

      await clearRateLimit(scopeKey);
      const token = generateToken(32);
      const tokenHash = await sha256Hex(token);
      const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();

      await db.from('secure_sessions').insert({
        token_hash: tokenHash,
        subject_id: 'owner-admin',
        role: 'admin',
        expires_at: expiresAt,
      });
      await db.from('admin_audit_logs').insert({
        actor_id: 'owner-admin',
        action: 'ADMIN_LOGIN_SUCCESS',
        target_type: 'auth',
        target_id: 'owner-admin',
        metadata: {},
      });

      return json({
        ok: true,
        token,
        subjectId: 'owner-admin',
        fullName: 'Academy Owner',
        role: 'admin',
        expiresAt,
      });
    }

    if (action === 'verify_session') {
      const token = String(body?.token || '').trim();
      if (!token) return json({ ok: false }, 401);
      const tokenHash = await sha256Hex(token);
      const { data: session } = await db
        .from('secure_sessions')
        .select('subject_id, role, expires_at, revoked_at')
        .eq('token_hash', tokenHash)
        .maybeSingle();

      if (!session || session.revoked_at || new Date(session.expires_at).getTime() <= Date.now()) {
        return json({ ok: false }, 401);
      }

      if (session.role === 'student') {
        const { data: acct } = await db
          .from('student_accounts')
          .select('student_id, full_name, is_active')
          .eq('student_id', session.subject_id)
          .maybeSingle();
        if (!acct || !acct.is_active) return json({ ok: false }, 401);
        return json({
          ok: true,
          subjectId: acct.student_id,
          fullName: acct.full_name,
          role: 'student',
          expiresAt: session.expires_at,
        });
      }

      return json({
        ok: true,
        subjectId: session.subject_id,
        fullName: 'Academy Owner',
        role: 'admin',
        expiresAt: session.expires_at,
      });
    }

    if (action === 'logout') {
      const token = String(body?.token || '').trim();
      if (token) {
        const tokenHash = await sha256Hex(token);
        await db.from('secure_sessions').update({ revoked_at: new Date().toISOString() }).eq('token_hash', tokenHash);
      }
      return json({ ok: true });
    }

    if (action === 'admin_create_student') {
      const adminId = await requireAdminSession();
      if (!adminId) return json({ ok: false, error: 'Unauthorized' }, 403);

      const fullName = String(body?.fullName || '').trim();
      const studentId = `NJ-STU-${generateToken(3).toUpperCase()}`;
      const accessCode = generateStrongCode();
      const codeHash = await sha256Hex(accessCode);

      await db.from('student_accounts').insert({
        student_id: studentId,
        full_name: fullName,
        is_active: true,
      });
      await db.from('student_access_credentials').insert({
        student_id: studentId,
        code_hash: codeHash,
        code_hint: accessCode.slice(-4),
        is_revoked: false,
      });
      await db.from('user_roles').upsert({ user_id: studentId, role: 'student' });
      await db.from('admin_audit_logs').insert({
        actor_id: adminId,
        action: 'CREATE_STUDENT_ACCOUNT',
        target_type: 'student_account',
        target_id: studentId,
        metadata: { fullName },
      });

      return json({ ok: true, studentId, accessCode, fullName });
    }

    if (action === 'admin_reset_student_code') {
      const adminId = await requireAdminSession();
      if (!adminId) return json({ ok: false, error: 'Unauthorized' }, 403);

      const studentId = String(body?.studentId || '').trim();
      if (!studentId) return json({ ok: false, error: 'studentId required' }, 400);

      const accessCode = generateStrongCode();
      const codeHash = await sha256Hex(accessCode);

      await db
        .from('student_access_credentials')
        .update({ is_revoked: true, rotated_at: new Date().toISOString() })
        .eq('student_id', studentId)
        .eq('is_revoked', false);

      await db.from('student_access_credentials').insert({
        student_id: studentId,
        code_hash: codeHash,
        code_hint: accessCode.slice(-4),
        is_revoked: false,
      });

      await db
        .from('secure_sessions')
        .update({ revoked_at: new Date().toISOString() })
        .eq('subject_id', studentId)
        .is('revoked_at', null);

      await db.from('admin_audit_logs').insert({
        actor_id: adminId,
        action: 'RESET_STUDENT_CODE',
        target_type: 'student_account',
        target_id: studentId,
        metadata: {},
      });

      return json({ ok: true, studentId, accessCode });
    }

    if (action === 'admin_toggle_student_status') {
      const adminId = await requireAdminSession();
      if (!adminId) return json({ ok: false, error: 'Unauthorized' }, 403);

      const studentId = String(body?.studentId || '').trim();
      const isActive = Boolean(body?.isActive);
      await db.from('student_accounts').update({ is_active: isActive }).eq('student_id', studentId);
      if (!isActive) {
        await db
          .from('secure_sessions')
          .update({ revoked_at: new Date().toISOString() })
          .eq('subject_id', studentId)
          .is('revoked_at', null);
      }
      await db.from('admin_audit_logs').insert({
        actor_id: adminId,
        action: isActive ? 'REACTIVATE_STUDENT' : 'DISABLE_STUDENT',
        target_type: 'student_account',
        target_id: studentId,
        metadata: {},
      });
      return json({ ok: true, studentId, isActive });
    }

    if (action === 'admin_list_students') {
      const adminId = await requireAdminSession();
      if (!adminId) return json({ ok: false, error: 'Unauthorized' }, 403);
      const { data } = await db
        .from('student_accounts')
        .select('student_id, full_name, is_active, created_at, last_login_at')
        .order('created_at', { ascending: false });
      return json({ ok: true, students: data || [] });
    }

    return json({ ok: false, error: 'Unsupported action' }, 400);
  } catch (err) {
    return json({ ok: false, error: err instanceof Error ? err.message : 'Request failed' }, 500);
  }
});
