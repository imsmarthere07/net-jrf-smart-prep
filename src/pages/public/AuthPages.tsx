import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const LoginPage: React.FC = () => {
  const { login, register } = useApp();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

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
      setPassword('');
      setConfirmPassword('');
      return;
    }

    setLoading(true);
    const res = await login(email, password, 'student');
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Authentication failed.');
      return;
    }
    navigate('/app');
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
              Returning Student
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
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
          )}
          {info && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{info}</div>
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
                ? 'Sign In'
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

export const RegisterPage: React.FC = () => {
  const { register } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await register({ email, password, acceptedPolicies });
    setLoading(false);
    setStatus(res);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto space-y-5">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#18243D]/70 hover:text-[#18243D]">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Login</span>
        </Link>

        <div className="card-premium p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#E9E3F7] text-[#18243D]">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-heading text-lg font-bold">Student Registration</h1>
              <p className="text-xs text-[#18243D]/65">Email verification required before dashboard access</p>
            </div>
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

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium mb-1">Gmail / Email</label>
              <input
                type="email"
                required
                placeholder="Enter your Gmail or email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Create Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="Create a strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15 text-sm"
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
                I accept the <Link to="/privacy" className="underline">Privacy Policy</Link> and{' '}
                <Link to="/terms" className="underline">Terms & Conditions</Link>.
              </span>
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#18243D] text-white font-semibold text-sm hover:bg-[#0A1F44]"
            >
              {loading ? 'Creating...' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const { requestPasswordReset, updatePassword, isRecoveryMode } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await requestPasswordReset(email);
    setLoading(false);
    setStatus(res);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await updatePassword(newPassword);
    setLoading(false);
    setStatus(res);
    if (res.ok) {
      setTimeout(() => navigate('/login'), 1500);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-center px-4">
      <div className="max-w-md w-full mx-auto card-premium p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-[#C7A45A]" />
          <h1 className="font-heading text-lg font-bold">
            {isRecoveryMode ? 'Set New Password' : 'Password Recovery'}
          </h1>
        </div>

        {status && (
          <div
            className={`p-3 rounded-xl text-xs ${
              status.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'
            }`}
          >
            {status.message}
          </div>
        )}

        {isRecoveryMode ? (
          <form onSubmit={handleUpdate} className="space-y-3">
            <input
              type="password"
              required
              minLength={8}
              placeholder="Enter new password (min 8 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#18243D]/15 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#18243D] text-white text-sm font-semibold"
            >
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRequest} className="space-y-3">
            <input
              type="email"
              required
              placeholder="Enter your registered Gmail / email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#18243D]/15 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#18243D] text-white text-sm font-semibold"
            >
              {loading ? 'Sending...' : 'Send Recovery Link'}
            </button>
          </form>
        )}

        <Link to="/login" className="block text-center text-xs text-[#0A1F44] hover:underline">
          Back to Login
        </Link>
      </div>
    </div>
  );
};

export const LegalPage: React.FC<{ type: 'privacy' | 'terms' }> = ({ type }) => (
  <div className="min-h-screen bg-[#FAF8F5] px-4 py-10">
    <div className="max-w-3xl mx-auto card-premium p-6 sm:p-8 space-y-4">
      <Link to="/" className="text-xs text-[#0A1F44] hover:underline">
        ← Back to Home
      </Link>
      <h1 className="font-heading text-2xl font-bold">
        {type === 'privacy' ? 'Privacy Policy & Ethical Monitoring' : 'Terms and Conditions'}
      </h1>
      <p className="text-sm text-[#18243D]/80 leading-relaxed">
        {type === 'privacy'
          ? 'NET/JRF Smart Academy strictly isolates student records using PostgreSQL Row Level Security. Study materials are stored in private authenticated storage. On-device camera and audio-activity monitoring during exams require explicit consent, never record hidden video or audio, and never auto-deduct marks.'
          : 'This platform is designed for UGC NET/JRF academic preparation. All official syllabus structures and Test 1 questions are preserved faithfully. Unauthorized sharing of private study PDFs or attempting to manipulate exam timers is prohibited.'}
      </p>
    </div>
  </div>
);
