import React, { useEffect, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Save,
  X,
} from 'lucide-react';
import { api, formatINR } from '../../../lib/api';
import { Badge, Button } from '../../../components/ui/Primitives';
import {
  AdvanceRecord,
  CalendarDay,
  EmployeeItem,
  MONTH_NAMES,
  PayrollRecord,
  downloadBlob,
  formatDisplayDate,
  formatHoursMinutes,
} from './types';

/* -------------------------------------------------------------------------- */
/* 1. Attendance Calendar Modal (Image 4)                                     */
/* -------------------------------------------------------------------------- */
export const AttendanceCalendarModal: React.FC<{
  open: boolean;
  onClose: () => void;
  month: number;
  year: number;
  onChangeMonthYear: (month: number, year: number) => void;
  calendar: CalendarDay[];
  advanceDates: Set<string>;
  onSelectDate: (day: CalendarDay) => void;
}> = ({
  open,
  onClose,
  month,
  year,
  onChangeMonthYear,
  calendar,
  advanceDates,
  onSelectDate,
}) => {
  if (!open) return null;

  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const prevMonth = () =>
    month === 1 ? onChangeMonthYear(12, year - 1) : onChangeMonthYear(month - 1, year);
  const nextMonth = () =>
    month === 12 ? onChangeMonthYear(1, year + 1) : onChangeMonthYear(month + 1, year);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto safe-pt safe-pb">
      <div className="landscape-compact-modal w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-border bg-card text-card-foreground shadow-xl">
        <div className="flex items-center justify-between bg-[#263B70] px-4 py-3.5 text-white">
          <div className="flex items-center gap-2 font-semibold">
            <Calendar className="h-4 w-4" />
            <span>Attendance Calendar</span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-white/15"
            aria-label="Close calendar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <button
              onClick={prevMonth}
              className="rounded-full border border-border p-1.5 hover:bg-muted"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <select
                value={month}
                onChange={(e) => onChangeMonthYear(Number(e.target.value), year)}
                className="rounded-md bg-transparent px-1 py-0.5 font-semibold focus:outline-none"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx + 1} className="bg-card text-foreground">
                    {m}
                  </option>
                ))}
              </select>
              <span>{year}</span>
            </div>
            <button
              onClick={nextMonth}
              className="rounded-full border border-border p-1.5 hover:bg-muted"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-muted-foreground">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {calendar.map((day) => {
              const dayNum = Number(day.date.split('-')[2]);
              const hasAdv = advanceDates.has(day.date);
              let tileCls = 'bg-transparent hover:bg-muted text-foreground';
              let dotCls = '';

              if (day.status === 'PRESENT') {
                tileCls = 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200';
                dotCls = 'bg-[#299B55]';
              } else if (day.status === 'HALF_DAY') {
                tileCls = 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200';
                dotCls = 'bg-amber-500';
              } else if (day.status === 'LEAVE' || day.status === 'HOLIDAY') {
                tileCls = 'bg-sky-50 text-sky-900 dark:bg-sky-950/40 dark:text-sky-200';
                dotCls = 'bg-sky-500';
              } else if (day.status === 'ABSENT') {
                tileCls = 'bg-rose-50 text-rose-900 border border-[#263B70]/40 dark:bg-rose-950/40 dark:text-rose-200';
                dotCls = 'bg-rose-500';
              } else if (day.status === 'UNMARKED') {
                tileCls = 'hover:bg-muted text-foreground';
              }

              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectDate(day);
                  }}
                  className={`flex min-h-11 flex-col items-center justify-center rounded-xl py-1 text-xs font-semibold transition ${tileCls}`}
                >
                  <span>{dayNum}</span>
                  <div className="mt-0.5 flex items-center gap-0.5">
                    {dotCls && <span className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />}
                    {hasAdv && <span className="h-1.5 w-1.5 rounded-sm bg-indigo-600" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 border-t border-border pt-3 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#299B55]" /> Present
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Half Day
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Absent
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" /> Advance
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Add Advance / Daily Bata Modal (Image 6)                                */
/* -------------------------------------------------------------------------- */
export const AddAdvanceModal: React.FC<{
  open: boolean;
  onClose: () => void;
  employees: EmployeeItem[];
  defaultEmployeeId: string;
  onSaved: () => void;
}> = ({ open, onClose, employees, defaultEmployeeId, onSaved }) => {
  const [employeeId, setEmployeeId] = useState(defaultEmployeeId);
  const [paymentType, setPaymentType] = useState<'ADVANCE' | 'BATA'>('ADVANCE');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER'>('CASH');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setEmployeeId(defaultEmployeeId || employees[0]?.id || '');
      setAmount('');
      setDescription('');
      setError('');
    }
  }, [open, defaultEmployeeId, employees]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!employeeId || !num || num <= 0) {
      setError('Please select an employee and enter a valid amount');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (paymentType === 'ADVANCE') {
        await api.post('/payroll/advances', {
          employeeId,
          amount: num,
          paymentMode,
          paymentDate: date,
          description: description || undefined,
        });
      } else {
        await api.post('/payroll/daily-bata', {
          employeeId,
          date,
          amount: num,
          paymentMode,
          description: description || undefined,
        });
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to record payment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto safe-pt safe-pb">
      <div className="landscape-compact-modal w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-xl">
        <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
          <h3 className="text-lg font-bold">Record Salary Advance</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-muted-foreground hover:bg-muted">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <div className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Employee</label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} - Base: ₹{Number(emp.salaryStructure?.baseSalary || 0)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Payment Type</label>
            <select
              value={paymentType}
              onChange={(e) => setPaymentType(e.target.value as 'ADVANCE' | 'BATA')}
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            >
              <option value="ADVANCE">Salary Advance</option>
              <option value="BATA">Daily Bata / Allowance</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Amount (₹)</label>
            <input
              type="number"
              min="1"
              step="any"
              required
              placeholder="e.g. 100, 500, 1000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Payment Method</label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as any)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            >
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Remarks / Description</label>
            <input
              type="text"
              placeholder="e.g. Mid-month salary advance"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-2 pt-2">
            <Button type="submit" disabled={saving} className="w-full rounded-xl">
              {saving ? 'Recording...' : 'Record Payment'}
            </Button>
            <Button type="button" variant="outline" onClick={onClose} className="w-full rounded-xl">
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Salary Summary Modal (Image 7)                                          */
/* -------------------------------------------------------------------------- */
export const SalarySummaryModal: React.FC<{
  open: boolean;
  onClose: () => void;
  employee: EmployeeItem | undefined;
  month: number;
  year: number;
  payroll: PayrollRecord | undefined;
  advancesTotal: number;
  bataTotal: number;
  onPayrollChanged: () => void;
}> = ({
  open,
  onClose,
  employee,
  month,
  year,
  payroll,
  advancesTotal,
  bataTotal,
  onPayrollChanged,
}) => {
  const [busy, setBusy] = useState(false);

  if (!open || !employee) return null;

  const baseSalary = payroll
    ? Number(payroll.baseSalary)
    : Number(employee.salaryStructure?.baseSalary || 0);
  const advancePaid = payroll ? Number(payroll.totalAdvances) : advancesTotal;
  const netPayable = payroll
    ? Number(payroll.netSalary) + Number(payroll.totalDailyBata || 0) - advancePaid
    : Math.max(0, baseSalary + bataTotal - advancePaid);
  const amountSettled = payroll ? Number(payroll.totalPaid) : 0;
  const balancePayable = payroll ? Number(payroll.remainingAmount) : Math.max(0, netPayable - amountSettled);
  const isSettled = payroll ? payroll.status === 'PAID' || balancePayable <= 0 : false;

  const handleDownloadSlip = async () => {
    setBusy(true);
    try {
      let targetPayrollId = payroll?.id;
      if (!targetPayrollId) {
        const res = await api.post('/payroll/process', {
          month,
          year,
          employeeId: employee.id,
        });
        targetPayrollId = res.data?.[0]?.id;
        onPayrollChanged();
      }
      if (targetPayrollId) {
        const pdfRes = await api.get(`/payroll/${targetPayrollId}/slip/pdf`, {
          responseType: 'blob',
        });
        downloadBlob(pdfRes.data, `payslip-${employee.employeeCode}-${month}-${year}.pdf`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto safe-pt safe-pb">
      <div className="landscape-compact-modal w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-border bg-card text-card-foreground shadow-xl">
        <div className="flex items-start justify-between bg-[#263B70] px-5 py-4 text-white">
          <div>
            <h3 className="text-base font-bold">{employee.fullName} — Salary Summary</h3>
            <p className="text-xs text-blue-100">
              {MONTH_NAMES[month - 1]} {year} • {employee.employeeCode}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-white/15">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 adaptive-grid-2 gap-3">
            <div className="rounded-xl border border-border p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Base Salary
              </p>
              <p className="mt-1 text-lg font-bold">{formatINR(baseSalary)}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Agreed monthly pay</p>
            </div>

            <div className="rounded-xl border border-border p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Advance Paid
              </p>
              <p className="mt-1 text-lg font-bold text-[#263B70] dark:text-blue-300">
                {formatINR(advancePaid)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Mid-month advances</p>
            </div>

            <div className="rounded-xl border border-border p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Net Payable
              </p>
              <p className="mt-1 text-lg font-bold">{formatINR(netPayable)}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Salary - Advance</p>
            </div>

            <div className="rounded-xl border border-[#299B55]/30 bg-[#299B55]/5 p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#003919] dark:text-emerald-300">
                Amount Settled
              </p>
              <p className="mt-1 text-lg font-bold text-[#299B55]">{formatINR(amountSettled)}</p>
              <Badge variant={isSettled ? 'success' : 'warning'} className="mt-1 text-[10px]">
                {isSettled ? 'SETTLED' : payroll?.status === 'PARTIALLY_PAID' ? 'PARTIAL' : 'PENDING'}
              </Badge>
            </div>
          </div>

          <div className="rounded-xl border border-[#299B55]/40 bg-[#299B55]/10 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#003919] dark:text-emerald-300">
              Balance Payable
            </p>
            <p className="mt-1 text-2xl font-bold text-[#003919] dark:text-emerald-200">
              {formatINR(balancePayable)}
            </p>
          </div>

          <Button
            onClick={handleDownloadSlip}
            disabled={busy}
            className="w-full rounded-xl"
          >
            <Download className="h-4 w-4" />
            {busy ? 'Preparing PDF...' : 'Download Payslip PDF'}
          </Button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Update Day & Record Payment Modal (Image 8)                             */
/* -------------------------------------------------------------------------- */
export const DayUpdateModal: React.FC<{
  open: boolean;
  onClose: () => void;
  day: CalendarDay | null;
  employee: EmployeeItem | undefined;
  onSaved: () => void;
}> = ({ open, onClose, day, employee, onSaved }) => {
  const [status, setStatus] = useState<string>('PRESENT');
  const [paymentType, setPaymentType] = useState<'ADVANCE' | 'BATA'>('ADVANCE');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER'>('CASH');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && day) {
      const normalized =
        day.status === 'UNMARKED' || day.status === 'WEEKLY_OFF' || day.status === 'HOLIDAY'
          ? 'PRESENT'
          : day.status;
      setStatus(normalized);
      setAmount('');
      setRemarks(day.remarks || '');
      setError('');
    }
  }, [open, day]);

  if (!open || !day || !employee) return null;

  const statusOptions = [
    { value: 'PRESENT', label: 'Present', dot: 'bg-[#299B55]' },
    { value: 'LEAVE', label: 'Leave - Full Day', dot: 'bg-sky-500' },
    { value: 'HALF_DAY', label: 'Leave - Half Day', dot: 'bg-amber-500' },
    { value: 'ABSENT', label: 'Absent', dot: 'bg-rose-500' },
  ];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      // 1. Update or Create Attendance
      if (day.id) {
        await api.patch(`/attendance/${day.id}/correct`, {
          status,
          remarks: remarks || undefined,
          reason: 'Updated from Attendance & Salary Calendar',
        });
      } else {
        await api.post('/attendance', {
          employeeId: employee.id,
          date: day.date,
          status,
          remarks: remarks || undefined,
        });
      }

      // 2. Optional Payment (Advance or Daily Bata)
      const payAmt = Number(amount);
      if (payAmt > 0) {
        if (paymentType === 'ADVANCE') {
          await api.post('/payroll/advances', {
            employeeId: employee.id,
            amount: payAmt,
            paymentMode,
            paymentDate: day.date,
            description: remarks || 'Calendar day advance',
          });
        } else {
          await api.post('/payroll/daily-bata', {
            employeeId: employee.id,
            date: day.date,
            amount: payAmt,
            paymentMode,
            description: remarks || 'Daily Bata',
          });
        }
      }

      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto safe-pt safe-pb">
      <div className="landscape-compact-modal w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-border bg-card text-card-foreground shadow-xl">
        <div className="flex items-start justify-between bg-[#263B70] px-5 py-4 text-white">
          <div>
            <div className="flex items-center gap-2 text-base font-bold">
              <Calendar className="h-4 w-4" />
              <span>{formatDisplayDate(day.date)}</span>
            </div>
            <p className="mt-0.5 text-xs text-blue-100">
              {employee.fullName} ({employee.employeeCode})
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-white/15">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {error && (
            <div className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Punch Session Info */}
          <div className="space-y-2 border-b border-border pb-3">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wide text-muted-foreground">
                <Clock className="h-3.5 w-3.5" /> Shift Punch Sessions
              </span>
              <span className="font-semibold text-[#263B70] dark:text-blue-300">
                Total: {formatHoursMinutes(day.workingHours)}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2 text-xs">
              <span>
                {day.clockIn
                  ? `${new Date(day.clockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - ${
                      day.clockOut
                        ? new Date(day.clockOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : 'Active'
                    }`
                  : 'No punch recorded yet'}
              </span>
              <Badge variant={day.id ? 'info' : 'neutral'} className="text-[10px]">
                {day.id ? 'Recorded' : 'Unmarked'}
              </Badge>
            </div>
          </div>

          {/* Attendance Status Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Update Day & Record Payment
              </span>
              <span className="text-[11px] text-muted-foreground">Manual Entry</span>
            </div>
            <label className="block text-xs font-medium">Attendance Status</label>
            <div className="grid grid-cols-2 adaptive-grid-2 gap-2">
              {statusOptions.map((opt) => {
                const selected = status === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatus(opt.value)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                      selected
                        ? 'border-[#299B55] bg-[#299B55]/10 text-[#003919] dark:text-emerald-200'
                        : 'border-border bg-background hover:bg-muted'
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${opt.dot}`} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Payment */}
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Payment Type</label>
              <select
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value as 'ADVANCE' | 'BATA')}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="ADVANCE">Salary Advance</option>
                <option value="BATA">Daily Bata / Allowance</option>
              </select>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {paymentType === 'ADVANCE' ? 'Deducted at settlement' : 'Added to monthly earnings'}
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">
                Amount (₹) <span className="text-muted-foreground">(Optional)</span>
              </label>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="₹  e.g. 100, 1000, 2000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Payment Method</label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as any)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Payment / Attendance Remarks</label>
              <input
                type="text"
                placeholder="e.g. Fuel allowance, Emergency advance"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="rounded-xl">
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="rounded-xl">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
