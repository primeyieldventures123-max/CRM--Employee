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
} from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Card, Badge, Button } from '../../components/ui/Primitives';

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
    return <div className="p-6 text-sm text-muted-foreground">Loading dashboard...</div>;
  }

  const s = data?.stats || {};
  const cards = [
    { label: 'Total Employees', value: s.totalEmployees ?? 0, icon: Users, color: 'text-[#263B70]' },
    { label: 'Present Today', value: s.presentToday ?? 0, icon: UserCheck, color: 'text-[#299B55]' },
    { label: 'Absent Today', value: s.absentToday ?? 0, icon: UserX, color: 'text-rose-600' },
    { label: 'On Leave Today', value: s.onLeaveToday ?? 0, icon: CalendarClock, color: 'text-sky-600' },
    { label: 'Late Arrivals', value: s.lateArrivalsToday ?? 0, icon: Clock, color: 'text-purple-600' },
    { label: 'Monthly Payroll', value: formatINR(s.totalMonthlyPayroll), icon: Wallet, color: 'text-indigo-600' },
    { label: 'Advances Paid', value: formatINR(s.totalAdvancesPaid), icon: Banknote, color: 'text-orange-600' },
    { label: 'Pending Salary', value: formatINR(s.pendingSalaryPayments), icon: Wallet, color: 'text-rose-600' },
  ];

  const totalAtt = Math.max(1, (s.presentToday ?? 0) + (s.absentToday ?? 0) + (s.onLeaveToday ?? 0) + (s.halfDaysToday ?? 0));
  const bars = [
    { label: 'Present', count: s.presentToday ?? 0, color: 'bg-[#299B55]' },
    { label: 'Late', count: s.lateArrivalsToday ?? 0, color: 'bg-purple-600' },
    { label: 'Half Day', count: s.halfDaysToday ?? 0, color: 'bg-orange-500' },
    { label: 'Absent', count: s.absentToday ?? 0, color: 'bg-rose-500' },
    { label: 'On Leave', count: s.onLeaveToday ?? 0, color: 'bg-blue-500' },
  ];

  return (
    <div className="space-y-6">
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

      {/* Quick Actions */}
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

      <div className="grid grid-cols-2 adaptive-grid-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">{c.label}</p>
                <Icon className={`h-5 w-5 shrink-0 ${c.color}`} />
              </div>
              <p className="mt-2 text-xl font-bold sm:text-2xl">{c.value}</p>
            </Card>
          );
        })}
      </div>

      {/* Attendance Breakdown Chart */}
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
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
  );
};
