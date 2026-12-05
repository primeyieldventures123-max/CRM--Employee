import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  FileBarChart,
  History,
  LogOut,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useAndroidFontScale } from '../../hooks/useAndroidFontScale';

const BOTTOM_NAV = [
  { label: 'Home', path: '/admin' },
  { label: 'Attendance', path: '/admin/attendance' },
  { label: 'Leave', path: '/admin/leaves' },
  { label: 'Payroll', path: '/admin/payroll' },
  { label: 'Staff', path: '/admin/employees' },
];

const EXTRA_MENU = [
  { label: 'Payment History', path: '/admin/payments', icon: History },
  { label: 'Reports', path: '/admin/reports', icon: FileBarChart },
  { label: 'Settings', path: '/admin/settings', icon: Settings },
];

export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useAndroidFontScale();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const userInitial = user?.fullName?.trim()?.[0]?.toUpperCase() || 'A';

  return (
    <div className="liquid-bg min-h-screen text-foreground flex flex-col">
      {/* Top Glassmorphic Header */}
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6 safe-pt">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 rounded-2xl liquid-glass px-3.5 py-2.5">
          <Link to="/admin" className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#3832B8] text-base font-bold text-white shadow-sm">
              S
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight text-foreground">
                Sangamam Supermarket
              </p>
              <p className="truncate text-xs text-muted-foreground leading-tight mt-0.5">
                Staff Management
              </p>
            </div>
          </Link>

          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((prev) => !prev)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/85 dark:bg-slate-800/85 text-sm font-bold text-foreground shadow-sm border border-white/80 dark:border-white/10 transition-transform active:scale-95"
              aria-label="Account and menu"
            >
              {userInitial}
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl liquid-glass p-2 shadow-xl z-50">
                <div className="border-b border-border/60 px-3 py-2 mb-1">
                  <p className="truncate text-sm font-semibold">{user?.fullName || 'Admin'}</p>
                  <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                </div>

                <div className="space-y-0.5">
                  {EXTRA_MENU.map((item) => {
                    const Icon = item.icon;
                    const active = location.pathname === item.path;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setMenuOpen(false)}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#3832B8] text-white'
                            : 'text-foreground hover:bg-black/5 dark:hover:bg-white/10'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}

                  <button
                    onClick={toggleTheme}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    {theme === 'dark' ? (
                      <Sun className="h-4 w-4 shrink-0" />
                    ) : (
                      <Moon className="h-4 w-4 shrink-0" />
                    )}
                    <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                  </button>
                </div>

                <div className="mt-1 border-t border-border/60 pt-1">
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-500/10"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className="mx-auto w-full max-w-5xl flex-1 px-3 pt-4 sm:px-6"
        style={{ paddingBottom: 'calc(6.5rem + env(safe-area-inset-bottom))' }}
      >
        {children}
      </main>

      {/* Floating Bottom Pill Navigation Bar (Image 3) */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-3 left-1/2 z-40 w-[calc(100%-1rem)] max-w-lg -translate-x-1/2 safe-pb"
      >
        <div className="liquid-nav-dock liquid-nav-scroll flex items-center justify-between gap-0.5 sm:gap-1 rounded-full p-1.5">
          {BOTTOM_NAV.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`liquid-nav-item shrink-0 rounded-full px-2.5 sm:px-4 py-2 text-center font-medium transition-all ${
                  active
                    ? 'bg-[#3832B8] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
