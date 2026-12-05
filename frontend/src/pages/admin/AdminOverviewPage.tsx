import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarPlus,
  ChevronDown,
  CreditCard,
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

  const statusCards = [
    { label: 'Present', value: s.presentToday ?? 0, color: 'text-[#15803D] dark:text-emerald-400' },
    { label: 'Late', value: s.lateArrivalsToday ?? 0, color: 'text-[#A16207] dark:text-amber-400' },
    { label: 'On leave', value: s.onLeaveToday ?? 0, color: 'text-[#4338CA] dark:text-indigo-400' },
    { label: 'Absent', value: s.absentToday ?? 0, color: 'text-[#B91C1C] dark:text-rose-400' },
  ];

  const quickActions = [
    { label: 'Add advance', icon: Wallet, path: '/admin/payroll' },
    { label: 'New leave', icon: CalendarPlus, path: '/admin/leaves' },
    { label: 'Add staff', icon: UserPlus, path: '/admin/employees' },
    { label: 'Payslips', icon: CreditCard, path: '/admin/payroll' },
  ];

  return (
    <div className="space-y-4">
      {/* Title & Live Date */}
      <div className="px-0.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Store Overview</h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">{todayFormatted}</p>
      </div>

      {/* Branch / Department Selector */}
      <div className="relative">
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

      {/* Hero Attendance Card */}
      <div className="rounded-3xl bg-gradient-to-br from-[#3D35BF] via-[#342CA9] to-[#29228D] p-5 text-white shadow-[0_14px_30px_-8px_rgba(56,50,184,0.45)]">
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

        <button
          type="button"
          onClick={() => navigate('/admin/attendance')}
          className="mt-4 w-full rounded-full bg-white py-2.5 px-4 text-sm font-semibold text-[#2E279D] shadow-sm transition-transform hover:bg-white/95 active:scale-[0.99]"
        >
          {totalEmployees === 0
            ? 'Mark attendance'
            : leftToMark > 0
              ? `Continue marking · ${leftToMark} left`
              : 'All marked · View attendance'}
        </button>
      </div>

      {/* 4-Column Attendance Status Strip */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {statusCards.map((item) => (
          <div
            key={item.label}
            className="liquid-glass rounded-2xl px-2 py-3 text-center"
          >
            <p className={`text-xl sm:text-2xl font-bold leading-tight ${item.color}`}>
              {item.value}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
              {item.label}
            </p>
          </div>
        ))}
      </div>

      {/* Needs Your Attention */}
      <div className="space-y-2.5 pt-1">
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

      {/* 4-Column Quick Actions */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3 pt-1">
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
