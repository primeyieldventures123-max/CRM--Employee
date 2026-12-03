import React, { useEffect, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Badge, Button, Card } from '../../components/ui/Primitives';

type ReportType = 'company' | 'time' | 'employee';

export const AdminReportsPage: React.FC = () => {
  const now = new Date();
  const [reportType, setReportType] = useState<ReportType>('company');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [period, setPeriod] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [timeRows, setTimeRows] = useState<any[]>([]);
  const [empPayments, setEmpPayments] = useState<any[]>([]);
  const [companyReport, setCompanyReport] = useState<any>(null);

  useEffect(() => {
    api.get('/reports/time-detail', { params: { period } }).then((r) => setTimeRows(r.data));
    api.get('/reports/employee-payment', { params: { period } }).then((r) => setEmpPayments(r.data));
    api.get('/reports/company-payment', { params: { period, year } }).then((r) => setCompanyReport(r.data));
  }, [period, year]);

  const exportPayroll = async () => {
    const res = await api.get('/reports/payroll/excel', {
      params: { month, year },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `payroll-${year}-${month}.xlsx`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <Card className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium"
          >
            <option value="company">Company Payment Report</option>
            <option value="time">Employee Time Detail Report</option>
            <option value="employee">Employee Payment Report</option>
          </select>

          <div className="flex gap-1.5">
            {(['weekly', 'monthly', 'yearly'] as const).map((p) => (
              <Button
                key={p}
                size="sm"
                variant={period === p ? 'primary' : 'outline'}
                onClick={() => setPeriod(p)}
              >
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                Month {m}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-24 rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <Button onClick={exportPayroll}>
            <FileSpreadsheet className="h-4 w-4" /> Export Excel
          </Button>
        </div>
      </Card>

      {reportType === 'company' && (
        <Card className="p-5 space-y-4">
          <div>
            <h2 className="text-lg font-bold">
              Company Payment Report ({period.toUpperCase()} — {year})
            </h2>
            <p className="text-xs text-muted-foreground">
              Overall supermarket payroll, advances, daily bata & pending balances
            </p>
          </div>
          {companyReport && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">Net Payroll</p>
                <p className="text-lg font-bold">{formatINR(companyReport.totalNetPayroll)}</p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">Total Advances</p>
                <p className="text-lg font-bold text-orange-600">{formatINR(companyReport.totalAdvances)}</p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">Total Daily Bata</p>
                <p className="text-lg font-bold text-blue-600">{formatINR(companyReport.totalDailyBata)}</p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">Pending Balance</p>
                <p className="text-lg font-bold text-rose-600">{formatINR(companyReport.totalPending)}</p>
              </div>
            </div>
          )}
        </Card>
      )}

      {reportType === 'time' && (
        <Card className="p-5 space-y-4">
          <h2 className="text-lg font-bold">
            Employee Time Detail Report ({period.toUpperCase()})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Employee</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Working Hrs</th>
                  <th className="p-3">Overtime</th>
                  <th className="p-3">Late (mins)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {timeRows.slice(0, 25).map((r) => (
                  <tr key={r.id}>
                    <td className="p-3">{new Date(r.date).toLocaleDateString('en-IN')}</td>
                    <td className="p-3">
                      <p className="font-medium">{r.employee?.fullName}</p>
                      <p className="text-xs text-muted-foreground">{r.employee?.employeeCode}</p>
                    </td>
                    <td className="p-3">
                      <Badge variant={r.status === 'PRESENT' ? 'success' : 'warning'}>
                        {r.status}
                      </Badge>
                    </td>
                    <td className="p-3">{r.workingHours}h</td>
                    <td className="p-3">{r.overtimeHours}h</td>
                    <td className="p-3">{r.lateMinutes}m</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {reportType === 'employee' && (
        <Card className="p-5 space-y-4">
          <h2 className="text-lg font-bold">
            Employee Payment Report ({period.toUpperCase()})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="p-3">Period</th>
                  <th className="p-3">Employee</th>
                  <th className="p-3">Base</th>
                  <th className="p-3">Net Salary</th>
                  <th className="p-3">Advances</th>
                  <th className="p-3">Paid</th>
                  <th className="p-3">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {empPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3">{p.month}/{p.year}</td>
                    <td className="p-3">
                      <p className="font-medium">{p.employee?.fullName}</p>
                      <p className="text-xs text-muted-foreground">{p.employee?.employeeCode}</p>
                    </td>
                    <td className="p-3">{formatINR(p.baseSalary)}</td>
                    <td className="p-3 font-medium">{formatINR(p.netSalary)}</td>
                    <td className="p-3 text-orange-600">{formatINR(p.totalAdvances)}</td>
                    <td className="p-3 text-emerald-600">{formatINR(p.totalPaid)}</td>
                    <td className="p-3 font-bold">{formatINR(p.remainingAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};
