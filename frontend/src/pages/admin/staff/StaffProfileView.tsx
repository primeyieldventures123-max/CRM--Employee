import React, { useState } from 'react';
import { ChevronLeft, Trash2 } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/Primitives';
import { MONTH_NAMES } from '../payroll/types';

export interface StaffProfileData {
  id: string;
  employeeCode: string;
  fullName: string;
  email?: string | null;
  phone: string;
  alternatePhone?: string | null;
  address?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  bloodGroup?: string | null;
  maritalStatus?: string | null;
  govIdNumber?: string | null;
  govIdPhotoUrl?: string | null;
  profilePhotoUrl?: string | null;
  bankPassbookUrl?: string | null;
  paymentMethod?: string | null;
  bankAccountNumber?: string | null;
  bankIfsc?: string | null;
  upiId?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  designation: string;
  joiningDate: string;
  status: 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE' | 'TERMINATED';
  weeklyOffDays?: number[];
  branch?: { id: string; name: string } | null;
  department?: { id: string; name: string } | null;
  shift?: { id: string; name: string; startTime: string; endTime: string } | null;
  salaryStructure?: {
    baseSalary: string | number;
    components?: { id: string; name: string; type: string; amount: string | number }[];
  } | null;
}

interface StaffProfileViewProps {
  employee: StaffProfileData;
  attendanceCalendar: any[];
  leaveBalances: any[];
  pendingLeaveCount: number;
  payroll: any | null;
  advancesTotal: number;
  loadingLive: boolean;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void> | void;
  onViewPayslip: () => void;
  onToggleStatus: () => void;
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const formatCompactINR = (val: number | string) => {
  const num = Number(val || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
};

const formatDateLong = (dateStr?: string | null) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const calcAge = (dateStr?: string | null) => {
  if (!dateStr) return null;
  const dob = new Date(dateStr);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age -= 1;
  return age >= 0 ? age : null;
};

export const calcServiceDuration = (joiningDate?: string | null) => {
  if (!joiningDate) return { short: '0 yrs', long: '—' };
  const start = new Date(joiningDate);
  if (Number.isNaN(start.getTime())) return { short: '0 yrs', long: '—' };
  const now = new Date();
  const diffMonths =
    (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  const safeMonths = Math.max(0, diffMonths);
  const yrs = Math.floor(safeMonths / 12);
  const mos = safeMonths % 12;
  const decimalYrs = (safeMonths / 12).toFixed(1);
  return {
    short: `${decimalYrs} yrs`,
    long:
      yrs > 0 && mos > 0
        ? `${yrs} ${yrs === 1 ? 'yr' : 'yrs'} ${mos} ${mos === 1 ? 'month' : 'months'}`
        : yrs > 0
          ? `${yrs} ${yrs === 1 ? 'yr' : 'yrs'}`
          : `${mos} ${mos === 1 ? 'month' : 'months'}`,
  };
};

const maskAccount = (acc?: string | null) => {
  if (!acc) return '—';
  const trimmed = acc.trim();
  if (trimmed.length <= 4) return trimmed;
  return `•••• ${trimmed.slice(-4)}`;
};

const cardCls =
  'rounded-2xl bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md p-4 shadow-[0_2px_12px_rgba(15,23,42,0.05)]';

export const StaffProfileView: React.FC<StaffProfileViewProps> = ({
  employee,
  attendanceCalendar,
  leaveBalances,
  pendingLeaveCount,
  payroll,
  advancesTotal,
  loadingLive,
  onBack,
  onEdit,
  onDelete,
  onViewPayslip,
  onToggleStatus,
}) => {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const now = new Date();
  const monthLabel = `${MONTH_NAMES[now.getMonth()].slice(0, 3)} ${now.getFullYear()}`;
  const service = calcServiceDuration(employee.joiningDate);
  const age = calcAge(employee.dateOfBirth);

  // Live Attendance counts
  const presentCount = attendanceCalendar.filter(
    (d) => d.status === 'PRESENT' || d.status === 'WFH',
  ).length;
  const lateCount = attendanceCalendar.filter((d) => d.isLate).length;
  const leaveCount = attendanceCalendar.filter((d) => d.status === 'LEAVE').length;
  const absentCount = attendanceCalendar.filter((d) => d.status === 'ABSENT').length;

  // Live Leave balance
  const yearlyQuota = leaveBalances.reduce((s, b) => s + Number(b.annualQuota || 0), 0);
  const leaveTaken = leaveBalances.reduce((s, b) => s + Number(b.used || 0), 0);
  const leaveRemaining = leaveBalances.reduce((s, b) => s + Number(b.remaining || 0), 0);

  // Live Salary & Pending
  const baseSalary = Number(employee.salaryStructure?.baseSalary || 0);
  const netSalary = Number(payroll?.netSalary ?? baseSalary);
  const totalPaid = Number(payroll?.totalPaid ?? 0);
  const pendingSalary = Math.max(0, netSalary - advancesTotal - totalPaid);

  const weeklyOffText =
    employee.weeklyOffDays && employee.weeklyOffDays.length > 0
      ? employee.weeklyOffDays.map((d) => WEEKDAY_NAMES[d] || '').filter(Boolean).join(', ')
      : 'Sunday';

  const paymentMethodLabel =
    employee.paymentMethod === 'UPI'
      ? 'UPI'
      : employee.paymentMethod === 'CASH'
        ? 'Cash'
        : 'Bank account';

  const statusBadge =
    employee.status === 'ACTIVE'
      ? { label: 'Active', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' }
      : employee.status === 'ON_LEAVE'
        ? { label: 'On leave', cls: 'bg-indigo-100 text-[#3832B8] dark:bg-indigo-950/60 dark:text-indigo-300' }
        : { label: 'Inactive', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300' };

  return (
    <div className="space-y-3.5 pb-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to staff directory"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md text-foreground shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:bg-white transition"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="text-xl font-bold tracking-tight">Staff profile</h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/90 dark:bg-card/90 border border-rose-200/90 dark:border-rose-900/50 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:bg-rose-50 transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </button>

          <button
            type="button"
            onClick={onEdit}
            className="rounded-full bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md px-4 py-1.5 text-xs font-semibold text-[#3832B8] dark:text-indigo-300 shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:bg-white transition"
          >
            Edit
          </button>
        </div>
      </div>

      {/* Header Identity Card */}
      <div className={`${cardCls} flex items-center justify-between gap-3`}>
        <div className="flex min-w-0 items-center gap-3">
          {employee.profilePhotoUrl ? (
            <img
              src={employee.profilePhotoUrl}
              alt={employee.fullName}
              className="h-12 w-12 shrink-0 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#3832B8]/10 text-base font-bold text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200">
              {employee.fullName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-base font-bold text-foreground">
              {employee.fullName}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {employee.designation} · {employee.branch?.name || 'Main Branch'}
            </p>
            <p className="text-[11px] text-muted-foreground">ID {employee.employeeCode}</p>
          </div>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${statusBadge.cls}`}>
          {statusBadge.label}
        </span>
      </div>

      {/* At a glance */}
      <div className={`${cardCls} space-y-2.5`}>
        <p className="text-xs font-bold text-foreground">At a glance</p>
        <div className="grid grid-cols-4 gap-2 text-center">
          <div>
            <p className="text-sm sm:text-base font-extrabold text-[#3832B8] dark:text-indigo-300">
              {service.short}
            </p>
            <p className="text-[11px] text-muted-foreground">Service</p>
          </div>
          <div>
            <p className="text-sm sm:text-base font-extrabold text-emerald-600 dark:text-emerald-400">
              {loadingLive ? '—' : presentCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Present</p>
          </div>
          <div>
            <p className="text-sm sm:text-base font-extrabold text-[#3832B8] dark:text-indigo-300">
              {loadingLive ? '—' : leaveRemaining}
            </p>
            <p className="text-[11px] text-muted-foreground">Leave left</p>
          </div>
          <div>
            <p className="text-sm sm:text-base font-extrabold text-rose-600 dark:text-rose-400">
              {formatCompactINR(pendingSalary)}
            </p>
            <p className="text-[11px] text-muted-foreground">Pending</p>
          </div>
        </div>
      </div>

      {/* Personal */}
      <div className={`${cardCls} space-y-2 text-xs`}>
        <p className="font-bold text-foreground">Personal</p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Date of birth</span>
          <span className="font-semibold text-foreground text-right">
            {employee.dateOfBirth
              ? `${formatDateLong(employee.dateOfBirth)}${age !== null ? ` (${age} yrs)` : ''}`
              : '—'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Gender</span>
          <span className="font-semibold text-foreground">{employee.gender || '—'}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Blood group</span>
          <span className="font-semibold text-foreground">{employee.bloodGroup || '—'}</span>
        </div>
      </div>

      {/* Contact */}
      <div className={`${cardCls} space-y-2 text-xs`}>
        <p className="font-bold text-foreground">Contact</p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Phone</span>
          <span className="font-semibold text-foreground">{employee.phone}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Alternate phone</span>
          <span className="font-semibold text-foreground">{employee.alternatePhone || '—'}</span>
        </div>
        <div className="flex items-start justify-between gap-3">
          <span className="shrink-0 text-muted-foreground">Address</span>
          <span className="font-semibold text-foreground text-right">
            {employee.address || '—'}
          </span>
        </div>
      </div>

      {/* Emergency contact */}
      <div className={`${cardCls} space-y-2 text-xs`}>
        <p className="font-bold text-foreground">Emergency contact</p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Name</span>
          <span className="font-semibold text-foreground">
            {employee.emergencyContactName || '—'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Phone</span>
          <span className="font-semibold text-foreground">
            {employee.emergencyContactPhone || '—'}
          </span>
        </div>
      </div>

      {/* Work */}
      <div className={`${cardCls} space-y-2 text-xs`}>
        <p className="font-bold text-foreground">Work</p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Branch</span>
          <span className="font-semibold text-foreground">
            {employee.branch?.name || '—'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Department</span>
          <span className="font-semibold text-foreground">
            {employee.department?.name || '—'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Shift</span>
          <span className="font-semibold text-foreground">
            {employee.shift
              ? `${employee.shift.startTime} – ${employee.shift.endTime}`
              : '—'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Weekly off</span>
          <span className="font-semibold text-foreground">{weeklyOffText}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Joined</span>
          <span className="font-semibold text-foreground">
            {formatDateLong(employee.joiningDate)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Years of service</span>
          <span className="font-semibold text-foreground">{service.long}</span>
        </div>
      </div>

      {/* Payment */}
      <div className={`${cardCls} space-y-2 text-xs`}>
        <p className="font-bold text-foreground">Payment</p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Monthly salary</span>
          <span className="font-semibold text-foreground">{formatCompactINR(baseSalary)}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Payment method</span>
          <span className="font-semibold text-foreground">{paymentMethodLabel}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Bank account</span>
          <span className="font-semibold text-foreground">
            {maskAccount(employee.bankAccountNumber)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">IFSC</span>
          <span className="font-semibold text-foreground">{employee.bankIfsc || '—'}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">UPI</span>
          <span className="font-semibold text-foreground">{employee.upiId || '—'}</span>
        </div>
      </div>

      {/* Attendance (Live) */}
      <div className={`${cardCls} space-y-2.5`}>
        <p className="text-xs font-bold text-foreground">Attendance · {monthLabel}</p>
        <div className="grid grid-cols-4 gap-2 text-center">
          <div>
            <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
              {presentCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Present</p>
          </div>
          <div>
            <p className="text-base font-bold text-amber-600 dark:text-amber-400">
              {lateCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Late</p>
          </div>
          <div>
            <p className="text-base font-bold text-[#3832B8] dark:text-indigo-300">
              {leaveCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Leave</p>
          </div>
          <div>
            <p className="text-base font-bold text-rose-600 dark:text-rose-400">
              {absentCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Absent</p>
          </div>
        </div>
      </div>

      {/* Leave Balance (Live) */}
      <div className={`${cardCls} space-y-2.5`}>
        <p className="text-xs font-bold text-foreground">Leave balance</p>
        <div className="grid grid-cols-4 gap-2 text-center">
          <div>
            <p className="text-base font-bold text-[#3832B8] dark:text-indigo-300">
              {yearlyQuota}
            </p>
            <p className="text-[11px] text-muted-foreground">Yearly</p>
          </div>
          <div>
            <p className="text-base font-bold text-foreground">{leaveTaken}</p>
            <p className="text-[11px] text-muted-foreground">Taken</p>
          </div>
          <div>
            <p className="text-base font-bold text-amber-600 dark:text-amber-400">
              {pendingLeaveCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Pending</p>
          </div>
          <div>
            <p className="text-base font-bold text-[#3832B8] dark:text-indigo-300">
              {leaveRemaining}
            </p>
            <p className="text-[11px] text-muted-foreground">Remaining</p>
          </div>
        </div>
      </div>

      {/* Salary Strip (Live) */}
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
            {formatCompactINR(advancesTotal)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Pending</p>
          <p className="mt-0.5 text-sm sm:text-base font-bold text-foreground">
            {formatCompactINR(pendingSalary)}
          </p>
        </div>
      </div>

      {/* Documents */}
      <div className={`${cardCls} space-y-2 text-xs`}>
        <p className="font-bold text-foreground">Documents</p>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Aadhaar card</span>
          <span className="font-semibold text-foreground">
            {employee.govIdPhotoUrl || employee.govIdNumber ? 'Uploaded' : 'Not uploaded'}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Photo</span>
          <span className="font-semibold text-foreground">
            {employee.profilePhotoUrl ? 'Uploaded' : 'Not uploaded'}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Bank passbook</span>
          <span className="font-semibold text-foreground">
            {employee.bankPassbookUrl ? 'Uploaded' : 'Not uploaded'}
          </span>
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          type="button"
          onClick={onViewPayslip}
          className="rounded-full bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 py-3 text-xs sm:text-sm font-semibold text-[#3832B8] dark:text-indigo-300 shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:bg-white transition"
        >
          View payslip
        </button>
        <a
          href={`tel:${employee.phone}`}
          className="flex items-center justify-center rounded-full bg-[#3832B8] py-3 text-xs sm:text-sm font-semibold text-white shadow-md hover:bg-[#2f299e] transition"
        >
          Call
        </a>
      </div>

      <div className="pt-1 text-center">
        <button
          type="button"
          onClick={onToggleStatus}
          className="text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
        >
          {employee.status === 'INACTIVE' ? 'Mark as active' : 'Mark as inactive'}
        </button>
      </div>

      {/* Delete Staff Confirmation Popup */}
      <Modal
        open={confirmDeleteOpen}
        onClose={() => !deleting && setConfirmDeleteOpen(false)}
        title="Delete Staff"
      >
        <div className="space-y-4">
          <p className="text-sm text-foreground leading-relaxed">
            Are you sure you want to delete{' '}
            <span className="font-bold">{employee.fullName}</span>{' '}
            <span className="text-muted-foreground">({employee.employeeCode})</span>?
          </p>
          <p className="text-xs text-muted-foreground">
            This will permanently delete this employee&apos;s profile, attendance, leave, and payroll records.
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setConfirmDeleteOpen(false)}
              className="rounded-full"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={deleting}
              onClick={async () => {
                setDeleting(true);
                try {
                  await onDelete();
                  setConfirmDeleteOpen(false);
                } finally {
                  setDeleting(false);
                }
              }}
              className="rounded-full"
            >
              {deleting ? 'Deleting...' : 'Delete Staff'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
