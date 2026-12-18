import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { api } from '../../lib/api';
import { Modal, Button } from '../../components/ui/Primitives';
import { GlassDatePicker } from '../../components/ui/GlassDatePicker';
import { StaffAvatar } from '../../components/ui/Primitives';
import { useToast } from '../../context/ToastContext';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = [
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

const toDateStr = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const normalizeDateKey = (input: string | Date) => {
  const d = new Date(input);
  return toDateStr(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

const formatShortDayMonth = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(y, m - 1, d));
};

const formatFullShortDate = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(y, m - 1, d));
};

const formatWeekdayDayMonth = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(y, m - 1, d));
};

export const AdminLeavesPage: React.FC = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const todayStr = toDateStr(new Date());

  const [requests, setRequests] = useState<any[]>([]);
  const [attendances, setAttendances] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);

  // View 1 state
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [yearInput, setYearInput] = useState(() => String(new Date().getFullYear()));
  const [editingYear, setEditingYear] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth()); // 0-indexed
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [deptFilter, setDeptFilter] = useState('');
  const [activeTab, setActiveTab] = useState<'date' | 'pending'>('date');
  const [dateSubFilter, setDateSubFilter] = useState<'' | 'APPROVED' | 'REJECTED' | 'ABSENT'>('');
  const [returnContext, setReturnContext] = useState<{
    returnTo: string;
    employeeId?: string;
    calMonth?: number;
    calYear?: number;
  } | null>(null);
  const [priorityTarget, setPriorityTarget] = useState<{
    employeeId: string;
    date: string;
  } | null>(null);
  const [highlightActive, setHighlightActive] = useState(false);

  // View 2: New Leave Request state
  const [showNewForm, setShowNewForm] = useState(false);
  const [desktopDrawerOpen, setDesktopDrawerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [datePickerTarget, setDatePickerTarget] = useState<'start' | 'end' | null>(null);
  const [addForm, setAddForm] = useState({
    employeeId: '',
    leaveTypeId: '',
    startDate: todayStr,
    endDate: todayStr,
    reason: '',
  });

  // Reject modal
  const [rejectItem, setRejectItem] = useState<any>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Quick Mark Absent as Present modal
  const [absentEmpModal, setAbsentEmpModal] = useState<any>(null);
  const [markingPresent, setMarkingPresent] = useState(false);
  const [selectedAbsentEmpIds, setSelectedAbsentEmpIds] = useState<string[]>([]);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkMarkingPresent, setBulkMarkingPresent] = useState(false);

  // Top iPhone-style Dynamic Island notification
  const [savedBanner, setSavedBanner] = useState<{
    employeeName: string;
    dateLabel: string;
    startDate: string;
  } | null>(null);
  const [bannerClosing, setBannerClosing] = useState(false);
  const pendingSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!savedBanner) return;
    setBannerClosing(false);
    const collapseTimer = setTimeout(() => setBannerClosing(true), 3600);
    const removeTimer = setTimeout(() => {
      setSavedBanner(null);
      setBannerClosing(false);
    }, 3950);
    return () => {
      clearTimeout(collapseTimer);
      clearTimeout(removeTimer);
    };
  }, [savedBanner]);

  const load = async () => {
    const startOfMonth = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-01`;
    const lastDay = new Date(viewYear, viewMonth + 1, 0).getDate();
    const endOfMonth = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    const [res, empRes, deptRes, typeRes, attRes] = await Promise.all([
      api.get('/leaves'),
      api.get('/employees', { params: { status: 'ACTIVE' } }),
      api.get('/settings/departments'),
      api.get('/leaves/types'),
      api.get('/attendance', { params: { startDate: startOfMonth, endDate: endOfMonth } }),
    ]);
    setRequests(res.data);
    setEmployees(empRes.data);
    setDepartments(deptRes.data);
    setLeaveTypes(typeRes.data);
    setAttendances(attRes.data);
    setAddForm((f) => ({
      ...f,
      employeeId: f.employeeId || empRes.data[0]?.id || '',
      leaveTypeId: f.leaveTypeId || typeRes.data[0]?.id || '',
    }));
  };

  useEffect(() => {
    load();
  }, [viewYear, viewMonth]);

  useEffect(() => {
    const st = location.state as {
      tab?: 'date' | 'pending';
      returnTo?: string;
      employeeId?: string;
      highlightDate?: string;
      calMonth?: number;
      calYear?: number;
    } | null;
    if (st?.tab === 'pending') {
      setActiveTab('pending');
      setTimeout(() => {
        pendingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
    }
    if (st?.highlightDate) {
      setSelectedDate(st.highlightDate);
      const [hy, hm] = st.highlightDate.split('-').map(Number);
      setViewYear(hy);
      setYearInput(String(hy));
      setViewMonth(hm - 1);
    }
    if (st?.employeeId && st?.highlightDate) {
      setPriorityTarget({ employeeId: st.employeeId, date: st.highlightDate });
      setHighlightActive(true);
    }
    if (st?.returnTo) {
      setReturnContext({
        returnTo: st.returnTo,
        employeeId: st.employeeId,
        calMonth: st.calMonth,
        calYear: st.calYear,
      });
    }
  }, [location.state]);

  useEffect(() => {
    if (!highlightActive) return;
    const timer = setTimeout(() => setHighlightActive(false), 3000);
    return () => clearTimeout(timer);
  }, [highlightActive]);

  const filteredEmployees = useMemo(() => {
    if (!deptFilter) return employees;
    return employees.filter((e) => e.departmentId === deptFilter || e.department?.id === deptFilter);
  }, [employees, deptFilter]);

  const filteredRequests = useMemo(() => {
    if (!deptFilter) return requests;
    return requests.filter(
      (r) => r.employee?.departmentId === deptFilter || r.employee?.department?.id === deptFilter,
    );
  }, [requests, deptFilter]);

  // Build map of dateStr -> { offCount, pendingCount, items }
  const dayMap = useMemo(() => {
    const map = new Map<string, { offCount: number; pendingCount: number; items: any[] }>();
    for (const r of filteredRequests) {
      const startKey = normalizeDateKey(r.startDate);
      const endKey = normalizeDateKey(r.endDate);
      const [sy, sm, sd] = startKey.split('-').map(Number);
      const [ey, em, ed] = endKey.split('-').map(Number);
      const cur = new Date(sy, sm - 1, sd);
      const end = new Date(ey, em - 1, ed);
      let guard = 0;
      while (cur <= end && guard < 90) {
        const key = toDateStr(cur);
        const entry = map.get(key) || { offCount: 0, pendingCount: 0, items: [] };
        if (r.status !== 'REJECTED') entry.offCount += 1;
        if (r.status === 'PENDING') entry.pendingCount += 1;
        entry.items.push(r);
        map.set(key, entry);
        cur.setDate(cur.getDate() + 1);
        guard += 1;
      }
    }
    return map;
  }, [filteredRequests]);

  const isTargetRequest = (r: any) => {
    if (!priorityTarget || r.employeeId !== priorityTarget.employeeId) return false;
    const s = normalizeDateKey(r.startDate);
    const e = normalizeDateKey(r.endDate);
    return priorityTarget.date >= s && priorityTarget.date <= e;
  };

  const pendingLeaves = useMemo(() => {
    const list = filteredRequests.filter((r) => r.status === 'PENDING');
    if (!priorityTarget) return list;
    return [...list].sort((a, b) => {
      const aMatch = isTargetRequest(a) ? 0 : 1;
      const bMatch = isTargetRequest(b) ? 0 : 1;
      return aMatch - bMatch;
    });
  }, [filteredRequests, priorityTarget]);

  const selectedDayInfo = dayMap.get(selectedDate) || {
    offCount: 0,
    pendingCount: 0,
    items: [],
  };

  const handleApprove = async (id: string) => {
    try {
      await api.patch(`/leaves/${id}/review`, { decision: 'APPROVED' });
      showToast('Leave approved');
      await load();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to approve leave', 'error');
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectItem) return;
    try {
      await api.patch(`/leaves/${rejectItem.id}/review`, {
        decision: 'REJECTED',
        rejectionReason,
      });
      showToast('Leave rejected');
      setRejectItem(null);
      setRejectionReason('');
      await load();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to reject leave', 'error');
    }
  };

  const handleMarkAbsentAsPresent = async () => {
    if (!absentEmpModal) return;
    setMarkingPresent(true);
    try {
      const existingAtt = attByDate.get(selectedDate)?.get(absentEmpModal.id);
      if (existingAtt) {
        await api.patch(`/attendance/${existingAtt.id}/correct`, {
          status: 'PRESENT',
          clockIn: '09:00',
          clockOut: '18:00',
          breakMinutes: 60,
          remarks: 'Marked present from Leave Management',
          reason: 'Marked present from Leave Management',
        });
      } else {
        await api.post('/attendance', {
          employeeId: absentEmpModal.id,
          date: selectedDate,
          status: 'PRESENT',
          scheduledIn: '09:00',
          scheduledOut: '18:00',
          clockIn: '09:00',
          clockOut: '18:00',
          breakMinutes: 60,
          graceMinutes: 10,
          remarks: 'Marked present from Leave Management',
        });
      }
      showToast(`${absentEmpModal.fullName} marked as Present`);
      setAbsentEmpModal(null);
      await load();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to mark as present', 'error');
    } finally {
      setMarkingPresent(false);
    }
  };

  const handleAddLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addForm.employeeId || !addForm.leaveTypeId) {
      showToast('Please select a staff member and leave type', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/leaves', {
        ...addForm,
        status: 'PENDING',
      });
      const empName =
        employees.find((emp) => emp.id === addForm.employeeId)?.fullName || 'Staff';
      const dateLabel =
        addForm.startDate === addForm.endDate
          ? formatShortDayMonth(addForm.startDate)
          : `${formatShortDayMonth(addForm.startDate)}–${formatShortDayMonth(addForm.endDate)}`;
      setSavedBanner({
        employeeName: empName,
        dateLabel,
        startDate: addForm.startDate,
      });
      setShowNewForm(false);
      setDesktopDrawerOpen(false);
      setActiveTab('pending');
      setAddForm((f) => ({ ...f, reason: '' }));
      await load();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to save leave request', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkMarkAbsentAsPresent = async () => {
    if (selectedAbsentEmpIds.length === 0) return;
    setBulkMarkingPresent(true);
    try {
      for (const empId of selectedAbsentEmpIds) {
        const existingAtt = attByDate.get(selectedDate)?.get(empId);
        if (existingAtt) {
          await api.patch(`/attendance/${existingAtt.id}/correct`, {
            status: 'PRESENT',
            clockIn: '09:00',
            clockOut: '18:00',
            breakMinutes: 60,
            remarks: 'Marked present from Leave Management',
            reason: 'Marked present from Leave Management',
          });
        } else {
          await api.post('/attendance', {
            employeeId: empId,
            date: selectedDate,
            status: 'PRESENT',
            scheduledIn: '09:00',
            scheduledOut: '18:00',
            clockIn: '09:00',
            clockOut: '18:00',
            breakMinutes: 60,
            graceMinutes: 10,
            remarks: 'Marked present from Leave Management',
          });
        }
      }
      showToast(`Marked ${selectedAbsentEmpIds.length} employee(s) as Present`);
      setSelectedAbsentEmpIds([]);
      setBulkConfirmOpen(false);
      await load();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to mark as present', 'error');
    } finally {
      setBulkMarkingPresent(false);
    }
  };

  // Calendar grid cells for View 1
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const prevMonth = () => {
    if (viewMonth === 0) {
      const nextY = viewYear - 1;
      setViewMonth(11);
      setViewYear(nextY);
      setYearInput(String(nextY));
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      const nextY = viewYear + 1;
      setViewMonth(0);
      setViewYear(nextY);
      setYearInput(String(nextY));
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const commitYear = () => {
    const parsed = Number(yearInput);
    if (Number.isInteger(parsed) && parsed >= 1900 && parsed <= 2100) {
      setViewYear(parsed);
      setYearInput(String(parsed));
    } else {
      setYearInput(String(viewYear));
    }
    setEditingYear(false);
  };

  const selectedDayReviewedItems = useMemo(
    () => selectedDayInfo.items.filter((r) => r.status !== 'PENDING'),
    [selectedDayInfo.items],
  );

  // Map dateStr -> Set of employeeIds with attendance records
  const attByDate = useMemo(() => {
    const map = new Map<string, Map<string, any>>();
    for (const a of attendances) {
      const k = normalizeDateKey(a.date);
      if (!map.has(k)) map.set(k, new Map());
      map.get(k)!.set(a.employeeId, a);
    }
    return map;
  }, [attendances]);

  // Helper to get absent employees for a given dateStr
  const getAbsentEmployeesForDate = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const weekday = new Date(y, m - 1, d).getDay();
    const dayAttMap = attByDate.get(dateStr);
    const dayLeaves = dayMap.get(dateStr)?.items || [];
    const approvedLeaveEmpIds = new Set(
      dayLeaves.filter((l) => l.status === 'APPROVED').map((l) => l.employeeId),
    );

    return filteredEmployees.filter((emp) => {
      const att = dayAttMap?.get(emp.id);
      if (att) return att.status === 'ABSENT';
      if (dateStr >= todayStr) return false;
      if (Array.isArray(emp.weeklyOffDays) && emp.weeklyOffDays.includes(weekday)) return false;
      if (approvedLeaveEmpIds.has(emp.id)) return false;
      return true;
    });
  };

  const selectedDayAbsentees = useMemo(
    () => getAbsentEmployeesForDate(selectedDate),
    [selectedDate, filteredEmployees, attByDate, dayMap, todayStr],
  );

  const approvedOnDateCount = selectedDayReviewedItems.filter((r) => r.status === 'APPROVED').length;
  const rejectedOnDateCount = selectedDayReviewedItems.filter((r) => r.status === 'REJECTED').length;
  const absentOnDateCount = selectedDayAbsentees.length;

  const filteredDateReviewedItems = useMemo(() => {
    if (!dateSubFilter) return selectedDayReviewedItems;
    if (dateSubFilter === 'ABSENT') return [];
    return selectedDayReviewedItems.filter((r) => r.status === dateSubFilter);
  }, [selectedDayReviewedItems, dateSubFilter]);

  const filteredDateAbsentees = useMemo(() => {
    if (dateSubFilter === 'APPROVED' || dateSubFilter === 'REJECTED') return [];
    return selectedDayAbsentees;
  }, [selectedDayAbsentees, dateSubFilter]);

  const listItems = activeTab === 'date' ? filteredDateReviewedItems : pendingLeaves;
  const availableStaff = Math.max(0, filteredEmployees.length - selectedDayInfo.offCount);

  // VIEW 2: New Leave Request (Image 3)
  if (showNewForm) {
    const selectedEmpLeaves = requests.filter((r) => r.employeeId === addForm.employeeId);
    const currentYear = new Date().getFullYear();
    const takenDays = selectedEmpLeaves
      .filter((r) => r.status === 'APPROVED' && new Date(r.startDate).getFullYear() === currentYear)
      .reduce((sum, r) => sum + Number(r.totalDays || 0), 0);
    const pendingDays = selectedEmpLeaves
      .filter((r) => r.status === 'PENDING' && new Date(r.startDate).getFullYear() === currentYear)
      .reduce((sum, r) => sum + Number(r.totalDays || 0), 0);
    const yearlyLeave = 12;
    const remainingLeave = Math.max(0, yearlyLeave - takenDays);

    const [sy, sm, sd] = addForm.startDate.split('-').map(Number);
    const [ey, em, ed] = addForm.endDate.split('-').map(Number);
    const startObj = new Date(sy, sm - 1, sd);
    const endObj = new Date(ey, em - 1, ed);
    const totalDays =
      endObj >= startObj
        ? Math.round((endObj.getTime() - startObj.getTime()) / (1000 * 60 * 60 * 24)) + 1
        : 1;

    // Busy period check across selected range
    const busyNotes: string[] = [];
    if (endObj >= startObj) {
      const cur = new Date(startObj);
      let guard = 0;
      while (cur <= endObj && guard < 15) {
        const key = toDateStr(cur);
        const info = dayMap.get(key);
        if (info && info.offCount > 0) {
          busyNotes.push(`${formatShortDayMonth(key)}: ${info.offCount} already off`);
        }
        cur.setDate(cur.getDate() + 1);
        guard += 1;
      }
    }

    return (
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowNewForm(false)}
            aria-label="Back to Leave Management"
            className="liquid-glass flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground hover:scale-105 transition-transform"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              New leave request
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Add a request for a staff member
            </p>
          </div>
        </div>

        <form onSubmit={handleAddLeave} className="space-y-4">
          {/* Staff Member */}
          <div className="space-y-1.5">
            <label className="block px-0.5 text-xs font-semibold text-muted-foreground">
              Staff member
            </label>
            <div className="relative">
              <select
                required
                value={addForm.employeeId}
                onChange={(e) => setAddForm({ ...addForm, employeeId: e.target.value })}
                className="liquid-glass w-full appearance-none rounded-full px-4 py-3 pr-10 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName}
                    {emp.department?.name ? ` · ${emp.department.name}` : ''}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          {/* Yearly Leave Balance Strip */}
          <div className="grid grid-cols-4 gap-2 rounded-2xl border border-[#3832B8]/15 bg-[#3832B8]/10 p-3 text-center dark:bg-indigo-950/50">
            <div>
              <p className="text-lg sm:text-xl font-bold text-[#3832B8] dark:text-indigo-300">
                {yearlyLeave}
              </p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">Yearly leave</p>
            </div>
            <div>
              <p className="text-lg sm:text-xl font-bold text-[#3832B8] dark:text-indigo-300">
                {takenDays}
              </p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">Taken</p>
            </div>
            <div>
              <p className="text-lg sm:text-xl font-bold text-[#3832B8] dark:text-indigo-300">
                {pendingDays}
              </p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">Pending</p>
            </div>
            <div>
              <p className="text-lg sm:text-xl font-bold text-[#3832B8] dark:text-indigo-300">
                {remainingLeave}
              </p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">Remaining</p>
            </div>
          </div>

          {/* Dates */}
          <div className="space-y-1.5">
            <label className="block px-0.5 text-xs font-semibold text-muted-foreground">
              Dates
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDatePickerTarget('start')}
                className="liquid-glass flex-1 rounded-full px-3.5 py-2.5 text-center text-xs sm:text-sm font-semibold text-foreground"
              >
                {formatFullShortDate(addForm.startDate)}
              </button>
              <button
                type="button"
                onClick={() => setDatePickerTarget('end')}
                className="liquid-glass flex-1 rounded-full px-3.5 py-2.5 text-center text-xs sm:text-sm font-semibold text-foreground"
              >
                {formatFullShortDate(addForm.endDate)}
              </button>
              <span className="shrink-0 rounded-full bg-[#3832B8]/12 px-3 py-2 text-xs font-bold text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200">
                {totalDays} {totalDays === 1 ? 'day' : 'days'}
              </span>
            </div>
          </div>

          {/* Leave Type Pills */}
          <div className="space-y-1.5">
            <label className="block px-0.5 text-xs font-semibold text-muted-foreground">
              Leave type
            </label>
            <div className="flex flex-wrap gap-2">
              {leaveTypes.map((lt) => {
                const selected = addForm.leaveTypeId === lt.id;
                return (
                  <button
                    key={lt.id}
                    type="button"
                    onClick={() => setAddForm({ ...addForm, leaveTypeId: lt.id })}
                    className={`rounded-full px-3.5 py-2 text-xs sm:text-sm font-medium transition-all ${
                      selected
                        ? 'bg-[#3832B8] text-white shadow-sm'
                        : 'liquid-glass text-foreground hover:bg-white/90'
                    }`}
                  >
                    {lt.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reason */}
          <div className="space-y-1.5">
            <label className="block px-0.5 text-xs font-semibold text-muted-foreground">
              Reason
            </label>
            <textarea
              required
              rows={3}
              value={addForm.reason}
              onChange={(e) => setAddForm({ ...addForm, reason: e.target.value })}
              placeholder="Reason for leave..."
              className="liquid-glass w-full rounded-2xl p-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
            />
          </div>

          {/* Busy Period Warning */}
          {busyNotes.length > 0 && (
            <div className="rounded-2xl border border-amber-300/70 bg-amber-100/75 p-3.5 text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200">
              <p className="text-xs sm:text-sm font-bold">Busy period</p>
              <p className="mt-0.5 text-xs opacity-90">
                {busyNotes.join(' · ')}. {Math.max(0, employees.length - (dayMap.get(addForm.startDate)?.offCount || 0))} staff left on {formatShortDayMonth(addForm.startDate)}.
              </p>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-4 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-[#3832B8] px-6 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-4px_rgba(56,50,184,0.5)] transition-all hover:bg-[#2E279D] active:scale-[0.98] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save request'}
            </button>
          </div>
        </form>

        <GlassDatePicker
          open={datePickerTarget !== null}
          value={datePickerTarget === 'end' ? addForm.endDate : addForm.startDate}
          onChange={(d) => {
            if (datePickerTarget === 'start') {
              setAddForm((f) => ({
                ...f,
                startDate: d,
                endDate: f.endDate < d ? d : f.endDate,
              }));
            } else {
              setAddForm((f) => ({
                ...f,
                endDate: d < f.startDate ? f.startDate : d,
              }));
            }
          }}
          onClose={() => setDatePickerTarget(null)}
        />
      </div>
    );
  }

  // Shared leave balance & busy-period calculations for New Leave form / drawer
  const selectedEmpLeaves = requests.filter((r) => r.employeeId === addForm.employeeId);
  const currentYear = new Date().getFullYear();
  const takenDays = selectedEmpLeaves
    .filter((r) => r.status === 'APPROVED' && new Date(r.startDate).getFullYear() === currentYear)
    .reduce((sum, r) => sum + Number(r.totalDays || 0), 0);
  const pendingDays = selectedEmpLeaves
    .filter((r) => r.status === 'PENDING' && new Date(r.startDate).getFullYear() === currentYear)
    .reduce((sum, r) => sum + Number(r.totalDays || 0), 0);
  const yearlyLeave = 12;
  const remainingLeave = Math.max(0, yearlyLeave - takenDays);

  const [syDrawer, smDrawer, sdDrawer] = addForm.startDate.split('-').map(Number);
  const [eyDrawer, emDrawer, edDrawer] = addForm.endDate.split('-').map(Number);
  const startObjDrawer = new Date(syDrawer, smDrawer - 1, sdDrawer);
  const endObjDrawer = new Date(eyDrawer, emDrawer - 1, edDrawer);
  const totalDaysDrawer =
    endObjDrawer >= startObjDrawer
      ? Math.round((endObjDrawer.getTime() - startObjDrawer.getTime()) / (1000 * 60 * 60 * 24)) + 1
      : 1;

  const busyNotesDrawer: string[] = [];
  if (endObjDrawer >= startObjDrawer) {
    const cur = new Date(startObjDrawer);
    let guard = 0;
    while (cur <= endObjDrawer && guard < 15) {
      const key = toDateStr(cur);
      const info = dayMap.get(key);
      if (info && info.offCount > 0) {
        busyNotesDrawer.push(`${formatShortDayMonth(key)}: ${info.offCount} already off`);
      }
      cur.setDate(cur.getDate() + 1);
      guard += 1;
    }
  }

  // VIEW 1: Leave Management Calendar + Requests (Image 1)
  return (
    <>
    {/* Desktop Leave Management View (Image 2) */}
    <div className="hidden lg:block space-y-4">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Leave Management</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Check the calendar before approving
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDesktopDrawerOpen(true)}
          className="rounded-full bg-[#3832B8] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-4px_rgba(56,50,184,0.45)] transition hover:bg-[#2E279D] active:scale-[0.98]"
        >
          New request
        </button>
      </div>

      {/* Filter Pills Row */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="liquid-glass flex items-center gap-2 rounded-full px-3 py-2">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
            className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[120px] text-center text-sm font-semibold text-foreground">
            {MONTHS[viewMonth]} {viewYear}
          </span>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="relative">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filter by department"
            className="liquid-glass appearance-none rounded-full px-4 py-2.5 pr-9 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-12 gap-5 items-start">
        {/* Left: Monthly Calendar */}
        <div className="col-span-8 liquid-glass rounded-3xl p-5">
          <div className="mb-3 grid grid-cols-7 text-center">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => (
              <span key={w} className="text-xs font-semibold text-muted-foreground">
                {w}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
              <div key={`d-empty-${idx}`} />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const info = dayMap.get(dateStr);
              const offCount = info?.offCount || 0;
              const hasPending = (info?.pendingCount || 0) > 0;
              const isSelected = selectedDate === dateStr;

              let tileCls = 'bg-white/60 text-foreground hover:bg-white dark:bg-slate-800/40';
              if (isSelected) {
                tileCls = 'bg-[#3832B8] text-white shadow-md';
              } else if (offCount >= 4) {
                tileCls = 'bg-[#FADADD] text-rose-950';
              } else if (offCount === 3) {
                tileCls = 'bg-[#FBE7B5] text-amber-950';
              } else if (offCount >= 1) {
                tileCls = 'bg-[#D6F0E0] text-emerald-950';
              }

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  className={`relative flex h-20 flex-col items-start justify-between rounded-2xl p-2.5 text-left transition-all hover:scale-[1.02] ${tileCls}`}
                >
                  <span className="text-sm font-bold leading-none">{day}</span>
                  {offCount > 0 && (
                    <span className={`text-[11px] font-medium leading-none ${isSelected ? 'text-white/90' : 'opacity-80'}`}>
                      {offCount} off
                    </span>
                  )}
                  {hasPending && (
                    <span
                      className={`absolute top-2.5 right-2.5 h-2 w-2 rounded-full ${
                        isSelected ? 'bg-white' : 'bg-[#3832B8]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-black/5 dark:border-white/10 pt-3.5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#D6F0E0]" /> 1–2 off
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#FBE7B5]" /> 3 off
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#FADADD]" /> 4 or more off
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#3832B8]" /> Pending request
            </span>
          </div>
        </div>

        {/* Right: Selected Date Card + Pending Approvals Card */}
        <div className="col-span-4 space-y-4">
          {/* Selected Date Card */}
          <div className="liquid-glass rounded-3xl p-5 space-y-3.5">
            <div>
              <h2 className="text-base font-bold text-foreground">
                {formatWeekdayDayMonth(selectedDate)}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {selectedDayInfo.offCount} on leave · {availableStaff} of {filteredEmployees.length} staff available
              </p>
            </div>

            {selectedDayInfo.items.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                No staff on leave for this date.
              </p>
            ) : (
              <div className="divide-y divide-black/5 dark:divide-white/10 max-h-60 overflow-y-auto pr-0.5">
                {selectedDayInfo.items.map((item) => {
                  const statusBadge =
                    item.status === 'APPROVED'
                      ? 'bg-[#D6F0E0] text-emerald-900'
                      : item.status === 'PENDING'
                        ? 'bg-[#FBE7B5] text-amber-900'
                        : 'bg-[#FADADD] text-rose-900';
                  return (
                    <div key={item.id} className="flex items-center justify-between gap-2.5 py-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <StaffAvatar
                          name={item.employee?.fullName || 'Staff'}
                          photoUrl={item.employee?.profilePhotoUrl}
                          sizeClass="h-8 w-8 text-xs"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-foreground">
                            {item.employee?.fullName}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {item.employee?.department?.name || item.employee?.designation}
                          </p>
                          {(item.leaveType?.name || item.reason) && (
                            <p className="truncate text-[11px] text-foreground/80 mt-0.5" title={item.reason || ''}>
                              {item.leaveType?.name ? `${item.leaveType.name}` : ''}
                              {item.leaveType?.name && item.reason ? ' · ' : ''}
                              {item.reason || ''}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge}`}>
                        {item.status === 'APPROVED'
                          ? 'Approved'
                          : item.status === 'PENDING'
                            ? 'Pending'
                            : 'Rejected'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pending Approvals Card */}
          <div className="liquid-glass rounded-3xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-foreground">Pending approvals</h2>
              <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#92400E] dark:bg-amber-900/50 dark:text-amber-200">
                {pendingLeaves.length} waiting
              </span>
            </div>

            {pendingLeaves.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                All leave requests reviewed.
              </p>
            ) : (
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-0.5">
                {pendingLeaves.map((item) => {
                  const sKey = normalizeDateKey(item.startDate);
                  const eKey = normalizeDateKey(item.endDate);
                  const dateRangeLabel =
                    sKey === eKey
                      ? formatShortDayMonth(sKey)
                      : `${formatShortDayMonth(sKey)}–${formatShortDayMonth(eKey)}`;
                  const startOffCount = dayMap.get(sKey)?.offCount || 0;
                  const isBusy = startOffCount >= 4;

                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-white/75 dark:bg-slate-800/70 border border-white/80 dark:border-white/10 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <StaffAvatar
                            name={item.employee?.fullName || 'Staff'}
                            photoUrl={item.employee?.profilePhotoUrl}
                            sizeClass="h-9 w-9 text-xs"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-foreground">
                              {item.employee?.fullName}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {[item.employee?.department?.name, item.leaveType?.name]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#3832B8] dark:bg-indigo-950/60 dark:text-indigo-200">
                          {dateRangeLabel}
                        </span>
                      </div>

                      <div
                        className={`rounded-xl px-3 py-1.5 text-[11px] font-medium ${
                          isBusy
                            ? 'bg-[#FADADD]/80 text-rose-900'
                            : 'bg-[#D6F0E0]/80 text-emerald-900'
                        }`}
                      >
                        {item.reason ? `${item.reason} · ` : ''}
                        {startOffCount} already off on {formatShortDayMonth(sKey)}
                        {isBusy ? ', busy day' : ', safe to approve'}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setRejectItem(item)}
                          className="rounded-full bg-white border border-rose-200 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition dark:bg-slate-900 dark:border-rose-900/50"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprove(item.id)}
                          className="rounded-full bg-[#3832B8] py-1.5 text-xs font-semibold text-white hover:bg-[#2E279D] transition"
                        >
                          Approve
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>

    {/* Desktop Smooth Right-to-Left Slide-Over Drawer (Image 3) */}
    <div className="hidden lg:block">
      <div
        onClick={() => setDesktopDrawerOpen(false)}
        className={`fixed inset-0 z-40 bg-black/25 backdrop-blur-[2px] transition-opacity duration-300 ${
          desktopDrawerOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
      />
      <aside
        aria-hidden={!desktopDrawerOpen}
        className={`fixed top-3 right-3 bottom-3 z-50 w-full max-w-[430px] rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-white/80 dark:border-white/15 shadow-2xl p-6 flex flex-col justify-between transition-transform duration-300 ease-out ${
          desktopDrawerOpen ? 'translate-x-0' : 'translate-x-[calc(100%+2rem)]'
        }`}
      >
        <form onSubmit={handleAddLeave} className="flex h-full flex-col justify-between gap-4 overflow-y-auto pr-0.5">
          <div className="space-y-4">
            {/* Drawer Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-foreground">New leave request</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Add a request for a staff member
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDesktopDrawerOpen(false)}
                aria-label="Close drawer"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-muted-foreground hover:bg-slate-200 dark:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Staff Member */}
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                Staff member
              </label>
              <div className="relative">
                <select
                  value={addForm.employeeId}
                  onChange={(e) => setAddForm({ ...addForm, employeeId: e.target.value })}
                  className="w-full appearance-none rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 pr-9 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30 dark:border-white/10 dark:bg-slate-800"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName}
                      {emp.department?.name ? ` · ${emp.department.name}` : ''}
                      {emp.employeeCode ? ` · ${emp.employeeCode}` : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>
            </div>

            {/* 4-Column Leave Balance Strip */}
            <div className="grid grid-cols-4 rounded-2xl bg-[#EEF2FF]/90 dark:bg-indigo-950/50 py-2.5 text-center">
              <div>
                <p className="text-sm font-bold text-[#3832B8] dark:text-indigo-200">{yearlyLeave}</p>
                <p className="text-[10px] text-muted-foreground">Yearly leave</p>
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">{takenDays}</p>
                <p className="text-[10px] text-muted-foreground">Taken</p>
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">{pendingDays}</p>
                <p className="text-[10px] text-muted-foreground">Pending</p>
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">{remainingLeave}</p>
                <p className="text-[10px] text-muted-foreground">Remaining</p>
              </div>
            </div>

            {/* Dates */}
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Dates</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDatePickerTarget('start')}
                  className="flex-1 flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-foreground hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800"
                >
                  <span>{formatFullShortDate(addForm.startDate)}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
                <button
                  type="button"
                  onClick={() => setDatePickerTarget('end')}
                  className="flex-1 flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-foreground hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800"
                >
                  <span>{formatFullShortDate(addForm.endDate)}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
                <span className="shrink-0 rounded-full bg-[#EEF2FF] px-2.5 py-1 text-[11px] font-bold text-[#3832B8] dark:bg-indigo-950/60 dark:text-indigo-200">
                  {totalDaysDrawer} {totalDaysDrawer === 1 ? 'day' : 'days'}
                </span>
              </div>
            </div>

            {/* Leave Type */}
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                Leave type
              </label>
              <div className="flex flex-wrap gap-1.5">
                {leaveTypes.map((lt) => {
                  const active = addForm.leaveTypeId === lt.id;
                  return (
                    <button
                      key={lt.id}
                      type="button"
                      onClick={() => setAddForm({ ...addForm, leaveTypeId: lt.id })}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                        active
                          ? 'bg-[#3832B8] text-white shadow-sm'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {lt.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Reason */}
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Reason</label>
              <textarea
                rows={3}
                value={addForm.reason}
                onChange={(e) => setAddForm({ ...addForm, reason: e.target.value })}
                placeholder="Enter reason for leave..."
                className="w-full rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30 dark:border-white/10 dark:bg-slate-800"
              />
            </div>
          </div>

          {/* Bottom Busy Alert + Actions */}
          <div className="space-y-3 pt-2">
            {busyNotesDrawer.length > 0 && (
              <div className="rounded-2xl bg-[#FEF3C7] px-3.5 py-2.5 text-xs text-[#92400E] dark:bg-amber-900/40 dark:text-amber-200">
                <p className="font-bold">Busy period</p>
                <p className="mt-0.5 leading-snug">{busyNotesDrawer.join(' · ')}</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDesktopDrawerOpen(false)}
                className="rounded-full border border-slate-200 bg-white py-2.5 text-xs font-semibold text-foreground hover:bg-slate-50 transition dark:border-white/10 dark:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-[#3832B8] py-2.5 text-xs font-semibold text-white shadow-[0_8px_20px_-4px_rgba(56,50,184,0.5)] transition hover:bg-[#2E279D] disabled:opacity-60"
              >
                {submitting ? 'Saving...' : 'Save request'}
              </button>
            </div>
          </div>
        </form>
      </aside>
    </div>

    {/* Mobile Leave Management View (Untouched) */}
    <div className="lg:hidden space-y-3.5">
      {/* Top iPhone-style Dynamic Island Notification Banner */}
      {savedBanner && (
        <div className="fixed top-[76px] left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2">
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-gradient-to-r from-[#2A2382]/95 to-[#3832B8]/95 px-4 py-3 text-white shadow-[0_14px_32px_-6px_rgba(38,31,138,0.6)] backdrop-blur-xl ${
              bannerClosing ? 'dynamic-island-out' : 'dynamic-island-in'
            }`}
          >
            <div className="min-w-0">
              <p className="text-sm font-bold leading-tight">Request saved</p>
              <p className="mt-0.5 truncate text-xs text-white/85">
                {savedBanner.employeeName} · {savedBanner.dateLabel} · now in Pending
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab('pending');
                if (savedBanner.startDate) {
                  setSelectedDate(savedBanner.startDate);
                  const [sy, sm] = savedBanner.startDate.split('-').map(Number);
                  setViewYear(sy);
                  setYearInput(String(sy));
                  setViewMonth(sm - 1);
                }
                setTimeout(() => {
                  pendingSectionRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center',
                  });
                }, 50);
                setBannerClosing(true);
                setTimeout(() => {
                  setSavedBanner(null);
                  setBannerClosing(false);
                }, 320);
              }}
              className="shrink-0 rounded-full px-2.5 py-1 text-xs sm:text-sm font-semibold text-white hover:bg-white/15 transition-colors"
            >
              View
            </button>
          </div>
        </div>
      )}

      {/* Sticky Back to Attendance */}
      {returnContext && (
        <div className="sticky top-[76px] z-30">
          <button
            type="button"
            onClick={() =>
              navigate(returnContext.returnTo, {
                state: {
                  employeeId: returnContext.employeeId,
                  calMonth: returnContext.calMonth,
                  calYear: returnContext.calYear,
                },
              })
            }
            className="liquid-glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-sm hover:bg-white/95 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Attendance</span>
          </button>
        </div>
      )}

      {/* Header */}
      <div className="px-0.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Leave Management</h1>
        <p className="mt-0.5 text-xs sm:text-sm text-muted-foreground">
          Check the calendar before approving
        </p>
      </div>

      {/* Month Switcher & Department Filter */}
      <div className="grid grid-cols-2 adaptive-grid-2 gap-2">
        <div className="liquid-glass flex min-w-0 items-center justify-between gap-0.5 rounded-full px-1.5 py-1.5">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          <div className="flex min-w-0 flex-1 items-center justify-center gap-1">
            <select
              value={viewMonth}
              onChange={(e) => setViewMonth(Number(e.target.value))}
              aria-label="Select month"
              className="min-w-0 max-w-[92px] truncate bg-transparent text-center text-[11px] sm:text-sm font-semibold text-foreground cursor-pointer focus:outline-none"
            >
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>

            {editingYear ? (
              <input
                type="number"
                inputMode="numeric"
                min={1900}
                max={2100}
                autoFocus
                value={yearInput}
                onChange={(e) => {
                  const val = e.target.value.slice(0, 4);
                  setYearInput(val);
                  const num = Number(val);
                  if (val.length === 4 && num >= 1900 && num <= 2100) {
                    setViewYear(num);
                  }
                }}
                onBlur={commitYear}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitYear();
                  if (e.key === 'Escape') {
                    setYearInput(String(viewYear));
                    setEditingYear(false);
                  }
                }}
                aria-label="Edit year"
                className="w-12 rounded-lg border border-[#3832B8]/50 bg-white/90 dark:bg-slate-800 px-1 py-0.5 text-center text-[11px] sm:text-sm font-semibold text-foreground focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setYearInput(String(viewYear));
                  setEditingYear(true);
                }}
                title="Click to edit year"
                className="shrink-0 rounded-lg px-1 py-0.5 text-[11px] sm:text-sm font-semibold text-foreground hover:bg-black/5 dark:hover:bg-white/10"
              >
                {viewYear}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="relative min-w-0">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filter by department"
            className="liquid-glass w-full appearance-none truncate rounded-full px-3.5 py-2.5 pr-8 text-[11px] sm:text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>

      {/* Monthly Calendar Card */}
      <div className="liquid-glass rounded-3xl p-4">
        <div className="mb-2 grid grid-cols-7 text-center">
          {WEEKDAYS.map((w, idx) => (
            <span key={idx} className="text-[11px] font-semibold text-muted-foreground">
              {w}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
            <div key={`empty-${idx}`} />
          ))}

          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const day = idx + 1;
            const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const info = dayMap.get(dateStr);
            const offCount = info?.offCount || 0;
            const hasPending = (info?.pendingCount || 0) > 0;
            const absentCount = getAbsentEmployeesForDate(dateStr).length;
            const isSelected = selectedDate === dateStr;

            let cellStyle = 'text-foreground hover:bg-black/5 dark:hover:bg-white/10';
            if (isSelected) {
              cellStyle = 'bg-[#4338CA] text-white font-bold shadow-md';
            } else if (offCount >= 4) {
              cellStyle = 'bg-[#FADADD] text-rose-950 font-semibold';
            } else if (offCount === 3) {
              cellStyle = 'bg-[#FBE7B5] text-amber-950 font-semibold';
            } else if (offCount >= 1) {
              cellStyle = 'bg-[#D6F0E0] text-emerald-950 font-semibold';
            } else if (absentCount > 0) {
              cellStyle = 'bg-[#FADADD]/75 text-rose-950 font-semibold';
            }

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => {
                  setSelectedDate(dateStr);
                  setActiveTab('date');
                }}
                className={`relative mx-auto flex h-9 w-9 flex-col items-center justify-center rounded-xl text-xs font-medium transition-all ${cellStyle}`}
              >
                <span>{day}</span>
                {hasPending && (
                  <span
                    className={`absolute bottom-1 h-1.5 w-1.5 rounded-full ${
                      isSelected ? 'bg-white' : 'bg-[#4338CA]'
                    }`}
                  />
                )}
                {absentCount > 0 && !isSelected && (
                  <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-rose-600" />
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-black/5 dark:border-white/10 pt-2.5 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D6F0E0] border border-emerald-400/40" /> 1–2
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FBE7B5] border border-amber-400/40" /> 3
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FADADD] border border-rose-400/40" /> 4+ off
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#4338CA]" /> Pending
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> Absent
          </span>
        </div>
      </div>

      {/* Primary New Request CTA (sticks below header / back pill on scroll) */}
      <div className={`sticky ${returnContext ? 'top-[116px]' : 'top-[76px]'} z-20 pt-1`}>
        <button
          type="button"
          onClick={() => setShowNewForm(true)}
          className="w-full rounded-full bg-[#3832B8] py-3 text-sm font-semibold text-white shadow-[0_10px_24px_-6px_rgba(56,50,184,0.5)] transition-all hover:bg-[#2E279D] active:scale-[0.99]"
        >
          New request
        </button>
      </div>

      {/* Tabbed List Card */}
      <div ref={pendingSectionRef} className="liquid-glass rounded-3xl p-4 space-y-3">
        <div className="grid grid-cols-2 rounded-full bg-black/5 p-1 dark:bg-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('date')}
            className={`rounded-full py-2 text-xs font-semibold transition-all ${
              activeTab === 'date'
                ? 'bg-[#3832B8] text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            On {formatShortDayMonth(selectedDate)} · {selectedDayReviewedItems.length + selectedDayAbsentees.length}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`rounded-full py-2 text-xs font-semibold transition-all ${
              activeTab === 'pending'
                ? 'bg-[#3832B8] text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Pending · {pendingLeaves.length}
          </button>
        </div>

        {activeTab === 'date' && (
          <div className="grid grid-cols-3 gap-2">
            {[
              {
                key: 'APPROVED' as const,
                label: 'Approved',
                count: approvedOnDateCount,
                color: 'text-[#15803D] dark:text-emerald-400',
                ring: 'ring-2 ring-emerald-500/70',
              },
              {
                key: 'REJECTED' as const,
                label: 'Rejected',
                count: rejectedOnDateCount,
                color: 'text-[#A16207] dark:text-amber-400',
                ring: 'ring-2 ring-amber-500/70',
              },
              {
                key: 'ABSENT' as const,
                label: 'Absent',
                count: absentOnDateCount,
                color: 'text-[#B91C1C] dark:text-rose-400',
                ring: 'ring-2 ring-rose-500/70',
              },
            ].map((c) => {
              const active = dateSubFilter === c.key;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => {
                    setSelectedAbsentEmpIds([]);
                    setDateSubFilter((prev) => (prev === c.key ? '' : c.key));
                  }}
                  className={`rounded-2xl bg-white/65 dark:bg-slate-800/55 px-2 py-2.5 text-center border border-white/70 dark:border-white/10 transition-all hover:scale-[1.02] ${
                    active ? c.ring : ''
                  }`}
                >
                  <p className={`text-base sm:text-lg font-bold leading-tight ${c.color}`}>
                    {c.count}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                    {c.label}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-0.5">
          <p className="text-xs text-muted-foreground">
            {activeTab === 'date'
              ? `${formatWeekdayDayMonth(selectedDate)} · ${availableStaff} of ${filteredEmployees.length} staff available`
              : `${pendingLeaves.length} pending leave request(s)`}
          </p>
          {activeTab === 'date' && dateSubFilter && (
            <button
              type="button"
              onClick={() => {
                setDateSubFilter('');
                setSelectedAbsentEmpIds([]);
              }}
              className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800 hover:bg-rose-200 dark:bg-rose-900/50 dark:text-rose-200"
            >
              Clear
            </button>
          )}
        </div>

        {activeTab === 'date' &&
          dateSubFilter === 'ABSENT' &&
          filteredDateAbsentees.length > 0 && (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-black/5 px-3 py-2 dark:bg-white/10">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground select-none">
                <input
                  type="checkbox"
                  checked={
                    filteredDateAbsentees.length > 0 &&
                    selectedAbsentEmpIds.length === filteredDateAbsentees.length
                  }
                  onChange={(e) =>
                    setSelectedAbsentEmpIds(
                      e.target.checked ? filteredDateAbsentees.map((emp) => emp.id) : [],
                    )
                  }
                  className="h-4 w-4 rounded accent-[#3832B8] cursor-pointer"
                />
                <span>Select All ({filteredDateAbsentees.length})</span>
              </label>
              {selectedAbsentEmpIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setBulkConfirmOpen(true)}
                  className="rounded-full bg-[#3832B8] px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-sm hover:bg-[#2E279D]"
                >
                  Mark Present ({selectedAbsentEmpIds.length})
                </button>
              )}
            </div>
          )}

        {listItems.length === 0 && (activeTab !== 'date' || filteredDateAbsentees.length === 0) ? (
          <p className="py-4 text-center text-xs sm:text-sm text-muted-foreground">
            {activeTab === 'date' ? 'No staff on leave or absent for this date.' : 'No pending leave requests.'}
          </p>
        ) : activeTab === 'pending' ? (
          <div className="max-h-[52dvh] overflow-y-auto pr-1 divide-y divide-black/5 dark:divide-white/10">
            {listItems.map((r) => {
              const startKey = normalizeDateKey(r.startDate);
              const endKey = normalizeDateKey(r.endDate);
              const dateBadge =
                startKey === endKey
                  ? `${formatShortDayMonth(startKey)} · ${r.totalDays} ${Number(r.totalDays) === 1 ? 'day' : 'days'}`
                  : `${formatShortDayMonth(startKey)}–${formatShortDayMonth(endKey)} · ${r.totalDays} days`;

              // Real DB leave balance calculation for this employee
              const reqYear = new Date(r.startDate).getFullYear();
              const takenByEmp = requests
                .filter(
                  (item) =>
                    item.employeeId === r.employeeId &&
                    item.status === 'APPROVED' &&
                    new Date(item.startDate).getFullYear() === reqYear,
                )
                .reduce((sum, item) => sum + Number(item.totalDays || 0), 0);
              const currentBalance = Math.max(0, 12 - takenByEmp);
              const afterBalance = Math.max(0, currentBalance - Number(r.totalDays || 1));

              // Check busy day / other staff off across the request's date range
              let maxOtherOff = 0;
              let peakDateKey = startKey;
              const [sy, sm, sd] = startKey.split('-').map(Number);
              const [ey, em, ed] = endKey.split('-').map(Number);
              const cur = new Date(sy, sm - 1, sd);
              const end = new Date(ey, em - 1, ed);
              let guard = 0;
              while (cur <= end && guard < 31) {
                const k = toDateStr(cur);
                const info = dayMap.get(k);
                const otherOff = info
                  ? info.items.filter((x) => x.id !== r.id && x.status !== 'REJECTED').length
                  : 0;
                if (otherOff >= maxOtherOff) {
                  maxOtherOff = otherOff;
                  peakDateKey = k;
                }
                cur.setDate(cur.getDate() + 1);
                guard += 1;
              }
              const isBusyDay = maxOtherOff >= 3;

              const isHighlighted = highlightActive && isTargetRequest(r);

              return (
                <div
                  key={r.id}
                  className={`space-y-2.5 py-3.5 px-2.5 -mx-1 first:pt-2 last:pb-2 transition-all ${
                    isHighlighted ? 'pending-card-highlight' : ''
                  }`}
                >
                  {/* Top Row: Avatar + Name/Dept/Type + Date Pill */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <StaffAvatar
                        name={r.employee?.fullName}
                        photoUrl={r.employee?.profilePhotoUrl}
                        sizeClass="h-10 w-10 text-sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">
                          {r.employee?.fullName}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {r.employee?.department?.name || r.employee?.designation || 'Staff'} ·{' '}
                          {r.leaveType?.name || 'Leave'}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-full bg-[#E0E7FF]/85 px-2.5 py-1 text-[11px] font-semibold text-[#3730A3] dark:bg-indigo-900/60 dark:text-indigo-200">
                      {dateBadge}
                    </span>
                  </div>

                  {/* Reason & Balance */}
                  <p className="text-xs text-foreground/85">
                    {r.reason ? `${r.reason} · ` : ''}Balance {currentBalance} → {afterBalance} left
                  </p>

                  {/* Safe / Busy Day Pill */}
                  <div
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium ${
                      isBusyDay
                        ? 'bg-[#FADADD]/85 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                        : 'bg-[#D6F0E0]/85 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                    }`}
                  >
                    {isBusyDay
                      ? `${maxOtherOff} already off on ${formatShortDayMonth(peakDateKey)} · busy day`
                      : `${maxOtherOff} already off · safe to approve`}
                  </div>

                  {/* Reject / Approve Full Pill Buttons */}
                  <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setRejectItem(r)}
                      className="rounded-full border border-rose-200 bg-white/85 py-2 text-xs sm:text-sm font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-800/60 dark:bg-slate-900/60 dark:text-rose-300"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprove(r.id)}
                      className="rounded-full bg-[#3832B8] py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-[#2E279D]"
                    >
                      Approve
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="max-h-[48dvh] overflow-y-auto pr-1 space-y-2.5">
            {listItems.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2.5 rounded-2xl bg-white/50 px-3 py-2.5 dark:bg-slate-800/40"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <StaffAvatar
                    name={r.employee?.fullName}
                    photoUrl={r.employee?.profilePhotoUrl}
                    sizeClass="h-9 w-9 text-xs"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {r.employee?.fullName}
                    </p>
                    <p className="truncate text-[11px] sm:text-xs text-muted-foreground">
                      {r.employee?.designation || r.leaveType?.name || r.employee?.employeeCode}
                    </p>
                    {r.reason && (
                      <p className="mt-0.5 truncate text-[11px] sm:text-xs text-foreground/80">
                        Reason: {r.reason}
                      </p>
                    )}
                    {r.status === 'REJECTED' && r.rejectionReason && (
                      <p className="mt-0.5 truncate text-[11px] sm:text-xs text-rose-600 dark:text-rose-400">
                        Rejected: {r.rejectionReason}
                      </p>
                    )}
                  </div>
                </div>

                {r.status === 'PENDING' ? (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleApprove(r.id)}
                      className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-900/50 dark:text-emerald-200"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectItem(r)}
                      className="rounded-full bg-rose-100 px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-rose-800 hover:bg-rose-200 dark:bg-rose-900/50 dark:text-rose-200"
                    >
                      Reject
                    </button>
                  </div>
                ) : (
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] sm:text-xs font-semibold ${
                      r.status === 'APPROVED'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200'
                    }`}
                  >
                    {r.status === 'APPROVED' ? 'Approved' : 'Rejected'}
                  </span>
                )}
              </div>
            ))}
            {filteredDateAbsentees.map((emp) => (
              <div
                key={`absent-${emp.id}`}
                onClick={() => setAbsentEmpModal(emp)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setAbsentEmpModal(emp);
                  }
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl bg-[#FADADD]/45 px-3 py-2.5 text-left transition-colors hover:bg-[#FADADD]/70 dark:bg-rose-950/30 dark:hover:bg-rose-950/50"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  {dateSubFilter === 'ABSENT' && (
                    <input
                      type="checkbox"
                      checked={selectedAbsentEmpIds.includes(emp.id)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSelectedAbsentEmpIds((prev) =>
                          checked
                            ? [...prev, emp.id]
                            : prev.filter((id) => id !== emp.id),
                        );
                      }}
                      aria-label={`Select ${emp.fullName}`}
                      className="h-4 w-4 shrink-0 rounded accent-[#3832B8] cursor-pointer"
                    />
                  )}
                  <StaffAvatar
                    name={emp.fullName}
                    photoUrl={emp.profilePhotoUrl}
                    sizeClass="h-9 w-9 text-xs"
                    fallbackClass="bg-[#FADADD] text-rose-900"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {emp.fullName}
                    </p>
                    <p className="truncate text-[11px] sm:text-xs text-muted-foreground">
                      {emp.designation || emp.department?.name || emp.employeeCode} · Unmarked / Absent
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-[#FADADD] px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-rose-900">
                  Absent
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bulk Mark Absent as Present Confirmation Modal */}
      {bulkConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[3px] p-4"
          onClick={() => !bulkMarkingPresent && setBulkConfirmOpen(false)}
        >
          <div
            className="w-full max-w-xs rounded-3xl border border-white/90 bg-white/95 p-5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-slate-900/95 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <span className="inline-block rounded-full bg-[#E0E7FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#3730A3]">
                {selectedAbsentEmpIds.length} Selected
              </span>
              <h3 className="text-base font-bold text-foreground">
                Mark as Present?
              </h3>
              <p className="text-xs text-muted-foreground">
                {formatFullShortDate(selectedDate)} — Review selected staff below.
              </p>
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              {selectedAbsentEmpIds.map((empId) => {
                const emp = employees.find((e) => e.id === empId);
                return (
                  <div
                    key={empId}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {emp?.fullName || 'Staff'}
                      </p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {emp?.designation || emp?.department?.name || emp?.employeeCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={bulkMarkingPresent}
                      onClick={() => {
                        const next = selectedAbsentEmpIds.filter((id) => id !== empId);
                        setSelectedAbsentEmpIds(next);
                        if (next.length === 0) setBulkConfirmOpen(false);
                      }}
                      aria-label={`Remove ${emp?.fullName || 'staff'}`}
                      className="shrink-0 rounded-full p-1 text-muted-foreground hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-900/50"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={bulkMarkingPresent || selectedAbsentEmpIds.length === 0}
                onClick={handleBulkMarkAbsentAsPresent}
                className="w-full rounded-full bg-[#3832B8] py-2.5 text-sm font-semibold text-white shadow-md hover:bg-[#2E279D] disabled:opacity-60"
              >
                {bulkMarkingPresent
                  ? 'Updating...'
                  : `Mark as Present (${selectedAbsentEmpIds.length})`}
              </button>
              <button
                type="button"
                disabled={bulkMarkingPresent}
                onClick={() => setBulkConfirmOpen(false)}
                className="w-full py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Mark Absent as Present Modal */}
      {absentEmpModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[3px] p-4"
          onClick={() => setAbsentEmpModal(null)}
        >
          <div
            className="w-full max-w-xs rounded-3xl border border-white/90 bg-white/95 p-5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-slate-900/95 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <span className="inline-block rounded-full bg-[#FADADD] px-2.5 py-0.5 text-[11px] font-semibold text-rose-900">
                Absent
              </span>
              <h3 className="text-base font-bold text-foreground">
                {absentEmpModal.fullName}
              </h3>
              <p className="text-xs text-muted-foreground">
                {formatFullShortDate(selectedDate)} — Mark this employee as Present?
              </p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={markingPresent}
                onClick={handleMarkAbsentAsPresent}
                className="w-full rounded-full bg-[#3832B8] py-2.5 text-sm font-semibold text-white shadow-md hover:bg-[#2E279D] disabled:opacity-60"
              >
                {markingPresent ? 'Updating...' : 'Mark as Present'}
              </button>
              <button
                type="button"
                onClick={() => setAbsentEmpModal(null)}
                className="w-full py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      <Modal
        open={!!rejectItem}
        onClose={() => setRejectItem(null)}
        title={`Reject Leave — ${rejectItem?.employee?.fullName || ''}`}
      >
        <form onSubmit={handleReject} className="space-y-3">
          <textarea
            required
            rows={3}
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Reason for rejection..."
            className="w-full rounded-lg border border-border bg-background p-2.5 text-sm"
          />
          <Button type="submit" variant="danger" className="w-full">
            Confirm Rejection
          </Button>
        </form>
      </Modal>
    </div>

    {/* Date Picker for Desktop Slide-Over Drawer */}
    <GlassDatePicker
      open={datePickerTarget !== null && desktopDrawerOpen}
      value={datePickerTarget === 'end' ? addForm.endDate : addForm.startDate}
      onChange={(d) => {
        if (datePickerTarget === 'start') {
          setAddForm((f) => ({
            ...f,
            startDate: d,
            endDate: f.endDate < d ? d : f.endDate,
          }));
        } else {
          setAddForm((f) => ({
            ...f,
            endDate: d < f.startDate ? f.startDate : d,
          }));
        }
      }}
      onClose={() => setDatePickerTarget(null)}
    />
    </>
  );
};
