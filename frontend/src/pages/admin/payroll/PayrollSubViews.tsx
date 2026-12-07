import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { api } from '../../../lib/api';
import { GlassDatePicker } from '../../../components/ui/GlassDatePicker';
import { StaffAvatar } from '../../../components/ui/Primitives';
import { EmployeeItem, MONTH_NAMES, PayrollRecord } from './types';

const formatCompactINR = (val: number | string) => {
  const num = Number(val || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
};

const frostedCls =
  'bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md shadow-[0_2px_10px_rgba(15,23,42,0.05)]';

const formatFriendlyDate = (dateStr: string) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const d = new Date(`${dateStr}T00:00:00`);
  const formatted = d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return dateStr === todayStr ? `Today · ${formatted}` : formatted;
};

/* -------------------------------------------------------------------------- */
/* Image 5: Add Advance View                                                  */
/* -------------------------------------------------------------------------- */
interface AddAdvanceViewProps {
  month: number;
  year: number;
  employees: EmployeeItem[];
  selectedEmployeeId: string;
  onSelectEmployee: (id: string) => void;
  currentAdvancesForEmployee: (empId: string) => number;
  payrollForEmployee: (empId: string) => PayrollRecord | undefined;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}

export const AddAdvanceView: React.FC<AddAdvanceViewProps> = ({
  month,
  year,
  employees,
  selectedEmployeeId,
  onSelectEmployee,
  currentAdvancesForEmployee,
  payrollForEmployee,
  onCancel,
  onSaved,
}) => {
  const now = new Date();
  const defaultDate =
    now.getMonth() + 1 === month && now.getFullYear() === year
      ? now.toISOString().slice(0, 10)
      : `${year}-${String(month).padStart(2, '0')}-01`;

  const [employeeId, setEmployeeId] = useState(selectedEmployeeId);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER'>('CASH');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setEmployeeId(selectedEmployeeId);
  }, [selectedEmployeeId]);

  const emp = employees.find((e) => e.id === employeeId);
  const payroll = payrollForEmployee(employeeId);
  const existingAdv = currentAdvancesForEmployee(employeeId);
  const netSalary = Number(payroll?.netSalary ?? emp?.salaryStructure?.baseSalary ?? 0);
  const alreadyPaid = Number(payroll?.totalPaid ?? 0);
  const enteredAmount = Math.max(0, Number(amount) || 0);

  const advancesAfter = existingAdv + enteredAmount;
  const pendingAfter = Math.max(0, netSalary - advancesAfter - alreadyPaid);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || enteredAmount <= 0) {
      setError('Please enter a valid advance amount.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.post('/payroll/advances', {
        employeeId,
        amount: enteredAmount,
        paymentMode,
        paymentDate: date,
        description: note.trim() || undefined,
      });
      await onSaved();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save advance');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {/* Header */}
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Back to payslip"
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${frostedCls} text-foreground hover:bg-white transition`}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div>
          <h2 className="text-xl font-bold tracking-tight">Add advance</h2>
          <p className="text-xs text-muted-foreground">
            Record money given to a staff member
          </p>
        </div>
      </div>

      {/* Staff Member */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted-foreground">
          Staff member
        </label>
        <select
          value={employeeId}
          onChange={(e) => {
            setEmployeeId(e.target.value);
            onSelectEmployee(e.target.value);
          }}
          className={`w-full rounded-full ${frostedCls} px-4 py-3 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30`}
        >
          {employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.fullName} · {e.designation}
            </option>
          ))}
        </select>
      </div>

      {/* Amount Given */}
      <div className={`rounded-3xl ${frostedCls} p-5 text-center`}>
        <p className="text-xs font-medium text-muted-foreground">Amount given</p>
        <div className="mt-2 inline-flex items-center justify-center">
          <span className="text-2xl font-bold text-foreground">₹</span>
          <input
            type="number"
            min="1"
            step="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            style={{ width: `${Math.max(2, String(amount || '0').length + 1)}ch` }}
            className="bg-transparent text-left text-3xl font-extrabold text-foreground focus:outline-none"
          />
        </div>
      </div>

      {/* Quick Amount Chips */}
      <div className="grid grid-cols-4 gap-2">
        {[500, 1000, 2000, 5000].map((val) => {
          const active = Number(amount) === val;
          return (
            <button
              key={val}
              type="button"
              onClick={() => setAmount(String(val))}
              className={`rounded-full py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-[#3832B8] text-white shadow-sm'
                  : `${frostedCls} text-foreground hover:bg-white`
              }`}
            >
              {formatCompactINR(val)}
            </button>
          );
        })}
      </div>

      {/* Date */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted-foreground">Date</label>
        <button
          type="button"
          onClick={() => setDatePickerOpen(true)}
          className={`flex w-full items-center justify-between rounded-full ${frostedCls} px-4 py-3 text-sm font-medium text-foreground hover:bg-white transition`}
        >
          <span>{formatFriendlyDate(date)}</span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>

      {/* Given By */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted-foreground">
          Given by
        </label>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'CASH', label: 'Cash' },
              { id: 'UPI', label: 'UPI' },
              { id: 'BANK_TRANSFER', label: 'Bank' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setPaymentMode(m.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                paymentMode === m.id
                  ? 'bg-[#3832B8] text-white shadow-sm'
                  : `${frostedCls} text-foreground hover:bg-white`
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Note */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted-foreground">
          Note (optional)
        </label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Medical expense"
          className={`w-full rounded-full ${frostedCls} px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30`}
        />
      </div>

      {/* Live Preview */}
      <div className="rounded-2xl border border-white/60 dark:border-white/10 bg-[#3832B8]/[0.07] dark:bg-indigo-950/30 p-4 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Advances after this</span>
          <span className="font-bold text-foreground">{formatCompactINR(advancesAfter)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Pending salary after this</span>
          <span className="font-bold text-foreground">{formatCompactINR(pendingAfter)}</span>
        </div>
      </div>

      {error && (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      )}

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-[#3832B8] px-7 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#2f299e] disabled:opacity-50 transition"
        >
          {saving ? 'Saving...' : 'Save advance'}
        </button>
      </div>

      <GlassDatePicker
        open={datePickerOpen}
        value={date}
        onChange={setDate}
        onClose={() => setDatePickerOpen(false)}
      />
    </form>
  );
};

/* -------------------------------------------------------------------------- */
/* Image 6: Mark Salary Paid View                                             */
/* -------------------------------------------------------------------------- */
interface MarkSalaryPaidViewProps {
  month: number;
  year: number;
  employee: EmployeeItem | undefined;
  payroll: PayrollRecord | undefined;
  totalAdvances: number;
  onCancel: () => void;
  onConfirmed: () => Promise<void>;
}

export const MarkSalaryPaidView: React.FC<MarkSalaryPaidViewProps> = ({
  month,
  year,
  employee,
  payroll,
  totalAdvances,
  onCancel,
  onConfirmed,
}) => {
  const netSalary = Number(payroll?.netSalary ?? employee?.salaryStructure?.baseSalary ?? 0);
  const alreadyPaid = Number(payroll?.totalPaid ?? 0);
  const fullPending = Math.max(0, netSalary - totalAdvances - alreadyPaid);

  const now = new Date();
  const defaultDate =
    now.getMonth() + 1 === month && now.getFullYear() === year
      ? now.toISOString().slice(0, 10)
      : `${year}-${String(month).padStart(2, '0')}-01`;

  const [mode, setMode] = useState<'FULL' | 'PARTIAL'>('FULL');
  const [amount, setAmount] = useState(String(fullPending));
  const [paidOn, setPaidOn] = useState(defaultDate);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER'>('UPI');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (mode === 'FULL') {
      setAmount(String(fullPending));
    }
  }, [fullPending, mode]);

  const payingNow = Math.max(0, Number(amount) || 0);
  const pendingAfter = Math.max(0, fullPending - payingNow);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee) return;
    if (payingNow <= 0) {
      setError('Please enter an amount greater than ₹0.');
      return;
    }
    if (payingNow > fullPending) {
      setError(`Amount cannot exceed pending balance (${formatCompactINR(fullPending)}).`);
      return;
    }

    setSaving(true);
    setError('');
    try {
      await api.post('/payroll/pay', {
        payrollId: payroll?.id,
        employeeId: employee.id,
        month,
        year,
        amount: payingNow,
        paymentMode,
        paymentDate: paidOn,
        description: reference.trim() || `Salary payment for ${MONTH_NAMES[month - 1]} ${year}`,
      });
      await onConfirmed();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to record salary payment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleConfirm} className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Back to payslip"
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${frostedCls} text-foreground hover:bg-white transition`}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold tracking-tight">Mark salary paid</h2>
          <div className="mt-0.5 flex items-center gap-2">
            <StaffAvatar
              name={employee?.fullName}
              photoUrl={employee?.profilePhotoUrl}
              sizeClass="h-5 w-5 text-[10px]"
              fallbackClass="bg-[#3832B8]/15 text-[#3832B8]"
            />
            <p className="truncate text-xs text-muted-foreground">
              {employee?.fullName} · {employee?.designation} · {MONTH_NAMES[month - 1]} {year}
            </p>
          </div>
        </div>
      </div>

      {/* Paying Now */}
      <div className={`rounded-3xl ${frostedCls} p-5 text-center`}>
        <p className="text-xs font-medium text-muted-foreground">Paying now</p>
        <div className="mt-2 inline-flex items-center justify-center">
          <span className="text-2xl font-bold text-foreground">₹</span>
          <input
            type="number"
            min="1"
            max={fullPending}
            step="1"
            value={amount}
            onChange={(e) => {
              setMode('PARTIAL');
              setAmount(e.target.value);
            }}
            style={{ width: `${Math.max(2, String(amount || '0').length + 1)}ch` }}
            className="bg-transparent text-left text-3xl font-extrabold text-foreground focus:outline-none"
          />
        </div>
      </div>

      {/* Full vs Partial Toggle */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setMode('FULL');
            setAmount(String(fullPending));
          }}
          className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
            mode === 'FULL'
              ? 'bg-[#3832B8] text-white shadow-sm'
              : `${frostedCls} text-foreground hover:bg-white`
          }`}
        >
          Full pending {formatCompactINR(fullPending)}
        </button>
        <button
          type="button"
          onClick={() => setMode('PARTIAL')}
          className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
            mode === 'PARTIAL'
              ? 'bg-[#3832B8] text-white shadow-sm'
              : `${frostedCls} text-foreground hover:bg-white`
          }`}
        >
          Partial amount
        </button>
      </div>

      {/* Paid On */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted-foreground">
          Paid on
        </label>
        <button
          type="button"
          onClick={() => setDatePickerOpen(true)}
          className={`flex w-full items-center justify-between rounded-full ${frostedCls} px-4 py-3 text-sm font-medium text-foreground hover:bg-white transition`}
        >
          <span>{formatFriendlyDate(paidOn)}</span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>

      {/* Paid By */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted-foreground">
          Paid by
        </label>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'CASH', label: 'Cash' },
              { id: 'UPI', label: 'UPI' },
              { id: 'BANK_TRANSFER', label: 'Bank transfer' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setPaymentMode(m.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                paymentMode === m.id
                  ? 'bg-[#3832B8] text-white shadow-sm'
                  : `${frostedCls} text-foreground hover:bg-white`
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Reference */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted-foreground">
          Reference (optional)
        </label>
        <input
          type="text"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          placeholder="e.g. UPI ref 4821 9937 10"
          className={`w-full rounded-full ${frostedCls} px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30`}
        />
      </div>

      {/* Live Preview */}
      <div className="rounded-2xl border border-white/60 dark:border-white/10 bg-[#3832B8]/[0.07] dark:bg-indigo-950/30 p-4 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Total salary</span>
          <span className="font-semibold text-foreground">{formatCompactINR(netSalary)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Advance already given</span>
          <span className="font-semibold text-foreground">
            {totalAdvances > 0 ? `- ${formatCompactINR(totalAdvances)}` : formatCompactINR(0)}
          </span>
        </div>
        <div className="flex items-center justify-between border-t border-border/40 pt-2">
          <span className="text-muted-foreground">Pending after this payment</span>
          <span className="font-bold text-foreground">
            {formatCompactINR(pendingAfter)} · {pendingAfter === 0 ? 'marked Paid' : 'Partial'}
          </span>
        </div>
      </div>

      {error && (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      )}

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || fullPending <= 0}
          className="rounded-full bg-[#3832B8] px-7 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#2f299e] disabled:opacity-50 transition"
        >
          {saving ? 'Confirming...' : 'Confirm payment'}
        </button>
      </div>

      <GlassDatePicker
        open={datePickerOpen}
        value={paidOn}
        onChange={setPaidOn}
        onClose={() => setDatePickerOpen(false)}
      />
    </form>
  );
};
