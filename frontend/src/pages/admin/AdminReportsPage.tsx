import React, { useEffect, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, FileSpreadsheet, X } from 'lucide-react';
import { api } from '../../lib/api';
import { StaffAvatar } from '../../components/ui/Primitives';
import { GlassDatePicker, GlassMonthPicker } from '../../components/ui/GlassDatePicker';
import { MONTH_NAMES } from './payroll/types';

type ReportType = 'company' | 'time' | 'employee';

const frostedCls =
  'bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md shadow-[0_2px_10px_rgba(15,23,42,0.05)]';

const formatCompactINR = (val: number | string) => {
  const num = Number(val || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
};

export const AdminReportsPage: React.FC = () => {
  const now = new Date();
  const [reportType, setReportType] = useState<ReportType>('company');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [editingYear, setEditingYear] = useState(false);
  const [yearInput, setYearInput] = useState(String(now.getFullYear()));
  const [period, setPeriod] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const [timeRows, setTimeRows] = useState<any[]>([]);
  const [empPayments, setEmpPayments] = useState<any[]>([]);
  const [companyReport, setCompanyReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get('/reports/time-detail', { params: { period, month, year } }),
      api.get('/reports/employee-payment', { params: { period, month, year } }),
      api.get('/reports/company-payment', { params: { period, month, year } }),
    ])
      .then(([tRes, eRes, cRes]) => {
        setTimeRows(tRes.data || []);
        setEmpPayments(eRes.data || []);
        setCompanyReport(cRes.data || null);
      })
      .finally(() => setLoading(false));
  }, [period, month, year]);

  const filteredTimeRows = selectedDate
    ? timeRows.filter(
        (r) => new Date(r.date).toISOString().slice(0, 10) === selectedDate,
      )
    : timeRows;

  const prevMonth = () => {
    setSelectedDate('');
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    setSelectedDate('');
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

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

  const periodSubtitle =
    period === 'yearly'
      ? `${year}`
      : period === 'weekly'
        ? 'Last 7 days'
        : `${MONTH_NAMES[month - 1]} ${year}`;

  return (
    <div className="space-y-4 pb-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
          Reports
        </h2>
        <p className="text-xs text-muted-foreground">
          Company, attendance, and staff payment summaries
        </p>
      </div>

      {/* Filter Controls */}
      <div className={`rounded-2xl ${frostedCls} p-4 space-y-3`}>
        <select
          value={reportType}
          onChange={(e) => setReportType(e.target.value as ReportType)}
          className="w-full rounded-full bg-slate-100/80 dark:bg-slate-800/70 px-4 py-2.5 text-xs sm:text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
        >
          <option value="company">Company Payment Report</option>
          <option value="time">Employee Time Detail Report</option>
          <option value="employee">Employee Payment Report</option>
        </select>

        {/* Period Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(['weekly', 'monthly', 'yearly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                period === p
                  ? 'bg-[#3832B8] text-white shadow-sm'
                  : 'bg-slate-100/80 dark:bg-slate-800/70 text-foreground hover:bg-slate-200/70'
              }`}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>

        {/* Month / Year Picker + Export */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {period === 'yearly' ? (
            <div className="flex items-center justify-between rounded-full bg-slate-100/80 dark:bg-slate-800/70 px-1.5 py-1">
              <button
                type="button"
                onClick={() => setYear((y) => y - 1)}
                aria-label="Previous year"
                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700 transition"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              {editingYear ? (
                <input
                  type="number"
                  autoFocus
                  value={yearInput}
                  onChange={(e) => setYearInput(e.target.value)}
                  onBlur={() => {
                    const parsed = Number(yearInput);
                    if (parsed >= 1900 && parsed <= 2100) setYear(parsed);
                    setEditingYear(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const parsed = Number(yearInput);
                      if (parsed >= 1900 && parsed <= 2100) setYear(parsed);
                      setEditingYear(false);
                    } else if (e.key === 'Escape') {
                      setEditingYear(false);
                    }
                  }}
                  className="w-16 rounded-full bg-white px-2 py-0.5 text-center text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setYearInput(String(year));
                    setEditingYear(true);
                  }}
                  title="Click to type year"
                  className="rounded-full px-3 py-0.5 text-xs font-bold text-foreground hover:bg-white/80 dark:hover:bg-slate-700 transition"
                >
                  {year}
                </button>
              )}
              <button
                type="button"
                onClick={() => setYear((y) => y + 1)}
                aria-label="Next year"
                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700 transition"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-full bg-slate-100/80 dark:bg-slate-800/70 px-1.5 py-1">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Previous month"
                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700 transition"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMonthPickerOpen(true)}
                className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-foreground hover:bg-white/80 dark:hover:bg-slate-700 transition"
              >
                {MONTH_NAMES[month - 1]} {year}
              </button>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Next month"
                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700 transition"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={exportPayroll}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#3832B8] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#2f299e] transition"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
          </button>
        </div>
      </div>

      {/* Company Payment Report */}
      {reportType === 'company' && (
        <div className={`rounded-2xl ${frostedCls} p-4 sm:p-5 space-y-4`}>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-foreground">
              Company Payment Report · {periodSubtitle}
            </h3>
            <p className="text-xs text-muted-foreground">
              Overall supermarket payroll, advances &amp; pending balances
            </p>
          </div>
          {loading ? (
            <p className="py-4 text-xs text-muted-foreground">Loading report...</p>
          ) : companyReport ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 p-3.5">
                <p className="text-[11px] text-muted-foreground">Net Payroll</p>
                <p className="mt-0.5 text-lg font-extrabold text-foreground">
                  {formatCompactINR(companyReport.totalNetPayroll)}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 p-3.5">
                <p className="text-[11px] text-muted-foreground">Total Advances</p>
                <p className="mt-0.5 text-lg font-extrabold text-amber-600 dark:text-amber-400">
                  {formatCompactINR(companyReport.totalAdvances)}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 p-3.5">
                <p className="text-[11px] text-muted-foreground">Pending Balance</p>
                <p className="mt-0.5 text-lg font-extrabold text-rose-600 dark:text-rose-400">
                  {formatCompactINR(companyReport.totalPending)}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Employee Time Detail Report */}
      {reportType === 'time' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h3 className="text-base font-bold text-foreground">
              Employee Time Detail ·{' '}
              {selectedDate
                ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : periodSubtitle}
            </h3>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDatePickerOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-full ${frostedCls} px-3 py-1.5 text-xs font-semibold text-[#3832B8] dark:text-indigo-300 hover:bg-white transition`}
              >
                <Calendar className="h-3.5 w-3.5" />
                {selectedDate
                  ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })
                  : 'Select date'}
              </button>
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate('')}
                  aria-label="Clear date filter"
                  className={`flex h-7 w-7 items-center justify-center rounded-full ${frostedCls} text-muted-foreground hover:text-rose-600 transition`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className={`rounded-2xl ${frostedCls} p-8 text-center text-xs text-muted-foreground`}>
              Loading time details...
            </div>
          ) : filteredTimeRows.length === 0 ? (
            <div className={`rounded-2xl ${frostedCls} p-8 text-center text-xs text-muted-foreground`}>
              No time detail records found for{' '}
              {selectedDate
                ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN')
                : periodSubtitle}
              .
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filteredTimeRows.slice(0, 30).map((r) => (
                <div key={r.id} className={`rounded-2xl ${frostedCls} p-4`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <StaffAvatar
                        name={r.employee?.fullName}
                        photoUrl={r.employee?.profilePhotoUrl}
                        sizeClass="h-9 w-9 text-xs"
                        fallbackClass="bg-[#3832B8]/10 text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-bold text-sm text-foreground">
                          {r.employee?.fullName}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {r.employee?.employeeCode} ·{' '}
                          {new Date(r.date).toLocaleDateString('en-IN')}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-full bg-slate-100/90 px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground dark:bg-slate-800">
                        Late: {r.lateMinutes}m
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          r.status === 'PRESENT'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Employee Payment Report */}
      {reportType === 'employee' && (
        <div className="space-y-3">
          <h3 className="text-base font-bold text-foreground px-1">
            Employee Payment Report · {periodSubtitle}
          </h3>
          {loading ? (
            <div className={`rounded-2xl ${frostedCls} p-8 text-center text-xs text-muted-foreground`}>
              Loading employee payments...
            </div>
          ) : empPayments.length === 0 ? (
            <div className={`rounded-2xl ${frostedCls} p-8 text-center text-xs text-muted-foreground`}>
              No employee payment records found for {periodSubtitle}.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {empPayments.map((p) => (
                <div key={p.id} className={`rounded-2xl ${frostedCls} p-4 space-y-3`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <StaffAvatar
                        name={p.employee?.fullName}
                        photoUrl={p.employee?.profilePhotoUrl}
                        sizeClass="h-9 w-9 text-xs"
                        fallbackClass="bg-[#3832B8]/10 text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-bold text-sm text-foreground">
                          {p.employee?.fullName}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {p.employee?.employeeCode}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#3832B8]/10 px-2.5 py-0.5 text-[10px] font-bold text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200">
                      {p.month}/{p.year}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Base</p>
                      <p className="font-semibold text-foreground">
                        {formatCompactINR(p.baseSalary)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Net Salary</p>
                      <p className="font-semibold text-foreground">
                        {formatCompactINR(p.netSalary)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Advances</p>
                      <p className="font-semibold text-amber-600 dark:text-amber-400">
                        {formatCompactINR(p.totalAdvances)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Paid</p>
                      <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatCompactINR(p.totalPaid)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-black/5 dark:border-white/10 pt-2.5 text-xs">
                    <span className="text-[10px] uppercase text-muted-foreground">Remaining</span>
                    <span className="text-sm font-extrabold text-foreground">
                      {formatCompactINR(p.remainingAmount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <GlassMonthPicker
        open={monthPickerOpen}
        month={month}
        year={year}
        onChange={(m, y) => {
          setSelectedDate('');
          setMonth(m);
          setYear(y);
        }}
        onClose={() => setMonthPickerOpen(false)}
      />

      <GlassDatePicker
        open={datePickerOpen}
        value={
          selectedDate || `${year}-${String(month).padStart(2, '0')}-01`
        }
        onChange={(picked) => {
          setSelectedDate(picked);
          const pickedY = Number(picked.slice(0, 4));
          const pickedM = Number(picked.slice(5, 7));
          if (pickedY && pickedM && (pickedY !== year || pickedM !== month)) {
            setYear(pickedY);
            setMonth(pickedM);
          }
        }}
        onClose={() => setDatePickerOpen(false)}
      />
    </div>
  );
};
