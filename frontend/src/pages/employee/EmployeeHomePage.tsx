import React, { useEffect, useState } from 'react';
import { Clock, LogIn, LogOut, Wallet, CalendarDays } from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Button, Card, Badge } from '../../components/ui/Primitives';

export const EmployeeHomePage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [now, setNow] = useState(new Date());
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await api.get('/reports/employee/dashboard');
    setData(res.data);
  };

  useEffect(() => {
    load();
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleClockIn = async () => {
    setBusy(true);
    try {
      await api.post('/attendance/clock-in');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleClockOut = async () => {
    setBusy(true);
    try {
      await api.post('/attendance/clock-out');
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return <div className="p-6 text-sm text-muted-foreground">Loading...</div>;
  }

  const todayAtt = data.todayAttendance;
  const canClockIn = !todayAtt?.clockIn;
  const canClockOut = !!todayAtt?.clockIn && !todayAtt?.clockOut;

  return (
    <div className="space-y-6">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold">Welcome, {data.employee?.fullName}</h2>
            <p className="text-sm text-muted-foreground">
              {data.employee?.employeeCode} • {data.employee?.designation} ({data.employee?.department})
            </p>
            <p className="mt-1 text-xs font-medium text-blue-600">
              {now.toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} •{' '}
              {now.toLocaleTimeString('en-IN')}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {canClockIn && (
              <Button onClick={handleClockIn} disabled={busy}>
                <LogIn className="h-4 w-4" /> Clock In
              </Button>
            )}
            {canClockOut && (
              <Button onClick={handleClockOut} disabled={busy} variant="danger">
                <LogOut className="h-4 w-4" /> Clock Out
              </Button>
            )}
            {todayAtt?.clockOut && (
              <Badge variant="success">Shift Completed ({todayAtt.workingHours}h)</Badge>
            )}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Base Salary</p>
            <Wallet className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-xl font-bold">{formatINR(data.salarySummary?.baseSalary)}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Advances This Month</p>
            <Wallet className="h-4 w-4 text-orange-600" />
          </div>
          <p className="mt-2 text-xl font-bold">{formatINR(data.salarySummary?.totalAdvances)}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Remaining Salary</p>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-xl font-bold">{formatINR(data.salarySummary?.remainingSalary)}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Present Days (Month)</p>
            <Clock className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-xl font-bold">{data.monthlySummary?.presentDays ?? 0}</p>
        </Card>
      </div>
    </div>
  );
};
