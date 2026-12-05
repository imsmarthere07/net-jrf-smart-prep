import React from 'react';
import { render, screen } from '@testing-library/react';
import { HashRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProvider } from '../context/AppContext';
import { generateStrongAccessCode, sha256Hex } from '../lib/codeAuth';
import { computeRiskLevel, createProctoringEvent, summarizeProctoringEvents } from '../lib/proctoring';
import { getSupabaseConfigDiagnostic, isSupabaseConfigured, supabase } from '../lib/supabase';
import { AdminPortal } from '../pages/admin/AdminPortal';
import { AdminLoginPage, LoginPage } from '../pages/public/AuthPages';

describe('Security, Authentication & Proctoring Verification', () => {
  it('LoginPage renders code-based login without Gmail, registration, or forgot-password fields', () => {
    render(
      React.createElement(
        AppProvider,
        null,
        React.createElement(HashRouter, null, React.createElement(LoginPage))
      )
    );
    const idInput = screen.getByPlaceholderText(/Enter your Student ID/i) as HTMLInputElement;
    const codeInput = screen.getByPlaceholderText(/Enter your personal access code/i) as HTMLInputElement;
    expect(idInput.value).toBe('');
    expect(codeInput.value).toBe('');
    expect(screen.queryByPlaceholderText(/Gmail/i)).toBeNull();
    expect(screen.queryByText(/First-Time Signup/i)).toBeNull();
    expect(screen.queryByText(/Forgot password/i)).toBeNull();
  });

  it('AdminLoginPage renders blank owner secret input without sandbox bypass or email', () => {
    render(
      React.createElement(
        AppProvider,
        null,
        React.createElement(HashRouter, null, React.createElement(AdminLoginPage))
      )
    );
    const secretInput = screen.getByPlaceholderText(/Enter owner administrator secret/i) as HTMLInputElement;
    expect(secretInput.value).toBe('');
    expect(screen.queryByPlaceholderText(/email/i)).toBeNull();
    expect(screen.queryByText(/Sandbox Mode/i)).toBeNull();
  });

  it('generates strong random access codes and SHA-256 hashes', async () => {
    const c1 = generateStrongAccessCode();
    const c2 = generateStrongAccessCode();
    expect(c1).toMatch(/^NJ-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(c1).not.toBe(c2);
    const h1 = await sha256Hex(c1);
    expect(h1).toHaveLength(64);
    expect(h1).not.toContain(c1);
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
