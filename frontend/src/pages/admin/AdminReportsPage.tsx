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
            className="w-24 min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-sm"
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
              Overall supermarket payroll, advances & pending balances
            </p>
          </div>
          {companyReport && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">Net Payroll</p>
                <p className="text-lg font-bold">{formatINR(companyReport.totalNetPayroll)}</p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">Total Advances</p>
                <p className="text-lg font-bold text-orange-600">{formatINR(companyReport.totalAdvances)}</p>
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
        <div className="space-y-4">
          <h2 className="text-lg font-bold">
            Employee Time Detail Report ({period.toUpperCase()})
          </h2>
          {timeRows.length === 0 ? (
            <Card className="p-6 text-center text-sm text-muted-foreground">
              No time detail records found.
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {timeRows.slice(0, 25).map((r) => (
                <Card key={r.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">{r.employee?.fullName}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.employee?.employeeCode} • {new Date(r.date).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <Badge variant={r.status === 'PRESENT' ? 'success' : 'warning'}>
                      {r.status}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-3 adaptive-grid-3 gap-2 rounded-xl bg-muted/50 p-2.5 text-xs">
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Working Hrs</p>
                      <p className="mt-0.5 font-semibold">{r.workingHours}h</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Overtime</p>
                      <p className="mt-0.5 font-semibold">{r.overtimeHours}h</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Late</p>
                      <p className="mt-0.5 font-semibold">{r.lateMinutes}m</p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {reportType === 'employee' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold">
            Employee Payment Report ({period.toUpperCase()})
          </h2>
          {empPayments.length === 0 ? (
            <Card className="p-6 text-center text-sm text-muted-foreground">
              No employee payment records found.
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {empPayments.map((p) => (
                <Card key={p.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">{p.employee?.fullName}</p>
                      <p className="text-xs text-muted-foreground">{p.employee?.employeeCode}</p>
                    </div>
                    <Badge variant="neutral">
                      {p.month}/{p.year}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 adaptive-grid-2 gap-2 rounded-xl bg-muted/50 p-2.5 text-xs">
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Base</p>
                      <p className="mt-0.5 font-semibold">{formatINR(p.baseSalary)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Net Salary</p>
                      <p className="mt-0.5 font-semibold">{formatINR(p.netSalary)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Advances</p>
                      <p className="mt-0.5 font-semibold text-orange-600">
                        {formatINR(p.totalAdvances)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Paid</p>
                      <p className="mt-0.5 font-semibold text-emerald-600">
                        {formatINR(p.totalPaid)}
                      </p>
                    </div>
                    <div className="col-span-2 border-t border-border/60 pt-1.5 flex items-center justify-between">
                      <span className="text-[10px] uppercase text-muted-foreground">Remaining</span>
                      <span className="font-bold text-sm">{formatINR(p.remainingAmount)}</span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
