import React from 'react';
import { render, screen } from '@testing-library/react';
import { HashRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProvider } from '../context/AppContext';
import {
  hasAuthCallbackInUrl,
  mapAuthCallbackError,
  parseAuthCallbackParams,
  PRODUCTION_SITE_URL,
} from '../lib/authCallback';
import { computeRiskLevel, createProctoringEvent, summarizeProctoringEvents } from '../lib/proctoring';
import { getSupabaseConfigDiagnostic, isSupabaseConfigured, supabase } from '../lib/supabase';
import { AdminPortal } from '../pages/admin/AdminPortal';
import { AdminLoginPage, LoginPage } from '../pages/public/AuthPages';
import { LandingPage } from '../pages/public/LandingPage';

describe('Security, Authentication & Proctoring Verification', () => {
  it('LoginPage renders blank email and password inputs with Login and First-Time Signup tabs', () => {
    render(
      React.createElement(
        AppProvider,
        null,
        React.createElement(HashRouter, null, React.createElement(LoginPage))
      )
    );
    const emailInput = screen.getByPlaceholderText(/Enter your Gmail or email/i) as HTMLInputElement;
    const passInput = screen.getByPlaceholderText(/Enter your password/i) as HTMLInputElement;
    expect(emailInput.value).toBe('');
    expect(passInput.value).toBe('');
    expect(screen.getAllByRole('button', { name: /^Login$/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /First-Time Signup/i })).toBeInTheDocument();
    const adminLink = screen.getByRole('link', { name: /Owner Admin Login/i });
    expect(adminLink).toHaveAttribute('href', '#/admin/login');
  });

  it('LandingPage footer exposes only Owner Admin Login link (no student login/register)', () => {
    render(React.createElement(HashRouter, null, React.createElement(LandingPage)));
    const adminLink = screen.getByRole('link', { name: /Owner Admin Login/i });
    expect(adminLink).toHaveAttribute('href', '#/admin/login');
    expect(screen.queryByRole('link', { name: /Student Login/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /Register/i })).toBeNull();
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
