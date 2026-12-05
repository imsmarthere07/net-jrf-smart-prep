import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, Mail, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const LoginPage: React.FC = () => {
  const { login, register, resendVerificationEmail } = useApp();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setUnverifiedEmail('');

    if (mode === 'signup') {
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setLoading(true);
      const res = await register({ email, password, acceptedPolicies });
      setLoading(false);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setInfo(res.message);
      setUnverifiedEmail(email.trim());
      setPassword('');
      setConfirmPassword('');
      return;
    }

    setLoading(true);
    const res = await login(email, password, 'student');
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Authentication failed.');
      if (res.unverifiedEmail) {
        setUnverifiedEmail(res.unverifiedEmail);
      }
      return;
    }
    navigate('/app');
  };

  const handleResend = async () => {
    const target = unverifiedEmail || email.trim();
    if (!target) return;
    setLoading(true);
    const res = await resendVerificationEmail(target);
    setLoading(false);
    if (res.ok) {
      setError('');
      setInfo(res.message);
    } else {
      setError(res.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto space-y-5">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#18243D]/70 hover:text-[#18243D]">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>

        <div className="card-premium p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#18243D] text-[#C7A45A] flex items-center justify-center font-heading font-bold text-lg">
              NJ
            </div>
            <h1 className="font-heading text-xl font-bold text-[#18243D]">
              {mode === 'signin' ? 'Student Sign In' : 'Create Student Account'}
            </h1>
            <p className="text-xs text-[#18243D]/65">NET/JRF Smart Academy • Secure Email Authentication</p>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#FAF8F5] border border-[#18243D]/10 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
                setInfo('');
              }}
              className={`py-2 rounded-lg transition-colors ${
                mode === 'signin' ? 'bg-[#18243D] text-white' : 'text-[#18243D]/70'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
                setInfo('');
              }}
              className={`py-2 rounded-lg transition-colors ${
                mode === 'signup' ? 'bg-[#18243D] text-white' : 'text-[#18243D]/70'
              }`}
            >
              First-Time Signup
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 space-y-2">
              <div>{error}</div>
              {unverifiedEmail && (
                <button
                  type="button"
                  onClick={() => void handleResend()}
                  className="inline-flex items-center gap-1 font-semibold underline text-[#18243D]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Resend verification email</span>
                </button>
              )}
            </div>
          )}
          {info && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-2">
              <div>{info}</div>
              {unverifiedEmail && (
                <button
                  type="button"
                  onClick={() => void handleResend()}
                  className="inline-flex items-center gap-1 font-semibold underline text-[#18243D]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Resend verification email</span>
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">Gmail / Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#18243D]/40 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="Enter your Gmail or email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#18243D]/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AEEF]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#18243D]/40 absolute left-3 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'signup' ? 8 : 1}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'signup' ? 'Create password (min 8 characters)' : 'Enter your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-[#18243D]/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AEEF]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-2.5 text-[#18243D]/50 hover:text-[#18243D]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Confirm Password</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#18243D]/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AEEF]"
                  />
                </div>
                <label className="flex items-start gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedPolicies}
                    onChange={(e) => setAcceptedPolicies(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I accept the{' '}
                    <Link to="/privacy" className="text-[#0A1F44] underline font-semibold">
                      Privacy Policy
                    </Link>{' '}
                    and{' '}
                    <Link to="/terms" className="text-[#0A1F44] underline font-semibold">
                      Terms & Conditions
                    </Link>
                    .
                  </span>
                </label>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#18243D] hover:bg-[#0A1F44] text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {loading
                ? 'Please wait...'
                : mode === 'signin'
                ? 'Login'
                : 'Create Account & Send Verification'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-[#18243D]/10">
            <Link to="/reset-password" className="text-[#0A1F44] hover:underline">
              Forgot password?
            </Link>
            <Link to="/admin/login" className="text-[#18243D]/60 hover:text-[#18243D] underline">
              Owner Admin Login →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AuthCallbackPage: React.FC = () => {
  const { processAuthCallback, resendVerificationEmail } = useApp();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [title, setTitle] = useState('Verifying your Gmail...');
  const [message, setMessage] = useState('Please wait while we confirm your email verification link.');
  const [canResend, setCanResend] = useState(false);
  const [resendEmail, setResendEmail] = useState('');
  const [resendMsg, setResendMsg] = useState('');

  useEffect(() => {
    let active = true;
    processAuthCallback().then((res) => {
      if (!active) return;
      setTitle(res.title);
      setMessage(res.message);
      setCanResend(Boolean(res.canResend));

      if (res.ok) {
        setStatus('success');
        if (res.type === 'recovery') {
          setTimeout(() => {
            if (active) navigate('/reset-password', { replace: true });
          }, 900);
        } else {
          // Always redirect verified students to the Student Dashboard, never Admin
          setTimeout(() => {
            if (active) navigate('/app', { replace: true });
          }, 1100);
        }
      } else {
        setStatus('error');
      }
    });
    return () => {
      active = false;
    };
  }, [navigate, processAuthCallback]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await resendVerificationEmail(resendEmail);
    setResendMsg(res.message);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto card-premium p-6 sm:p-8 space-y-4 text-center">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#18243D] text-[#C7A45A] flex items-center justify-center">
          {status === 'success' ? (
            <CheckCircle2 className="w-6 h-6 text-emerald-400" />
          ) : status === 'error' ? (
            <ShieldAlert className="w-6 h-6 text-rose-400" />
          ) : (
            <RefreshCw className="w-6 h-6 animate-spin" />
          )}
        </div>
        <h1 className="font-heading text-xl font-bold text-[#18243D]">{title}</h1>
        <p className="text-xs text-[#18243D]/75 leading-relaxed">{message}</p>

        {status === 'success' && (
          <Link
            to="/app"
            className="inline-block w-full py-2.5 rounded-xl bg-[#18243D] text-white font-semibold text-sm"
          >
            Go to Student Dashboard
          </Link>
        )}

        {status === 'error' && canResend && (
          <form onSubmit={handleResend} className="space-y-3 pt-2 text-left border-t border-[#18243D]/10">
            <label className="block text-xs font-medium">Resend Verification Email</label>
            <input
              type="email"
              required
              placeholder="Enter your registered Gmail"
              value={resendEmail}
              onChange={(e) => setResendEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15 text-sm"
            />
            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-[#18243D] text-white font-semibold text-xs"
            >
              Resend Verification Email
            </button>
            {resendMsg && <p className="text-xs text-emerald-800">{resendMsg}</p>}
          </form>
        )}

        {status === 'error' && (
          <Link to="/login" className="block text-xs font-semibold text-[#0A1F44] underline">
            Back to Student Login
          </Link>
        )}
      </div>
    </div>
  );
};

export const AdminLoginPage: React.FC = () => {
  const { login } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await login(email, password, 'admin');
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Access Denied: Administrator authentication failed.');
      return;
    }
    navigate('/admin');
  };

  return (
    <div className="min-h-screen bg-[#0A1F44] flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto space-y-5">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-white/75 hover:text-white">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>

        <div className="card-premium p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#18243D] text-[#C7A45A]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-heading text-lg font-bold text-[#18243D]">Owner Admin Login</h1>
              <p className="text-xs text-[#18243D]/65">Server-Verified Administrator Access Only</p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium mb-1">Admin Email</label>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="Enter owner admin email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#18243D]/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter admin password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 pr-10 py-2.5 rounded-xl border border-[#18243D]/15 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-2.5 text-[#18243D]/50"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#18243D] text-white font-semibold text-sm hover:bg-[#0A1F44] disabled:opacity-60"
            >
              {loading ? 'Verifying Role...' : 'Sign In to Admin Portal'}
            </button>
          </form>

          <div className="text-center pt-2 border-t border-[#18243D]/10 text-xs">
            <Link to="/reset-password" className="text-[#0A1F44] hover:underline">
              Forgot admin password?
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const { isRecoveryMode, requestPasswordReset, updatePassword } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await requestPasswordReset(email);
    setLoading(false);
    setStatus(res);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setStatus({ ok: false, message: 'Passwords do not match.' });
      return;
    }
    setLoading(true);
    const res = await updatePassword(newPassword);
    setLoading(false);
    setStatus(res);
    if (res.ok) {
      setTimeout(() => navigate('/login'), 1500);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto space-y-5">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#18243D]/70 hover:text-[#18243D]">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Sign In</span>
        </Link>
        <div className="card-premium p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="font-heading text-xl font-bold text-[#18243D]">
              {isRecoveryMode ? 'Set New Password' : 'Reset Password'}
            </h1>
            <p className="text-xs text-[#18243D]/65">
              {isRecoveryMode
                ? 'Choose a new password for your account.'
                : 'Enter your registered Gmail to receive a secure password recovery link.'}
            </p>
          </div>
          {status && (
            <div
              className={`p-3 rounded-xl text-xs border ${
                status.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {status.message}
            </div>
          )}

          {isRecoveryMode ? (
            <form onSubmit={handleUpdatePassword} className="space-y-3.5">
              <input
                type="password"
                required
                minLength={8}
                placeholder="New password (min 8 characters)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#18243D]/15 text-sm"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#18243D]/15 text-sm"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#18243D] text-white font-semibold text-sm"
              >
                {loading ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRequestReset} className="space-y-3.5">
              <input
                type="email"
                required
                placeholder="Enter your registered Gmail"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#18243D]/15 text-sm"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#18243D] text-white font-semibold text-sm"
              >
                {loading ? 'Sending Link...' : 'Send Recovery Link'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const LegalPage: React.FC<{ type: 'privacy' | 'terms' }> = ({ type }) => (
  <div className="min-h-screen bg-[#FAF8F5] py-10 px-4">
    <div className="max-w-2xl mx-auto card-premium p-6 sm:p-8 space-y-4">
      <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#18243D]/70 hover:text-[#18243D]">
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Sign In</span>
      </Link>
      <h1 className="font-heading text-2xl font-bold text-[#18243D]">
        {type === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
      </h1>
      {type === 'privacy' ? (
        <div className="space-y-3 text-sm text-[#18243D]/80 leading-relaxed">
          <p>
            NET/JRF Smart Academy collects only the email address and optional academic profile fields you enter to
            personalize your UGC NET/JRF preparation.
          </p>
          <p>
            We never pre-fill or publish personal identity data without consent. Webcam/microphone exam proctoring runs
            locally in your browser during active tests.
          </p>
        </div>
      ) : (
        <div className="space-y-3 text-sm text-[#18243D]/80 leading-relaxed">
          <p>
            Students must maintain academic integrity during timed UGC NET/JRF mock examinations and use only their own
            authenticated account.
          </p>
          <p>
            Administrator controls are restricted strictly to the authorized platform owner via server-side role
            verification.
          </p>
        </div>
      )}
    </div>
  </div>
);
