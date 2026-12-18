import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarCheck,
  CalendarOff,
  CreditCard,
  FileBarChart,
  History,
  Home,
  LogOut,
  // Moon,
  Settings,
  // Sun,
  User,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { api } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { StaffAvatar } from '../ui/Primitives';
import { useAuth } from '../../context/AuthContext';
// import { useTheme } from '../../context/ThemeContext';
import { useAndroidFontScale } from '../../hooks/useAndroidFontScale';

const BOTTOM_NAV = [
  { label: 'Home', path: '/admin', icon: Home },
  { label: 'Attendance', path: '/admin/attendance', icon: CalendarCheck },
  { label: 'Leave', path: '/admin/leaves', icon: CalendarOff },
  { label: 'Payroll', path: '/admin/payroll', icon: CreditCard },
  { label: 'Staff', path: '/admin/employees', icon: Users },
];

const EXTRA_MENU = [
  { label: 'Payment History', path: '/admin/payments', icon: History },
  { label: 'Add Users', path: '/admin/users', icon: UserPlus },
  { label: 'Reports', path: '/admin/reports', icon: FileBarChart },
  { label: 'Settings', path: '/admin/settings', icon: Settings },
];

const formatAuditLabel = (raw?: string) => {
  if (!raw) return '';
  return raw
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const getAuditMeta = (entity?: string, action?: string, empId?: string) => {
  const e = (entity || '').toLowerCase();
  const a = (action || '').toLowerCase();

  if (e.includes('attendance') || a.includes('attendance')) {
    return {
      Icon: CalendarCheck,
      iconCls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      path: '/admin/attendance',
    };
  }
  if (e.includes('leave') || a.includes('leave')) {
    return {
      Icon: CalendarOff,
      iconCls: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
      path: '/admin/leaves',
    };
  }
  if (
    e.includes('advance') ||
    e.includes('bata') ||
    e.includes('payroll') ||
    e.includes('payment') ||
    a.includes('advance') ||
    a.includes('bata') ||
    a.includes('salary') ||
    a.includes('payroll')
  ) {
    return {
      Icon: Wallet,
      iconCls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
      path: empId ? `/admin/payroll?employeeId=${empId}` : '/admin/payroll',
    };
  }
  if (e.includes('employee') || a.includes('employee')) {
    return {
      Icon: Users,
      iconCls: 'bg-[#3832B8]/10 text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200',
      path: empId ? `/admin/employees?employeeId=${empId}` : '/admin/employees',
    };
  }
  return {
    Icon: Bell,
    iconCls: 'bg-slate-200/80 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
    path: '/admin/settings',
  };
};

export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  // const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [desktopBellOpen, setDesktopBellOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [clearedAt, setClearedAt] = useState<number>(() => {
    const saved = localStorage.getItem('auditLogsClearedAt');
    return saved ? Number(saved) || 0 : 0;
  });
  const [employees, setEmployees] = useState<
    { id: string; fullName: string; profilePhotoUrl?: string | null }[]
  >([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const desktopMenuRef = useRef<HTMLDivElement>(null);
  const desktopBellRef = useRef<HTMLDivElement>(null);
  useAndroidFontScale();

  const loadAuditLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const [logsRes, empRes] = await Promise.all([
        api.get('/settings/audit-logs'),
        api.get('/employees'),
      ]);
      setAuditLogs(logsRes.data || []);
      setEmployees(empRes.data || []);
    } catch {
      // ignore
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (bellRef.current && !bellRef.current.contains(target)) {
        setBellOpen(false);
      }
      if (desktopMenuRef.current && !desktopMenuRef.current.contains(target)) {
        setDesktopMenuOpen(false);
      }
      if (desktopBellRef.current && !desktopBellRef.current.contains(target)) {
        setDesktopBellOpen(false);
      }
    };
    if (menuOpen || bellOpen || desktopMenuOpen || desktopBellOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [menuOpen, bellOpen, desktopMenuOpen, desktopBellOpen]);

  useEffect(() => {
    if (bellOpen || desktopBellOpen) {
      loadAuditLogs();
    }
  }, [bellOpen, desktopBellOpen, loadAuditLogs]);

  useEffect(() => {
    const onRefresh = () => {
      if (bellOpen || desktopBellOpen) loadAuditLogs();
    };
    window.addEventListener('staff-updated', onRefresh);
    window.addEventListener('focus', onRefresh);
    const socket = getSocket();
    socket.on('attendance:updated', onRefresh);
    socket.on('leave:updated', onRefresh);
    socket.on('payroll:updated', onRefresh);
    return () => {
      window.removeEventListener('staff-updated', onRefresh);
      window.removeEventListener('focus', onRefresh);
      socket.off('attendance:updated', onRefresh);
      socket.off('leave:updated', onRefresh);
      socket.off('payroll:updated', onRefresh);
    };
  }, [bellOpen, loadAuditLogs]);

  const employeeById = useMemo(() => {
    const map = new Map<string, { id: string; fullName: string; profilePhotoUrl?: string | null }>();
    employees.forEach((emp) => map.set(emp.id, emp));
    return map;
  }, [employees]);

  const employeeByName = useMemo(() => {
    const map = new Map<string, { id: string; fullName: string; profilePhotoUrl?: string | null }>();
    employees.forEach((emp) => map.set(emp.fullName.toLowerCase(), emp));
    return map;
  }, [employees]);

  const visibleAuditLogs = useMemo(
    () =>
      auditLogs.filter((log) => {
        const ts = new Date(log.createdAt).getTime();
        return !clearedAt || ts > clearedAt;
      }),
    [auditLogs, clearedAt],
  );

  const handleClearAllLogs = () => {
    const nowTs = Date.now();
    setClearedAt(nowTs);
    localStorage.setItem('auditLogsClearedAt', String(nowTs));
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    setDesktopMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const userInitial = user?.fullName?.trim()?.[0]?.toUpperCase() || 'A';

  return (
    <div className="liquid-bg min-h-screen text-foreground flex flex-col lg:flex-row lg:items-start lg:gap-6 lg:p-5 lg:max-w-[1440px] lg:mx-auto">
      {/* Desktop Left Sidebar (Image 1 & Image 4) */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:sticky lg:top-5 lg:h-[calc(100vh-2.5rem)] flex-col justify-between rounded-3xl liquid-glass p-4 z-30">
        <div className="space-y-6">
          <Link to="/admin" className="flex items-center gap-3 px-1.5 pt-1">
            <img
              src="/Sangamam-logo.png"
              alt="Sangamam Supermarket"
              className="h-10 w-10 shrink-0 rounded-xl object-cover shadow-sm"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold leading-tight text-foreground">
                Sangamam
              </p>
              <p className="text-sm font-bold leading-tight text-foreground">
                Supermarket
              </p>
              <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                Staff Management
              </p>
            </div>
          </Link>

          <nav aria-label="Desktop sidebar navigation" className="space-y-1.5">
            {BOTTOM_NAV.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-all ${
                    active
                      ? 'bg-[#3832B8] text-white shadow-[0_8px_18px_-4px_rgba(56,50,184,0.45)]'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 hover:text-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <Link
              to="/admin/users"
              className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-all ${
                location.pathname === '/admin/users'
                  ? 'bg-[#3832B8] text-white shadow-[0_8px_18px_-4px_rgba(56,50,184,0.45)]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 hover:text-foreground'
              }`}
            >
              <UserPlus className="h-4 w-4 shrink-0" />
              <span>Add Users</span>
            </Link>
            <Link
              to="/admin/settings"
              className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-all ${
                location.pathname === '/admin/settings' || location.pathname === '/admin/profile'
                  ? 'bg-[#3832B8] text-white shadow-[0_8px_18px_-4px_rgba(56,50,184,0.45)]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 hover:text-foreground'
              }`}
            >
              <User className="h-4 w-4 shrink-0" />
              <span>My profile</span>
            </Link>
          </nav>
        </div>

        {/* Desktop Sidebar Footer: Profile + Audit Logs Bell */}
        <div className="flex items-center gap-2 pt-3 border-t border-black/5 dark:border-white/10">
          <div className="relative flex-1 min-w-0" ref={desktopMenuRef}>
            <button
              type="button"
              onClick={() => {
                setDesktopBellOpen(false);
                setDesktopMenuOpen((prev) => !prev);
              }}
              className="flex w-full items-center gap-2.5 rounded-2xl bg-white/70 dark:bg-slate-800/70 px-2.5 py-2 text-left transition hover:bg-white dark:hover:bg-slate-800 border border-white/80 dark:border-white/10"
              aria-label="Account and menu"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E0E7FF] text-xs font-bold text-[#3832B8] dark:bg-indigo-900/60 dark:text-indigo-200">
                {userInitial}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-foreground">
                  {user?.fullName || 'Admin'}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  Admin
                </p>
              </div>
            </button>

            <div
              aria-hidden={!desktopMenuOpen}
              className={`absolute bottom-full left-0 mb-2 w-56 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-white/80 dark:border-white/15 p-2 shadow-2xl z-50 origin-bottom-left transition-all duration-200 ease-out ${
                desktopMenuOpen
                  ? 'pointer-events-auto opacity-100 scale-100 translate-y-0'
                  : 'pointer-events-none opacity-0 scale-95 translate-y-2'
              }`}
            >
              <Link
                to="/admin/profile"
                onClick={() => setDesktopMenuOpen(false)}
                className="block rounded-xl border-b border-border/60 px-3 py-2 mb-1 hover:bg-slate-100/80 dark:hover:bg-white/10 transition-colors"
              >
                <p className="truncate text-sm font-semibold">{user?.fullName || 'Admin'}</p>
                <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
              </Link>

              <div className="space-y-0.5">
                {EXTRA_MENU.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.path;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setDesktopMenuOpen(false)}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#3832B8] text-white'
                          : 'text-foreground hover:bg-slate-100/80 dark:hover:bg-white/10'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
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
          </div>

          {/* Desktop Audit Logs Bell */}
          <div className="relative shrink-0" ref={desktopBellRef}>
            <button
              type="button"
              onClick={() => {
                setDesktopMenuOpen(false);
                setDesktopBellOpen((prev) => !prev);
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 dark:bg-slate-800/80 text-foreground shadow-sm border border-white/80 dark:border-white/10 transition hover:bg-white"
              aria-label="Recent audit logs"
            >
              <Bell className="h-4 w-4" />
            </button>

            <div
              aria-hidden={!desktopBellOpen}
              className={`absolute bottom-full left-0 mb-2 w-80 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-white/80 dark:border-white/15 p-3.5 shadow-2xl z-50 space-y-2.5 origin-bottom-left transition-all duration-200 ease-out ${
                desktopBellOpen
                  ? 'pointer-events-auto opacity-100 scale-100 translate-y-0'
                  : 'pointer-events-none opacity-0 scale-95 translate-y-2'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
                <p className="text-xs font-bold text-foreground">Recent Audit Logs</p>
                <div className="flex items-center gap-2 shrink-0">
                  {visibleAuditLogs.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllLogs}
                      className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition"
                    >
                      Clear all
                    </button>
                  )}
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Live
                  </span>
                </div>
              </div>

              {loadingLogs && auditLogs.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">Loading logs...</p>
              ) : visibleAuditLogs.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">No recent activity.</p>
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-2 pr-0.5">
                  {visibleAuditLogs.map((log) => {
                    const empId =
                      log.newValues?.employeeId ||
                      (log.entity === 'Employee' ? log.entityId : undefined);
                    const empFromId = empId ? employeeById.get(empId) : undefined;
                    const empFromName = log.newValues?.fullName
                      ? employeeByName.get(String(log.newValues.fullName).toLowerCase())
                      : undefined;
                    const matchedEmp = empFromId || empFromName;
                    const resolvedEmpId = matchedEmp?.id || empId;
                    const empName =
                      matchedEmp?.fullName || log.newValues?.fullName || null;
                    const meta = getAuditMeta(log.entity, log.action, resolvedEmpId);
                    const CategoryIcon = meta.Icon;

                    return (
                      <button
                        key={log.id}
                        type="button"
                        onClick={() => {
                          setDesktopBellOpen(false);
                          navigate(meta.path);
                        }}
                        className="flex w-full items-start gap-2.5 rounded-xl bg-slate-50/95 dark:bg-slate-800/90 border border-slate-200/60 dark:border-white/10 p-2.5 text-left text-xs hover:bg-slate-100/90 dark:hover:bg-slate-800 transition"
                      >
                        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${meta.iconCls}`}>
                          <CategoryIcon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          {empName && (
                            <div className="flex items-center gap-1.5">
                              <StaffAvatar
                                name={empName}
                                photoUrl={matchedEmp?.profilePhotoUrl}
                                sizeClass="h-5 w-5 text-[10px]"
                                fallbackClass="bg-[#3832B8]/10 text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200"
                              />
                              <p className="font-bold text-foreground break-words leading-snug">
                                {empName}
                              </p>
                            </div>
                          )}
                          <p className="font-semibold text-foreground/90 break-words leading-snug">
                            {formatAuditLabel(log.action)} · {formatAuditLabel(log.entity)}
                          </p>
                          <p className="text-[11px] text-muted-foreground break-words leading-snug">
                            By {log.admin?.fullName || 'System'} · {new Date(log.createdAt).toLocaleString('en-IN')}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Top Glassmorphic Header (Mobile/Tablet Only) */}
      <header className="sticky top-0 z-30 bg-gradient-to-b from-[#f6f4fb] via-[#f6f4fb]/90 to-transparent dark:from-[#0b1120] dark:via-[#0b1120]/90 px-3 pt-3 pb-1 sm:px-6 safe-pt lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 rounded-2xl liquid-glass !bg-white/95 dark:!bg-slate-900/95 px-3.5 py-2.5">
          <Link to="/admin" className="flex min-w-0 items-center gap-3">
            <img
              src="/Sangamam-logo.png"
              alt="Sangamam Supermarket"
              className="h-10 w-10 shrink-0 rounded-xl object-cover shadow-sm"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight text-foreground">
                Sangamam Supermarket
              </p>
              <p className="truncate text-xs text-muted-foreground leading-tight mt-0.5">
                Staff Management
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {/* Bell Icon — Recent Audit Logs */}
            <div className="relative" ref={bellRef}>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setBellOpen((prev) => !prev);
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/85 dark:bg-slate-800/85 text-foreground shadow-sm border border-white/80 dark:border-white/10 transition-transform active:scale-95"
                aria-label="Recent audit logs"
              >
                <Bell className="h-4 w-4" />
              </button>

              <div
                aria-hidden={!bellOpen}
                className={`fixed left-3 right-3 top-[4.75rem] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-white/80 dark:border-white/15 p-3.5 shadow-2xl z-50 space-y-2.5 origin-top-right transition-all duration-200 ease-out ${
                  bellOpen
                    ? 'pointer-events-auto opacity-100 scale-100 translate-y-0'
                    : 'pointer-events-none opacity-0 scale-95 -translate-y-2'
                }`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
                  <p className="text-xs font-bold text-foreground">Recent Audit Logs</p>
                  <div className="flex items-center gap-2 shrink-0">
                    {visibleAuditLogs.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearAllLogs}
                        className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition"
                      >
                        Clear all
                      </button>
                    )}
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      Live
                    </span>
                  </div>
                </div>

                {loadingLogs && auditLogs.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    Loading logs...
                  </p>
                ) : visibleAuditLogs.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    No recent activity.
                  </p>
                ) : (
                  <div className="max-h-[min(65dvh,22rem)] overflow-y-auto space-y-2 pr-0.5">
                    {visibleAuditLogs.map((log) => {
                      const empId =
                        log.newValues?.employeeId ||
                        (log.entity === 'Employee' ? log.entityId : undefined);
                      const empFromId = empId ? employeeById.get(empId) : undefined;
                      const empFromName = log.newValues?.fullName
                        ? employeeByName.get(String(log.newValues.fullName).toLowerCase())
                        : undefined;
                      const matchedEmp = empFromId || empFromName;
                      const resolvedEmpId = matchedEmp?.id || empId;
                      const empName =
                        matchedEmp?.fullName || log.newValues?.fullName || null;
                      const meta = getAuditMeta(log.entity, log.action, resolvedEmpId);
                      const CategoryIcon = meta.Icon;

                      return (
                        <button
                          key={log.id}
                          type="button"
                          onClick={() => {
                            setBellOpen(false);
                            navigate(meta.path);
                          }}
                          className="flex w-full items-start gap-2.5 rounded-xl bg-slate-50/95 dark:bg-slate-800/90 border border-slate-200/60 dark:border-white/10 p-2.5 text-left text-xs hover:bg-slate-100/90 dark:hover:bg-slate-800 transition"
                        >
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${meta.iconCls}`}
                          >
                            <CategoryIcon className="h-4 w-4" />
                          </div>

                          <div className="min-w-0 flex-1 space-y-0.5">
                            {empName && (
                              <div className="flex items-center gap-1.5">
                                <StaffAvatar
                                  name={empName}
                                  photoUrl={matchedEmp?.profilePhotoUrl}
                                  sizeClass="h-5 w-5 text-[10px]"
                                  fallbackClass="bg-[#3832B8]/10 text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200"
                                />
                                <p className="font-bold text-foreground break-words leading-snug">
                                  {empName}
                                </p>
                              </div>
                            )}
                            <p className="font-semibold text-foreground/90 break-words leading-snug">
                              {formatAuditLabel(log.action)} · {formatAuditLabel(log.entity)}
                            </p>
                            <p className="text-[11px] text-muted-foreground break-words leading-snug">
                              By {log.admin?.fullName || 'System'} ·{' '}
                              {new Date(log.createdAt).toLocaleString('en-IN')}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="relative" ref={menuRef}>
              <button
                onClick={() => {
                  setBellOpen(false);
                  setMenuOpen((prev) => !prev);
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/85 dark:bg-slate-800/85 text-sm font-bold text-foreground shadow-sm border border-white/80 dark:border-white/10 transition-transform active:scale-95"
                aria-label="Account and menu"
              >
                {userInitial}
              </button>

              <div
                aria-hidden={!menuOpen}
                className={`absolute right-0 mt-2 w-56 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-white/80 dark:border-white/15 p-2 shadow-2xl z-50 origin-top-right transition-all duration-200 ease-out ${
                  menuOpen
                    ? 'pointer-events-auto opacity-100 scale-100 translate-y-0'
                    : 'pointer-events-none opacity-0 scale-95 -translate-y-2'
                }`}
              >
                <Link
                  to="/admin/profile"
                  onClick={() => setMenuOpen(false)}
                  className="block rounded-xl border-b border-border/60 px-3 py-2 mb-1 hover:bg-slate-100/80 dark:hover:bg-white/10 transition-colors"
                >
                  <p className="truncate text-sm font-semibold">{user?.fullName || 'Admin'}</p>
                  <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                </Link>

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
                            : 'text-foreground hover:bg-slate-100/80 dark:hover:bg-white/10'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}

                  {/* Dark Mode temporarily hidden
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
                  */}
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
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className="mx-auto w-full max-w-5xl flex-1 px-3 pt-4 sm:px-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:max-w-none lg:min-w-0 lg:px-0 lg:pt-1 lg:pb-6"
      >
        {children}
      </main>

      {/* Floating Bottom Pill Navigation Bar (Mobile/Tablet Only — Image 3) */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-3 left-1/2 z-40 w-[calc(100%-1rem)] max-w-lg -translate-x-1/2 safe-pb lg:hidden"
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
