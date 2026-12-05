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

function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const USERNAME_REGEX = /^[a-z0-9._-]{3,40}$/;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return new Response(
      JSON.stringify({
        ok: false,
        errorCode: 'SERVER_CONFIG_ERROR',
        error: 'Server auth configuration missing.',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  const adminDb = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  const isMissingDbObject = (err: { code?: string; message?: string } | null | undefined) => {
    const code = err?.code || '';
    return code === '42P01' || code === '42883' || code === 'PGRST205' || code === 'PGRST202';
  };

  try {
    const body = await req.json();
    const action = String(body?.action || '');

    const checkRateLimit = async (scopeKey: string): Promise<boolean> => {
      const { data } = await adminDb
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
      await adminDb.rpc('record_login_failure', {
        p_scope_key: scopeKey,
        p_max_attempts: MAX_FAILED_ATTEMPTS,
        p_lockout_minutes: LOCKOUT_MINUTES,
      });
    };

    const clearRateLimit = async (scopeKey: string) => {
      await adminDb.from('login_rate_limits').delete().eq('scope_key', scopeKey);
    };

    if (action === 'name_continue') {
      const fullName = String(body?.fullName || '').trim().replace(/\s+/g, ' ');
      const deviceToken = String(body?.deviceToken || '').trim();
      const ip = req.headers.get('x-forwarded-for') || 'unknown';
      const scopeKey = `name_continue:${ip}`;

      if (!(await checkRateLimit(scopeKey))) {
        return json(
          {
            ok: false,
            errorCode: 'RATE_LIMIT_EXCEEDED',
            error: 'Too many attempts. Please try again after 15 minutes.',
          },
          429
        );
      }

      if (fullName.length < 2 || fullName.length > 80) {
        await recordFailure(scopeKey);
        return json({ ok: false, error: 'Please enter your full name (2–80 characters).' }, 400);
      }

      if (deviceToken.length >= 32) {
        const tokenHash = await sha256Hex(deviceToken);
        const { data: identity, error: idErr } = await adminDb
          .from('student_device_identities')
          .select('id, user_id')
          .eq('token_hash', tokenHash)
          .maybeSingle();

        if (isMissingDbObject(idErr)) {
          return json(
            {
              ok: false,
              errorCode: 'DB_MIGRATION_MISSING',
              error: 'Authentication database tables are not initialized.',
            },
            500
          );
        }

        if (identity?.user_id) {
          const { data: roleRow } = await adminDb
            .from('user_roles')
            .select('role')
            .eq('user_id', identity.user_id)
            .eq('role', 'admin')
            .maybeSingle();

          if (roleRow) {
            return json({ ok: false, error: 'Use Owner Admin Login for administrator access.' }, 403);
          }

          const { data: profile } = await adminDb
            .from('profiles')
            .select('id, email, is_active, approval_status')
            .eq('id', identity.user_id)
            .maybeSingle();

          if (profile && (profile.is_active === false || profile.approval_status === 'deactivated')) {
            return json(
              { ok: false, error: 'This student account has been deactivated. Please contact the administrator.' },
              403
            );
          }

          if (profile?.email) {
            await adminDb
              .from('student_device_identities')
              .update({ display_name: fullName, last_seen_at: new Date().toISOString() })
              .eq('id', identity.id);

            await adminDb.from('profiles').update({ full_name: fullName }).eq('id', profile.id);

            const { data: linkData, error: linkErr } = await adminDb.auth.admin.generateLink({
              type: 'magiclink',
              email: profile.email,
            });
            const hashedToken = linkData?.properties?.hashed_token;
            if (!linkErr && hashedToken) {
              const { data: verified, error: verifyErr } = await authClient.auth.verifyOtp({
                token_hash: hashedToken,
                type: 'magiclink',
              });
              if (!verifyErr && verified.session) {
                await clearRateLimit(scopeKey);
                return json({
                  ok: true,
                  isNew: false,
                  userId: profile.id,
                  session: {
                    access_token: verified.session.access_token,
                    refresh_token: verified.session.refresh_token,
                  },
                });
              }
            }
          }
        }
      }

      // Rate-limit automated new account creation per IP (max 5 new accounts / 60 minutes)
      const signupRateKey = `name_signup:${ip}`;
      if (!(await checkRateLimit(signupRateKey))) {
        return json(
          {
            ok: false,
            errorCode: 'RATE_LIMIT_EXCEEDED',
            error: 'Too many new student sessions created from this network. Please try again later.',
          },
          429
        );
      }
      await adminDb.rpc('record_login_failure', {
        p_scope_key: signupRateKey,
        p_max_attempts: 5,
        p_lockout_minutes: 60,
      });

      // New student or new device: always issue an isolated Auth user (never merges duplicate names)
      const internalEmail = `student.${crypto.randomUUID()}@students.internal.netjrf.local`;
      const internalSecret = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
      const { data: created, error: createErr } = await adminDb.auth.admin.createUser({
        email: internalEmail,
        password: internalSecret,
        email_confirm: true,
        user_metadata: { full_name: fullName, auth_mode: 'name_only' },
      });

      if (createErr || !created.user) {
        return json({ ok: false, error: 'Could not start student session.' }, 500);
      }

      const uid = created.user.id;
      const newDeviceToken = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, '');
      const newTokenHash = await sha256Hex(newDeviceToken);

      const { error: devErr } = await adminDb.from('student_device_identities').insert({
        user_id: uid,
        token_hash: newTokenHash,
        display_name: fullName,
      });

      if (devErr) {
        await adminDb.auth.admin.deleteUser(uid);
        if (isMissingDbObject(devErr)) {
          return json(
            {
              ok: false,
              errorCode: 'DB_MIGRATION_MISSING',
              error: 'Authentication database tables are not initialized.',
            },
            500
          );
        }
        return json({ ok: false, error: 'Could not initialize student identity.' }, 500);
      }

      await adminDb.from('profiles').upsert({
        id: uid,
        full_name: fullName,
        email: internalEmail,
        is_active: true,
        approval_status: 'approved',
      });
      await adminDb.from('student_profiles').upsert({ student_id: uid });
      await adminDb.from('user_roles').upsert({ user_id: uid, role: 'student' });

      await adminDb.from('audit_logs').insert({
        actor_id: uid,
        action: 'STUDENT_NAME_CONTINUE_SIGNUP',
        entity_type: 'profiles',
        entity_id: uid,
        metadata: { displayName: fullName },
      });

      const { data: signedIn, error: signInErr } = await authClient.auth.signInWithPassword({
        email: internalEmail,
        password: internalSecret,
      });

      if (signInErr || !signedIn.session) {
        return json({ ok: false, error: 'Could not initialize student session.' }, 500);
      }

      await clearRateLimit(scopeKey);
      return json({
        ok: true,
        isNew: true,
        userId: uid,
        deviceToken: newDeviceToken,
        session: {
          access_token: signedIn.session.access_token,
          refresh_token: signedIn.session.refresh_token,
        },
      });
    }

    if (action === 'signup') {
      const fullName = String(body?.fullName || '').trim();
      const displayUsername = String(body?.username || '').trim();
      const username = normalizeUsername(displayUsername);
      const password = String(body?.password || '');

      if (fullName.length < 2) {
        return json({ ok: false, error: 'Please enter your full name (at least 2 characters).' }, 400);
      }
      if (!USERNAME_REGEX.test(username)) {
        return json(
          {
            ok: false,
            error: 'Username must be 3–40 characters using letters, numbers, dots, underscores, or hyphens.',
          },
          400
        );
      }
      if (password.length < 8) {
        return json({ ok: false, error: 'Password must be at least 8 characters long.' }, 400);
      }

      const { data: existing, error: existingErr } = await adminDb
        .from('student_usernames')
        .select('user_id')
        .eq('username_normalized', username)
        .maybeSingle();

      if (isMissingDbObject(existingErr)) {
        return json(
          {
            ok: false,
            errorCode: 'DB_MIGRATION_MISSING',
            error: 'Authentication database tables are not initialized.',
          },
          500
        );
      }

      if (existing) {
        return json({ ok: false, error: 'This username is already taken. Please choose another.' }, 409);
      }

      const syntheticEmail = `${username}.${crypto.randomUUID().slice(0, 8)}@students.internal.netjrf.local`;
      const { data: created, error: createErr } = await adminDb.auth.admin.createUser({
        email: syntheticEmail,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, username: displayUsername },
      });

      if (createErr || !created.user) {
        return json({ ok: false, error: createErr?.message || 'Could not create student account.' }, 400);
      }

      const uid = created.user.id;
      const { error: unameErr } = await adminDb.from('student_usernames').insert({
        username_normalized: username,
        display_username: displayUsername,
        user_id: uid,
      });

      if (unameErr) {
        // Safely roll back ONLY the newly created Auth user to prevent orphans
        await adminDb.auth.admin.deleteUser(uid);
        const isDuplicate = unameErr.code === '23505' || /duplicate/i.test(unameErr.message);
        return json(
          {
            ok: false,
            error: isDuplicate
              ? 'This username is already taken. Please choose another.'
              : 'Could not complete student registration.',
          },
          isDuplicate ? 409 : 500
        );
      }

      const { error: profErr } = await adminDb.from('profiles').upsert({
        id: uid,
        full_name: fullName,
        email: syntheticEmail,
        is_active: true,
        approval_status: 'approved',
      });
      if (profErr) {
        await adminDb.auth.admin.deleteUser(uid);
        return json({ ok: false, error: 'Could not initialize student profile.' }, 500);
      }

      await adminDb.from('student_profiles').upsert({ student_id: uid });
      await adminDb.from('user_roles').upsert({ user_id: uid, role: 'student' });

      await adminDb.from('audit_logs').insert({
        actor_id: uid,
        action: 'STUDENT_USERNAME_SIGNUP',
        entity_type: 'profiles',
        entity_id: uid,
        metadata: { username: displayUsername },
      });

      const { data: signedIn, error: signInErr } = await authClient.auth.signInWithPassword({
        email: syntheticEmail,
        password,
      });

      if (signInErr || !signedIn.session) {
        return json({ ok: false, error: 'Account created, please sign in with your username and password.' }, 200);
      }

      return json({
        ok: true,
        session: {
          access_token: signedIn.session.access_token,
          refresh_token: signedIn.session.refresh_token,
        },
        userId: uid,
        fullName,
        username: displayUsername,
      });
    }

    if (action === 'login') {
      const username = normalizeUsername(String(body?.username || ''));
      const password = String(body?.password || '');
      const ip = req.headers.get('x-forwarded-for') || 'unknown';
      const scopeKey = `login:${username || 'empty'}:${ip}`;

      if (!(await checkRateLimit(scopeKey))) {
        return json(
          {
            ok: false,
            errorCode: 'RATE_LIMIT_EXCEEDED',
            error: 'Too many failed login attempts. Please try again after 15 minutes.',
          },
          429
        );
      }

      if (!username || !password) {
        await recordFailure(scopeKey);
        return json({ ok: false, errorCode: 'INVALID_CREDENTIALS', error: 'Invalid username or password.' }, 401);
      }

      const { data: mapping, error: mappingErr } = await adminDb
        .from('student_usernames')
        .select('user_id, display_username')
        .eq('username_normalized', username)
        .maybeSingle();

      if (isMissingDbObject(mappingErr)) {
        return json(
          {
            ok: false,
            errorCode: 'DB_MIGRATION_MISSING',
            error: 'Authentication database tables are not initialized.',
          },
          500
        );
      }

      if (!mapping) {
        await recordFailure(scopeKey);
        return json({ ok: false, errorCode: 'INVALID_CREDENTIALS', error: 'Invalid username or password.' }, 401);
      }

      const { data: profile } = await adminDb
        .from('profiles')
        .select('email, full_name, is_active, approval_status')
        .eq('id', mapping.user_id)
        .maybeSingle();

      if (!profile?.email || profile.is_active === false || profile.approval_status === 'deactivated') {
        await recordFailure(scopeKey);
        return json({ ok: false, errorCode: 'INVALID_CREDENTIALS', error: 'Invalid username or password.' }, 401);
      }

      const { data: signedIn, error: signInErr } = await authClient.auth.signInWithPassword({
        email: profile.email,
        password,
      });

      if (signInErr || !signedIn.session) {
        await recordFailure(scopeKey);
        return json({ ok: false, errorCode: 'INVALID_CREDENTIALS', error: 'Invalid username or password.' }, 401);
      }

      await clearRateLimit(scopeKey);
      await adminDb.from('audit_logs').insert({
        actor_id: mapping.user_id,
        action: 'STUDENT_USERNAME_LOGIN',
        entity_type: 'auth',
        entity_id: mapping.user_id,
        metadata: { username: mapping.display_username },
      });

      return json({
        ok: true,
        session: {
          access_token: signedIn.session.access_token,
          refresh_token: signedIn.session.refresh_token,
        },
        userId: mapping.user_id,
        fullName: profile.full_name,
        username: mapping.display_username,
      });
    }

    if (action === 'admin_reset_student_password') {
      const authHeader = req.headers.get('authorization') || '';
      const token = authHeader.replace(/^Bearer\s+/i, '').trim();
      if (!token) return json({ ok: false, error: 'Unauthorized' }, 401);

      const { data: callerData } = await adminDb.auth.getUser(token);
      const callerId = callerData.user?.id;
      if (!callerId) return json({ ok: false, error: 'Unauthorized' }, 401);

      const { data: roleRow } = await adminDb
        .from('user_roles')
        .select('role')
        .eq('user_id', callerId)
        .eq('role', 'admin')
        .maybeSingle();

      if (!roleRow) return json({ ok: false, error: 'Forbidden: Admin role required.' }, 403);

      const targetUserId = String(body?.studentId || '').trim();
      const newPassword = String(body?.newPassword || '');
      if (!targetUserId || newPassword.length < 8) {
        return json({ ok: false, error: 'studentId and newPassword (min 8 chars) are required.' }, 400);
      }

      const { error: updErr } = await adminDb.auth.admin.updateUserById(targetUserId, {
        password: newPassword,
      });
      if (updErr) return json({ ok: false, error: updErr.message }, 400);

      await adminDb.from('audit_logs').insert({
        actor_id: callerId,
        action: 'ADMIN_RESET_STUDENT_PASSWORD',
        entity_type: 'profiles',
        entity_id: targetUserId,
        metadata: {},
      });

      return json({ ok: true });
    }

    return json({ ok: false, error: 'Unsupported action' }, 400);
  } catch (err) {
    return json({ ok: false, error: err instanceof Error ? err.message : 'Request failed' }, 500);
  }
});
