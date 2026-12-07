import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { Card, StaffAvatar } from '../../components/ui/Primitives';
import { GlassMonthPicker } from '../../components/ui/GlassDatePicker';
import { DayUpdateModal } from './payroll/PayrollModals';
import { PayrollPayslipView } from './payroll/PayrollPayslipView';
import { AddAdvanceView, MarkSalaryPaidView } from './payroll/PayrollSubViews';
import {
  AdvanceRecord,
  BranchItem,
  CalendarDay,
  DepartmentItem,
  EmployeeItem,
  MONTH_NAMES,
  PaymentTransactionRecord,
  PayrollRecord,
  downloadBlob,
} from './payroll/types';

type PayrollView = 'list' | 'payslip' | 'add-advance' | 'mark-paid';
type StatusFilter = 'ALL' | 'UNPAID' | 'PAID' | 'ADVANCE';

const formatCompactINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(val) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(val || 0);

export const AdminPayrollHubPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);

  const [view, setView] = useState<PayrollView>('list');

  // Master data
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);

  // Monthly payroll data
  const [payrolls, setPayrolls] = useState<PayrollRecord[]>([]);
  const [advances, setAdvances] = useState<AdvanceRecord[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransactionRecord[]>([]);
  const [calendar, setCalendar] = useState<CalendarDay[]>([]);

  // List filters
  const [branchFilter, setBranchFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  // Selection & modals
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);
  const [deleteAdvanceId, setDeleteAdvanceId] = useState<string | null>(null);
  const [deletingAdvance, setDeletingAdvance] = useState(false);
  const [exportScope, setExportScope] = useState<'selected' | 'all'>('selected');
  const [loading, setLoading] = useState(true);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const loadMasterData = useCallback(async () => {
    const [empRes, branchRes, deptRes] = await Promise.all([
      api.get('/employees'),
      api.get('/settings/branches'),
      api.get('/settings/departments'),
    ]);
    const empList: EmployeeItem[] = empRes.data || [];
    setEmployees(empList);
    setBranches(branchRes.data || []);
    setDepartments(deptRes.data || []);
    if (!selectedEmployeeId && empList.length > 0) {
      setSelectedEmployeeId(empList[0].id);
    }
  }, [selectedEmployeeId]);

  const loadMonthData = useCallback(async (m: number, y: number) => {
    setLoading(true);
    try {
      const [payRes, advRes, txRes] = await Promise.all([
        api.get('/payroll', { params: { month: m, year: y } }),
        api.get('/payroll/advances', { params: { month: m, year: y } }),
        api.get('/payroll/transactions', { params: { month: m, year: y } }),
      ]);
      setPayrolls(payRes.data || []);
      setAdvances(advRes.data || []);
      setTransactions(txRes.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadEmployeeCalendar = useCallback(async (empId: string, m: number, y: number) => {
    if (!empId) {
      setCalendar([]);
      return;
    }
    setCalendarLoading(true);
    try {
      const res = await api.get(`/attendance/employee/${empId}/calendar`, {
        params: { month: m, year: y },
      });
      setCalendar(res.data || []);
    } finally {
      setCalendarLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadMasterData(), loadMonthData(month, year)]);
    if (selectedEmployeeId) {
      await loadEmployeeCalendar(selectedEmployeeId, month, year);
    }
  }, [loadMasterData, loadMonthData, loadEmployeeCalendar, month, year, selectedEmployeeId]);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  useEffect(() => {
    const empParam = searchParams.get('employeeId');
    if (empParam && employees.some((e) => e.id === empParam)) {
      setSelectedEmployeeId(empParam);
      setView('payslip');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, employees, setSearchParams]);

  useEffect(() => {
    loadMonthData(month, year);
  }, [month, year, loadMonthData]);

  useEffect(() => {
    if (selectedEmployeeId && view === 'payslip') {
      loadEmployeeCalendar(selectedEmployeeId, month, year);
    }
  }, [selectedEmployeeId, month, year, view, loadEmployeeCalendar]);

  // Live sync on window focus, staff-updated, & socket events (attendance / leave / payroll updates)
  useEffect(() => {
    const onFocus = () => {
      refreshAll();
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('staff-updated', onFocus);

    const socket = getSocket();
    const onSyncEvent = () => {
      refreshAll();
    };
    socket.on('attendance:updated', onSyncEvent);
    socket.on('leave:updated', onSyncEvent);
    socket.on('payroll:updated', onSyncEvent);

    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('staff-updated', onFocus);
      socket.off('attendance:updated', onSyncEvent);
      socket.off('leave:updated', onSyncEvent);
      socket.off('payroll:updated', onSyncEvent);
    };
  }, [refreshAll]);

  const payrollByEmpId = useMemo(() => {
    const map = new Map<string, PayrollRecord>();
    payrolls.forEach((p) => map.set(p.employeeId, p));
    return map;
  }, [payrolls]);

  const advancesByEmpId = useMemo(() => {
    const map = new Map<string, AdvanceRecord[]>();
    advances.forEach((a) => {
      const list = map.get(a.employeeId) || [];
      list.push(a);
      map.set(a.employeeId, list);
    });
    return map;
  }, [advances]);

  const transactionsByEmpId = useMemo(() => {
    const map = new Map<string, PaymentTransactionRecord[]>();
    transactions.forEach((t) => {
      const list = map.get(t.employeeId) || [];
      list.push(t);
      map.set(t.employeeId, list);
    });
    return map;
  }, [transactions]);

  // Available departments filtered by selected branch
  const visibleDepartments = useMemo(() => {
    if (!branchFilter) return departments;
    return departments.filter((d) => d.branchId === branchFilter);
  }, [departments, branchFilter]);

  // Enriched staff rows for Image 3
  const staffRows = useMemo(() => {
    return employees
      .map((emp) => {
        const payroll = payrollByEmpId.get(emp.id);
        const empAdvances = advancesByEmpId.get(emp.id) || [];
        const advanceTotal = empAdvances.reduce((s, a) => s + Number(a.amount || 0), 0);
        const baseSalary = Number(payroll?.baseSalary ?? emp.salaryStructure?.baseSalary ?? 0);
        const netSalary = Number(payroll?.netSalary ?? baseSalary);
        const totalPaid = Number(payroll?.totalPaid ?? 0);
        const pending = Math.max(0, netSalary - advanceTotal - totalPaid);
        const isPaid = pending === 0 && netSalary > 0;

        return {
          employee: emp,
          payroll,
          baseSalary,
          netSalary,
          advanceTotal,
          totalPaid,
          pending,
          isPaid,
        };
      })
      .sort((a, b) => a.employee.fullName.localeCompare(b.employee.fullName));
  }, [employees, payrollByEmpId, advancesByEmpId]);

  // Apply branch, department, and search filters (before status pill counts)
  const baseFilteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffRows.filter((row) => {
      if (branchFilter && (row.employee.branchId || row.employee.branch?.id) !== branchFilter) {
        return false;
      }
      if (
        departmentFilter &&
        (row.employee.departmentId || row.employee.department?.id) !== departmentFilter
      ) {
        return false;
      }
      if (
        q &&
        !row.employee.fullName.toLowerCase().includes(q) &&
        !row.employee.designation.toLowerCase().includes(q) &&
        !row.employee.employeeCode.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [staffRows, branchFilter, departmentFilter, searchQuery]);

  const counts = useMemo(() => {
    const all = baseFilteredRows.length;
    const unpaid = baseFilteredRows.filter((r) => !r.isPaid).length;
    const paid = baseFilteredRows.filter((r) => r.isPaid).length;
    const advance = baseFilteredRows.filter((r) => r.advanceTotal > 0).length;
    return { all, unpaid, paid, advance };
  }, [baseFilteredRows]);

  const filteredRows = useMemo(() => {
    if (statusFilter === 'UNPAID') return baseFilteredRows.filter((r) => !r.isPaid);
    if (statusFilter === 'PAID') return baseFilteredRows.filter((r) => r.isPaid);
    if (statusFilter === 'ADVANCE') return baseFilteredRows.filter((r) => r.advanceTotal > 0);
    return baseFilteredRows;
  }, [baseFilteredRows, statusFilter]);

  const summaryTotals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        totalSalary: acc.totalSalary + r.netSalary,
        advances: acc.advances + r.advanceTotal,
        pending: acc.pending + r.pending,
      }),
      { totalSalary: 0, advances: 0, pending: 0 },
    );
  }, [filteredRows]);

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmployeeId) || employees[0],
    [employees, selectedEmployeeId],
  );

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

  const handleDownloadPayslip = async () => {
    if (!selectedEmployee) return;
    setDownloadingPdf(true);
    try {
      let payroll = payrollByEmpId.get(selectedEmployee.id);
      if (!payroll) {
        const res = await api.post('/payroll/process', {
          month,
          year,
          employeeId: selectedEmployee.id,
        });
        payroll = res.data?.[0];
        await loadMonthData(month, year);
      }
      if (payroll?.id) {
        const pdfRes = await api.get(`/payroll/${payroll.id}/slip/pdf`, {
          responseType: 'blob',
        });
        downloadBlob(pdfRes.data, `payslip-${selectedEmployee.employeeCode}-${month}-${year}.pdf`);
      }
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDeleteAdvance = (id: string) => {
    setDeleteAdvanceId(id);
  };

  const confirmDeleteAdvance = async () => {
    if (!deleteAdvanceId) return;
    setDeletingAdvance(true);
    try {
      await api.delete(`/payroll/advances/${deleteAdvanceId}`);
      setDeleteAdvanceId(null);
      await refreshAll();
    } finally {
      setDeletingAdvance(false);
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
      await handleDownloadPayslip();
      return;
    }

    // CSV export
    const rows: string[] = ['Employee,Date,Status,Working Hours,Late Minutes'];
    if (exportScope === 'selected' && selectedEmployee) {
      calendar.forEach((d) => {
        rows.push(
          `"${selectedEmployee.fullName}",${d.date},${d.status},${d.workingHours},${d.lateMinutes}`,
        );
      });
    } else {
      staffRows.forEach((r) => {
        rows.push(
          `"${r.employee.fullName}",${MONTH_NAMES[month - 1]} ${year},${r.isPaid ? 'PAID' : 'UNPAID'},Base: ${r.baseSalary},Pending: ${r.pending}`,
        );
      });
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, `attendance-summary-${month}-${year}.csv`);
  };

  return (
    <div className="space-y-4">
      {/* ================================================================== */}
      {/* VIEW 1: Payroll List (Image 3)                                     */}
      {/* ================================================================== */}
      {view === 'list' && (
        <div className="space-y-3.5">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
              Payroll
            </h2>
            <p className="text-xs text-muted-foreground">
              Search a name or filter, then tap to open the payslip
            </p>
          </div>

          {/* Row 1: Month Selector + Branch */}
          <div className="grid grid-cols-[1.25fr_1fr] gap-2">
            <div className="flex items-center justify-between rounded-full bg-white/85 dark:bg-card/85 backdrop-blur-md px-1.5 py-1.5 shadow-[0_2px_10px_rgba(15,23,42,0.05)] border border-white/70 dark:border-white/10 min-w-0">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Previous month"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMonthPickerOpen(true)}
                className="truncate rounded-full px-1.5 py-0.5 text-xs sm:text-sm font-semibold text-foreground hover:bg-slate-100/80 dark:hover:bg-slate-800 transition"
              >
                {MONTH_NAMES[month - 1]} {year}
              </button>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Next month"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <select
              value={branchFilter}
              onChange={(e) => {
                setBranchFilter(e.target.value);
                setDepartmentFilter('');
              }}
              aria-label="Filter by branch"
              className="min-w-0 rounded-full bg-white/85 dark:bg-card/85 backdrop-blur-md px-3.5 py-2.5 text-xs sm:text-sm font-medium text-foreground shadow-[0_2px_10px_rgba(15,23,42,0.05)] border border-white/70 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Row 2: Search Name + Department */}
          <div className="grid grid-cols-2 gap-2">
            <div className="relative min-w-0">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name"
                className="w-full rounded-full bg-white/85 dark:bg-card/85 backdrop-blur-md py-2.5 pl-9 pr-3 text-xs sm:text-sm text-foreground placeholder:text-slate-400 shadow-[0_2px_10px_rgba(15,23,42,0.05)] border border-white/70 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
              />
            </div>

            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter by department"
              className="min-w-0 rounded-full bg-white/85 dark:bg-card/85 backdrop-blur-md px-3.5 py-2.5 text-xs sm:text-sm font-medium text-foreground shadow-[0_2px_10px_rgba(15,23,42,0.05)] border border-white/70 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
            >
              <option value="">All Departments</option>
              {visibleDepartments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'ALL', label: `All ${counts.all}` },
                { id: 'UNPAID', label: `Unpaid ${counts.unpaid}` },
                { id: 'PAID', label: `Paid ${counts.paid}` },
                { id: 'ADVANCE', label: `Advance ${counts.advance}` },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  statusFilter === pill.id
                    ? 'bg-[#3832B8] text-white shadow-sm'
                    : 'bg-white/85 dark:bg-card/85 text-foreground shadow-[0_2px_8px_rgba(15,23,42,0.04)] border border-white/70 dark:border-white/10 hover:bg-white'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {/* Summary Card */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-white/85 dark:bg-card/85 backdrop-blur-md p-4 shadow-[0_2px_12px_rgba(15,23,42,0.05)] border border-white/70 dark:border-white/10">
            <div>
              <p className="text-[11px] text-muted-foreground">Total salary</p>
              <p className="mt-0.5 text-sm sm:text-base font-extrabold text-foreground">
                {formatCompactINR(summaryTotals.totalSalary)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Advances</p>
              <p className="mt-0.5 text-sm sm:text-base font-extrabold text-foreground">
                {formatCompactINR(summaryTotals.advances)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Pending</p>
              <p className="mt-0.5 text-sm sm:text-base font-extrabold text-foreground">
                {formatCompactINR(summaryTotals.pending)}
              </p>
            </div>
          </div>

          {/* List Meta */}
          <div className="flex items-center justify-between px-1 text-[11px] text-muted-foreground">
            <span>
              Showing {filteredRows.length} of {baseFilteredRows.length} staff
            </span>
            <span>Sorted by name</span>
          </div>

          {/* Staff Cards */}
          {loading ? (
            <Card className="p-8 text-center text-xs text-muted-foreground rounded-2xl border-white/70 bg-white/85">
              Loading payroll...
            </Card>
          ) : filteredRows.length === 0 ? (
            <Card className="p-8 text-center text-xs text-muted-foreground rounded-2xl border-white/70 bg-white/85">
              No staff members match the current filters.
            </Card>
          ) : (
            <div className="space-y-2.5">
              {filteredRows.map((row) => {
                const displayAmount = row.isPaid ? row.netSalary : row.pending;
                return (
                  <button
                    key={row.employee.id}
                    type="button"
                    onClick={() => {
                      setSelectedEmployeeId(row.employee.id);
                      setView('payslip');
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl bg-white/85 dark:bg-card/85 backdrop-blur-md border border-white/70 dark:border-white/10 p-3.5 text-left shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:bg-white dark:hover:bg-card transition"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <StaffAvatar
                        name={row.employee.fullName}
                        photoUrl={row.employee.profilePhotoUrl}
                        sizeClass="h-10 w-10 text-sm"
                        fallbackClass="bg-[#3832B8]/10 text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">
                          {row.employee.fullName}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {row.employee.designation} · {formatCompactINR(row.baseSalary)} · Adv{' '}
                          {formatCompactINR(row.advanceTotal)}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-sm font-extrabold text-foreground">
                        {formatCompactINR(displayAmount)}
                      </p>
                      <span
                        className={`mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          row.isPaid
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {row.isPaid ? 'Paid' : 'Unpaid'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* VIEW 2: Payslip Detail + Embedded Attendance Sheet (Image 4 & 2)   */}
      {/* ================================================================== */}
      {view === 'payslip' && (
        <PayrollPayslipView
          month={month}
          year={year}
          employees={employees}
          selectedEmployee={selectedEmployee}
          onSelectEmployee={(id) => setSelectedEmployeeId(id)}
          payroll={selectedEmployee ? payrollByEmpId.get(selectedEmployee.id) : undefined}
          advances={selectedEmployee ? advancesByEmpId.get(selectedEmployee.id) || [] : []}
          transactions={
            selectedEmployee ? transactionsByEmpId.get(selectedEmployee.id) || [] : []
          }
          calendar={calendar}
          loading={calendarLoading}
          downloadingPdf={downloadingPdf}
          exportScope={exportScope}
          onChangeExportScope={setExportScope}
          onBack={() => setView('list')}
          onDownloadPayslip={handleDownloadPayslip}
          onOpenAddAdvance={() => setView('add-advance')}
          onOpenMarkPaid={() => setView('mark-paid')}
          onDeleteAdvance={handleDeleteAdvance}
          onSelectDay={(day) => setSelectedDay(day)}
          onExport={handleExport}
        />
      )}

      {/* ================================================================== */}
      {/* VIEW 3: Add Advance (Image 5)                                      */}
      {/* ================================================================== */}
      {view === 'add-advance' && (
        <AddAdvanceView
          month={month}
          year={year}
          employees={employees}
          selectedEmployeeId={selectedEmployee?.id || ''}
          onSelectEmployee={(id) => setSelectedEmployeeId(id)}
          currentAdvancesForEmployee={(empId) =>
            (advancesByEmpId.get(empId) || []).reduce((s, a) => s + Number(a.amount || 0), 0)
          }
          payrollForEmployee={(empId) => payrollByEmpId.get(empId)}
          onCancel={() => setView('payslip')}
          onSaved={async () => {
            await refreshAll();
            setView('payslip');
          }}
        />
      )}

      {/* ================================================================== */}
      {/* VIEW 4: Mark Salary Paid (Image 6)                                 */}
      {/* ================================================================== */}
      {view === 'mark-paid' && (
        <MarkSalaryPaidView
          month={month}
          year={year}
          employee={selectedEmployee}
          payroll={selectedEmployee ? payrollByEmpId.get(selectedEmployee.id) : undefined}
          totalAdvances={
            selectedEmployee
              ? (advancesByEmpId.get(selectedEmployee.id) || []).reduce(
                  (s, a) => s + Number(a.amount || 0),
                  0,
                )
              : 0
          }
          onCancel={() => setView('payslip')}
          onConfirmed={async () => {
            await refreshAll();
            setView('payslip');
          }}
        />
      )}

      {/* Month / Year Calendar Picker Modal */}
      <GlassMonthPicker
        open={monthPickerOpen}
        month={month}
        year={year}
        onChange={(m, y) => {
          setMonth(m);
          setYear(y);
        }}
        onClose={() => setMonthPickerOpen(false)}
      />

      {/* Day Update Modal (from Attendance & Payment Sheet) */}
      <DayUpdateModal
        open={!!selectedDay}
        onClose={() => setSelectedDay(null)}
        day={selectedDay}
        employee={selectedEmployee}
        onSaved={refreshAll}
      />

      {/* In-App Delete Advance Confirmation Modal */}
      {deleteAdvanceId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4"
          onClick={() => !deletingAdvance && setDeleteAdvanceId(null)}
        >
          <div
            className="w-full max-w-[320px] rounded-[24px] border border-white/60 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 className="text-base font-bold text-foreground">Delete advance?</h3>
              <p className="text-xs text-muted-foreground">
                This will remove the advance record and update the pending salary balance.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deletingAdvance}
                onClick={() => setDeleteAdvanceId(null)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingAdvance}
                onClick={confirmDeleteAdvance}
                className="rounded-full bg-rose-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50 transition"
              >
                {deletingAdvance ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
