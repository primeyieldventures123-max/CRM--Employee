import React, { useEffect, useState } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  CalendarClock,
  Wallet,
  Banknote,
  Clock,
} from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Card, Badge } from '../../components/ui/Primitives';

export const AdminOverviewPage: React.FC = () => {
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
    { label: 'Total Employees', value: s.totalEmployees ?? 0, icon: Users, color: 'text-blue-600' },
    { label: 'Present Today', value: s.presentToday ?? 0, icon: UserCheck, color: 'text-emerald-600' },
    { label: 'Absent Today', value: s.absentToday ?? 0, icon: UserX, color: 'text-rose-600' },
    { label: 'On Leave Today', value: s.onLeaveToday ?? 0, icon: CalendarClock, color: 'text-sky-600' },
    { label: 'Pending Leaves', value: s.pendingLeaveRequests ?? 0, icon: Clock, color: 'text-amber-600' },
    { label: 'Monthly Payroll', value: formatINR(s.totalMonthlyPayroll), icon: Wallet, color: 'text-indigo-600' },
    { label: 'Advances Paid', value: formatINR(s.totalAdvancesPaid), icon: Banknote, color: 'text-orange-600' },
    { label: 'Pending Salary', value: formatINR(s.pendingSalaryPayments), icon: Wallet, color: 'text-rose-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold">Store Overview</h2>
          <p className="text-sm text-muted-foreground">
            Real-time supermarket workforce, attendance & payroll metrics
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
          <h3 className="mb-3 font-semibold">Recent Leave Requests</h3>
          <div className="space-y-2.5">
            {(data?.recentLeaves || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No leave requests yet.</p>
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
