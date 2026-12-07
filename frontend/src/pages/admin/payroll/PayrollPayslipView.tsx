import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  Download,
  FileSpreadsheet,
  FileText,
  Trash2,
} from 'lucide-react';
import { Button, Card } from '../../../components/ui/Primitives';
import { GlassDatePicker } from '../../../components/ui/GlassDatePicker';
import {
  AdvanceRecord,
  CalendarDay,
  EmployeeItem,
  MONTH_NAMES,
  PaymentTransactionRecord,
  PayrollRecord,
} from './types';

const formatCompactINR = (val: number | string) => {
  const num = Number(val || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
};

interface PayrollPayslipViewProps {
  month: number;
  year: number;
  employees: EmployeeItem[];
  selectedEmployee: EmployeeItem | undefined;
  onSelectEmployee: (employeeId: string) => void;
  payroll: PayrollRecord | undefined;
  advances: AdvanceRecord[];
  transactions: PaymentTransactionRecord[];
  calendar: CalendarDay[];
  loading: boolean;
  downloadingPdf: boolean;
  exportScope: 'selected' | 'all';
  onChangeExportScope: (scope: 'selected' | 'all') => void;
  onBack: () => void;
  onDownloadPayslip: () => void;
  onOpenAddAdvance: () => void;
  onOpenMarkPaid: () => void;
  onDeleteAdvance: (id: string) => void;
  onSelectDay: (day: CalendarDay) => void;
  onExport: (format: 'pdf' | 'excel' | 'csv') => void;
}

const formatShortDate = (dateInput: string) => {
  const d = new Date(dateInput);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const formatModeLabel = (mode: string) => {
  if (mode === 'BANK_TRANSFER') return 'Bank';
  if (mode === 'UPI') return 'UPI';
  return 'Cash';
};

export const PayrollPayslipView: React.FC<PayrollPayslipViewProps> = ({
  month,
  year,
  employees,
  selectedEmployee,
  onSelectEmployee,
  payroll,
  advances,
  transactions,
  calendar,
  loading,
  downloadingPdf,
  exportScope,
  onChangeExportScope,
  onBack,
  onDownloadPayslip,
  onOpenAddAdvance,
  onOpenMarkPaid,
  onDeleteAdvance,
  onSelectDay,
  onExport,
}) => {
  const daysInMonth = new Date(year, month, 0).getDate();
  const defaultStart = `${year}-${String(month).padStart(2, '0')}-01`;
  const defaultEnd = `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;

  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [pickingField, setPickingField] = useState<'start' | 'end' | null>(null);

  useEffect(() => {
    setStartDate(defaultStart);
    setEndDate(defaultEnd);
  }, [defaultStart, defaultEnd]);

  const formatPillDate = (dateStr: string) => {
    const d = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const selectedDaysCount = Math.max(
    1,
    Math.round(
      (new Date(`${endDate}T00:00:00`).getTime() -
        new Date(`${startDate}T00:00:00`).getTime()) /
        86400000,
    ) + 1,
  );

  const rangeCalendar = calendar.filter(
    (d) => d.date >= startDate && d.date <= endDate,
  );
  const rangeAdvances = advances.filter((a) => {
    const dStr = a.paymentDate ? new Date(a.paymentDate).toISOString().slice(0, 10) : '';
    return !dStr || (dStr >= startDate && dStr <= endDate);
  });
  const rangeTransactions = transactions.filter((t) => {
    const dStr = t.paymentDate ? new Date(t.paymentDate).toISOString().slice(0, 10) : '';
    return !dStr || (dStr >= startDate && dStr <= endDate);
  });

  const baseSalary = Number(payroll?.baseSalary ?? selectedEmployee?.salaryStructure?.baseSalary ?? 0);
  const netSalary = Number(payroll?.netSalary ?? baseSalary);
  const totalAdvances = rangeAdvances.reduce((s, a) => s + Number(a.amount || 0), 0);
  const totalPaid = Number(payroll?.totalPaid ?? 0);
  const pendingAmount = Math.max(0, netSalary - totalAdvances - totalPaid);

  // Synced Attendance & Leave counts from calendar (filtered by selected dates)
  const presentCount = rangeCalendar.filter(
    (d) => d.status === 'PRESENT' || d.status === 'WFH',
  ).length;
  const halfDayCount = rangeCalendar.filter((d) => d.status === 'HALF_DAY').length;
  const lateCount = rangeCalendar.filter((d) => d.isLate).length;
  const leaveCount = rangeCalendar.filter((d) => d.status === 'LEAVE').length;
  const absentCount = rangeCalendar.filter((d) => d.status === 'ABSENT').length;
  const workingDaysDisplay = presentCount + halfDayCount * 0.5 + leaveCount;

  const advanceDateSet = new Set<string>();
  advances.forEach((a) => {
    if (a.paymentDate) {
      advanceDateSet.add(new Date(a.paymentDate).toISOString().slice(0, 10));
    }
  });

  const salaryPayments = rangeTransactions.filter(
    (t) => t.type === 'SALARY' || t.type === 'BONUS',
  );

  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();

  const paymentStatusBadge =
    pendingAmount === 0 && netSalary > 0
      ? { label: 'Paid', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' }
      : totalPaid > 0
        ? { label: 'Partially paid', cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' }
        : { label: 'Not paid yet', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to payroll list"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md text-foreground shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:bg-white transition"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="text-xl font-bold tracking-tight">Payslip</h2>
        </div>

        <button
          type="button"
          onClick={onDownloadPayslip}
          disabled={downloadingPdf || !selectedEmployee}
          className="inline-flex items-center gap-1.5 rounded-full bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-[#3832B8] dark:text-indigo-300 shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:bg-white disabled:opacity-50 transition"
        >
          <Download className="h-3.5 w-3.5" />
          {downloadingPdf ? 'Downloading...' : 'Download'}
        </button>
      </div>

      {/* Staff Member Switcher */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted-foreground">
          Staff member
        </label>
        <select
          value={selectedEmployee?.id || ''}
          onChange={(e) => onSelectEmployee(e.target.value)}
          className="w-full rounded-full bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md px-4 py-3 text-sm font-semibold text-foreground shadow-[0_2px_10px_rgba(15,23,42,0.05)] focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
        >
          {employees.map((emp) => (
            <option key={emp.id} value={emp.id}>
              {emp.fullName} · {emp.designation}
            </option>
          ))}
        </select>
      </div>

      {/* Dates Row */}
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-muted-foreground">Dates</span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPickingField('start')}
            className="flex-1 min-w-[115px] rounded-full bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md px-4 py-2.5 text-left text-xs font-semibold text-foreground shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:bg-white transition"
          >
            {formatPillDate(startDate)}
          </button>
          <button
            type="button"
            onClick={() => setPickingField('end')}
            className="flex-1 min-w-[115px] rounded-full bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md px-4 py-2.5 text-left text-xs font-semibold text-foreground shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:bg-white transition"
          >
            {formatPillDate(endDate)}
          </button>
          <span className="rounded-full bg-[#3832B8]/10 px-3.5 py-2.5 text-xs font-bold text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200">
            {selectedDaysCount} {selectedDaysCount === 1 ? 'day' : 'days'}
          </span>
        </div>
      </div>

      {/* Top Salary Summary Strip */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/60 dark:border-white/10 bg-[#3832B8]/[0.07] dark:bg-indigo-950/30 p-3.5">
        <div>
          <p className="text-[11px] text-muted-foreground">Total salary</p>
          <p className="mt-0.5 text-sm sm:text-base font-bold text-foreground">
            {formatCompactINR(netSalary)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Advance given</p>
          <p className="mt-0.5 text-sm sm:text-base font-bold text-foreground">
            {formatCompactINR(totalAdvances)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Pending</p>
          <p className="mt-0.5 text-sm sm:text-base font-bold text-foreground">
            {formatCompactINR(pendingAmount)}
          </p>
        </div>
      </div>

      {/* Attendance Summary (Synced with Attendance & Leave) */}
      <Card className="p-4 space-y-3 rounded-2xl">
        <p className="text-xs font-bold text-foreground">Attendance</p>
        <div className="grid grid-cols-4 gap-2 text-center">
          <div>
            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
              {presentCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Present</p>
          </div>
          <div>
            <p className="text-lg font-bold text-amber-600 dark:text-amber-400">
              {lateCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Late</p>
          </div>
          <div>
            <p className="text-lg font-bold text-[#3832B8] dark:text-indigo-300">
              {leaveCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Leave</p>
          </div>
          <div>
            <p className="text-lg font-bold text-rose-600 dark:text-rose-400">
              {absentCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Absent</p>
          </div>
        </div>
      </Card>

      {/* Earned Salary Breakdown */}
      <Card className="p-4 space-y-2.5 rounded-2xl border-white/70 bg-white/90 dark:bg-card/90 shadow-[0_2px_12px_rgba(15,23,42,0.05)] text-xs">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">
            Earned salary ({workingDaysDisplay} days)
          </span>
          <span className="font-semibold text-foreground">{formatCompactINR(netSalary)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Advances taken</span>
          <span className="font-semibold text-foreground">
            {totalAdvances > 0 ? `- ${formatCompactINR(totalAdvances)}` : formatCompactINR(0)}
          </span>
        </div>
        {totalPaid > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Already paid</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              - {formatCompactINR(totalPaid)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-border/40 pt-2.5 text-sm">
          <span className="font-medium text-foreground">Pending to pay</span>
          <span className="font-bold text-foreground">{formatCompactINR(pendingAmount)}</span>
        </div>
      </Card>

      {/* History Card */}
      <Card className="p-4 space-y-2.5 rounded-2xl border-white/70 bg-white/90 dark:bg-card/90 shadow-[0_2px_12px_rgba(15,23,42,0.05)]">
        <p className="text-xs font-bold text-foreground">History</p>

        {rangeAdvances.length === 0 && salaryPayments.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No advances or salary payments recorded for the selected dates.
          </p>
        ) : (
          <div className="space-y-2">
            {rangeAdvances.map((adv) => (
              <div
                key={adv.id}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="text-muted-foreground">
                    {formatShortDate(adv.paymentDate)} · Advance · {formatModeLabel(adv.paymentMode)}
                  </span>
                  {adv.description && (
                    <span className="ml-1.5 text-[11px] text-muted-foreground/80">
                      ({adv.description})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-semibold text-foreground">
                    {formatCompactINR(adv.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteAdvance(adv.id)}
                    title="Delete advance"
                    className="rounded-lg p-1 text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}

            {salaryPayments.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-muted-foreground">
                  {formatShortDate(tx.paymentDate)} · Salary · {formatModeLabel(tx.paymentMode)}
                </span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatCompactINR(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-border/40 pt-2.5 text-xs">
          <span className="text-muted-foreground">Salary payment</span>
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${paymentStatusBadge.cls}`}>
            {paymentStatusBadge.label}
          </span>
        </div>
      </Card>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenAddAdvance}
          className="rounded-full bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 py-3 text-xs sm:text-sm font-semibold text-[#3832B8] dark:text-indigo-300 shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:bg-white transition"
        >
          Add advance
        </button>
        <button
          type="button"
          onClick={onOpenMarkPaid}
          disabled={pendingAmount <= 0}
          className="rounded-full bg-[#3832B8] py-3 text-xs sm:text-sm font-semibold text-white shadow-md hover:bg-[#2f299e] disabled:opacity-50 transition"
        >
          {pendingAmount <= 0 ? 'Salary paid' : 'Mark as paid'}
        </button>
      </div>

      {/* Embedded Attendance & Payment Sheet (matches Attendance Calendar UI) */}
      <Card className="p-4 space-y-3 rounded-2xl border-white/70 bg-white/90 dark:bg-card/90 shadow-[0_2px_12px_rgba(15,23,42,0.05)]">
        <div>
          <h3 className="text-sm font-bold text-foreground">
            {selectedEmployee?.fullName || 'Employee'}&apos;s Attendance &amp; Payment Sheet
          </h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Click any calendar date to view details, update attendance, or record Salary Advance.
          </p>
        </div>

        {/* Calendar Grid */}
        {loading ? (
          <div className="py-10 text-center text-xs text-muted-foreground">
            Loading attendance sheet...
          </div>
        ) : (
          <div>
            <div className="mb-2 grid grid-cols-7 text-center">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                <div key={idx} className="text-[11px] font-semibold text-muted-foreground">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center">
              {Array.from({ length: firstWeekday }).map((_, i) => (
                <div key={`pad-${i}`} />
              ))}
              {calendar.map((day) => {
                const dayNum = Number(day.date.split('-')[2]);
                const hasAdv = advanceDateSet.has(day.date);
                const isToday = day.date === new Date().toISOString().slice(0, 10);

                const colorMap: Record<string, string> = {
                  PRESENT: 'bg-[#D6F0E0] text-emerald-950 font-semibold',
                  WFH: 'bg-[#D6F0E0] text-emerald-950 font-semibold',
                  ABSENT: 'bg-[#FADADD] text-rose-950 font-semibold',
                  HALF_DAY: 'bg-[#FBE7B5] text-amber-950 font-semibold',
                  LEAVE: 'bg-[#FBE7B5] text-amber-950 font-semibold',
                  PERMISSION: 'bg-[#E9D5FF] text-purple-950 font-semibold ring-1 ring-purple-300/70',
                  WEEKLY_OFF: 'bg-slate-200/75 text-slate-600 dark:bg-slate-800/70 dark:text-slate-300',
                  HOLIDAY: 'bg-slate-200/75 text-slate-600 dark:bg-slate-800/70 dark:text-slate-300',
                  UNMARKED: 'text-foreground hover:bg-black/5 dark:hover:bg-white/10',
                };
                const cls = day.isLate
                  ? 'bg-[#FBE7B5] text-amber-950 font-semibold'
                  : colorMap[day.status] || colorMap.UNMARKED;

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => onSelectDay(day)}
                    className={`relative mx-auto flex h-10 w-10 flex-col items-center justify-center rounded-xl text-xs font-medium transition-transform hover:scale-105 ${cls} ${
                      isToday ? 'ring-2 ring-[#4338CA]' : ''
                    }`}
                  >
                    <span>{dayNum}</span>
                    {hasAdv ? (
                      <span className="text-[8px] font-bold leading-none text-[#3832B8]">
                        ADV
                      </span>
                    ) : day.hasPendingLeave ? (
                      <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                    ) : day.isLate ? (
                      <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-amber-600" />
                    ) : day.status === 'PERMISSION' ? (
                      (() => {
                        const pm = day.remarks?.match(
                          /Permission:\s*\d{2}:\d{2}\s*[–-]\s*\d{2}:\d{2}\s*\(([^)]+)\)/,
                        );
                        const label = pm
                          ? pm[1].replace(/\s+/g, '')
                          : day.workingHours
                            ? `${day.workingHours}h`
                            : '';
                        return label ? (
                          <span className="text-[8px] leading-none opacity-80">{label}</span>
                        ) : null;
                      })()
                    ) : day.workingHours ? (
                      <span className="text-[9px] leading-none opacity-75">
                        {day.workingHours}h
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-3 border-t border-black/5 dark:border-white/10 pt-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#D6F0E0] border border-emerald-400/40" /> Present
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FBE7B5] border border-amber-400/40" /> Leave Approved
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FADADD] border border-rose-400/40" /> Absent
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" /> Pending Leave
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E9D5FF] border border-purple-500/50" /> Permission
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#3832B8]" /> Advance Paid
              </span>
            </div>
          </div>
        )}
      </Card>

      {/* Export Attendance Summary */}
      <Card className="p-4 space-y-3 rounded-2xl">
        <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
          EXPORT ATTENDANCE SUMMARY
        </p>
        <div className="inline-flex rounded-xl bg-muted p-1">
          <button
            type="button"
            onClick={() => onChangeExportScope('selected')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              exportScope === 'selected' ? 'bg-card shadow-sm' : 'text-muted-foreground'
            }`}
          >
            {selectedEmployee?.fullName || 'Selected'}
          </button>
          <button
            type="button"
            onClick={() => onChangeExportScope('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              exportScope === 'all' ? 'bg-card shadow-sm' : 'text-muted-foreground'
            }`}
          >
            All Employees
          </button>
        </div>
        <div className="grid grid-cols-3 adaptive-grid-3 gap-2">
          <Button size="sm" onClick={() => onExport('pdf')} className="rounded-xl">
            <FileText className="h-3.5 w-3.5" /> PDF
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onExport('excel')}
            className="rounded-xl"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#299B55]" /> Excel
          </Button>
          <Button
            size="sm"
            variant="accent"
            onClick={() => onExport('csv')}
            className="rounded-xl"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </Button>
        </div>
      </Card>

      <GlassDatePicker
        open={!!pickingField}
        value={pickingField === 'end' ? endDate : startDate}
        onChange={(picked) => {
          if (pickingField === 'start') {
            setStartDate(picked);
            if (picked > endDate) setEndDate(picked);
          } else if (pickingField === 'end') {
            setEndDate(picked);
            if (picked < startDate) setStartDate(picked);
          }
        }}
        onClose={() => setPickingField(null)}
      />
    </div>
  );
};
