export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export interface EmployeeItem {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  profilePhotoUrl?: string | null;
  branchId?: string;
  departmentId?: string;
  branch?: { id: string; name: string };
  department?: { id: string; name: string };
  salaryStructure?: { baseSalary: string | number } | null;
}

export interface BranchItem {
  id: string;
  name: string;
}

export interface DepartmentItem {
  id: string;
  name: string;
  branchId?: string;
}

export interface CalendarDay {
  id: string | null;
  date: string; // YYYY-MM-DD
  status: string;
  hasPendingLeave?: boolean;
  clockIn: string | null;
  clockOut: string | null;
  workingHours: number;
  overtimeHours: number;
  isLate: boolean;
  lateMinutes: number;
  remarks: string | null;
}

export interface AdvanceRecord {
  id: string;
  employeeId: string;
  amount: string | number;
  paymentDate: string;
  paymentMode: 'CASH' | 'UPI' | 'BANK_TRANSFER';
  transactionId: string;
  description?: string | null;
  month: number;
  year: number;
  employee: { id: string; employeeCode: string; fullName: string; designation: string };
  receipt?: { id: string; receiptNumber: string } | null;
}

export interface DailyBataRecord {
  id: string;
  employeeId: string;
  date: string;
  amount: string | number;
  paymentMode: 'CASH' | 'UPI' | 'BANK_TRANSFER';
  transactionId: string;
  description?: string | null;
  remarks?: string | null;
  employee: { id: string; employeeCode: string; fullName: string; designation: string };
  receipt?: { id: string; receiptNumber: string } | null;
}

export interface PaymentTransactionRecord {
  id: string;
  transactionId: string;
  employeeId: string;
  payrollId?: string | null;
  type: 'ADVANCE' | 'SALARY' | 'BONUS' | 'ADJUSTMENT';
  amount: string | number;
  paymentMode: 'CASH' | 'UPI' | 'BANK_TRANSFER';
  paymentDate: string;
  description?: string | null;
  employee: { id: string; employeeCode: string; fullName: string; designation: string };
  receipt?: { id: string; receiptNumber: string } | null;
}

export interface PayrollRecord {
  id: string;
  employeeId: string;
  month: number;
  year: number;
  baseSalary: string | number;
  totalEarnings: string | number;
  totalDeductions: string | number;
  overtimePay?: string | number;
  totalDailyBata?: string | number;
  netSalary: string | number;
  totalAdvances: string | number;
  totalPaid: string | number;
  remainingAmount: string | number;
  status: 'DRAFT' | 'PROCESSED' | 'PARTIALLY_PAID' | 'PAID';
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    designation: string;
    department?: { name: string };
  };
  salarySlip?: { id: string; slipNumber: string } | null;
}

export const formatHoursMinutes = (hours: number) => {
  const totalMins = Math.round((hours || 0) * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

export const formatDisplayDate = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-');
  return `${d}-${m}-${y}`;
};

export const downloadBlob = (blob: Blob, filename: string) => {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};
