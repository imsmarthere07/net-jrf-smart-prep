import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Bot,
  ClipboardCheck,
  FileText,
  Flame,
  GraduationCap,
  Home,
  Layers,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  WifiOff,
  X,
  Youtube,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

const STUDENT_NAV = [
  { to: '/app', label: 'Home', icon: Home, end: true },
  { to: '/app/learning', label: 'My Learning', icon: Layers },
  { to: '/app/paper-1', label: 'Paper 1', icon: BookOpen },
  { to: '/app/paper-2', label: 'Paper 2', icon: GraduationCap },
  { to: '/app/tests', label: 'Mock Tests', icon: ClipboardCheck },
  { to: '/app/notes', label: 'Daily Notes', icon: FileText },
  { to: '/app/videos', label: 'YouTube Hub', icon: Youtube },
  { to: '/app/motivation', label: 'JRF Motivation', icon: Flame },
  { to: '/app/ai-teacher', label: 'AI Teacher', icon: Bot },
  { to: '/app/performance', label: 'My Performance', icon: BarChart3 },
  { to: '/app/profile', label: 'Preferences & Profile', icon: User },
];

const MOBILE_BOTTOM_NAV = [
  { to: '/app', label: 'Home', icon: Home, end: true },
  { to: '/app/paper-1', label: 'Paper 1', icon: BookOpen },
  { to: '/app/paper-2', label: 'Paper 2', icon: GraduationCap },
  { to: '/app/tests', label: 'Tests', icon: ClipboardCheck },
  { to: '/app/ai-teacher', label: 'AI Guru', icon: Bot },
];

export const AppShell: React.FC = () => {
  const { user, logout, isOnline } = useApp();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18243D] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#18243D] text-white border-r border-white/10">
        <div className="p-5 border-b border-white/10">
          <Link to="/app" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#C7A45A]/20 border border-[#C7A45A]/50 flex items-center justify-center text-[#C7A45A] font-heading font-bold">
              NJ
            </div>
            <div>
              <div className="font-heading font-semibold text-sm tracking-wide text-white">
                NET/JRF SMART ACADEMY
              </div>
              <div className="text-[11px] text-[#E9E3F7]/80">Political Science (002)</div>
            </div>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {STUDENT_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#E9E3F7] text-[#18243D] shadow-sm'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          {user?.role === 'admin' && (
            <div className="pt-4 mt-4 border-t border-white/10">
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#C7A45A] text-[#18243D]'
                      : 'text-[#C7A45A] hover:bg-white/10'
                  }`
                }
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Admin Portal</span>
              </NavLink>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="text-xs text-white/70 mb-2 truncate">
            {user?.fullName || 'Aspirant'} • {user?.targetGoal || 'JRF'}
          </div>
          {user?.role === 'admin' ? (
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Admin Sign Out</span>
            </button>
          ) : (
            <NavLink
              to="/"
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors"
            >
              <span>Back to Home</span>
            </NavLink>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-20 lg:pb-0">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 bg-[#18243D] text-white px-4 py-3 flex items-center justify-between shadow-sm">
          <Link to="/app" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#C7A45A]/20 border border-[#C7A45A]/60 flex items-center justify-center text-[#C7A45A] font-heading font-bold text-xs">
              NJ
            </div>
            <div>
              <div className="font-heading font-semibold text-sm leading-tight">NET/JRF Smart Academy</div>
              <div className="text-[10px] text-[#E9E3F7]/80">Target: {user?.targetGoal || 'JRF'}</div>
            </div>
          </Link>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle Menu"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        {/* Mobile Slide-down Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#0A1F44] text-white px-4 py-3 space-y-1 border-b border-white/10">
            {STUDENT_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm ${
                      isActive ? 'bg-[#E9E3F7] text-[#18243D] font-semibold' : 'text-white/85'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            {user?.role === 'admin' && (
              <NavLink
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-[#C7A45A] font-medium"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Admin Portal</span>
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-rose-200 hover:bg-white/10"
              >
                <LogOut className="w-4 h-4" />
                <span>Admin Sign Out</span>
              </button>
            )}
          </div>
        )}

        {/* Connectivity Warning */}
        {!isOnline && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0 text-amber-700" />
            <span>
              ऑफ़लाइन मोड सक्रिय (Offline Mode): आपके परीक्षा उत्तर और नोट्स सुरक्षित रूप से स्थानीय डिवाइस में सहेजे जा रहे हैं।
            </span>
          </div>
        )}

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#18243D]/10 shadow-lg safe-bottom">
        <div className="grid grid-cols-5">
          {MOBILE_BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center py-2 text-[11px] font-medium transition-colors ${
                    isActive ? 'text-[#0A1F44]' : 'text-[#18243D]/55'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={`p-1.5 rounded-xl mb-0.5 ${
                        isActive ? 'bg-[#E9E3F7] text-[#18243D]' : ''
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
