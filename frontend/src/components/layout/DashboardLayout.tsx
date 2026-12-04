import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Clock,
  Timer,
  CalendarDays,
  Coins,
  Banknote,
  Wallet,
  History,
  FileBarChart,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Store,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useAndroidFontScale } from '../../hooks/useAndroidFontScale';

const ADMIN_NAV = [
  { label: 'Dashboard', path: '/admin', icon: LayoutDashboard },
  { label: 'Employees', path: '/admin/employees', icon: Users },
  { label: 'Attendance & Time', path: '/admin/attendance', icon: Clock },
  { label: 'Leave Management', path: '/admin/leaves', icon: CalendarDays },
  { label: 'Payroll & Advances', path: '/admin/payroll', icon: Wallet },
  { label: 'Payment History', path: '/admin/payments', icon: History },
  { label: 'Reports', path: '/admin/reports', icon: FileBarChart },
  { label: 'Settings', path: '/admin/settings', icon: Settings },
];

export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  useAndroidFontScale();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex min-h-full flex-col justify-between gap-6 p-4 safe-pt safe-pb">
      <div className="space-y-6">
        <div className="flex items-center gap-2.5 px-2">
          <img
            src="/Sangamam-logo.png"
            alt="Sangamam Supermarket"
            className="h-10 w-10 shrink-0 rounded-xl border border-border bg-white object-contain p-0.5"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold leading-snug">Sangamam Supermarket</p>
            <p className="text-xs text-muted-foreground leading-snug">Admin Portal</p>
          </div>
        </div>

        <nav className="space-y-1">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setDrawerOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium leading-snug transition-colors ${
                  active
                    ? 'bg-[#263B70] text-white'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="min-w-0 break-words">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-border pt-4">
        <div className="px-2 py-1">
          <p className="truncate text-sm font-semibold">{user?.fullName}</p>
          <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">
          <SidebarContent />
        </div>
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] overflow-y-auto bg-card shadow-xl">
            <button
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-3 border-b border-border bg-card/95 px-3 py-2.5 backdrop-blur safe-pt sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              onClick={() => setDrawerOpen(true)}
              className="shrink-0 rounded-lg p-2 text-foreground hover:bg-muted lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="min-w-0 text-base font-semibold leading-snug sm:text-lg">
              {ADMIN_NAV.find((n) => n.path === location.pathname)?.label || 'Dashboard'}
            </h1>
          </div>

          <button
            onClick={toggleTheme}
            className="shrink-0 rounded-lg border border-border p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        <main className="min-w-0 flex-1 p-3 sm:p-6 safe-pb">{children}</main>
      </div>
    </div>
  );
};
