import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import {
  StaffProfileData,
  StaffProfileView,
  calcServiceDuration,
} from './staff/StaffProfileView';
import { StaffFormView } from './staff/StaffFormView';

type StaffView = 'list' | 'profile' | 'form';

const frostedCls =
  'bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md shadow-[0_2px_10px_rgba(15,23,42,0.05)]';

export const AdminEmployeesPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [view, setView] = useState<StaffView>('list');
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');

  const [employees, setEmployees] = useState<StaffProfileData[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [departments, setDepartments] = useState<
    { id: string; name: string; branchId?: string }[]
  >([]);
  const [shifts, setShifts] = useState<
    { id: string; name: string; startTime: string; endTime: string; branchId?: string }[]
  >([]);

  // List filters
  const [branchFilter, setBranchFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingList, setLoadingList] = useState(true);

  // Selected employee & live profile data
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [loadingProfileLive, setLoadingProfileLive] = useState(false);
  const [attendanceCalendar, setAttendanceCalendar] = useState<any[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<any[]>([]);
  const [pendingLeaveCount, setPendingLeaveCount] = useState(0);
  const [payroll, setPayroll] = useState<any | null>(null);
  const [advancesTotal, setAdvancesTotal] = useState(0);

  const loadMasterData = useCallback(async () => {
    setLoadingList(true);
    try {
      const [empRes, branchRes, deptRes, shiftRes] = await Promise.all([
        api.get('/employees'),
        api.get('/settings/branches'),
        api.get('/settings/departments'),
        api.get('/settings/shifts'),
      ]);
      setEmployees(empRes.data || []);
      setBranches(branchRes.data || []);
      setDepartments(deptRes.data || []);
      setShifts(shiftRes.data || []);
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadEmployeeLiveStats = useCallback(async (empId: string) => {
    if (!empId) return;
    setLoadingProfileLive(true);
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();

    try {
      const [calRes, balRes, leaveRes, payRes, advRes] = await Promise.all([
        api.get(`/attendance/employee/${empId}/calendar`, { params: { month, year } }),
        api.get(`/leaves/balance/${empId}`, { params: { year } }).catch(() => ({ data: [] })),
        api
          .get('/leaves', { params: { employeeId: empId, status: 'PENDING' } })
          .catch(() => ({ data: [] })),
        api.get('/payroll', { params: { employeeId: empId, month, year } }).catch(() => ({ data: [] })),
        api
          .get('/payroll/advances', { params: { employeeId: empId, month, year } })
          .catch(() => ({ data: [] })),
      ]);

      setAttendanceCalendar(calRes.data || []);
      setLeaveBalances(balRes.data || []);
      setPendingLeaveCount((leaveRes.data || []).length);
      setPayroll((payRes.data || [])[0] || null);
      const advSum = (advRes.data || []).reduce(
        (s: number, a: any) => s + Number(a.amount || 0),
        0,
      );
      setAdvancesTotal(advSum);
    } finally {
      setLoadingProfileLive(false);
    }
  }, []);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  useEffect(() => {
    const empParam = searchParams.get('employeeId');
    if (empParam && employees.some((e) => e.id === empParam)) {
      setSelectedEmployeeId(empParam);
      setView('profile');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, employees, setSearchParams]);

  useEffect(() => {
    if (view === 'profile' && selectedEmployeeId) {
      loadEmployeeLiveStats(selectedEmployeeId);
    }
  }, [view, selectedEmployeeId, loadEmployeeLiveStats]);

  const visibleDepartments = useMemo(() => {
    if (!branchFilter) return departments;
    return departments.filter((d) => !d.branchId || d.branchId === branchFilter);
  }, [departments, branchFilter]);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...employees]
      .filter((emp) => {
        if (branchFilter && emp.branch?.id !== branchFilter) return false;
        if (departmentFilter && emp.department?.id !== departmentFilter) return false;
        if (
          q &&
          !emp.fullName.toLowerCase().includes(q) &&
          !emp.phone.toLowerCase().includes(q) &&
          !emp.employeeCode.toLowerCase().includes(q) &&
          !emp.designation.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [employees, branchFilter, departmentFilter, searchQuery]);

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmployeeId) || null,
    [employees, selectedEmployeeId],
  );

  const handleToggleStatus = async () => {
    if (!selectedEmployee) return;
    if (selectedEmployee.status === 'INACTIVE') {
      await api.patch(`/employees/${selectedEmployee.id}`, { status: 'ACTIVE' });
    } else {
      await api.patch(`/employees/${selectedEmployee.id}`, { status: 'INACTIVE' });
    }
    await loadMasterData();
  };

  const handleDeleteEmployee = async () => {
    if (!selectedEmployee) return;
    try {
      await api.delete(`/employees/${selectedEmployee.id}`);
      showToast('Staff deleted successfully');
      setSelectedEmployeeId('');
      setView('list');
      await loadMasterData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete staff', 'error');
    }
  };

  return (
    <div className="space-y-3.5">
      {/* ================================================================== */}
      {/* VIEW 1: Staff Directory List (Image 2)                             */}
      {/* ================================================================== */}
      {view === 'list' && (
        <div className="space-y-3.5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
                Staff Directory
              </h2>
              <p className="text-xs text-muted-foreground">
                {employees.length} staff · tap a card for full details
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFormMode('create');
                setView('form');
              }}
              className="shrink-0 rounded-full bg-[#3832B8] px-4 py-2 text-xs font-semibold text-white shadow-md hover:bg-[#2f299e] transition"
            >
              Add staff
            </button>
          </div>

          {/* Row 1: Branch + Department */}
          <div className="grid grid-cols-2 gap-2">
            <select
              value={branchFilter}
              onChange={(e) => {
                setBranchFilter(e.target.value);
                setDepartmentFilter('');
              }}
              aria-label="Filter by branch"
              className={`min-w-0 rounded-full ${frostedCls} px-4 py-2.5 text-xs sm:text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30`}
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter by department"
              className={`min-w-0 rounded-full ${frostedCls} px-4 py-2.5 text-xs sm:text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30`}
            >
              <option value="">All Departments</option>
              {visibleDepartments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {/* Row 2: Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, phone or ID"
              className={`w-full rounded-full ${frostedCls} py-2.5 pl-10 pr-4 text-xs sm:text-sm text-foreground placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30`}
            />
          </div>

          {/* Meta Row */}
          <div className="flex items-center justify-between px-1 text-[11px] text-muted-foreground">
            <span>
              Showing {filteredEmployees.length} of {employees.length} staff
            </span>
            <span>Sorted by name</span>
          </div>

          {/* Staff Cards */}
          {loadingList ? (
            <div className={`rounded-2xl ${frostedCls} p-8 text-center text-xs text-muted-foreground`}>
              Loading staff directory...
            </div>
          ) : filteredEmployees.length === 0 ? (
            <div className={`rounded-2xl ${frostedCls} p-8 text-center text-xs text-muted-foreground`}>
              No staff members match the current filters.
            </div>
          ) : (
            <div className="space-y-2.5 pb-4">
              {filteredEmployees.map((emp) => {
                const service = calcServiceDuration(emp.joiningDate);
                const statusBadge =
                  emp.status === 'ACTIVE'
                    ? {
                        label: 'Active',
                        cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
                      }
                    : emp.status === 'ON_LEAVE'
                      ? {
                          label: 'On leave',
                          cls: 'bg-indigo-100 text-[#3832B8] dark:bg-indigo-950/60 dark:text-indigo-300',
                        }
                      : {
                          label: 'Inactive',
                          cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
                        };

                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => {
                      setSelectedEmployeeId(emp.id);
                      setView('profile');
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl ${frostedCls} p-3.5 text-left hover:bg-white dark:hover:bg-card transition`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {emp.profilePhotoUrl ? (
                        <img
                          src={emp.profilePhotoUrl}
                          alt={emp.fullName}
                          className="h-10 w-10 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3832B8]/10 text-sm font-bold text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200">
                          {emp.fullName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">
                          {emp.fullName}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {emp.designation} · {service.short} of service
                        </p>
                        <p className="text-[11px] text-muted-foreground">{emp.phone}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* VIEW 2: Staff Profile (Image 3)                                    */}
      {/* ================================================================== */}
      {view === 'profile' && selectedEmployee && (
        <StaffProfileView
          employee={selectedEmployee}
          attendanceCalendar={attendanceCalendar}
          leaveBalances={leaveBalances}
          pendingLeaveCount={pendingLeaveCount}
          payroll={payroll}
          advancesTotal={advancesTotal}
          loadingLive={loadingProfileLive}
          onBack={() => setView('list')}
          onEdit={() => {
            setFormMode('edit');
            setView('form');
          }}
          onDelete={handleDeleteEmployee}
          onViewPayslip={() => navigate('/admin/payroll')}
          onToggleStatus={handleToggleStatus}
        />
      )}

      {/* ================================================================== */}
      {/* VIEW 3: Add / Edit Staff Form (Image 4)                            */}
      {/* ================================================================== */}
      {view === 'form' && (
        <StaffFormView
          mode={formMode}
          initialEmployee={formMode === 'edit' ? selectedEmployee : null}
          branches={branches}
          departments={departments}
          shifts={shifts}
          onCancel={() => setView(formMode === 'edit' && selectedEmployee ? 'profile' : 'list')}
          onSaved={async (savedId) => {
            await loadMasterData();
            if (savedId) {
              setSelectedEmployeeId(savedId);
              setView('profile');
            } else {
              setView('list');
            }
          }}
        />
      )}
    </div>
  );
};
