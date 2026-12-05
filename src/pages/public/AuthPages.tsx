import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const LoginPage: React.FC = () => {
  const { login, supabaseReady } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('student@netjrf.academy');
  const [password, setPassword] = useState('netjrf2026');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await login(email, password, 'student');
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'लॉगिन विफल रहा।');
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

        <div className="card-premium p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#18243D] text-[#C7A45A] flex items-center justify-center font-heading font-bold text-lg">
              NJ
            </div>
            <h1 className="font-heading text-xl font-bold text-[#18243D]">Student Login</h1>
            <p className="text-xs text-[#18243D]/65">NET/JRF Smart Academy में आपका स्वागत है</p>
          </div>

          {!supabaseReady && (
            <div className="p-3 rounded-xl bg-[#E9E3F7]/60 border border-[#18243D]/10 text-[11px] text-[#18243D]">
              <strong>Local Sandbox Mode Active:</strong> आप Student के रूप में पूर्ण प्लेटफ़ॉर्म का परीक्षण कर सकते हैं।
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#18243D]/40 absolute left-3 top-3" />
                <input
                  type="email"
                  required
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
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#18243D]/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AEEF]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#18243D] hover:bg-[#0A1F44] text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In as Student'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-[#18243D]/10">
            <Link to="/reset-password" className="text-[#0A1F44] hover:underline">
              Forgot password?
            </Link>
            <Link to="/register" className="text-[#0A1F44] font-semibold hover:underline">
              New Registration
            </Link>
          </div>
          <div className="text-center">
            <Link to="/admin/login" className="text-[11px] text-[#18243D]/55 hover:text-[#18243D] underline">
              Administrator Portal Login →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AdminLoginPage: React.FC = () => {
  const { login, supabaseReady } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await login(email, password, 'admin');
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Administrator authentication failed.');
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
              <h1 className="font-heading text-lg font-bold text-[#18243D]">Admin Portal Login</h1>
              <p className="text-xs text-[#18243D]/65">Authorized Administrator Access Only</p>
            </div>
          </div>

          {!supabaseReady && (
            <div className="p-3 rounded-xl bg-[#E9E3F7]/60 text-[11px] text-[#18243D]">
              <strong>Sandbox Mode:</strong> Enter any admin email and password to inspect the Admin Portal. When Supabase Auth is active, role verification is enforced via <code>public.user_roles</code>.
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium mb-1">Admin Email</label>
              <input
                type="email"
                required
                placeholder="admin@netjrf.academy"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#18243D]/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Password</label>
              <input
                type="password"
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#18243D]/15 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#18243D] text-white font-semibold text-sm hover:bg-[#0A1F44]"
            >
              {loading ? 'Verifying...' : 'Sign In to Admin Portal'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { register, registrationMode } = useApp();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await register({ fullName, email, password, inviteCode });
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
              <p className="text-xs text-[#18243D]/65">
                Mode: {registrationMode === 'invite_only' ? 'Invitation-Only (आमंत्रण आधारित)' : 'Admin Approval Required'}
              </p>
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
              <label className="block text-xs font-medium mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15 text-sm"
              />
            </div>
            {registrationMode === 'invite_only' && (
              <div>
                <label className="block text-xs font-medium mb-1">Invitation Code</label>
                <input
                  type="text"
                  required
                  placeholder="Enter admin invitation code"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15 text-sm"
                />
              </div>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#18243D] text-white font-semibold text-sm hover:bg-[#0A1F44]"
            >
              Create Account
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-center px-4">
      <div className="max-w-md w-full mx-auto card-premium p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-[#C7A45A]" />
          <h1 className="font-heading text-lg font-bold">Password Recovery</h1>
        </div>
        {sent ? (
          <p className="text-xs text-emerald-700 bg-emerald-50 p-3 rounded-xl">
            यदि यह ईमेल पंजीकृत है, तो पासवर्ड रीसेट लिंक भेज दिया गया है।
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSent(true);
            }}
            className="space-y-3"
          >
            <input
              type="email"
              required
              placeholder="Enter your registered email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15 text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#18243D] text-white text-sm font-semibold"
            >
              Send Recovery Link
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
          ? 'NET/JRF Smart Academy strictly isolates student records using PostgreSQL Row Level Security. Study materials are stored in private authenticated storage. On-device camera monitoring during exams requires explicit consent, never records hidden video, and never auto-deducts marks.'
          : 'This platform is designed for UGC NET/JRF academic preparation. All official syllabus structures and Test 1 questions are preserved faithfully. Unauthorized sharing of private study PDFs or attempting to manipulate exam timers is prohibited.'}
      </p>
    </div>
  </div>
);
