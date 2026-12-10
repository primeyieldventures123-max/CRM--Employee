import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarPlus,
  ChevronDown,
  CreditCard,
  Search,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { api } from '../../lib/api';

const formatShortINR = (amount?: number | string | null) => {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
};

const formatShortDate = (dateInput?: string | Date | null) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
  }).format(d);
};

const getDaysUntilSalaryDay = () => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (today.getDate() === 1) return 0;
  const nextMonthFirst = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return Math.max(1, Math.ceil((nextMonthFirst.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
};

export const AdminOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [departments, setDepartments] = useState<any[]>([]);
  const [departmentId, setDepartmentId] = useState('');
  const [staffSearch, setStaffSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [dashRes, deptRes] = await Promise.all([
        api.get('/reports/admin/dashboard', {
          params: departmentId ? { departmentId } : {},
        }),
        api.get('/settings/departments'),
      ]);
      setData(dashRes.data);
      setDepartments(deptRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [departmentId]);

  if (loading && !data) {
    return (
      <div className="space-y-4 py-4">
        <div className="h-8 w-44 rounded-xl liquid-glass animate-pulse" />
        <div className="h-12 w-full rounded-2xl liquid-glass animate-pulse" />
        <div className="h-44 w-full rounded-3xl bg-[#3832B8]/30 animate-pulse" />
      </div>
    );
  }

  const s = data?.stats || {};
  const totalEmployees = s.totalEmployees ?? 0;
  const markedToday =
    s.markedToday ??
    Math.min(
      totalEmployees,
      (s.presentToday ?? 0) + (s.absentToday ?? 0) + (s.halfDaysToday ?? 0) + (s.onLeaveToday ?? 0),
    );
  const leftToMark = Math.max(0, totalEmployees - markedToday);
  const markedPercent = totalEmployees > 0 ? Math.min(100, Math.round((markedToday / totalEmployees) * 100)) : 0;

  const pendingLeavesCount = s.pendingLeavesCount ?? 0;
  const nextPendingLeave = data?.nextPendingLeave;
  const daysToSalaryDay = getDaysUntilSalaryDay();

  const todayFormatted = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const monthYearLabel = new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const statusCards = [
    {
      label: 'Present',
      value: s.presentToday ?? 0,
      color: 'text-[#15803D] dark:text-emerald-400',
      barColor: 'bg-[#15803D] dark:bg-emerald-400',
    },
    {
      label: 'Late',
      value: s.lateArrivalsToday ?? 0,
      color: 'text-[#A16207] dark:text-amber-400',
      barColor: 'bg-[#A16207] dark:bg-amber-400',
    },
    {
      label: 'On leave',
      value: s.onLeaveToday ?? 0,
      color: 'text-[#4338CA] dark:text-indigo-400',
      barColor: 'bg-[#4338CA] dark:bg-indigo-400',
    },
    {
      label: 'Absent',
      value: s.absentToday ?? 0,
      color: 'text-[#B91C1C] dark:text-rose-400',
      barColor: 'bg-[#B91C1C] dark:bg-rose-400',
    },
  ];

  const quickActions = [
    {
      label: 'Add advance',
      subtitle: 'Record money given',
      icon: Wallet,
      path: '/admin/payroll',
    },
    {
      label: 'New leave',
      subtitle: 'Add a staff request',
      icon: CalendarPlus,
      path: '/admin/leaves',
    },
    {
      label: 'Add staff',
      subtitle: 'Create a new profile',
      icon: UserPlus,
      path: '/admin/employees',
    },
    {
      label: 'Payslips',
      subtitle: 'View or download',
      icon: CreditCard,
      path: '/admin/payroll',
    },
  ];

  const handleDesktopSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = staffSearch.trim();
    navigate(q ? `/admin/employees?search=${encodeURIComponent(q)}` : '/admin/employees');
  };

  return (
    <div className="space-y-4">
      {/* Title & Live Date (+ Desktop Search & Branch Filter) */}
      <div className="px-0.5 lg:flex lg:items-center lg:justify-between lg:gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Store Overview</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">{todayFormatted}</p>
        </div>

        {/* Desktop Top-Right Controls */}
        <div className="hidden lg:flex lg:items-center lg:gap-3">
          <form onSubmit={handleDesktopSearchSubmit} className="relative w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={staffSearch}
              onChange={(e) => setStaffSearch(e.target.value)}
              placeholder="Search staff by name or ID"
              className="liquid-glass w-full rounded-full py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
            />
          </form>

          <div className="relative">
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              aria-label="Filter by branch or department"
              className="appearance-none rounded-full liquid-glass px-4 py-2.5 pr-9 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
            >
              <option value="">All Branches</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>
        </div>
      </div>

      {/* Branch / Department Selector (Mobile Only) */}
      <div className="relative lg:hidden">
        <select
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          aria-label="Filter by branch or department"
          className="w-full appearance-none rounded-2xl liquid-glass px-4 py-3 pr-10 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
        >
          <option value="">All Branches</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      </div>

      {/* Top Row: Hero Attendance Card (+ Desktop 2x2 Quick Actions) */}
      <div className="lg:grid lg:grid-cols-12 lg:gap-4 lg:items-stretch">
        {/* Hero Attendance Card */}
        <div className="lg:col-span-7 flex flex-col justify-between rounded-3xl bg-gradient-to-br from-[#3D35BF] via-[#342CA9] to-[#29228D] p-5 lg:p-6 text-white shadow-[0_14px_30px_-8px_rgba(56,50,184,0.45)]">
          <div>
            <p className="text-xs font-medium text-white/80">Today&apos;s attendance</p>
            <p className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">
              {markedToday} of {totalEmployees} marked
            </p>

            <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-white transition-all duration-500"
                style={{ width: `${markedPercent}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/admin/attendance')}
            className="mt-4 lg:mt-6 w-full lg:w-auto lg:self-start rounded-full bg-white py-2.5 px-4 lg:px-6 text-sm font-semibold text-[#2E279D] shadow-sm transition-transform hover:bg-white/95 active:scale-[0.99]"
          >
            {totalEmployees === 0
              ? 'Mark attendance'
              : leftToMark > 0
                ? `Continue marking · ${leftToMark} left`
                : 'All marked · View attendance'}
          </button>
        </div>

        {/* Desktop 2x2 Quick Actions Grid */}
        <div className="hidden lg:grid lg:col-span-5 lg:grid-cols-2 lg:gap-3">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                onClick={() => navigate(action.path)}
                className="liquid-glass flex flex-col items-start justify-between rounded-2xl p-4 text-left transition-transform hover:scale-[1.01] active:scale-[0.99]"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#3832B8] dark:bg-indigo-900/50 dark:text-indigo-300">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="mt-3">
                  <p className="text-sm font-bold text-foreground leading-tight">
                    {action.label}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-tight">
                    {action.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-Column Attendance Status Strip */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3 lg:gap-4">
        {statusCards.map((item) => {
          const pct = totalEmployees > 0 ? Math.round((item.value / totalEmployees) * 100) : 0;
          return (
            <div
              key={item.label}
              className="liquid-glass rounded-2xl px-2 py-3 text-center lg:px-4 lg:py-3.5 lg:text-left"
            >
              {/* Mobile View */}
              <div className="lg:hidden">
                <p className={`text-xl sm:text-2xl font-bold leading-tight ${item.color}`}>
                  {item.value}
                </p>
                <p className="mt-1 text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
                  {item.label}
                </p>
              </div>

              {/* Desktop View */}
              <div className="hidden lg:block">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
                  <p className={`text-xs font-semibold ${item.color}`}>{pct}%</p>
                </div>
                <p className={`mt-1.5 text-2xl font-bold leading-tight ${item.color}`}>
                  {item.value}
                </p>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${item.barColor}`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Row: Needs Your Attention (+ Desktop Payroll Snapshot) */}
      <div className="lg:grid lg:grid-cols-12 lg:gap-4 lg:items-stretch">
        {/* Mobile Needs Your Attention (Mobile Only — untouched) */}
        <div className="space-y-2.5 pt-1 lg:hidden">
          <h2 className="px-0.5 text-sm font-bold text-foreground">Needs your attention</h2>

          <div className="liquid-glass rounded-3xl divide-y divide-black/5 dark:divide-white/10">
            {/* Leave Requests Pending */}
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-sm font-bold text-[#92400E] dark:bg-amber-900/50 dark:text-amber-200">
                  {pendingLeavesCount}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    Leave requests pending
                  </p>
                  <p className="truncate text-xs text-muted-foreground mt-0.5">
                    {nextPendingLeave
                      ? `Next: ${nextPendingLeave.employee?.fullName || 'Staff'}, ${formatShortDate(nextPendingLeave.startDate)}`
                      : 'All leave requests reviewed'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/admin/leaves')}
                className="shrink-0 text-xs sm:text-sm font-semibold text-[#3832B8] dark:text-indigo-300 hover:underline"
              >
                Review
              </button>
            </div>

            {/* Salary Day Approaching */}
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E0E7FF] text-xs font-bold text-[#3730A3] dark:bg-indigo-900/50 dark:text-indigo-200">
                  {daysToSalaryDay === 0 ? 'Today' : `${daysToSalaryDay}d`}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    Salary day approaching
                  </p>
                  <p className="truncate text-xs text-muted-foreground mt-0.5">
                    {formatShortINR(s.pendingSalaryPayments)} pending · {formatShortINR(s.totalAdvancesPaid)} advances
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/admin/payroll')}
                className="shrink-0 text-xs sm:text-sm font-semibold text-[#3832B8] dark:text-indigo-300 hover:underline"
              >
                Payroll
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Needs Your Attention Card (matches Payroll snapshot shape) */}
        <div className="hidden lg:flex lg:col-span-6 lg:flex-col liquid-glass rounded-3xl p-5">
          <h2 className="text-base font-bold text-foreground mb-2">
            Needs your attention
          </h2>

          <div className="divide-y divide-black/5 dark:divide-white/10">
            {/* Leave Requests Pending */}
            <div className="flex items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-sm font-bold text-[#92400E] dark:bg-amber-900/50 dark:text-amber-200">
                  {pendingLeavesCount}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    Leave requests pending
                  </p>
                  <p className="truncate text-xs text-muted-foreground mt-0.5">
                    {nextPendingLeave
                      ? `Next: ${nextPendingLeave.employee?.fullName || 'Staff'}, ${formatShortDate(nextPendingLeave.startDate)}`
                      : 'All leave requests reviewed'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/admin/leaves')}
                className="shrink-0 text-sm font-semibold text-[#3832B8] dark:text-indigo-300 hover:underline"
              >
                Review
              </button>
            </div>

            {/* Salary Day Approaching */}
            <div className="flex items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E0E7FF] text-xs font-bold text-[#3730A3] dark:bg-indigo-900/50 dark:text-indigo-200">
                  {daysToSalaryDay === 0 ? 'Today' : `${daysToSalaryDay}d`}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    Salary day approaching
                  </p>
                  <p className="truncate text-xs text-muted-foreground mt-0.5">
                    {formatShortINR(s.pendingSalaryPayments)} pending · {formatShortINR(s.totalAdvancesPaid)} advances
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/admin/payroll')}
                className="shrink-0 text-sm font-semibold text-[#3832B8] dark:text-indigo-300 hover:underline"
              >
                Open payroll
              </button>
            </div>

            {/* Attendance Not Marked */}
            {leftToMark > 0 && (
              <div className="flex items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-sm font-bold text-rose-700 dark:bg-rose-900/50 dark:text-rose-200">
                    {leftToMark}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      Attendance not marked
                    </p>
                    <p className="truncate text-xs text-muted-foreground mt-0.5">
                      {leftToMark} staff still pending for today
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/admin/attendance')}
                  className="shrink-0 text-sm font-semibold text-[#3832B8] dark:text-indigo-300 hover:underline"
                >
                  Mark now
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Desktop Payroll Snapshot Card */}
        <div className="hidden lg:flex lg:col-span-6 lg:flex-col lg:justify-between liquid-glass rounded-3xl p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-foreground">
                Payroll snapshot · {monthYearLabel}
              </h2>
              <span className="rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#92400E] dark:bg-amber-900/50 dark:text-amber-200">
                {daysToSalaryDay === 0 ? 'Salary day today' : `Salary day in ${daysToSalaryDay} days`}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Total salary</p>
                <p className="mt-1 text-xl font-bold text-foreground">
                  {formatShortINR(s.totalMonthlyPayroll)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Advances</p>
                <p className="mt-1 text-xl font-bold text-foreground">
                  {formatShortINR(s.totalAdvancesPaid)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Pending</p>
                <p className="mt-1 text-xl font-bold text-foreground">
                  {formatShortINR(s.pendingSalaryPayments)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <button
              type="button"
              onClick={() => navigate('/admin/payroll')}
              className="rounded-full bg-[#3832B8] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_18px_-4px_rgba(56,50,184,0.45)] transition hover:bg-[#2E279D] active:scale-[0.98]"
            >
              Open payroll
            </button>
          </div>
        </div>
      </div>

      {/* 4-Column Quick Actions (Mobile Only) */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3 pt-1 lg:hidden">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.label}
              type="button"
              onClick={() => navigate(action.path)}
              className="liquid-glass flex flex-col items-center justify-center gap-2 rounded-2xl px-2 py-3.5 text-center transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <Icon className="h-5 w-5 text-[#3832B8] dark:text-indigo-300" />
              <span className="text-[11px] sm:text-xs font-medium text-foreground leading-tight">
                {action.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
