import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  UserCheck,
  UserX,
  CalendarClock,
  Wallet,
  Banknote,
  Clock,
  Plus,
  Search,
  UserPlus,
  FileText,
  CalendarPlus,
} from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Card, Badge, Button } from '../../components/ui/Primitives';

export const AdminOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [departments, setDepartments] = useState<any[]>([]);
  const [departmentId, setDepartmentId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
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
    return <div className="p-6 text-sm text-muted-foreground">Loading dashboard...</div>;
  }

  const s = data?.stats || {};
  const totalEmp = Math.max(1, s.totalEmployees ?? 0);
  const presentCount = s.presentToday ?? 0;
  const lateCount = s.lateArrivalsToday ?? 0;
  const onLeaveCount = s.onLeaveToday ?? 0;
  const absentCount = s.absentToday ?? 0;
  const markedCount = Math.min(
    totalEmp,
    s.markedToday ?? presentCount + absentCount + onLeaveCount + (s.halfDaysToday ?? 0),
  );
  const unmarkedCount = Math.max(0, (s.totalEmployees ?? 0) - markedCount);
  const markedPct = Math.round((markedCount / totalEmp) * 100);

  const pct = (n: number) => Math.round((n / totalEmp) * 100);

  const cards = [
    { label: 'Total Employees', value: s.totalEmployees ?? 0, icon: Users, color: 'text-[#263B70]' },
    { label: 'Present Today', value: presentCount, icon: UserCheck, color: 'text-[#299B55]' },
    { label: 'Absent Today', value: absentCount, icon: UserX, color: 'text-rose-600' },
    { label: 'On Leave Today', value: onLeaveCount, icon: CalendarClock, color: 'text-sky-600' },
    { label: 'Late Arrivals', value: lateCount, icon: Clock, color: 'text-purple-600' },
    { label: 'Monthly Payroll', value: formatINR(s.totalMonthlyPayroll), icon: Wallet, color: 'text-indigo-600' },
    { label: 'Advances Paid', value: formatINR(s.totalAdvancesPaid), icon: Banknote, color: 'text-orange-600' },
    { label: 'Pending Salary', value: formatINR(s.pendingSalaryPayments), icon: Wallet, color: 'text-rose-600' },
  ];

  const totalAtt = Math.max(1, presentCount + absentCount + onLeaveCount + (s.halfDaysToday ?? 0));
  const bars = [
    { label: 'Present', count: presentCount, color: 'bg-[#299B55]' },
    { label: 'Late', count: lateCount, color: 'bg-purple-600' },
    { label: 'Half Day', count: s.halfDaysToday ?? 0, color: 'bg-orange-500' },
    { label: 'Absent', count: absentCount, color: 'bg-rose-500' },
    { label: 'On Leave', count: onLeaveCount, color: 'bg-blue-500' },
  ];

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const monthYearLabel = new Date().toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });

  return (
    <>
      {/* ==================== DESKTOP VIEW (lg+) ==================== */}
      <div className="hidden lg:block space-y-6">
        {/* Desktop Top Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Store Overview</h2>
            <p className="text-sm text-muted-foreground">{todayFormatted}</p>
          </div>

          <div className="flex items-center gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                navigate('/admin/employees');
              }}
              className="relative w-64"
            >
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search staff by name or ID"
                className="w-full rounded-full border border-border bg-card py-2 pl-9 pr-4 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-[#3729B7]/30"
              />
            </form>

            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium shadow-sm"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Hero Row: Attendance Progress Card + 2x2 Quick Action Cards */}
        <div className="grid grid-cols-12 gap-5">
          <div className="col-span-7 flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#3B28CC] to-[#263B70] p-6 text-white shadow-md">
            <div>
              <p className="text-sm font-medium text-white/80">Today's attendance</p>
              <p className="mt-1 text-3xl font-bold">
                {markedCount} of {s.totalEmployees ?? 0} marked
              </p>
              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-white transition-all"
                  style={{ width: `${markedPct}%` }}
                />
              </div>
            </div>

            <div className="mt-6">
              <button
                type="button"
                onClick={() => navigate('/admin/attendance')}
                className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#263B70] shadow-sm transition-transform hover:scale-[1.02]"
              >
                Continue marking · {unmarkedCount} left
              </button>
            </div>
          </div>

          <div className="col-span-5 grid grid-cols-2 gap-4">
            <Card className="p-4 flex flex-col justify-between hover:shadow-md transition-shadow">
              <button
                type="button"
                onClick={() => navigate('/admin/payroll')}
                className="text-left space-y-2"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#3B28CC]">
                  <Banknote className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Add advance</p>
                  <p className="text-xs text-muted-foreground">Record money given</p>
                </div>
              </button>
            </Card>

            <Card className="p-4 flex flex-col justify-between hover:shadow-md transition-shadow">
              <button
                type="button"
                onClick={() => navigate('/admin/leaves')}
                className="text-left space-y-2"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#3B28CC]">
                  <CalendarPlus className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold">New leave</p>
                  <p className="text-xs text-muted-foreground">Add a staff request</p>
                </div>
              </button>
            </Card>

            <Card className="p-4 flex flex-col justify-between hover:shadow-md transition-shadow">
              <button
                type="button"
                onClick={() => navigate('/admin/employees')}
                className="text-left space-y-2"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#3B28CC]">
                  <UserPlus className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Add staff</p>
                  <p className="text-xs text-muted-foreground">Create a new profile</p>
                </div>
              </button>
            </Card>

            <Card className="p-4 flex flex-col justify-between hover:shadow-md transition-shadow">
              <button
                type="button"
                onClick={() => navigate('/admin/payroll')}
                className="text-left space-y-2"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#3B28CC]">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Payslips</p>
                  <p className="text-xs text-muted-foreground">View or download</p>
                </div>
              </button>
            </Card>
          </div>
        </div>

        {/* 4 Metric Cards Row */}
        <div className="grid grid-cols-4 gap-4">
          <Card className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Present</span>
              <span className="font-semibold text-[#299B55]">{pct(presentCount)}%</span>
            </div>
            <p className="text-2xl font-bold text-[#003919] dark:text-emerald-400">{presentCount}</p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-[#299B55]" style={{ width: `${pct(presentCount)}%` }} />
            </div>
          </Card>

          <Card className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Late</span>
              <span className="font-semibold text-amber-600">{pct(lateCount)}%</span>
            </div>
            <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">{lateCount}</p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-amber-500" style={{ width: `${pct(lateCount)}%` }} />
            </div>
          </Card>

          <Card className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">On leave</span>
              <span className="font-semibold text-[#3B28CC]">{pct(onLeaveCount)}%</span>
            </div>
            <p className="text-2xl font-bold text-[#3B28CC] dark:text-indigo-400">{onLeaveCount}</p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-[#3B28CC]" style={{ width: `${pct(onLeaveCount)}%` }} />
            </div>
          </Card>

          <Card className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Absent</span>
              <span className="font-semibold text-rose-600">{pct(absentCount)}%</span>
            </div>
            <p className="text-2xl font-bold text-rose-700 dark:text-rose-400">{absentCount}</p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-rose-600" style={{ width: `${pct(absentCount)}%` }} />
            </div>
          </Card>
        </div>

        {/* Bottom Row: Needs Your Attention + Payroll Snapshot */}
        <div className="grid grid-cols-2 gap-5">
          <Card className="p-5 space-y-4">
            <h3 className="text-base font-bold">Needs your attention</h3>
            <div className="divide-y divide-border">
              <div className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800">
                    {(data?.recentLeaves || []).length}
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Leave records</p>
                    <p className="text-xs text-muted-foreground">Recent staff leave entries</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/admin/leaves')}
                  className="text-xs font-semibold text-[#3B28CC] hover:underline"
                >
                  Review
                </button>
              </div>

              <div className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-[#3B28CC]">
                    ₹
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Pending salary payments</p>
                    <p className="text-xs text-muted-foreground">
                      {formatINR(s.pendingSalaryPayments)} pending · {formatINR(s.totalAdvancesPaid)} advances
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/admin/payroll')}
                  className="text-xs font-semibold text-[#3B28CC] hover:underline"
                >
                  Open payroll
                </button>
              </div>

              <div className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-100 text-xs font-bold text-rose-700">
                    {unmarkedCount}
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Attendance not marked</p>
                    <p className="text-xs text-muted-foreground">
                      {unmarkedCount} staff members pending today
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/admin/attendance')}
                  className="text-xs font-semibold text-[#3B28CC] hover:underline"
                >
                  Mark now
                </button>
              </div>
            </div>
          </Card>

          <Card className="p-5 flex flex-col justify-between space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Payroll snapshot · {monthYearLabel}</h3>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                Active cycle
              </span>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Total salary</p>
                <p className="mt-1 text-xl font-bold">{formatINR(s.totalMonthlyPayroll)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Advances</p>
                <p className="mt-1 text-xl font-bold">{formatINR(s.totalAdvancesPaid)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Pending</p>
                <p className="mt-1 text-xl font-bold">{formatINR(s.pendingSalaryPayments)}</p>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => navigate('/admin/payroll')}
                className="rounded-full bg-[#3B28CC] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#2F1FA8]"
              >
                Open payroll
              </button>
            </div>
          </Card>
        </div>
      </div>

      {/* ==================== MOBILE VIEW (<1024px, UNCHANGED) ==================== */}
      <div className="lg:hidden space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold">Store Overview</h2>
            <p className="text-sm text-muted-foreground">
              Real-time Sangamam Supermarket workforce, attendance & payroll metrics
            </p>
          </div>
          <select
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => navigate('/admin/attendance')}>
            <Plus className="h-4 w-4" /> Mark Today's Attendance
          </Button>
          <Button size="sm" variant="accent" onClick={() => navigate('/admin/payroll')}>
            <Plus className="h-4 w-4" /> Payroll & Advances
          </Button>
          <Button size="sm" variant="outline" onClick={() => navigate('/admin/employees')}>
            <Plus className="h-4 w-4" /> Manage Employees
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <Card key={c.label} className="p-3.5 sm:p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-medium text-muted-foreground">{c.label}</p>
                  <Icon className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${c.color}`} />
                </div>
                <p className="mt-2 truncate text-xl font-bold sm:text-2xl">{c.value}</p>
              </Card>
            );
          })}
        </div>

        <Card className="p-5 space-y-3">
          <h3 className="font-semibold">Today's Attendance Breakdown</h3>
          <div className="space-y-2.5">
            {bars.map((b) => (
              <div key={b.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">{b.label}</span>
                  <span className="text-muted-foreground">{b.count}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${b.color}`}
                    style={{ width: `${Math.min(100, Math.round((b.count / totalAtt) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-6">
          <Card className="p-4">
            <h3 className="mb-3 font-semibold">Recent Attendance Activity</h3>
            <div className="space-y-2.5">
              {(data?.recentAttendance || []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No attendance records yet.</p>
              ) : (
                data.recentAttendance.map((a: any) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{a.employee?.fullName}</p>
                      <p className="text-xs text-muted-foreground">
                        {a.employee?.employeeCode} • {a.employee?.department?.name}
                      </p>
                    </div>
                    <Badge variant={a.status === 'PRESENT' ? 'success' : 'warning'}>
                      {a.status}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="mb-3 font-semibold">Recent Leave Records</h3>
            <div className="space-y-2.5">
              {(data?.recentLeaves || []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No leave records yet.</p>
              ) : (
                data.recentLeaves.map((l: any) => (
                  <div
                    key={l.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{l.employee?.fullName}</p>
                      <p className="text-xs text-muted-foreground">
                        {l.leaveType?.name} • {l.totalDays} day(s)
                      </p>
                    </div>
                    <Badge
                      variant={
                        l.status === 'APPROVED'
                          ? 'success'
                          : l.status === 'REJECTED'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {l.status}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
};
