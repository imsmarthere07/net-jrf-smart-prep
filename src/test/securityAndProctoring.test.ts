import React from 'react';
import { render, screen } from '@testing-library/react';
import { HashRouter } from 'react-router-dom';
import rlsSql from '../../supabase/migrations/002_rls_policies.sql?raw';
import usernameAuthSql from '../../supabase/migrations/011_username_auth_and_audit.sql?raw';
import hardeningSql from '../../supabase/migrations/012_atomic_rate_limit_and_idempotent_submit.sql?raw';
import nameOnlySql from '../../supabase/migrations/014_student_name_only_identities.sql?raw';
import usernameEdgeFn from '../../supabase/functions/student-username-auth/index.ts?raw';
import examRunnerSrc from '../pages/student/ExamRunnerPage.tsx?raw';
import { describe, expect, it } from 'vitest';
import { AppProvider } from '../context/AppContext';
import {
  hasAuthCallbackInUrl,
  mapAuthCallbackError,
  parseAuthCallbackParams,
  PRODUCTION_SITE_URL,
} from '../lib/authCallback';
import { computeRiskLevel, createProctoringEvent, summarizeProctoringEvents } from '../lib/proctoring';
import { mapStudentAuthError, parseAnswerKeyText, validateUsernameFormat } from '../lib/studentNameAuth';
import { getSupabaseConfigDiagnostic, isSupabaseConfigured, supabase } from '../lib/supabase';
import { AdminPortal } from '../pages/admin/AdminPortal';
import { AdminLoginPage } from '../pages/public/AuthPages';
import { LandingPage } from '../pages/public/LandingPage';

describe('Security, Authentication & Proctoring Verification', () => {
  it('LandingPage opens Student Portal directly without Student Login/Register and links Owner Admin Login to #/admin/login', () => {
    render(React.createElement(HashRouter, null, React.createElement(LandingPage)));
    const adminLink = screen.getByRole('link', { name: /Owner Admin Login/i });
    expect(adminLink).toHaveAttribute('href', '#/admin/login');
    expect(screen.getByRole('link', { name: /Start Studying/i })).toHaveAttribute('href', '#/app');
    expect(screen.queryByRole('link', { name: /Student Login/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Register$/i })).toBeNull();
  });

  it('validates student usernames, parses answer keys, and enforces RLS in 011_username_auth_and_audit.sql', () => {
    expect(validateUsernameFormat('aarav_01')).toBeNull();
    expect(validateUsernameFormat('ab')).not.toBeNull();
    expect(validateUsernameFormat('bad user!')).not.toBeNull();

    expect(usernameAuthSql).toContain('ALTER TABLE public.student_usernames ENABLE ROW LEVEL SECURITY');
    expect(usernameAuthSql).toContain('ALTER TABLE public.login_rate_limits ENABLE ROW LEVEL SECURITY');
    expect(usernameAuthSql).toContain('Admins manage student usernames');

    const keyMap = parseAnswerKeyText('1:A, 2:C, 3:B, 4:D');
    expect(keyMap).toEqual({ 1: 'A', 2: 'C', 3: 'B', 4: 'D' });
  });

  it('LandingPage exposes Start Preparation CTA to #/app and Owner Admin Login link to #/admin/login', () => {
    render(React.createElement(HashRouter, null, React.createElement(LandingPage)));
    const adminLink = screen.getByRole('link', { name: /Owner Admin Login/i });
    expect(adminLink).toHaveAttribute('href', '#/admin/login');
    expect(screen.getByRole('link', { name: /Start Preparation/i })).toHaveAttribute('href', '#/app');
    expect(screen.getByRole('link', { name: /Attempt Test 1/i })).toHaveAttribute('href', '#/app/tests');
  });

  it('002_rls_policies.sql enforces server-side exam start, timing, audit, and anti-tampering rules', () => {
    const sql = rlsSql;

    // 1. Students cannot choose deadline/marks or directly INSERT/UPDATE exam_attempts
    expect(sql).toContain('CREATE OR REPLACE FUNCTION public.start_exam_attempt');
    expect(sql).toContain('CREATE POLICY "Admins insert exam attempts"');
    expect(sql).toContain('CREATE POLICY "Admins update exam attempts"');
    expect(sql).toContain('CREATE POLICY "Admins delete exam attempts"');
    expect(sql).toContain('guard_exam_attempt_immutable_fields');

    // 2. Cross-exam question injection & deadline check on student_responses
    expect(sql).toContain('JOIN public.extracted_questions eq ON eq.paper_id = ex.paper_id');
    expect(sql).toContain('a.server_deadline_at >= NOW()');
    expect(sql).toContain('eq.is_published = TRUE');
    expect(sql).toContain('guard_student_response_scoring');

    // 3. Trusted question timing RPC & no student writes on question_time_logs
    expect(sql).toContain('CREATE OR REPLACE FUNCTION public.record_question_time');
    expect(sql).toContain('CREATE POLICY "Admins manage time logs"');

    // 4. Audit logs restricted to Admins / server-side RPCs (no student INSERT/UPDATE/DELETE)
    expect(sql).toContain('CREATE POLICY "Admins read audit logs"');
    expect(sql).toContain('CREATE POLICY "Admins insert audit logs"');
    expect(sql).not.toContain('CREATE POLICY "Authenticated insert own audit logs"');

    // 5. Profile approval & active flag protection
    expect(sql).toContain('guard_profile_admin_fields');
    expect(sql).toContain('Students cannot modify is_active or approval_status');

    // 6. Role escalation prevention
    expect(sql).toContain('Admins insert roles');
    expect(sql).toContain('Admins update roles');
    expect(sql).toContain('Admins delete roles');
    expect(sql).toContain('SET search_path = public');

    // 7. Proctoring & performance protection
    expect(sql).toContain('reviewed_by IS NULL AND review_note IS NULL');
    expect(sql).toContain('Admins update proctoring events');
    expect(sql).toContain('Admins manage student performance');

    // 8. Answer key & explanation protection (only after submit)
    expect(sql).toContain("ea.status IN ('submitted', 'auto_submitted')");
  });

  it('AdminLoginPage renders blank owner credentials without sandbox bypass notice', () => {
    render(
      React.createElement(
        AppProvider,
        null,
        React.createElement(HashRouter, null, React.createElement(AdminLoginPage))
      )
    );
    const emailInput = screen.getByPlaceholderText(/Enter owner admin email/i) as HTMLInputElement;
    const passInput = screen.getByPlaceholderText(/Enter admin password/i) as HTMLInputElement;
    expect(emailInput.value).toBe('');
    expect(passInput.value).toBe('');
    expect(screen.queryByText(/Sandbox Mode/i)).toBeNull();
  });

  it('parses PKCE, hash-fragment, and error auth callbacks for HashRouter', () => {
    expect(PRODUCTION_SITE_URL).toBe('https://imsmarthere07.github.io/net-jrf-smart-prep/');
    expect(hasAuthCallbackInUrl('?code=abc123', '#/auth/callback')).toBe(true);
    expect(hasAuthCallbackInUrl('', '#access_token=tok&refresh_token=ref&type=signup')).toBe(true);
    expect(hasAuthCallbackInUrl('', '#/login')).toBe(false);

    const pkce = parseAuthCallbackParams('?code=pkce-code', '#/auth/callback');
    expect(pkce.code).toBe('pkce-code');

    const implicit = parseAuthCallbackParams('', '#access_token=at&refresh_token=rt&type=signup');
    expect(implicit.accessToken).toBe('at');
    expect(implicit.refreshToken).toBe('rt');
    expect(implicit.type).toBe('signup');

    const expired = mapAuthCallbackError('otp_expired', 'Email link is invalid or has expired');
    expect(expired.canResend).toBe(true);
    expect(expired.title).toMatch(/Expired/i);
  });

  it('AdminPortal blocks unauthenticated visitors with Access Denied screen', () => {
    render(
      React.createElement(
        AppProvider,
        null,
        React.createElement(HashRouter, null, React.createElement(AdminPortal))
      )
    );
    expect(screen.getByText(/Authorized Administrator Access Only/i)).toBeInTheDocument();
  });

  it('computes proctoring risk levels (Normal, Needs Review, High Suspicion) and event summaries', () => {
    const e1 = createProctoringEvent('a1', 's1', 'tab_switch');
    const e2 = createProctoringEvent('a1', 's1', 'window_blur');
    const e3 = createProctoringEvent('a1', 's1', 'audio_activity');
    const e4 = createProctoringEvent('a1', 's1', 'multiple_faces');

    expect(computeRiskLevel([])).toBe('Normal');
    expect(computeRiskLevel([e1])).toBe('Normal');
    expect(computeRiskLevel([e1, e2])).toBe('Needs Review');
    expect(computeRiskLevel([e1, e4])).toBe('High Suspicion');

    const summary = summarizeProctoringEvents([e1, e2, e3, e4]);
    expect(summary.tabSwitches).toBe(1);
    expect(summary.inactivityEvents).toBe(1);
    expect(summary.audioEvents).toBe(1);
    expect(summary.faceEvents).toBe(1);
  });

  it('initializes Supabase client when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured', () => {
    if (isSupabaseConfigured) {
      expect(supabase).not.toBeNull();
      expect(getSupabaseConfigDiagnostic()).toBe('');
    } else {
      expect(supabase).toBeNull();
      expect(getSupabaseConfigDiagnostic()).toMatch(/Authentication service is not configured/);
    }
  });

  it('prevents concurrent duplicate signup orphans and enforces atomic login rate limiting', () => {
    expect(usernameEdgeFn).toContain('adminDb.auth.admin.deleteUser(uid)');
    expect(usernameEdgeFn).toContain("unameErr.code === '23505'");
    expect(usernameEdgeFn).toContain("adminDb.rpc('record_login_failure'");
    expect(usernameEdgeFn).not.toContain("from('login_rate_limits')\n        .select('failed_attempts')");

    expect(hardeningSql).toContain('CREATE OR REPLACE FUNCTION public.record_login_failure');
    expect(hardeningSql).toContain('ON CONFLICT (scope_key) DO UPDATE');
    expect(hardeningSql).toContain('REVOKE ALL ON FUNCTION public.record_login_failure(TEXT, INTEGER, INTEGER) FROM PUBLIC');
    expect(hardeningSql).toContain('GRANT EXECUTE ON FUNCTION public.record_login_failure(TEXT, INTEGER, INTEGER) TO service_role');
  });

  it('enforces row-locked idempotent exam submission and ownership checks', () => {
    expect(hardeningSql).toContain('CREATE OR REPLACE FUNCTION public.submit_exam_attempt(p_attempt_id UUID)');
    expect(hardeningSql).toContain('WHERE id = p_attempt_id AND student_id = auth.uid()');
    expect(hardeningSql).toContain('FOR UPDATE');
    expect(hardeningSql).toContain("IF v_attempt.status <> 'in_progress' THEN");
    expect(hardeningSql).toContain('REVOKE ALL ON FUNCTION public.submit_exam_attempt(UUID) FROM PUBLIC');
    expect(hardeningSql).toContain('GRANT EXECUTE ON FUNCTION public.submit_exam_attempt(UUID) TO authenticated, service_role');

    expect(examRunnerSrc).toContain('if (!attempt || submittedRef.current) return;');
    expect(examRunnerSrc).toContain("supabase.rpc('submit_exam_attempt'");
  });

  it('differentiates network, undeployed Edge Function, invalid credentials, missing migration, rate limit, and server config errors', () => {
    expect(mapStudentAuthError({ isOffline: true })).toMatch(/Network unavailable/i);
    expect(mapStudentAuthError({ status: 404, data: { ok: false, code: 'NOT_FOUND' } })).toMatch(/not deployed/i);
    expect(mapStudentAuthError({ networkError: new TypeError('Failed to fetch'), isOffline: false })).toMatch(/unreachable or not deployed/i);
    expect(mapStudentAuthError({ status: 401, data: { ok: false, errorCode: 'INVALID_CREDENTIALS', error: 'Invalid username or password.' } })).toBe('Invalid username or password.');
    expect(mapStudentAuthError({ status: 500, data: { ok: false, errorCode: 'DB_MIGRATION_MISSING' } })).toMatch(/missing required migrations/i);
    expect(mapStudentAuthError({ status: 429, data: { ok: false, errorCode: 'RATE_LIMIT_EXCEEDED' } })).toMatch(/Too many failed login attempts/i);
    expect(mapStudentAuthError({ status: 500, data: { ok: false, errorCode: 'SERVER_CONFIG_ERROR' } })).toMatch(/configuration error/i);
  });

  it('enforces isolated device-bound identity for name-only auth without merging duplicate names or exposing internal secrets', () => {
    expect(nameOnlySql).toContain('CREATE TABLE IF NOT EXISTS public.student_device_identities');
    expect(nameOnlySql).toContain('token_hash TEXT NOT NULL UNIQUE');
    expect(nameOnlySql).toContain('ALTER TABLE public.student_device_identities ENABLE ROW LEVEL SECURITY');
    expect(usernameEdgeFn).toContain("if (action === 'name_continue')");
    expect(usernameEdgeFn).toContain('sha256Hex');
    expect(usernameEdgeFn).toContain("eq('role', 'admin')");
    expect(usernameEdgeFn).toContain('Use Owner Admin Login for administrator access.');
    expect(usernameEdgeFn).toContain('STUDENT_NAME_CONTINUE_SIGNUP');
    expect(usernameEdgeFn).toContain('name_signup:');
    expect(usernameEdgeFn).toContain('This student account has been deactivated.');
  });
});
