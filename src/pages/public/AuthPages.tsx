import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const LoginPage: React.FC = () => {
  const { loginWithStudentCode } = useApp();
  const navigate = useNavigate();
  const [studentId, setStudentId] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await loginWithStudentCode(accessCode, studentId);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Invalid access code or account unavailable.');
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
            <h1 className="font-heading text-xl font-bold text-[#18243D]">Student Login</h1>
            <p className="text-xs text-[#18243D]/65">NET/JRF Smart Academy • Individual Access Code</p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">Student ID (Optional)</label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-[#18243D]/40 absolute left-3 top-3" />
                <input
                  type="text"
                  autoComplete="username"
                  placeholder="Enter your Student ID (if assigned)"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#18243D]/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AEEF]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5">Access Code</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#18243D]/40 absolute left-3 top-3" />
                <input
                  type={showCode ? 'text' : 'password'}
                  required
                  autoComplete="off"
                  placeholder="Enter your personal access code"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-[#18243D]/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AEEF]"
                />
                <button
                  type="button"
                  onClick={() => setShowCode((v) => !v)}
                  aria-label={showCode ? 'Hide access code' : 'Show access code'}
                  className="absolute right-3 top-2.5 text-[#18243D]/50 hover:text-[#18243D]"
                >
                  {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#18243D] hover:bg-[#0A1F44] text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {loading ? 'Verifying Access Code...' : 'Login'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-[#18243D]/10">
            <span className="text-[#18243D]/60">Codes are issued by the Academy Admin</span>
            <Link to="/admin/login" className="text-[#18243D]/70 hover:text-[#18243D] underline">
              Owner Admin Login →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AdminLoginPage: React.FC = () => {
  const { loginWithAdminSecret } = useApp();
  const navigate = useNavigate();
  const [adminSecret, setAdminSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await loginWithAdminSecret(adminSecret);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Invalid administrator credentials.');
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
              <p className="text-xs text-[#18243D]/65">Server-Verified Administrator Secret Required</p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium mb-1">Owner Admin Secret</label>
              <div className="relative">
                <input
                  type={showSecret ? 'text' : 'password'}
                  required
                  autoComplete="off"
                  placeholder="Enter owner administrator secret"
                  value={adminSecret}
                  onChange={(e) => setAdminSecret(e.target.value)}
                  className="w-full px-3 pr-10 py-2.5 rounded-xl border border-[#18243D]/15 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((v) => !v)}
                  aria-label={showSecret ? 'Hide admin secret' : 'Show admin secret'}
                  className="absolute right-3 top-2.5 text-[#18243D]/50"
                >
                  {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#18243D] text-white font-semibold text-sm hover:bg-[#0A1F44] disabled:opacity-60"
            >
              {loading ? 'Verifying Server Credential...' : 'Sign In to Admin Portal'}
            </button>
          </form>

          <div className="text-center pt-2 border-t border-[#18243D]/10 text-xs text-[#18243D]/60">
            Owner credentials are stored exclusively on the server and never in frontend code.
          </div>
        </div>
      </div>
    </div>
  );
};

export const LegalPage: React.FC<{ type: 'privacy' | 'terms' }> = ({ type }) => (
  <div className="min-h-screen bg-[#FAF8F5] py-10 px-4">
    <div className="max-w-2xl mx-auto card-premium p-6 sm:p-8 space-y-4">
      <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#18243D]/70 hover:text-[#18243D]">
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Home</span>
      </Link>
      <h1 className="font-heading text-2xl font-bold text-[#18243D]">
        {type === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
      </h1>
      {type === 'privacy' ? (
        <div className="space-y-3 text-sm text-[#18243D]/80 leading-relaxed">
          <p>
            NET/JRF Smart Academy isolates each student&apos;s profile, test attempts, notes, and analytics under their
            assigned Student ID and access code.
          </p>
          <p>
            Access codes are stored exclusively as cryptographic hashes on the server. Webcam/microphone exam
            proctoring runs locally in your browser during active tests.
          </p>
        </div>
      ) : (
        <div className="space-y-3 text-sm text-[#18243D]/80 leading-relaxed">
          <p>
            Students must use only their personally issued access code and maintain academic integrity during timed
            UGC NET/JRF mock examinations.
          </p>
          <p>
            Administrator controls are restricted strictly to the authorized platform owner via server-side secret
            verification.
          </p>
        </div>
      )}
    </div>
  </div>
);
