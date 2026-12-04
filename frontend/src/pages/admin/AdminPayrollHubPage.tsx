import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  DollarSign,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Play,
  Plus,
  Trash2,
  Umbrella,
} from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Badge, Button, Card, Modal } from '../../components/ui/Primitives';
import {
  AddAdvanceModal,
  AttendanceCalendarModal,
  DayUpdateModal,
  SalarySummaryModal,
} from './payroll/PayrollModals';
import {
  AdvanceRecord,
  CalendarDay,
  DailyBataRecord,
  EmployeeItem,
  MONTH_NAMES,
  PaymentTransactionRecord,
  PayrollRecord,
  downloadBlob,
  formatHoursMinutes,
} from './payroll/types';

type HubTab = 'calendar' | 'records' | 'dashboard';

export const AdminPayrollHubPage: React.FC = () => {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [tab, setTab] = useState<HubTab>('calendar');

  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');

  const [calendar, setCalendar] = useState<CalendarDay[]>([]);
  const [payrolls, setPayrolls] = useState<PayrollRecord[]>([]);
  const [advances, setAdvances] = useState<AdvanceRecord[]>([]);
  const [dailyBatas, setDailyBatas] = useState<DailyBataRecord[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [addAdvanceOpen, setAddAdvanceOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);
  const [summaryEmployeeId, setSummaryEmployeeId] = useState<string>('');

  // Pay / Settle Modal (from Monthly Salary Dashboard)
  const [payModalPayroll, setPayModalPayroll] = useState<PayrollRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER'>('BANK_TRANSFER');
  const [payDesc, setPayDesc] = useState('');
  const [paying, setPaying] = useState(false);

  // Tab 2 Filters
  const [recordEmployeeFilter, setRecordEmployeeFilter] = useState('');
  const [recordTypeFilter, setRecordTypeFilter] = useState<'ALL' | 'ADVANCE' | 'BATA' | 'SALARY'>('ALL');

  // Export scope
  const [exportScope, setExportScope] = useState<'selected' | 'all'>('selected');
  const [processingPayroll, setProcessingPayroll] = useState(false);

  const loadEmployees = async () => {
    const res = await api.get('/employees');
    const list: EmployeeItem[] = res.data || [];
    setEmployees(list);
    if (!selectedEmployeeId && list.length > 0) {
      setSelectedEmployeeId(list[0].id);
    }
  };

  const loadMonthData = async (empId: string, m: number, y: number) => {
    setLoading(true);
    try {
      const [payRes, advRes, bataRes, txRes, calRes] = await Promise.all([
        api.get('/payroll', { params: { month: m, year: y } }),
        api.get('/payroll/advances', { params: { month: m, year: y } }),
        api.get('/payroll/daily-bata', { params: { month: m, year: y } }),
        api.get('/payroll/transactions', { params: { month: m, year: y } }),
        empId
          ? api.get(`/attendance/employee/${empId}/calendar`, { params: { month: m, year: y } })
          : Promise.resolve({ data: [] }),
      ]);
      setPayrolls(payRes.data || []);
      setAdvances(advRes.data || []);
      setDailyBatas(bataRes.data || []);
      setTransactions(txRes.data || []);
      setCalendar(calRes.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  useEffect(() => {
    loadMonthData(selectedEmployeeId, month, year);
  }, [selectedEmployeeId, month, year]);

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmployeeId) || employees[0],
    [employees, selectedEmployeeId],
  );

  const summaryEmployee = useMemo(
    () => employees.find((e) => e.id === summaryEmployeeId) || selectedEmployee,
    [employees, summaryEmployeeId, selectedEmployee],
  );

  const employeeAdvances = useMemo(
    () => advances.filter((a) => a.employeeId === selectedEmployeeId),
    [advances, selectedEmployeeId],
  );

  const employeeBatas = useMemo(
    () => dailyBatas.filter((b) => b.employeeId === selectedEmployeeId),
    [dailyBatas, selectedEmployeeId],
  );

  const advanceDateSet = useMemo(() => {
    const set = new Set<string>();
    employeeAdvances.forEach((a) => {
      if (a.paymentDate) set.add(new Date(a.paymentDate).toISOString().slice(0, 10));
    });
    return set;
  }, [employeeAdvances]);

  const selectedPayroll = useMemo(
    () => payrolls.find((p) => p.employeeId === selectedEmployeeId),
    [payrolls, selectedEmployeeId],
  );

  const summaryPayroll = useMemo(
    () => payrolls.find((p) => p.employeeId === (summaryEmployee?.id || '')),
    [payrolls, summaryEmployee],
  );

  const empAdvanceTotal = useMemo(
    () => employeeAdvances.reduce((s, a) => s + Number(a.amount || 0), 0),
    [employeeAdvances],
  );

  const empBataTotal = useMemo(
    () => employeeBatas.reduce((s, b) => s + Number(b.amount || 0), 0),
    [employeeBatas],
  );

  const summaryAdvanceTotal = useMemo(
    () =>
      advances
        .filter((a) => a.employeeId === (summaryEmployee?.id || ''))
        .reduce((s, a) => s + Number(a.amount || 0), 0),
    [advances, summaryEmployee],
  );

  const summaryBataTotal = useMemo(
    () =>
      dailyBatas
        .filter((b) => b.employeeId === (summaryEmployee?.id || ''))
        .reduce((s, b) => s + Number(b.amount || 0), 0),
    [dailyBatas, summaryEmployee],
  );

  // KPI stats for selected employee calendar
  const stats = useMemo(() => {
    const workingDays = calendar.filter(
      (d) => d.status === 'PRESENT' || d.status === 'HALF_DAY',
    ).length;
    const totalHours = calendar.reduce((s, d) => s + Number(d.workingHours || 0), 0);
    const avgHours = workingDays > 0 ? totalHours / workingDays : 0;
    const approvedLeaves = calendar.filter((d) => d.status === 'LEAVE').length;
    const incompleteOrAbsent = calendar.filter(
      (d) => d.status === 'ABSENT' || (d.clockIn && !d.clockOut),
    ).length;
    return { workingDays, totalHours, avgHours, approvedLeaves, incompleteOrAbsent };
  }, [calendar]);

  // Balance payable for banner card
  const bannerBalancePayable = useMemo(() => {
    if (selectedPayroll) return Number(selectedPayroll.remainingAmount);
    const base = Number(selectedEmployee?.salaryStructure?.baseSalary || 0);
    return Math.max(0, base + empBataTotal - empAdvanceTotal);
  }, [selectedPayroll, selectedEmployee, empBataTotal, empAdvanceTotal]);

  // Unified records for Tab 2
  const unifiedRecords = useMemo(() => {
    const list: {
      id: string;
      kind: 'ADVANCE' | 'BATA' | 'SALARY';
      employeeId: string;
      employeeName: string;
      date: string;
      amount: number;
      paymentMode: string;
      description?: string | null;
      receiptId?: string | null;
    }[] = [];

    advances.forEach((a) => {
      list.push({
        id: a.id,
        kind: 'ADVANCE',
        employeeId: a.employeeId,
        employeeName: a.employee.fullName,
        date: a.paymentDate,
        amount: Number(a.amount),
        paymentMode: a.paymentMode,
        description: a.description,
        receiptId: a.receipt?.id,
      });
    });

    dailyBatas.forEach((b) => {
      list.push({
        id: b.id,
        kind: 'BATA',
        employeeId: b.employeeId,
        employeeName: b.employee.fullName,
        date: b.date,
        amount: Number(b.amount),
        paymentMode: b.paymentMode,
        description: b.description || b.remarks,
        receiptId: b.receipt?.id,
      });
    });

    transactions
      .filter((t) => t.type === 'SALARY' || t.type === 'BONUS')
      .forEach((t) => {
        list.push({
          id: t.id,
          kind: 'SALARY',
          employeeId: t.employeeId,
          employeeName: t.employee.fullName,
          date: t.paymentDate,
          amount: Number(t.amount),
          paymentMode: t.paymentMode,
          description: t.description,
          receiptId: t.receipt?.id,
        });
      });

    return list
      .filter((r) => !recordEmployeeFilter || r.employeeId === recordEmployeeFilter)
      .filter((r) => recordTypeFilter === 'ALL' || r.kind === recordTypeFilter)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [advances, dailyBatas, transactions, recordEmployeeFilter, recordTypeFilter]);

  const prevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleProcessPayroll = async () => {
    setProcessingPayroll(true);
    try {
      await api.post('/payroll/process', { month, year });
      await loadMonthData(selectedEmployeeId, month, year);
    } finally {
      setProcessingPayroll(false);
    }
  };

  const handleDeleteRecord = async (kind: 'ADVANCE' | 'BATA' | 'SALARY', id: string) => {
    if (kind === 'SALARY') return;
    if (!window.confirm('Delete this payment record?')) return;
    if (kind === 'ADVANCE') {
      await api.delete(`/payroll/advances/${id}`);
    } else if (kind === 'BATA') {
      await api.delete(`/payroll/daily-bata/${id}`);
    }
    await loadMonthData(selectedEmployeeId, month, year);
  };

  const handleDownloadReceipt = async (receiptId: string) => {
    const res = await api.get(`/payroll/receipts/${receiptId}/pdf`, { responseType: 'blob' });
    downloadBlob(res.data, `receipt-${receiptId}.pdf`);
  };

  const handleDownloadPayslip = async (payrollId: string, code: string) => {
    const res = await api.get(`/payroll/${payrollId}/slip/pdf`, { responseType: 'blob' });
    downloadBlob(res.data, `payslip-${code}-${month}-${year}.pdf`);
  };

  const handleSettlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalPayroll || !payAmount) return;
    setPaying(true);
    try {
      await api.post('/payroll/pay', {
        payrollId: payModalPayroll.id,
        amount: Number(payAmount),
        paymentMode: payMode,
        description: payDesc || 'Salary settlement',
      });
      setPayModalPayroll(null);
      await loadMonthData(selectedEmployeeId, month, year);
    } finally {
      setPaying(false);
    }
  };

  const handleExport = async (format: 'pdf' | 'excel' | 'csv') => {
    if (format === 'excel') {
      const res = await api.get('/reports/payroll/excel', {
        params: { month, year },
        responseType: 'blob',
      });
      downloadBlob(res.data, `payroll-report-${month}-${year}.xlsx`);
      return;
    }

    if (format === 'pdf') {
      if (selectedPayroll) {
        await handleDownloadPayslip(selectedPayroll.id, selectedEmployee?.employeeCode || 'EMP');
      } else if (selectedEmployee) {
        const res = await api.post('/payroll/process', {
          month,
          year,
          employeeId: selectedEmployee.id,
        });
        const id = res.data?.[0]?.id;
        if (id) await handleDownloadPayslip(id, selectedEmployee.employeeCode);
        await loadMonthData(selectedEmployeeId, month, year);
      }
      return;
    }

    // CSV export of attendance summary
    const rows: string[] = ['Employee,Date,Status,Working Hours,Late Minutes'];
    if (exportScope === 'selected' && selectedEmployee) {
      calendar.forEach((d) => {
        rows.push(
          `"${selectedEmployee.fullName}",${d.date},${d.status},${d.workingHours},${d.lateMinutes}`,
        );
      });
    } else {
      payrolls.forEach((p) => {
        rows.push(
          `"${p.employee.fullName}",${MONTH_NAMES[month - 1]} ${year},${p.status},Base: ${p.baseSalary},Net: ${p.netSalary}`,
        );
      });
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, `attendance-summary-${month}-${year}.csv`);
  };

  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();

  return (
    <div className="space-y-4">
      {/* Top Header Card (Image 2 & 3) */}
      <Card className="p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#263B70]/10 text-[#263B70] dark:bg-[#263B70]/30 dark:text-blue-200">
            <Calendar className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold leading-tight sm:text-lg">
              Attendance &amp; Salary Management
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Salary advances, real-time balance calculations, and PDF payslips.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {/* Month-Year Pill */}
          <div className="inline-flex items-center rounded-full border border-border bg-muted/50 px-1.5 py-1">
            <button
              type="button"
              onClick={prevMonth}
              className="rounded-full p-1 hover:bg-card"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCalendarModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 text-xs font-semibold hover:text-[#263B70]"
            >
              <Calendar className="h-3.5 w-3.5 text-[#263B70] dark:text-blue-300" />
              <span>
                {MONTH_NAMES[month - 1]} {year}
              </span>
            </button>
            <button
              type="button"
              onClick={nextMonth}
              className="rounded-full p-1 hover:bg-card"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <Button
            size="sm"
            onClick={() => setAddAdvanceOpen(true)}
            className="rounded-full px-4"
          >
            <Plus className="h-4 w-4" /> Add Advance
          </Button>
        </div>
      </Card>

      {/* 3 Navigation Tabs (Image 2 & 3) */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('calendar')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            tab === 'calendar'
              ? 'bg-[#263B70] text-white shadow-sm'
              : 'border border-border bg-card text-foreground hover:bg-muted'
          }`}
        >
          <Calendar className="h-3.5 w-3.5" />
          Attendance &amp; Salary Calendar
        </button>

        <button
          type="button"
          onClick={() => setTab('records')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            tab === 'records'
              ? 'bg-[#263B70] text-white shadow-sm'
              : 'border border-border bg-card text-foreground hover:bg-muted'
          }`}
        >
          <CreditCard className="h-3.5 w-3.5" />
          Payment &amp; Advance Records
        </button>

        <button
          type="button"
          onClick={() => setTab('dashboard')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            tab === 'dashboard'
              ? 'bg-[#263B70] text-white shadow-sm'
              : 'border border-border bg-card text-foreground hover:bg-muted'
          }`}
        >
          <DollarSign className="h-3.5 w-3.5" />
          Monthly Salary Dashboard
        </button>
      </div>

      {/* ================================================================== */}
      {/* TAB 1: Attendance & Salary Calendar (Image 2)                      */}
      {/* ================================================================== */}
      {tab === 'calendar' && (
        <div className="space-y-4">
          {/* Employee Selector */}
          <Card className="flex flex-wrap items-center justify-between gap-2 p-3.5">
            <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              SELECT EMPLOYEE:
            </span>
            <select
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              className="min-w-0 w-full flex-1 rounded-xl border border-[#263B70]/40 bg-background px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#263B70]/30 sm:w-auto sm:min-w-[200px] sm:max-w-xs"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} (₹{Number(emp.salaryStructure?.baseSalary || 0).toLocaleString('en-IN')})
                </option>
              ))}
            </select>
          </Card>

          {/* 2x2 KPI Stats Grid */}
          <div className="grid grid-cols-2 adaptive-grid-2 gap-3">
            <Card className="p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="h-3.5 w-3.5 text-[#263B70] dark:text-blue-300" />
                <span>Working Days</span>
              </div>
              <p className="mt-1.5 text-xl font-bold">
                {stats.workingDays} {stats.workingDays === 1 ? 'Day' : 'Days'}
              </p>
              <p className="text-[11px] text-muted-foreground">Recorded this period</p>
            </Card>

            <Card className="p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5 text-[#299B55]" />
                <span>Total Logged</span>
              </div>
              <p className="mt-1.5 text-xl font-bold">{formatHoursMinutes(stats.totalHours)}</p>
              <p className="text-[11px] font-medium text-[#299B55]">
                {formatHoursMinutes(stats.avgHours)}/day avg
              </p>
            </Card>

            <Card className="p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Umbrella className="h-3.5 w-3.5 text-amber-500" />
                <span>Approved Leave</span>
              </div>
              <p className="mt-1.5 text-xl font-bold">
                {stats.approvedLeaves} {stats.approvedLeaves === 1 ? 'Day' : 'Days'}
              </p>
              <p className="text-[11px] text-muted-foreground">Paid allowance</p>
            </Card>

            <Card className="p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                <span>Absent / Incomplete</span>
              </div>
              <p className="mt-1.5 text-xl font-bold">
                {stats.incompleteOrAbsent}{' '}
                {stats.incompleteOrAbsent === 1 ? 'Day' : 'Days'}
              </p>
              <p className="text-[11px] font-medium text-rose-600">Marked absent / open</p>
            </Card>
          </div>

          {/* Salary Summary Banner */}
          {selectedEmployee && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#299B55]/30 bg-[#299B55]/10 p-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#003919] dark:text-emerald-300">
                  {selectedEmployee.fullName.toUpperCase()} • SALARY SUMMARY ({MONTH_NAMES[month - 1].toUpperCase()} {year})
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-xl font-bold text-[#003919] dark:text-emerald-100">
                    {formatINR(bannerBalancePayable)}
                  </span>
                  <span className="text-xs text-muted-foreground">Balance Payable</span>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setSummaryEmployeeId(selectedEmployee.id);
                  setSummaryOpen(true);
                }}
                className="shrink-0 rounded-xl"
              >
                View Summary
              </Button>
            </div>
          )}

          {/* Employee's Attendance & Payment Sheet */}
          <Card className="p-4 space-y-3.5">
            <div>
              <h3 className="text-base font-bold">
                {selectedEmployee ? `${selectedEmployee.fullName}'s` : 'Employee'} Attendance &amp; Payment Sheet
              </h3>
              <p className="text-xs text-muted-foreground">
                Click any calendar date to view details, update attendance, or record Salary Advance.
              </p>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#299B55]" /> Present
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Half Day
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> Leave (Full Day)
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Absent
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" /> Advance Paid
              </span>
            </div>

            {/* Calendar Grid */}
            {loading ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                Loading calendar...
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].map((d) => (
                  <div key={d} className="py-1 text-[10px] font-semibold text-muted-foreground">
                    {d}
                  </div>
                ))}
                {Array.from({ length: firstWeekday }).map((_, i) => (
                  <div key={`pad-${i}`} />
                ))}
                {calendar.map((day) => {
                  const dayNum = Number(day.date.split('-')[2]);
                  const hasAdv = advanceDateSet.has(day.date);

                  let cardCls = 'border-border/70 bg-background hover:bg-muted';
                  let dotCls = '';

                  if (day.status === 'PRESENT') {
                    cardCls =
                      'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200';
                    dotCls = 'bg-[#299B55]';
                  } else if (day.status === 'HALF_DAY') {
                    cardCls =
                      'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200';
                    dotCls = 'bg-amber-500';
                  } else if (day.status === 'LEAVE' || day.status === 'HOLIDAY') {
                    cardCls =
                      'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200';
                    dotCls = 'bg-sky-500';
                  } else if (day.status === 'ABSENT') {
                    cardCls =
                      'border-[#263B70]/50 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200';
                    dotCls = 'bg-rose-500';
                  }

                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className={`flex min-h-12 flex-col items-center justify-center rounded-xl border py-1 text-xs font-semibold transition ${cardCls}`}
                    >
                      <span>{dayNum}</span>
                      {hasAdv ? (
                        <span className="mt-0.5 rounded bg-indigo-100 px-1 text-[9px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          ADV
                        </span>
                      ) : (
                        dotCls && <span className={`mt-1 h-1.5 w-1.5 rounded-full ${dotCls}`} />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Export Attendance Summary */}
          <Card className="p-4 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              EXPORT ATTENDANCE SUMMARY
            </p>
            <div className="inline-flex rounded-xl bg-muted p-1">
              <button
                type="button"
                onClick={() => setExportScope('selected')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  exportScope === 'selected' ? 'bg-card shadow-sm' : 'text-muted-foreground'
                }`}
              >
                {selectedEmployee?.fullName || 'Selected'}
              </button>
              <button
                type="button"
                onClick={() => setExportScope('all')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  exportScope === 'all' ? 'bg-card shadow-sm' : 'text-muted-foreground'
                }`}
              >
                All Employees
              </button>
            </div>
            <div className="grid grid-cols-3 adaptive-grid-3 gap-2">
              <Button size="sm" onClick={() => handleExport('pdf')} className="rounded-xl">
                <FileText className="h-3.5 w-3.5" /> PDF
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleExport('excel')}
                className="rounded-xl"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#299B55]" /> Excel
              </Button>
              <Button
                size="sm"
                variant="accent"
                onClick={() => handleExport('csv')}
                className="rounded-xl"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 2: Payment & Advance Records (Image 3)                         */}
      {/* ================================================================== */}
      {tab === 'records' && (
        <div className="space-y-4">
          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Employee:</span>
              <select
                value={recordEmployeeFilter}
                onChange={(e) => setRecordEmployeeFilter(e.target.value)}
                className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium"
              >
                <option value="">All Employees</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="flex items-center gap-1 text-xs text-muted-foreground mr-1">
                <Filter className="h-3.5 w-3.5" /> Filter Type:
              </span>
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'ADVANCE', label: 'Salary Advance' },
                  { id: 'BATA', label: 'Daily Bata' },
                  { id: 'SALARY', label: 'Final Settlement' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRecordTypeFilter(f.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    recordTypeFilter === f.id
                      ? 'bg-[#263B70] text-white'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <p className="text-xs text-muted-foreground">
              Showing {unifiedRecords.length} transaction records
            </p>
          </Card>

          <div className="space-y-3">
            {unifiedRecords.length === 0 ? (
              <Card className="p-8 text-center text-sm text-muted-foreground">
                No payment or advance records found for {MONTH_NAMES[month - 1]} {year}.
              </Card>
            ) : (
              unifiedRecords.map((rec) => (
                <Card key={`${rec.kind}-${rec.id}`} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#263B70] text-sm font-bold text-white">
                        {rec.employeeName.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-sm">{rec.employeeName}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(rec.date).toLocaleDateString('en-IN', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}{' '}
                          •{' '}
                          {new Date(rec.date).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        {rec.description && (
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {rec.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold">{formatINR(rec.amount)}</span>
                      {rec.kind !== 'SALARY' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(rec.kind, rec.id)}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Delete record"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={rec.kind === 'ADVANCE' ? 'default' : rec.kind === 'BATA' ? 'warning' : 'success'}>
                        {rec.kind === 'ADVANCE'
                          ? 'SALARY ADVANCE'
                          : rec.kind === 'BATA'
                          ? 'DAILY BATA'
                          : 'FINAL SETTLEMENT'}
                      </Badge>
                      <Badge variant="neutral">{rec.paymentMode}</Badge>
                    </div>

                    {rec.receiptId && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownloadReceipt(rec.receiptId!)}
                        className="rounded-xl"
                      >
                        <Download className="h-3.5 w-3.5 text-[#263B70] dark:text-blue-300" />
                        Payslip
                      </Button>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 3: Monthly Salary Dashboard (Image 4 bottom + Settle status)   */}
      {/* ================================================================== */}
      {tab === 'dashboard' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {MONTH_NAMES[month - 1]} {year} • {payrolls.length} processed payrolls
            </p>
            <Button
              size="sm"
              onClick={handleProcessPayroll}
              disabled={processingPayroll}
              className="rounded-xl"
            >
              <Play className="h-3.5 w-3.5" />
              {processingPayroll ? 'Processing...' : 'Process Monthly Payroll'}
            </Button>
          </div>

          <div className="space-y-3">
            {employees.map((emp) => {
              const p = payrolls.find((item) => item.employeeId === emp.id);
              const empAdv = advances
                .filter((a) => a.employeeId === emp.id)
                .reduce((s, a) => s + Number(a.amount || 0), 0);

              const monthlySalary = p
                ? Number(p.baseSalary)
                : Number(emp.salaryStructure?.baseSalary || 0);
              const advDeducted = p ? Number(p.totalAdvances) : empAdv;
              const balancePayable = p
                ? Number(p.remainingAmount)
                : Math.max(0, monthlySalary - advDeducted);

              const isSettled = p ? p.status === 'PAID' || balancePayable <= 0 : false;
              const isPartial = p ? p.status === 'PARTIALLY_PAID' && balancePayable > 0 : false;

              return (
                <Card key={emp.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#263B70] text-sm font-bold text-white">
                        {emp.fullName.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-sm">{emp.fullName}</p>
                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                          {emp.employeeCode} • {emp.designation}
                        </p>
                      </div>
                    </div>

                    <Badge
                      variant={isSettled ? 'success' : isPartial ? 'warning' : 'neutral'}
                    >
                      {isSettled ? 'SETTLED' : isPartial ? 'PARTIAL' : 'PENDING'}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-3 adaptive-grid-3 gap-2">
                    <div className="rounded-xl bg-muted/50 p-2.5">
                      <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                        Monthly Salary
                      </p>
                      <p className="mt-1 text-sm font-bold">{formatINR(monthlySalary)}</p>
                    </div>

                    <div className="rounded-xl bg-muted/50 p-2.5">
                      <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                        Advance Deducted
                      </p>
                      <p className="mt-1 text-sm font-bold text-rose-600">
                        -{formatINR(advDeducted)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#299B55]/30 bg-[#299B55]/10 p-2.5">
                      <p className="text-[10px] font-semibold uppercase text-[#003919] dark:text-emerald-300">
                        Balance Payable
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#003919] dark:text-emerald-100">
                        {formatINR(balancePayable)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSummaryEmployeeId(emp.id);
                        setSummaryOpen(true);
                      }}
                      className="rounded-xl"
                    >
                      View Summary
                    </Button>
                    {p && balancePayable > 0 && (
                      <Button
                        size="sm"
                        variant="accent"
                        onClick={() => {
                          setPayModalPayroll(p);
                          setPayAmount(String(balancePayable));
                          setPayDesc('');
                        }}
                        className="rounded-xl"
                      >
                        Settle / Pay
                      </Button>
                    )}
                    {p && (
                      <Button
                        size="sm"
                        onClick={() => handleDownloadPayslip(p.id, emp.employeeCode)}
                        className="rounded-xl"
                      >
                        <Download className="h-3.5 w-3.5" /> Payslip
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Modals */}
      <AttendanceCalendarModal
        open={calendarModalOpen}
        onClose={() => setCalendarModalOpen(false)}
        month={month}
        year={year}
        onChangeMonthYear={(m, y) => {
          setMonth(m);
          setYear(y);
        }}
        calendar={calendar}
        advanceDates={advanceDateSet}
        onSelectDate={(day) => setSelectedDay(day)}
      />

      <AddAdvanceModal
        open={addAdvanceOpen}
        onClose={() => setAddAdvanceOpen(false)}
        employees={employees}
        defaultEmployeeId={selectedEmployeeId}
        onSaved={() => loadMonthData(selectedEmployeeId, month, year)}
      />

      <SalarySummaryModal
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        employee={summaryEmployee}
        month={month}
        year={year}
        payroll={summaryPayroll}
        advancesTotal={summaryAdvanceTotal}
        bataTotal={summaryBataTotal}
        onPayrollChanged={() => loadMonthData(selectedEmployeeId, month, year)}
      />

      <DayUpdateModal
        open={!!selectedDay}
        onClose={() => setSelectedDay(null)}
        day={selectedDay}
        employee={selectedEmployee}
        onSaved={() => loadMonthData(selectedEmployeeId, month, year)}
      />

      {/* Pay / Settle Modal */}
      <Modal
        open={!!payModalPayroll}
        onClose={() => setPayModalPayroll(null)}
        title={`Settle Salary — ${payModalPayroll?.employee.fullName || ''}`}
      >
        <form onSubmit={handleSettlePayment} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium">Amount (₹)</label>
            <input
              type="number"
              required
              min="1"
              step="any"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Payment Method</label>
            <select
              value={payMode}
              onChange={(e) => setPayMode(e.target.value as any)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Remarks</label>
            <input
              type="text"
              placeholder="e.g. Monthly salary settlement"
              value={payDesc}
              onChange={(e) => setPayDesc(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPayModalPayroll(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={paying}>
              {paying ? 'Recording...' : 'Confirm Payment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
