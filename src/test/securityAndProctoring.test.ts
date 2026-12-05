import React from 'react';
import { render, screen } from '@testing-library/react';
import { HashRouter } from 'react-router-dom';
import rlsSql from '../../supabase/migrations/002_rls_policies.sql?raw';
import { describe, expect, it } from 'vitest';
import { AppProvider } from '../context/AppContext';
import {
  hasAuthCallbackInUrl,
  mapAuthCallbackError,
  parseAuthCallbackParams,
  PRODUCTION_SITE_URL,
} from '../lib/authCallback';
import { DEFAULT_STUDENT_PROFILE } from '../context/AppContext';
import { computeRiskLevel, createProctoringEvent, summarizeProctoringEvents } from '../lib/proctoring';
import { loginStudentWithName, parseAnswerKeyText, registerStudentWithName } from '../lib/studentNameAuth';
import { getSupabaseConfigDiagnostic, isSupabaseConfigured, supabase } from '../lib/supabase';
import { AdminPortal } from '../pages/admin/AdminPortal';
import { AdminLoginPage, LoginPage } from '../pages/public/AuthPages';
import { LandingPage } from '../pages/public/LandingPage';

describe('Security, Authentication & Proctoring Verification', () => {
  it('LoginPage renders blank Student Name and Password inputs without Gmail input', () => {
    render(
      React.createElement(
        AppProvider,
        null,
        React.createElement(HashRouter, null, React.createElement(LoginPage))
      )
    );
    const nameInput = screen.getByPlaceholderText(/Enter your name/i) as HTMLInputElement;
    const passInput = screen.getByPlaceholderText(/Enter your password/i) as HTMLInputElement;
    expect(nameInput.value).toBe('');
    expect(passInput.value).toBe('');
    expect(screen.queryByPlaceholderText(/Gmail/i)).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Login$/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /First-Time Signup/i })).toBeInTheDocument();
    const adminLink = screen.getByRole('link', { name: /Owner Admin Login/i });
    expect(adminLink).toHaveAttribute('href', '#/admin/login');
  });

  it('registers and logs in students by Name + Password and parses answer keys', async () => {
    const reg = await registerStudentWithName({
      fullName: 'Aarav Kumar',
      password: 'studyPassword123',
      acceptedPolicies: true,
      baseProfile: DEFAULT_STUDENT_PROFILE,
    });
    expect(reg.ok).toBe(true);
    expect(reg.profile?.role).toBe('student');

    const bad = await loginStudentWithName({
      fullName: 'Aarav Kumar',
      password: 'wrongPassword',
      baseProfile: DEFAULT_STUDENT_PROFILE,
    });
    expect(bad.ok).toBe(false);

    const ok = await loginStudentWithName({
      fullName: 'Aarav Kumar',
      password: 'studyPassword123',
      baseProfile: DEFAULT_STUDENT_PROFILE,
    });
    expect(ok.ok).toBe(true);
    expect(ok.profile?.studentId).toBe(reg.profile?.studentId);

    const keyMap = parseAnswerKeyText('1:A, 2:C, 3:B, 4:D');
    expect(keyMap).toEqual({ 1: 'A', 2: 'C', 3: 'B', 4: 'D' });
  });

  it('LandingPage exposes Student Login, Register, and Owner Admin Login link to #/admin/login', () => {
    render(React.createElement(HashRouter, null, React.createElement(LandingPage)));
    const adminLink = screen.getByRole('link', { name: /Owner Admin Login/i });
    expect(adminLink).toHaveAttribute('href', '#/admin/login');
    expect(screen.getByRole('link', { name: /Student Login/i })).toHaveAttribute('href', '#/login');
    expect(screen.getByRole('link', { name: /Register/i })).toHaveAttribute('href', '#/register');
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
});
