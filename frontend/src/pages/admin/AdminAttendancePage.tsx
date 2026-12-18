import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  RefreshCw,
  X,
} from 'lucide-react';
import { WeeklyOffSwapModal } from './WeeklyOffSwapModal';
import { api } from '../../lib/api';
import { GlassDatePicker } from '../../components/ui/GlassDatePicker';
import { StaffAvatar } from '../../components/ui/Primitives';
import { CalendarDay } from '../../components/AttendanceCalendar';
import { useToast } from '../../context/ToastContext';

interface EmployeeCalendarDay extends CalendarDay {
  clockIn?: string | null;
  clockOut?: string | null;
  remarks?: string | null;
}

export const AdminAttendancePage: React.FC = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [employees, setEmployees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [attendances, setAttendances] = useState<any[]>([]);

  // List filters
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [markFilter, setMarkFilter] = useState<'' | 'P' | 'L' | 'LV' | 'A'>('');
  const [desktopTab, setDesktopTab] = useState<'ALL' | 'UNMARKED' | 'MARKED'>('ALL');
  const [draftMarks, setDraftMarks] = useState<Record<string, 'P' | 'L' | 'LV' | 'A'>>({});
  const [pendingLeaveEmpIds, setPendingLeaveEmpIds] = useState<string[]>([]);
  const [savingBulk, setSavingBulk] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);

  // Selected employee calendar state
  const [selectedEmp, setSelectedEmp] = useState<any>(null);
  const [calMonth, setCalMonth] = useState(new Date().getMonth() + 1);
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [calendarDays, setCalendarDays] = useState<EmployeeCalendarDay[]>([]);
  const [historyFilter, setHistoryFilter] = useState<'' | 'PRESENT' | 'LATE' | 'LEAVE' | 'ABSENT'>('');
  const [absentQuickDay, setAbsentQuickDay] = useState<EmployeeCalendarDay | null>(null);
  const [markingPresent, setMarkingPresent] = useState(false);
  const [selectedAbsentDates, setSelectedAbsentDates] = useState<string[]>([]);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkMarkingPresent, setBulkMarkingPresent] = useState(false);
  const [swapModalOpen, setSwapModalOpen] = useState(false);
  const [desktopSelectedDate, setDesktopSelectedDate] = useState<string | null>(null);
  const [desktopCorrectionStatus, setDesktopCorrectionStatus] = useState<'P' | 'L' | 'LV' | 'A'>('P');
  const [desktopCorrectionNote, setDesktopCorrectionNote] = useState('');
  const [savingCorrection, setSavingCorrection] = useState(false);

  // Daily Attendance Entry Modal state
  const [entryDate, setEntryDate] = useState<string | null>(null);
  const [existingRecord, setExistingRecord] = useState<any>(null);
  const [isEditingEntry, setIsEditingEntry] = useState(false);
  const [form, setForm] = useState({
    status: 'PRESENT',
    halfDaySession: 'FIRST' as 'FIRST' | 'SECOND',
    permissionFrom: '11:00',
    permissionTo: '13:00',
    scheduledIn: '09:00',
    clockIn: '09:00',
    scheduledOut: '18:00',
    clockOut: '18:00',
    breakMinutes: '60',
    graceMinutes: '10',
    remarks: '',
    reason: 'Admin manual entry',
  });

  const loadList = async () => {
    const [empRes, deptRes, attRes, leavesRes] = await Promise.all([
      api.get('/employees', {
        params: {
          status: 'ACTIVE',
          ...(search ? { search } : {}),
          ...(deptFilter ? { departmentId: deptFilter } : {}),
        },
      }),
      api.get('/settings/departments'),
      api.get('/attendance', { params: { date: selectedDate } }),
      api.get('/leaves'),
    ]);
    setEmployees(empRes.data);
    setDepartments(deptRes.data);
    setAttendances(attRes.data);

    const initialMarks: Record<string, 'P' | 'L' | 'LV' | 'A'> = {};
    const pendingIds: string[] = [];
    for (const l of leavesRes.data) {
      const s = new Date(l.startDate).toISOString().slice(0, 10);
      const e = new Date(l.endDate).toISOString().slice(0, 10);
      if (selectedDate >= s && selectedDate <= e) {
        if (l.status === 'APPROVED') {
          initialMarks[l.employeeId] = 'LV';
        } else if (l.status === 'PENDING') {
          pendingIds.push(l.employeeId);
        }
      }
    }
    setPendingLeaveEmpIds(pendingIds);
    for (const a of attRes.data) {
      if (a.status === 'LEAVE') initialMarks[a.employeeId] = 'LV';
      else if (a.status === 'ABSENT') initialMarks[a.employeeId] = 'A';
      else if (a.isLate) initialMarks[a.employeeId] = 'L';
      else if (a.status === 'PRESENT' || a.status === 'WFH' || a.status === 'HALF_DAY') {
        initialMarks[a.employeeId] = 'P';
      }
    }
    setDraftMarks(initialMarks);
  };

  useEffect(() => {
    loadList();
  }, [selectedDate, search, deptFilter]);

  useEffect(() => {
    const st = location.state as {
      employeeId?: string;
      calMonth?: number;
      calYear?: number;
    } | null;
    if (st?.employeeId && employees.length > 0 && !selectedEmp) {
      const found = employees.find((e) => e.id === st.employeeId);
      if (found) {
        if (st.calMonth) setCalMonth(st.calMonth);
        if (st.calYear) setCalYear(st.calYear);
        setSelectedEmp(found);
        navigate(location.pathname, { replace: true, state: null });
      }
    }
  }, [location.state, employees]);

  const selectDesktopDay = (day: EmployeeCalendarDay) => {
    setDesktopSelectedDate(day.date);
    if (day.isLate) setDesktopCorrectionStatus('L');
    else if (day.status === 'LEAVE') setDesktopCorrectionStatus('LV');
    else if (day.status === 'ABSENT') setDesktopCorrectionStatus('A');
    else setDesktopCorrectionStatus('P');
    setDesktopCorrectionNote(day.remarks || '');
  };

  const loadCalendar = async (empId: string, m: number, y: number) => {
    const res = await api.get(`/attendance/employee/${empId}/calendar`, {
      params: { month: m, year: y },
    });
    const days: EmployeeCalendarDay[] = res.data || [];
    setCalendarDays(days);
    if (days.length > 0) {
      const todayStr = new Date().toISOString().slice(0, 10);
      const preferred =
        (desktopSelectedDate && days.find((d) => d.date === desktopSelectedDate)) ||
        days.find((d) => d.date === todayStr) ||
        days.find((d) => d.status !== 'UNMARKED' && d.status !== 'WEEKLY_OFF' && d.status !== 'HOLIDAY') ||
        days[0];
      if (preferred) {
        selectDesktopDay(preferred);
      }
    }
  };

  useEffect(() => {
    const markOptions: {
    code: 'P' | 'L' | 'LV' | 'A';
    fullLabel: string;
    activeClass: string;
  }[] = [
    {
      code: 'P',
      fullLabel: 'Present',
      activeClass:
        'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-400/60 dark:bg-emerald-900/60 dark:text-emerald-200',
    },
    {
      code: 'L',
      fullLabel: 'Late',
      activeClass:
        'bg-amber-100 text-amber-800 ring-1 ring-amber-400/60 dark:bg-amber-900/60 dark:text-amber-200',
    },
    {
      code: 'LV',
      fullLabel: 'Leave',
      activeClass:
        'bg-indigo-100 text-indigo-800 ring-1 ring-indigo-400/60 dark:bg-indigo-900/60 dark:text-indigo-200',
    },
    {
      code: 'A',
      fullLabel: 'Absent',
      activeClass:
        'bg-rose-100 text-rose-800 ring-1 ring-rose-400/60 dark:bg-rose-900/60 dark:text-rose-200',
    },
  ];

  if (selectedEmp) {
      setHistoryFilter('');
      setSelectedAbsentDates([]);
      loadCalendar(selectedEmp.id, calMonth, calYear);
    }
  }, [selectedEmp, calMonth, calYear]);

  const attByEmp = new Map(attendances.map((a) => [a.employeeId, a]));

  const filteredEmployees = employees.filter((emp) => {
    if (statusFilter) {
      const att = attByEmp.get(emp.id);
      if (statusFilter === 'UNMARKED' && att) return false;
      if (statusFilter !== 'UNMARKED' && att?.status !== statusFilter) return false;
    }
    if (markFilter && draftMarks[emp.id] !== markFilter) {
      return false;
    }
    return true;
  });

  const shiftDate = (days: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const next = new Date(Date.UTC(y, m - 1, d + days));
    setSelectedDate(next.toISOString().slice(0, 10));
  };

  const formatDisplayDate = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return new Intl.DateTimeFormat('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(dt);
  };

  const getServerCode = (att: any): 'P' | 'L' | 'LV' | 'A' | undefined => {
    if (!att) return undefined;
    if (att.status === 'LEAVE') return 'LV';
    if (att.status === 'ABSENT') return 'A';
    if (att.isLate) return 'L';
    if (att.status === 'PRESENT' || att.status === 'WFH' || att.status === 'HALF_DAY') return 'P';
    return undefined;
  };

  const handleSaveAll = async () => {
    const toSave = filteredEmployees.filter((emp) => {
      const mark = draftMarks[emp.id];
      if (!mark) return false;
      const existing = attByEmp.get(emp.id);
      return getServerCode(existing) !== mark;
    });

    if (toSave.length === 0) {
      showToast('All marked attendance is already up to date');
      return;
    }

    setSavingBulk(true);
    try {
      for (const emp of toSave) {
        const mark = draftMarks[emp.id];
        const existing = attByEmp.get(emp.id);
        const payload =
          mark === 'P'
            ? {
                status: 'PRESENT',
                scheduledIn: '09:00',
                scheduledOut: '18:00',
                clockIn: '09:00',
                clockOut: '18:00',
                breakMinutes: 60,
                graceMinutes: 10,
              }
            : mark === 'L'
              ? {
                  status: 'PRESENT',
                  scheduledIn: '09:00',
                  scheduledOut: '18:00',
                  clockIn: '09:30',
                  clockOut: '18:00',
                  breakMinutes: 60,
                  graceMinutes: 10,
                }
              : mark === 'LV'
                ? { status: 'LEAVE' }
                : { status: 'ABSENT' };

        if (existing) {
          await api.patch(`/attendance/${existing.id}/correct`, {
            ...payload,
            reason: 'Quick attendance update',
          });
        } else {
          await api.post('/attendance', {
            employeeId: emp.id,
            date: selectedDate,
            ...payload,
          });
        }
      }
      showToast(`Saved attendance for ${toSave.length} employee(s)`);
      await loadList();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to save attendance', 'error');
    } finally {
      setSavingBulk(false);
    }
  };

  // Live calculations for Daily Attendance Entry Modal
  const calcPreview = () => {
    const toMins = (t: string) => {
      const [h, m] = (t || '00:00').split(':').map(Number);
      return h * 60 + m;
    };
    const sIn = toMins(form.scheduledIn);
    const aIn = toMins(form.clockIn);
    const sOut = toMins(form.scheduledOut);
    const aOut = toMins(form.clockOut);
    const grace = Number(form.graceMinutes || 0);
    const brk = Number(form.breakMinutes || 0);

    const rawLate = aIn - sIn;
    const lateMins = rawLate > grace ? rawLate - grace : 0;
    const lateStatus =
      rawLate <= 0 ? 'On Time' : rawLate <= grace ? 'Within Grace Period' : 'Late';

    const earlyMins = Math.max(0, sOut - aOut);
    const depStatus = earlyMins > 0 ? 'Early Departure' : 'On Time';

    const workMins = Math.max(0, aOut - aIn - brk);
    const workHrs = Math.round((workMins / 60) * 100) / 100;
    const schedHrs = Math.max(0, (sOut - sIn - brk) / 60);
    const overtimeHrs = Math.max(0, Math.round((workHrs - schedHrs) * 100) / 100);

    const formatDuration = (mins: number) => {
      const m = Math.max(0, Math.round(mins));
      if (m < 60) return `${m}m`;
      const h = Math.floor(m / 60);
      const rem = m % 60;
      return `${h}h ${rem}m`;
    };

    return {
      lateMins,
      lateText: formatDuration(lateMins),
      lateStatus,
      earlyMins,
      earlyText: formatDuration(earlyMins),
      depStatus,
      workHrs,
      workText: formatDuration(workMins),
      overtimeHrs,
      overtimeText: formatDuration(Math.round(overtimeHrs * 60)),
    };
  };

  const openDateEntry = async (dateStr: string) => {
    setEntryDate(dateStr);
    const res = await api.get('/attendance', {
      params: { employeeId: selectedEmp.id, date: dateStr },
    });
    const rec = res.data?.[0] || null;
    setExistingRecord(rec);
    setIsEditingEntry(!rec);
    if (rec) {
      const rem = rec.remarks || '';
      const inferredHalf = rem.includes('2nd Half') ? 'SECOND' : 'FIRST';
      const permMatch = rem.match(/Permission:\s*(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/);
      setForm({
        status: rec.status,
        halfDaySession: inferredHalf,
        permissionFrom: permMatch ? permMatch[1] : '11:00',
        permissionTo: permMatch ? permMatch[2] : '13:00',
        scheduledIn: rec.scheduledIn ? new Date(rec.scheduledIn).toISOString().slice(11, 16) : '09:00',
        clockIn: rec.clockIn ? new Date(rec.clockIn).toISOString().slice(11, 16) : '09:00',
        scheduledOut: rec.scheduledOut ? new Date(rec.scheduledOut).toISOString().slice(11, 16) : '18:00',
        clockOut: rec.clockOut ? new Date(rec.clockOut).toISOString().slice(11, 16) : '18:00',
        breakMinutes: String(rec.breakMinutes ?? 60),
        graceMinutes: '10',
        remarks: rem,
        reason: 'Admin correction',
      });
    } else {
      setForm({
        status: 'PRESENT',
        halfDaySession: 'FIRST',
        permissionFrom: '11:00',
        permissionTo: '13:00',
        scheduledIn: '09:00',
        clockIn: '09:00',
        scheduledOut: '18:00',
        clockOut: '18:00',
        breakMinutes: '60',
        graceMinutes: '10',
        remarks: '',
        reason: 'Admin manual entry',
      });
    }
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmp || !entryDate) return;

    let finalRemarks = form.remarks.trim();
    let submitClockIn = form.clockIn;
    let submitClockOut = form.clockOut;
    let submitBreak = Number(form.breakMinutes || 0);

    if (form.status === 'HALF_DAY') {
      const halfTag = form.halfDaySession === 'SECOND' ? '2nd Half' : '1st Half';
      const cleaned = finalRemarks.replace(/\b(1st|2nd) Half\b\s*·?\s*/gi, '').trim();
      finalRemarks = cleaned ? `${halfTag} · ${cleaned}` : halfTag;
    } else if (form.status === 'PERMISSION') {
      submitClockIn = form.permissionFrom;
      submitClockOut = form.permissionTo;
      submitBreak = 0;
      const [fh, fm] = form.permissionFrom.split(':').map(Number);
      const [th, tm] = form.permissionTo.split(':').map(Number);
      const diffMins = Math.max(0, th * 60 + tm - (fh * 60 + fm));
      const hrsText =
        diffMins % 60 === 0
          ? `${diffMins / 60}h`
          : `${Math.floor(diffMins / 60)}h ${diffMins % 60}m`;
      const permTag = `Permission: ${form.permissionFrom}–${form.permissionTo} (${hrsText})`;
      const cleaned = finalRemarks
        .replace(/Permission:\s*\d{2}:\d{2}\s*[–-]\s*\d{2}:\d{2}\s*\([^)]*\)\s*·?\s*/gi, '')
        .trim();
      finalRemarks = cleaned ? `${permTag} · ${cleaned}` : permTag;
    }

    try {
      if (existingRecord) {
        await api.patch(`/attendance/${existingRecord.id}/correct`, {
          status: form.status,
          clockIn: submitClockIn,
          clockOut: submitClockOut,
          breakMinutes: submitBreak,
          remarks: finalRemarks,
          reason: form.reason || 'Admin correction',
        });
        showToast('Attendance updated successfully');
      } else {
        await api.post('/attendance', {
          employeeId: selectedEmp.id,
          date: entryDate,
          status: form.status,
          scheduledIn: form.scheduledIn,
          scheduledOut: form.scheduledOut,
          clockIn: submitClockIn,
          clockOut: submitClockOut,
          breakMinutes: submitBreak,
          graceMinutes: Number(form.graceMinutes || 0),
          remarks: finalRemarks,
        });
        showToast('Attendance saved successfully');
      }
      setEntryDate(null);
      await loadCalendar(selectedEmp.id, calMonth, calYear);
      await loadList();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to save attendance', 'error');
    }
  };

  const handleMarkAbsentAsPresent = async () => {
    if (!selectedEmp || !absentQuickDay) return;
    setMarkingPresent(true);
    try {
      const res = await api.get('/attendance', {
        params: { employeeId: selectedEmp.id, date: absentQuickDay.date },
      });
      const rec = res.data?.[0] || null;
      if (rec) {
        await api.patch(`/attendance/${rec.id}/correct`, {
          status: 'PRESENT',
          clockIn: '09:00',
          clockOut: '18:00',
          breakMinutes: 60,
          remarks: 'Marked present from history',
          reason: 'Marked present from history',
        });
      } else {
        await api.post('/attendance', {
          employeeId: selectedEmp.id,
          date: absentQuickDay.date,
          status: 'PRESENT',
          scheduledIn: '09:00',
          scheduledOut: '18:00',
          clockIn: '09:00',
          clockOut: '18:00',
          breakMinutes: 60,
          graceMinutes: 10,
          remarks: 'Marked present from history',
        });
      }
      showToast(`${selectedEmp.fullName} marked as Present`);
      setAbsentQuickDay(null);
      await loadCalendar(selectedEmp.id, calMonth, calYear);
      await loadList();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to mark as present', 'error');
    } finally {
      setMarkingPresent(false);
    }
  };

  const handleBulkMarkAbsentAsPresent = async () => {
    if (!selectedEmp || selectedAbsentDates.length === 0) return;
    setBulkMarkingPresent(true);
    try {
      for (const dateStr of selectedAbsentDates) {
        const res = await api.get('/attendance', {
          params: { employeeId: selectedEmp.id, date: dateStr },
        });
        const rec = res.data?.[0] || null;
        if (rec) {
          await api.patch(`/attendance/${rec.id}/correct`, {
            status: 'PRESENT',
            clockIn: '09:00',
            clockOut: '18:00',
            breakMinutes: 60,
            remarks: 'Marked present from history',
            reason: 'Marked present from history',
          });
        } else {
          await api.post('/attendance', {
            employeeId: selectedEmp.id,
            date: dateStr,
            status: 'PRESENT',
            scheduledIn: '09:00',
            scheduledOut: '18:00',
            clockIn: '09:00',
            clockOut: '18:00',
            breakMinutes: 60,
            graceMinutes: 10,
            remarks: 'Marked present from history',
          });
        }
      }
      showToast(`Marked ${selectedAbsentDates.length} day(s) as Present`);
      setSelectedAbsentDates([]);
      setBulkConfirmOpen(false);
      await loadCalendar(selectedEmp.id, calMonth, calYear);
      await loadList();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to mark as present', 'error');
    } finally {
      setBulkMarkingPresent(false);
    }
  };

  const prevMonth = () => {
    if (calMonth === 1) {
      setCalMonth(12);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (calMonth === 12) {
      setCalMonth(1);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  // VIEW 2: Employee Attendance Calendar (Liquid Morphism UI matching Image 3)
  const handleSaveDesktopCorrection = async () => {
    if (!selectedEmp || !desktopSelectedDate) return;
    setSavingCorrection(true);
    try {
      const res = await api.get('/attendance', {
        params: { employeeId: selectedEmp.id, date: desktopSelectedDate },
      });
      const rec = res.data?.[0] || null;
      const payload =
        desktopCorrectionStatus === 'P'
          ? {
              status: 'PRESENT',
              scheduledIn: '09:00',
              scheduledOut: '18:00',
              clockIn: '09:00',
              clockOut: '18:00',
              breakMinutes: 60,
              graceMinutes: 10,
              remarks: desktopCorrectionNote.trim(),
            }
          : desktopCorrectionStatus === 'L'
            ? {
                status: 'PRESENT',
                scheduledIn: '09:00',
                scheduledOut: '18:00',
                clockIn: '09:30',
                clockOut: '18:00',
                breakMinutes: 60,
                graceMinutes: 10,
                remarks: desktopCorrectionNote.trim(),
              }
            : desktopCorrectionStatus === 'LV'
              ? { status: 'LEAVE', remarks: desktopCorrectionNote.trim() }
              : { status: 'ABSENT', remarks: desktopCorrectionNote.trim() };

      if (rec) {
        await api.patch(`/attendance/${rec.id}/correct`, {
          ...payload,
          reason: 'Admin correction',
        });
        showToast('Attendance correction saved');
      } else {
        await api.post('/attendance', {
          employeeId: selectedEmp.id,
          date: desktopSelectedDate,
          ...payload,
        });
        showToast('Attendance saved');
      }
      await loadCalendar(selectedEmp.id, calMonth, calYear);
      await loadList();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to save correction', 'error');
    } finally {
      setSavingCorrection(false);
    }
  };

  const markOptions: {
    code: 'P' | 'L' | 'LV' | 'A';
    fullLabel: string;
    activeClass: string;
  }[] = [
    {
      code: 'P',
      fullLabel: 'Present',
      activeClass:
        'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-400/60 dark:bg-emerald-900/60 dark:text-emerald-200',
    },
    {
      code: 'L',
      fullLabel: 'Late',
      activeClass:
        'bg-amber-100 text-amber-800 ring-1 ring-amber-400/60 dark:bg-amber-900/60 dark:text-amber-200',
    },
    {
      code: 'LV',
      fullLabel: 'Leave',
      activeClass:
        'bg-indigo-100 text-indigo-800 ring-1 ring-indigo-400/60 dark:bg-indigo-900/60 dark:text-indigo-200',
    },
    {
      code: 'A',
      fullLabel: 'Absent',
      activeClass:
        'bg-rose-100 text-rose-800 ring-1 ring-rose-400/60 dark:bg-rose-900/60 dark:text-rose-200',
    },
  ];

  if (selectedEmp) {
    const monthName = new Date(calYear, calMonth - 1).toLocaleString('en-IN', {
      month: 'long',
      year: 'numeric',
    });
    const firstDayOffset = new Date(calYear, calMonth - 1, 1).getDay();
    const preview = calcPreview();
    const desktopPresentCount = calendarDays.filter(
      (d) => (d.status === 'PRESENT' || d.status === 'WFH') && !d.isLate,
    ).length;
    const desktopLateCount = calendarDays.filter((d) => d.isLate).length;
    const desktopLeaveCount = calendarDays.filter((d) => d.status === 'LEAVE').length;
    const desktopAbsentCount = calendarDays.filter((d) => d.status === 'ABSENT').length;
    const desktopPayDays = calendarDays.filter(
      (d) => d.status !== 'ABSENT' && d.status !== 'UNMARKED',
    ).length;
    const activeDesktopDay =
      calendarDays.find((d) => d.date === desktopSelectedDate) || calendarDays[0] || null;

    return (
      <>
      {/* Desktop Attendance History View (Image 5) */}
      <div className="hidden lg:block space-y-4">
        {/* Top Header */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSelectedEmp(null)}
            aria-label="Back to attendance list"
            className="liquid-glass flex h-9 w-9 items-center justify-center rounded-full text-foreground hover:bg-white transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Attendance History
            </h1>
            <p className="text-xs text-muted-foreground">Select a day to correct it</p>
          </div>
        </div>

        {/* Filter Pills Row */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <select
              value={selectedEmp.id}
              onChange={(e) => {
                const found = employees.find((emp) => emp.id === e.target.value);
                if (found) setSelectedEmp(found);
              }}
              aria-label="Select employee"
              className="liquid-glass appearance-none rounded-full px-4 py-2 pr-9 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName}
                  {emp.designation ? ` · ${emp.designation}` : ''}
                  {emp.employeeCode ? ` · ${emp.employeeCode}` : ''}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          </div>

          <div className="liquid-glass flex items-center gap-1 rounded-full px-2.5 py-1.5">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[115px] text-center text-sm font-semibold text-foreground">
              {monthName}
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

          {selectedEmp.department?.name && (
            <div className="liquid-glass rounded-full px-4 py-2 text-sm font-medium text-foreground">
              {selectedEmp.department.name}
            </div>
          )}
        </div>

        {/* Main 2-Column Layout */}
        <div className="grid grid-cols-12 gap-5 items-start">
          {/* Left: 4 Stat Cards + Calendar Grid */}
          <div className="col-span-8 space-y-4">
            <div className="grid grid-cols-4 gap-3">
              {[
                { label: 'Present', value: desktopPresentCount, color: 'text-[#15803D]' },
                { label: 'Late', value: desktopLateCount, color: 'text-[#A16207]' },
                { label: 'Leave', value: desktopLeaveCount, color: 'text-[#4338CA]' },
                { label: 'Absent', value: desktopAbsentCount, color: 'text-[#B91C1C]' },
              ].map((stat) => (
                <div key={stat.label} className="liquid-glass rounded-2xl px-4 py-3 text-left">
                  <p className="text-xs font-medium text-muted-foreground">{stat.label}</p>
                  <p className={`mt-1 text-2xl font-bold leading-tight ${stat.color}`}>
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="liquid-glass rounded-3xl p-5">
              <div className="mb-3 grid grid-cols-7 text-center">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="text-xs font-semibold text-muted-foreground">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: firstDayOffset }).map((_, idx) => (
                  <div key={`d-empty-${idx}`} />
                ))}

                {calendarDays.map((day) => {
                  const dayNum = Number(day.date.slice(-2));
                  const isSelected = day.date === desktopSelectedDate;
                  let tileCls = 'bg-white/60 text-foreground hover:bg-white dark:bg-slate-800/40';
                  let subLabel = '';

                  if (day.isLate) {
                    tileCls = 'bg-[#FBE7B5] text-amber-950';
                    subLabel = 'Late';
                  } else if (day.status === 'PRESENT' || day.status === 'WFH') {
                    tileCls = 'bg-[#D6F0E0] text-emerald-950';
                    subLabel = day.status === 'WFH' ? 'WFH' : 'Present';
                  } else if (day.status === 'LEAVE' || day.status === 'PERMISSION' || day.status === 'HALF_DAY') {
                    tileCls = 'bg-[#E9D5FF]/80 text-indigo-950';
                    subLabel =
                      day.status === 'PERMISSION'
                        ? 'Permission'
                        : day.status === 'HALF_DAY'
                          ? 'Half day'
                          : 'Leave';
                  } else if (day.status === 'ABSENT') {
                    tileCls = 'bg-[#FADADD] text-rose-950';
                    subLabel = 'Absent';
                  } else if (day.status === 'WEEKLY_OFF' || day.status === 'HOLIDAY') {
                    tileCls = 'bg-slate-100/90 text-slate-600 dark:bg-slate-800/70 dark:text-slate-300';
                    subLabel = day.status === 'HOLIDAY' ? 'Holiday' : 'Weekly off';
                  }

                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => selectDesktopDay(day)}
                      className={`flex h-20 flex-col items-start justify-between rounded-2xl p-2.5 text-left transition-all hover:scale-[1.02] ${tileCls} ${
                        isSelected ? 'ring-2 ring-[#3832B8] shadow-sm' : ''
                      }`}
                    >
                      <span className="text-sm font-bold leading-none">{dayNum}</span>
                      <span className="text-[11px] font-medium leading-none truncate w-full">
                        {subLabel || (day.hasPendingLeave ? 'Pending' : '')}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-black/5 dark:border-white/10 pt-3.5 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#D6F0E0]" /> Present
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#FBE7B5]" /> Late
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#E9D5FF]" /> Leave
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#FADADD]" /> Absent
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-slate-200" /> Weekly off
                </span>
              </div>
            </div>
          </div>

          {/* Right: Sticky Day Correction Panel */}
          <div className="col-span-4 liquid-glass rounded-3xl p-5 sticky top-5 flex flex-col justify-between min-h-[540px]">
            <div className="space-y-5">
              {/* Employee Header */}
              <div className="flex items-center gap-3 pb-4 border-b border-black/5 dark:border-white/10">
                <StaffAvatar
                  name={selectedEmp.fullName}
                  photoUrl={selectedEmp.govIdPhotoUrl || selectedEmp.profilePhotoUrl}
                  sizeClass="h-10 w-10 text-sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-foreground">
                    {selectedEmp.fullName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[selectedEmp.designation, selectedEmp.department?.name, selectedEmp.employeeCode]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </div>

              {/* Selected Day Info */}
              {activeDesktopDay && (
                <>
                  <div>
                    <p className="text-base font-bold text-foreground">
                      {new Intl.DateTimeFormat('en-IN', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                      }).format(new Date(activeDesktopDay.date + 'T00:00:00'))}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {activeDesktopDay.status === 'UNMARKED'
                        ? 'Not marked yet'
                        : activeDesktopDay.isLate
                          ? 'Currently marked Late'
                          : `Currently marked ${activeDesktopDay.status.replace('_', ' ').toLowerCase()}`}
                    </p>
                  </div>

                  {/* Change To Pills */}
                  <div>
                    <p className="text-xs font-semibold text-foreground mb-2">Change to</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {markOptions.map((opt) => {
                        const active = desktopCorrectionStatus === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => setDesktopCorrectionStatus(opt.code)}
                            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                              active
                                ? opt.activeClass
                                : 'bg-white/80 text-slate-600 hover:bg-white border border-slate-200/80 dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-300'
                            }`}
                          >
                            {opt.fullLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Note Input */}
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Note (optional)
                    </label>
                    <input
                      type="text"
                      value={desktopCorrectionNote}
                      onChange={(e) => setDesktopCorrectionNote(e.target.value)}
                      placeholder="Add a note..."
                      className="w-full rounded-xl border border-slate-200/80 bg-white/85 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30 dark:border-white/10 dark:bg-slate-800/80"
                    />
                  </div>

                  {/* Pay Days Counted Bar */}
                  <div className="flex items-center justify-between rounded-xl bg-[#EEF2FF] px-3.5 py-2.5 text-xs dark:bg-indigo-950/50">
                    <span className="font-medium text-foreground">Pay days counted</span>
                    <span className="font-bold text-[#3832B8] dark:text-indigo-300">
                      {desktopPayDays} of {calendarDays.length}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="grid grid-cols-2 gap-2.5 pt-5">
              <button
                type="button"
                onClick={() => activeDesktopDay && selectDesktopDay(activeDesktopDay)}
                className="rounded-full bg-white/90 border border-slate-200/80 py-2.5 px-4 text-xs font-semibold text-foreground hover:bg-white transition dark:bg-slate-800/80 dark:border-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingCorrection || !activeDesktopDay}
                onClick={handleSaveDesktopCorrection}
                className="rounded-full bg-[#3832B8] py-2.5 px-4 text-xs font-semibold text-white shadow-[0_8px_20px_-4px_rgba(56,50,184,0.5)] transition hover:bg-[#2E279D] active:scale-[0.98] disabled:opacity-60"
              >
                {savingCorrection ? 'Saving...' : 'Save correction'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Attendance History View (Untouched) */}
      <div className="lg:hidden space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedEmp(null)}
            className="liquid-glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs sm:text-sm font-semibold text-foreground hover:bg-white/90 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <div className="liquid-glass flex items-center gap-1 rounded-full px-2 py-1.5">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[120px] text-center text-xs sm:text-sm font-semibold text-foreground">
              {monthName}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="liquid-glass rounded-3xl p-4 sm:p-5">
          <div className="mb-3.5 flex items-center gap-3 border-b border-black/5 dark:border-white/10 pb-3">
            {selectedEmp.govIdPhotoUrl || selectedEmp.profilePhotoUrl ? (
              <img
                src={selectedEmp.govIdPhotoUrl || selectedEmp.profilePhotoUrl}
                alt={selectedEmp.fullName}
                className="h-11 w-11 rounded-full object-cover border border-white/80"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E0E7FF] text-sm font-bold text-[#3730A3] dark:bg-indigo-900/60 dark:text-indigo-200">
                {selectedEmp.fullName?.charAt(0)?.toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-base sm:text-lg font-bold text-foreground">
                {selectedEmp.fullName}
              </h2>
              <p className="truncate text-xs text-muted-foreground">
                {selectedEmp.employeeCode} • {selectedEmp.designation} •{' '}
                {selectedEmp.department?.name}
              </p>
            </div>
          </div>

          <p className="mb-3 text-xs text-muted-foreground">
            Tap any date to record or edit attendance &amp; time entries.
          </p>

          <div className="mb-2 grid grid-cols-7 text-center">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
              <div key={idx} className="text-[11px] font-semibold text-muted-foreground">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center">
            {Array.from({ length: firstDayOffset }).map((_, idx) => (
              <div key={`empty-${idx}`} />
            ))}

            {calendarDays.map((day) => {
              const dayNum = Number(day.date.slice(-2));
              const isToday = day.date === new Date().toISOString().slice(0, 10);
              const colorMap: Record<string, string> = {
                PRESENT: 'bg-[#D6F0E0] text-emerald-950 font-semibold',
                ABSENT: 'bg-[#FADADD] text-rose-950 font-semibold',
                HALF_DAY: 'bg-[#FBE7B5] text-amber-950 font-semibold',
                LEAVE: 'bg-[#FBE7B5] text-amber-950 font-semibold',
                PERMISSION: 'bg-[#E9D5FF] text-purple-950 font-semibold ring-1 ring-purple-300/70',
                WEEKLY_OFF: 'bg-purple-100 text-purple-900 font-semibold dark:bg-purple-900/40 dark:text-purple-200',
                HOLIDAY: 'bg-slate-200/75 text-slate-600 dark:bg-slate-800/70 dark:text-slate-300',
                UNMARKED: 'text-foreground hover:bg-black/5 dark:hover:bg-white/10',
              };
              const isSwappedOff = day.status === 'WEEKLY_OFF' && day.remarks === 'Swapped Weekly Off';
              const cls = day.isLate
                ? 'bg-[#FBE7B5] text-amber-950 font-semibold'
                : isSwappedOff
                ? 'bg-teal-100 text-teal-900 font-semibold ring-1 ring-teal-400 dark:bg-teal-900/40 dark:text-teal-200'
                : colorMap[day.status] || colorMap.UNMARKED;

              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => openDateEntry(day.date)}
                  className={`relative mx-auto flex h-10 w-10 flex-col items-center justify-center rounded-xl text-xs font-medium transition-transform hover:scale-105 ${cls} ${
                    isToday ? 'ring-2 ring-[#4338CA]' : ''
                  }`}
                >
                  <span>{dayNum}</span>
                  {day.hasPendingLeave ? (
                    <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                  ) : day.isLate ? (
                    <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-amber-600" />
                  ) : day.status === 'PERMISSION' ? (
                    (() => {
                      const pm = day.remarks?.match(/Permission:\s*\d{2}:\d{2}\s*[–-]\s*\d{2}:\d{2}\s*\(([^)]+)\)/);
                      const label = pm ? pm[1].replace(/\s+/g, '') : day.workingHours ? `${day.workingHours}h` : '';
                      return label ? (
                        <span className="text-[8px] leading-none opacity-80">{label}</span>
                      ) : null;
                    })()
                  ) : day.workingHours ? (
                    <span className="text-[9px] leading-none opacity-75">{day.workingHours}h</span>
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
          </div>
        </div>

        {/* Monthly Summary Cards */}
        {(() => {
          const presentCount = calendarDays.filter(
            (d) => (d.status === 'PRESENT' || d.status === 'WFH') && !d.isLate,
          ).length;
          const lateCount = calendarDays.filter((d) => d.isLate).length;
          const leaveCount = calendarDays.filter((d) => d.status === 'LEAVE').length;
          const absentCount = calendarDays.filter((d) => d.status === 'ABSENT').length;

          const historyDays = [...calendarDays]
            .filter((d) => {
              const isVisible =
                d.status !== 'UNMARKED' ||
                d.hasPendingLeave ||
                Number(d.workingHours || 0) > 0;
              if (!isVisible) return false;
              if (!historyFilter) return true;
              if (historyFilter === 'PRESENT') {
                return (d.status === 'PRESENT' || d.status === 'WFH') && !d.isLate;
              }
              if (historyFilter === 'LATE') return !!d.isLate;
              if (historyFilter === 'LEAVE') return d.status === 'LEAVE';
              if (historyFilter === 'ABSENT') return d.status === 'ABSENT';
              return true;
            })
            .reverse();

          const statusMeta: Record<string, { label: string; pill: string }> = {
            PRESENT: {
              label: 'Present',
              pill: 'bg-[#D6F0E0] text-emerald-900',
            },
            WFH: {
              label: 'WFH',
              pill: 'bg-[#D6F0E0] text-emerald-900',
            },
            ABSENT: {
              label: 'Absent',
              pill: 'bg-[#FADADD] text-rose-900',
            },
            LEAVE: {
              label: 'Leave',
              pill: 'bg-[#FBE7B5] text-amber-900',
            },
            HALF_DAY: {
              label: 'Half Day',
              pill: 'bg-[#FBE7B5] text-amber-900',
            },
            PERMISSION: {
              label: 'Permission',
              pill: 'bg-[#E9D5FF] text-purple-950',
            },
            WEEKLY_OFF: {
              label: 'Weekly Off',
              pill: 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
            },
            HOLIDAY: {
              label: 'Holiday',
              pill: 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
            },
          };

          return (
            <>
              <div className="grid grid-cols-4 gap-2">
                {[
                  {
                    key: 'PRESENT' as const,
                    label: 'Present',
                    count: presentCount,
                    color: 'text-[#15803D] dark:text-emerald-400',
                    ring: 'ring-2 ring-emerald-500/70',
                  },
                  {
                    key: 'LATE' as const,
                    label: 'Late',
                    count: lateCount,
                    color: 'text-[#A16207] dark:text-amber-400',
                    ring: 'ring-2 ring-amber-500/70',
                  },
                  {
                    key: 'LEAVE' as const,
                    label: 'Leave',
                    count: leaveCount,
                    color: 'text-[#4338CA] dark:text-indigo-400',
                    ring: 'ring-2 ring-[#4338CA]/70',
                  },
                  {
                    key: 'ABSENT' as const,
                    label: 'Absent',
                    count: absentCount,
                    color: 'text-[#B91C1C] dark:text-rose-400',
                    ring: 'ring-2 ring-rose-500/70',
                  },
                ].map((card) => {
                  const active = historyFilter === card.key;
                  return (
                    <button
                      key={card.key}
                      type="button"
                      onClick={() => {
                        setSelectedAbsentDates([]);
                        setHistoryFilter((prev) => (prev === card.key ? '' : card.key));
                      }}
                      className={`liquid-glass rounded-2xl px-2 py-3 text-center transition-all hover:scale-[1.02] active:scale-[0.98] ${
                        active ? card.ring : ''
                      }`}
                    >
                      <p className={`text-lg sm:text-xl font-bold ${card.color}`}>
                        {card.count}
                      </p>
                      <p className="text-[11px] font-medium text-muted-foreground">
                        {card.label}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="liquid-glass rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-foreground">
                    {monthName} History
                  </h3>
                  {historyFilter && (
                    <button
                      type="button"
                      onClick={() => {
                        setHistoryFilter('');
                        setSelectedAbsentDates([]);
                      }}
                      className="rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-200 dark:bg-rose-900/50 dark:text-rose-200"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {historyFilter === 'ABSENT' && historyDays.length > 0 && (
                  <div className="flex items-center justify-between gap-2 rounded-2xl bg-black/5 px-3 py-2 dark:bg-white/10">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground select-none">
                      <input
                        type="checkbox"
                        checked={
                          historyDays.length > 0 &&
                          selectedAbsentDates.length === historyDays.length
                        }
                        onChange={(e) =>
                          setSelectedAbsentDates(
                            e.target.checked ? historyDays.map((d) => d.date) : [],
                          )
                        }
                        className="h-4 w-4 rounded accent-[#3832B8] cursor-pointer"
                      />
                      <span>Select All ({historyDays.length})</span>
                    </label>
                    {selectedAbsentDates.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setBulkConfirmOpen(true)}
                        className="rounded-full bg-[#3832B8] px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-sm hover:bg-[#2E279D]"
                      >
                        Mark Present ({selectedAbsentDates.length})
                      </button>
                    )}
                  </div>
                )}

                {historyDays.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    No attendance or leave history for this month yet.
                  </p>
                ) : (
                  <div className="max-h-[42dvh] overflow-y-auto pr-1 space-y-2">
                    {historyDays.map((day) => {
                      const [yy, mm, dd] = day.date.split('-').map(Number);
                      const dt = new Date(yy, mm - 1, dd);
                      const dayLabel = new Intl.DateTimeFormat('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      }).format(dt);
                      const weekdayLabel = new Intl.DateTimeFormat('en-IN', {
                        weekday: 'short',
                      }).format(dt);

                      const meta = day.isLate
                        ? {
                            label: `Late +${day.lateMinutes || 0}m`,
                            pill: 'bg-[#FBE7B5] text-amber-900',
                          }
                        : statusMeta[day.status] || {
                            label: 'Unmarked',
                            pill: 'bg-slate-100 text-slate-600',
                          };

                      const timeText = day.clockIn
                        ? `${new Date(day.clockIn).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })} – ${
                            day.clockOut
                              ? new Date(day.clockOut).toLocaleTimeString('en-IN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : '—'
                          }${day.workingHours ? ` · ${day.workingHours}h` : ''}`
                        : day.remarks ||
                          (day.hasPendingLeave ? 'Leave request pending' : weekdayLabel);

                      return (
                        <div
                          key={day.date}
                          onClick={() => {
                            if (day.hasPendingLeave) {
                              navigate('/admin/leaves', {
                                state: {
                                  tab: 'pending',
                                  returnTo: '/admin/attendance',
                                  employeeId: selectedEmp.id,
                                  highlightDate: day.date,
                                  calMonth,
                                  calYear,
                                },
                              });
                            } else if (day.status === 'ABSENT') {
                              setAbsentQuickDay(day);
                            } else {
                              openDateEntry(day.date);
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              if (day.hasPendingLeave) {
                                navigate('/admin/leaves', {
                                  state: {
                                    tab: 'pending',
                                    returnTo: '/admin/attendance',
                                    employeeId: selectedEmp.id,
                                    highlightDate: day.date,
                                    calMonth,
                                    calYear,
                                  },
                                });
                              } else {
                                openDateEntry(day.date);
                              }
                            }
                          }}
                          className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl bg-white/55 px-3 py-2.5 text-left transition-colors hover:bg-white/85 dark:bg-slate-800/45 dark:hover:bg-slate-800/75"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            {historyFilter === 'ABSENT' && (
                              <input
                                type="checkbox"
                                checked={selectedAbsentDates.includes(day.date)}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setSelectedAbsentDates((prev) =>
                                    checked
                                      ? [...prev, day.date]
                                      : prev.filter((d) => d !== day.date),
                                  );
                                }}
                                aria-label={`Select ${dayLabel}`}
                                className="h-4 w-4 shrink-0 rounded accent-[#3832B8] cursor-pointer"
                              />
                            )}
                            <div className="flex h-10 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[#E0E7FF]/70 text-[#3730A3] dark:bg-indigo-900/50 dark:text-indigo-200">
                              <span className="text-xs font-bold leading-tight">{dayLabel}</span>
                              <span className="text-[10px] leading-tight opacity-80">
                                {weekdayLabel}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs sm:text-sm font-semibold text-foreground">
                                {meta.label}
                              </p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {timeText}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {day.hasPendingLeave && (
                              <span className="rounded-full bg-[#2563EB]/15 px-2 py-0.5 text-[10px] font-semibold text-[#2563EB] dark:text-blue-300">
                                Pending
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${meta.pill}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          );
        })()}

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
                  {selectedAbsentDates.length} Selected
                </span>
                <h3 className="text-base font-bold text-foreground">
                  Mark as Present?
                </h3>
                <p className="text-xs text-muted-foreground">
                  Review selected absent date(s) for {selectedEmp.fullName}.
                </p>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {selectedAbsentDates.map((d) => (
                  <div
                    key={d}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-foreground">
                      {formatDisplayDate(d)}
                    </span>
                    <button
                      type="button"
                      disabled={bulkMarkingPresent}
                      onClick={() => {
                        const next = selectedAbsentDates.filter((item) => item !== d);
                        setSelectedAbsentDates(next);
                        if (next.length === 0) setBulkConfirmOpen(false);
                      }}
                      aria-label={`Remove ${d}`}
                      className="rounded-full p-1 text-muted-foreground hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-900/50"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={bulkMarkingPresent || selectedAbsentDates.length === 0}
                  onClick={handleBulkMarkAbsentAsPresent}
                  className="w-full rounded-full bg-[#3832B8] py-2.5 text-sm font-semibold text-white shadow-md hover:bg-[#2E279D] disabled:opacity-60"
                >
                  {bulkMarkingPresent ? 'Updating...' : `Mark as Present (${selectedAbsentDates.length})`}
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
        {absentQuickDay && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[3px] p-4"
            onClick={() => setAbsentQuickDay(null)}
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
                  {selectedEmp.fullName}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {formatDisplayDate(absentQuickDay.date)} — Change attendance status to Present?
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
                  onClick={() => {
                    const d = absentQuickDay.date;
                    setAbsentQuickDay(null);
                    openDateEntry(d);
                  }}
                  className="w-full rounded-full border border-border bg-white/80 py-2 text-xs font-semibold text-foreground hover:bg-muted dark:bg-slate-800/80"
                >
                  Edit Time Details
                </button>
                <button
                  type="button"
                  onClick={() => setAbsentQuickDay(null)}
                  className="w-full py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: Daily Attendance Entry Modal (Liquid Morphism UI + dd-mm-yyyy) */}
        {entryDate && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[3px] p-3 sm:p-4 overflow-y-auto safe-pt safe-pb"
            onClick={() => setEntryDate(null)}
          >
            <div
              className="landscape-compact-modal w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl border border-white/90 bg-white/95 p-4 sm:p-5 text-foreground shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-slate-900/95"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-black/5 dark:border-white/10 pb-3">
                <div>
                  <h3 className="text-base sm:text-lg font-bold leading-snug text-foreground">
                    Attendance Entry
                  </h3>
                  <p className="text-xs font-medium text-[#3832B8] dark:text-indigo-300">
                    {entryDate.split('-').reverse().join('-')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEntryDate(null)}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100/90 text-muted-foreground hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {existingRecord && !isEditingEntry ? (
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2.5 rounded-2xl bg-[#E0E7FF]/55 p-3 dark:bg-indigo-950/40">
                    <StaffAvatar
                      name={selectedEmp.fullName}
                      photoUrl={selectedEmp.profilePhotoUrl}
                      sizeClass="h-9 w-9 text-xs"
                      fallbackClass="bg-[#3832B8] text-white"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {selectedEmp.fullName} ({selectedEmp.employeeCode})
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {selectedEmp.designation || selectedEmp.department?.name}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 text-xs dark:border-white/10 dark:bg-slate-800/70">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground font-medium">Status</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          existingRecord.isLate
                            ? 'bg-[#FBE7B5] text-amber-900'
                            : existingRecord.status === 'PRESENT' || existingRecord.status === 'WFH'
                              ? 'bg-[#D6F0E0] text-emerald-900'
                              : existingRecord.status === 'ABSENT'
                                ? 'bg-[#FADADD] text-rose-900'
                                : existingRecord.status === 'PERMISSION'
                                  ? 'bg-[#E9D5FF] text-purple-950'
                                  : existingRecord.status === 'HALF_DAY' || existingRecord.status === 'LEAVE'
                                    ? 'bg-[#FBE7B5] text-amber-900'
                                    : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {existingRecord.isLate
                          ? `Late +${existingRecord.lateMinutes || 0}m`
                          : existingRecord.status === 'HALF_DAY'
                            ? `Half Day (${form.halfDaySession === 'SECOND' ? '2nd Half' : '1st Half'})`
                            : existingRecord.status === 'PERMISSION'
                              ? 'Permission'
                              : existingRecord.status === 'PRESENT'
                                ? 'Present'
                                : existingRecord.status === 'ABSENT'
                                  ? 'Absent'
                                  : existingRecord.status === 'WEEKLY_OFF'
                                    ? 'Weekly Off'
                                    : existingRecord.status}
                      </span>
                    </div>

                    {existingRecord.status === 'PERMISSION' && (
                      <div className="flex items-center justify-between gap-2 border-t border-black/5 dark:border-white/10 pt-2">
                        <span className="text-muted-foreground font-medium">Permission Time</span>
                        <span className="font-semibold text-foreground">
                          {(() => {
                            const to12 = (t: string) => {
                              const [hh, mm] = (t || '00:00').split(':').map(Number);
                              const ap = hh >= 12 ? 'PM' : 'AM';
                              const h12 = hh % 12 === 0 ? 12 : hh % 12;
                              return `${h12}:${String(mm).padStart(2, '0')} ${ap}`;
                            };
                            return `${to12(form.permissionFrom)} – ${to12(form.permissionTo)}`;
                          })()}
                        </span>
                      </div>
                    )}

                    {existingRecord.status !== 'ABSENT' &&
                      existingRecord.status !== 'WEEKLY_OFF' &&
                      existingRecord.status !== 'PERMISSION' &&
                      existingRecord.clockIn && (
                        <div className="flex items-center justify-between gap-2 border-t border-black/5 dark:border-white/10 pt-2">
                          <span className="text-muted-foreground font-medium">Time</span>
                          <span className="font-semibold text-foreground">
                            {new Date(existingRecord.clockIn).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                            {existingRecord.clockOut
                              ? ` – ${new Date(existingRecord.clockOut).toLocaleTimeString('en-IN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}`
                              : ''}
                          </span>
                        </div>
                      )}

                    {existingRecord.status === 'PERMISSION' ? (
                      <div className="flex items-center justify-between gap-2 border-t border-black/5 dark:border-white/10 pt-2">
                        <span className="text-muted-foreground font-medium">Permission Hours</span>
                        <span className="font-semibold text-foreground">
                          {(() => {
                            const [fh, fm] = form.permissionFrom.split(':').map(Number);
                            const [th, tm] = form.permissionTo.split(':').map(Number);
                            const diff = Math.max(0, th * 60 + tm - (fh * 60 + fm));
                            return diff % 60 === 0
                              ? `${diff / 60}h 0m`
                              : `${Math.floor(diff / 60)}h ${diff % 60}m`;
                          })()}
                        </span>
                      </div>
                    ) : Number(existingRecord.workingHours || 0) > 0 ? (
                      <div className="flex items-center justify-between gap-2 border-t border-black/5 dark:border-white/10 pt-2">
                        <span className="text-muted-foreground font-medium">Working Hours</span>
                        <span className="font-semibold text-foreground">{preview.workText}</span>
                      </div>
                    ) : null}

                    {existingRecord.remarks && (
                      <div className="border-t border-black/5 dark:border-white/10 pt-2">
                        <span className="block text-muted-foreground font-medium mb-0.5">Notes / Remarks</span>
                        <p className="text-foreground break-words">{existingRecord.remarks}</p>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsEditingEntry(true)}
                      className="w-full rounded-full bg-[#3832B8] py-2.5 text-sm font-semibold text-white shadow-md hover:bg-[#2E279D]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setEntryDate(null)}
                      className="w-full py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                    >
                      Close
                    </button>
                  </div>
                </div>
              ) : (
              <form onSubmit={handleSaveEntry} className="space-y-3">
                <div className="flex items-center gap-2.5 rounded-2xl bg-[#E0E7FF]/55 p-3 dark:bg-indigo-950/40">
                  <StaffAvatar
                    name={selectedEmp.fullName}
                    photoUrl={selectedEmp.profilePhotoUrl}
                    sizeClass="h-9 w-9 text-xs"
                    fallbackClass="bg-[#3832B8] text-white"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {selectedEmp.fullName} ({selectedEmp.employeeCode})
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {selectedEmp.designation || selectedEmp.department?.name}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    Attendance Status
                  </label>
                  <div className="relative">
                    <select
                      value={form.status}
                      onChange={(e) => {
                        const nextStatus = e.target.value;
                        if (nextStatus === 'HALF_DAY') {
                          setForm((f) => ({
                            ...f,
                            status: nextStatus,
                            clockIn: f.halfDaySession === 'SECOND' ? '14:00' : '09:00',
                            clockOut: f.halfDaySession === 'SECOND' ? '18:00' : '13:00',
                            breakMinutes: '0',
                          }));
                        } else {
                          setForm((f) => ({ ...f, status: nextStatus }));
                        }
                      }}
                      className="w-full appearance-none rounded-2xl border border-slate-200/80 bg-white/85 px-3.5 py-2.5 pr-9 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30 dark:border-white/10 dark:bg-slate-800/80"
                    >
                      <option value="PRESENT">Present</option>
                      <option value="ABSENT">Absent</option>
                      <option value="HALF_DAY">Half Day</option>
                      <option value="PERMISSION">Permission</option>
                      <option value="WEEKLY_OFF">Weekly Off</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
                </div>

                {/* Half Day: 1st Half / 2nd Half Selector + Editable From/To Time */}
                {form.status === 'HALF_DAY' && (() => {
                  const to12h = (t: string) => {
                    const [hh, mm] = (t || '09:00').split(':').map(Number);
                    const ampm = hh >= 12 ? 'PM' : 'AM';
                    const h12 = hh % 12 === 0 ? 12 : hh % 12;
                    return `${h12}:${String(mm).padStart(2, '0')} ${ampm}`;
                  };

                  return (
                    <div className="space-y-2.5 rounded-2xl border border-[#3832B8]/15 bg-[#3832B8]/8 p-3 dark:bg-indigo-950/40">
                      <p className="text-[11px] font-semibold text-[#3730A3] dark:text-indigo-200">
                        Select Half Day Session
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { key: 'FIRST' as const, label: '1st Half', defaultIn: '09:00', defaultOut: '13:00' },
                          { key: 'SECOND' as const, label: '2nd Half', defaultIn: '14:00', defaultOut: '18:00' },
                        ].map((opt) => {
                          const active = form.halfDaySession === opt.key;
                          const rangeText = active
                            ? `${to12h(form.clockIn)} – ${to12h(form.clockOut)}`
                            : `${to12h(opt.defaultIn)} – ${to12h(opt.defaultOut)}`;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() =>
                                setForm((f) => ({
                                  ...f,
                                  halfDaySession: opt.key,
                                  clockIn: opt.defaultIn,
                                  clockOut: opt.defaultOut,
                                  breakMinutes: '0',
                                }))
                              }
                              className={`rounded-xl px-2.5 py-2 text-center transition-all ${
                                active
                                  ? 'bg-[#3832B8] text-white shadow-sm'
                                  : 'bg-white/85 text-foreground hover:bg-white dark:bg-slate-800/80'
                              }`}
                            >
                              <p className="text-xs font-bold">{opt.label}</p>
                              <p className={`text-[10px] ${active ? 'text-white/85' : 'text-muted-foreground'}`}>
                                {rangeText}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                            From Time
                          </label>
                          <input
                            type="time"
                            value={form.clockIn}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, clockIn: e.target.value, breakMinutes: '0' }))
                            }
                            className="w-full rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-xs sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30 dark:border-white/10 dark:bg-slate-800/80"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                            To Time
                          </label>
                          <input
                            type="time"
                            value={form.clockOut}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, clockOut: e.target.value, breakMinutes: '0' }))
                            }
                            className="w-full rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-xs sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30 dark:border-white/10 dark:bg-slate-800/80"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Permission: From Time, To Time & Duration */}
                {form.status === 'PERMISSION' && (() => {
                  const [fh, fm] = form.permissionFrom.split(':').map(Number);
                  const [th, tm] = form.permissionTo.split(':').map(Number);
                  const diffMins = Math.max(0, th * 60 + tm - (fh * 60 + fm));
                  const hrsLabel =
                    diffMins % 60 === 0
                      ? `${diffMins / 60}h`
                      : `${Math.floor(diffMins / 60)}h ${diffMins % 60}m`;

                  return (
                    <div className="space-y-2 rounded-2xl border border-[#3832B8]/15 bg-[#3832B8]/8 p-3 dark:bg-indigo-950/40">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-semibold text-[#3730A3] dark:text-indigo-200">
                          Permission Time
                        </p>
                        <span className="rounded-full bg-[#3832B8] px-2.5 py-0.5 text-[10px] font-bold text-white">
                          {hrsLabel}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                            From Time
                          </label>
                          <input
                            type="time"
                            value={form.permissionFrom}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, permissionFrom: e.target.value }))
                            }
                            className="w-full rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-xs sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30 dark:border-white/10 dark:bg-slate-800/80"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                            To Time
                          </label>
                          <input
                            type="time"
                            value={form.permissionTo}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, permissionTo: e.target.value }))
                            }
                            className="w-full rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-xs sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30 dark:border-white/10 dark:bg-slate-800/80"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Live Automatic Calculations */}
                <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#3832B8]/15 bg-[#3832B8]/8 p-3 text-xs dark:bg-indigo-950/40">
                  <div>
                    <span className="text-muted-foreground">Late Arrival:</span>{' '}
                    <strong className={preview.lateMins > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-[#15803D] dark:text-emerald-400'}>
                      {preview.lateText} ({preview.lateStatus})
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Early Departure:</span>{' '}
                    <strong className={preview.earlyMins > 0 ? 'text-orange-600' : 'text-[#15803D] dark:text-emerald-400'}>
                      {preview.earlyText} ({preview.depStatus})
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Working Hours:</span>{' '}
                    <strong>{preview.workText}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Overtime:</span>{' '}
                    <strong className="text-[#3832B8] dark:text-indigo-300">{preview.overtimeText}</strong>
                  </div>
                </div>

                <input
                  placeholder="Notes / Remarks"
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  className="w-full rounded-2xl border border-slate-200/80 bg-white/85 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30 dark:border-white/10 dark:bg-slate-800/80"
                />

                <button
                  type="submit"
                  className="w-full rounded-full bg-[#3832B8] py-3 text-sm font-semibold text-white shadow-[0_8px_20px_-4px_rgba(56,50,184,0.5)] transition-all hover:bg-[#2E279D] active:scale-[0.99]"
                >
                  {existingRecord ? 'Update Attendance Record' : 'Save Attendance Record'}
                </button>
              </form>
              )}
            </div>
          </div>
        )}
      </div>
      </>
    );
  }

  // VIEW 1: Mark Attendance (Liquid Morphism UI)
  const markedCount = filteredEmployees.filter((emp) => !!draftMarks[emp.id]).length;
  const markCounts = employees.reduce(
    (acc, emp) => {
      const m = draftMarks[emp.id];
      if (m) acc[m] += 1;
      return acc;
    },
    { P: 0, L: 0, LV: 0, A: 0 },
  );
  const totalMarkedAll = markCounts.P + markCounts.L + markCounts.LV + markCounts.A;
  const unmarkedAllCount = Math.max(0, employees.length - totalMarkedAll);
  const markedPercentAll =
    employees.length > 0 ? Math.min(100, Math.round((totalMarkedAll / employees.length) * 100)) : 0;

  const desktopFilteredEmployees = filteredEmployees.filter((emp) => {
    const isMarked = !!draftMarks[emp.id];
    if (desktopTab === 'UNMARKED') return !isMarked;
    if (desktopTab === 'MARKED') return isMarked;
    return true;
  });

  const handleMarkUnmarkedAsPresent = () => {
    setDraftMarks((prev) => {
      const next = { ...prev };
      for (const emp of filteredEmployees) {
        if (!next[emp.id]) {
          next[emp.id] = 'P';
        }
      }
      return next;
    });
  };

  return (
    <div className="space-y-3.5 lg:space-y-4">
      {/* Header (+ Desktop Search Pill) */}
      <div className="px-0.5 lg:flex lg:items-center lg:justify-between lg:gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Mark Attendance</h1>
          <p className="mt-0.5 text-xs sm:text-sm text-muted-foreground">
            Select a date, branch, and department
          </p>
        </div>

        {/* Desktop Search Pill & Weekly Off Swap */}
        <div className="hidden lg:flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSwapModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-purple-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Weekly Off Swap
          </button>
          <div className="relative w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search staff"
            className="liquid-glass w-full rounded-full py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
          />
          </div>
        </div>
      </div>

      {/* Desktop Filter Pills Row (Image 4) */}
      <div className="hidden lg:flex lg:flex-wrap lg:items-center lg:gap-2.5">
        <div className="liquid-glass flex items-center justify-between gap-2 rounded-full px-3 py-2">
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            aria-label="Previous day"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCalendarOpen(true)}
            className="cursor-pointer px-1 text-center text-sm font-semibold text-foreground"
          >
            {formatDisplayDate(selectedDate)}
          </button>
          <button
            type="button"
            onClick={() => shiftDate(1)}
            aria-label="Next day"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10"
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
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>

        <div className="relative">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="liquid-glass appearance-none rounded-full px-4 py-2.5 pr-9 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
          >
            <option value="">All Statuses</option>
            <option value="UNMARKED">Not Yet Entered</option>
            <option value="PRESENT">Present</option>
            <option value="ABSENT">Absent</option>
            <option value="HALF_DAY">Half Day</option>
            <option value="LEAVE">Leave</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>

      {/* Mobile Date Switcher & Department Filter (Mobile Only — Image 5) */}
      <div className="grid grid-cols-2 adaptive-grid-2 gap-2 lg:hidden">
        <div className="liquid-glass flex min-w-0 items-center justify-between rounded-full px-2 py-2">
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            aria-label="Previous day"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setCalendarOpen(true)}
            className="min-w-0 flex-1 cursor-pointer px-1 text-center text-[11px] sm:text-sm font-semibold text-foreground"
          >
            <span className="block truncate">{formatDisplayDate(selectedDate)}</span>
          </button>

          <button
            type="button"
            onClick={() => shiftDate(1)}
            aria-label="Next day"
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

      {/* Mobile Search & Status Filter (Mobile Only — Image 5) */}
      <div className="grid grid-cols-2 adaptive-grid-2 gap-2 lg:hidden">
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search staff..."
            className="liquid-glass w-full rounded-full py-2.5 pl-8 pr-3 text-[11px] sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
          />
        </div>

        <div className="relative min-w-0">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="liquid-glass w-full appearance-none truncate rounded-full px-3.5 py-2.5 pr-8 text-[11px] sm:text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
          >
            <option value="">All Statuses</option>
            <option value="UNMARKED">Not Yet Entered</option>
            <option value="PRESENT">Present</option>
            <option value="ABSENT">Absent</option>
            <option value="HALF_DAY">Half Day</option>
            <option value="LEAVE">Leave</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>

      {/* Mobile Clickable Filter Legend Pills + Count (Mobile Only — Image 5) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 pt-0.5 lg:hidden">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {[
            {
              code: 'P' as const,
              label: 'P Present',
              base: 'bg-emerald-100/90 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
              activeRing: 'ring-2 ring-emerald-500/70 shadow-sm',
            },
            {
              code: 'L' as const,
              label: 'L Late',
              base: 'bg-amber-100/90 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
              activeRing: 'ring-2 ring-amber-500/70 shadow-sm',
            },
            {
              code: 'LV' as const,
              label: 'LV Leave',
              base: 'bg-indigo-100/90 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200',
              activeRing: 'ring-2 ring-indigo-500/70 shadow-sm',
            },
            {
              code: 'A' as const,
              label: 'A Absent',
              base: 'bg-rose-100/90 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200',
              activeRing: 'ring-2 ring-rose-500/70 shadow-sm',
            },
          ].map((pill) => {
            const isActive = markFilter === pill.code;
            return (
              <button
                key={pill.code}
                type="button"
                onClick={() => setMarkFilter((prev) => (prev === pill.code ? '' : pill.code))}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold transition-all ${pill.base} ${
                  isActive ? pill.activeRing : 'opacity-90 hover:opacity-100'
                }`}
              >
                <span>{pill.label}</span>
                <span className="rounded-full bg-white/70 dark:bg-black/25 px-1.5 py-0.2 text-[10px] font-bold">
                  {markCounts[pill.code]}
                </span>
              </button>
            );
          })}
        </div>

        <span className="liquid-glass rounded-full px-3 py-1 text-[11px] sm:text-xs font-semibold text-foreground">
          {filteredEmployees.length} / {employees.length}
        </span>
      </div>

      {/* Mobile Employee Attendance List (Mobile Only — Image 5) */}
      <div className="space-y-2.5 lg:hidden">
        {filteredEmployees.length === 0 ? (
          <div className="liquid-glass rounded-2xl p-6 text-center text-sm text-muted-foreground">
            No employees found for the selected filters.
          </div>
        ) : (
          filteredEmployees.map((emp) => {
            const selected = draftMarks[emp.id];
            return (
              <div
                key={emp.id}
                className="liquid-glass flex items-center justify-between gap-2 rounded-2xl px-3.5 py-3"
              >
                <button
                  type="button"
                  onClick={() => setSelectedEmp(emp)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <StaffAvatar
                    name={emp.fullName}
                    photoUrl={emp.profilePhotoUrl}
                    sizeClass="h-10 w-10 text-sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {emp.fullName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {emp.designation || emp.department?.name || emp.employeeCode}
                    </p>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  {markOptions.map((opt) => {
                    const isSelected = selected === opt.code;
                    const showPendingDot =
                      opt.code === 'LV' && pendingLeaveEmpIds.includes(emp.id);
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        title={showPendingDot ? 'Pending leave request' : undefined}
                        onClick={() =>
                          setDraftMarks((prev) => ({ ...prev, [emp.id]: opt.code }))
                        }
                        className={`relative flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition-all ${
                          isSelected
                            ? opt.activeClass
                            : 'border border-slate-200/80 bg-white/80 text-slate-600 hover:bg-white dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-300'
                        }`}
                      >
                        {opt.code}
                        {showPendingDot && (
                          <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#2563EB] ring-2 ring-white dark:ring-slate-900" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Mobile Bottom Summary & Save Attendance Bar (Mobile Only — Image 5) */}
      <div className="flex items-center justify-between gap-3 pt-2 lg:hidden">
        <p className="text-xs sm:text-sm font-medium text-muted-foreground">
          {markedCount} of {filteredEmployees.length} marked
        </p>
        <button
          type="button"
          disabled={savingBulk}
          onClick={handleSaveAll}
          className="rounded-full bg-[#3832B8] px-6 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-4px_rgba(56,50,184,0.5)] transition-all hover:bg-[#2E279D] active:scale-[0.98] disabled:opacity-60"
        >
          {savingBulk ? 'Saving...' : 'Save attendance'}
        </button>
      </div>

      {/* Desktop 2-Column Table & Sticky Summary (Desktop Only — Image 4) */}
      <div className="hidden lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start">
        {/* Left Table Panel */}
        <div className="lg:col-span-8 liquid-glass rounded-3xl p-5">
          {/* Filter Tabs */}
          <div className="flex items-center gap-2 pb-4 border-b border-black/5 dark:border-white/10">
            {[
              { id: 'ALL' as const, label: `All ${employees.length}` },
              { id: 'UNMARKED' as const, label: `Unmarked ${unmarkedAllCount}` },
              { id: 'MARKED' as const, label: `Marked ${totalMarkedAll}` },
            ].map((tab) => {
              const active = desktopTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDesktopTab(tab.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#3832B8] text-white shadow-sm'
                      : 'bg-white/70 text-slate-600 hover:bg-white dark:bg-slate-800/70 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/5 dark:border-white/10 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 pr-3">STAFF</th>
                  <th className="py-3 px-3">DEPARTMENT</th>
                  <th className="py-3 px-3">STATUS</th>
                  <th className="py-3 pl-3">NOTE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/10">
                {desktopFilteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-sm text-muted-foreground">
                      No employees found for the selected filters.
                    </td>
                  </tr>
                ) : (
                  desktopFilteredEmployees.map((emp) => {
                    const selected = draftMarks[emp.id];
                    const att = attByEmp.get(emp.id);
                    return (
                      <tr
                        key={emp.id}
                        className="hover:bg-white/40 dark:hover:bg-white/5 transition-colors"
                      >
                        <td className="py-2.5 pr-3">
                          <button
                            type="button"
                            onClick={() => setSelectedEmp(emp)}
                            className="flex items-center gap-3 text-left group"
                          >
                            <StaffAvatar
                              name={emp.fullName}
                              photoUrl={emp.profilePhotoUrl}
                              sizeClass="h-9 w-9 text-xs"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-foreground group-hover:text-[#3832B8] transition-colors truncate max-w-[160px]">
                                {emp.fullName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {emp.employeeCode || emp.designation}
                              </p>
                            </div>
                          </button>
                        </td>

                        <td className="py-2.5 px-3 text-xs text-muted-foreground whitespace-nowrap">
                          {emp.department?.name || emp.designation || '—'}
                        </td>

                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            {markOptions.map((opt) => {
                              const isSelected = selected === opt.code;
                              const showPendingDot =
                                opt.code === 'LV' && pendingLeaveEmpIds.includes(emp.id);
                              return (
                                <button
                                  key={opt.code}
                                  type="button"
                                  title={showPendingDot ? 'Pending leave request' : undefined}
                                  onClick={() =>
                                    setDraftMarks((prev) => {
                                      if (prev[emp.id] === opt.code) {
                                        const next = { ...prev };
                                        delete next[emp.id];
                                        return next;
                                      }
                                      return { ...prev, [emp.id]: opt.code };
                                    })
                                  }
                                  className={`relative rounded-full px-3 py-1 text-xs font-semibold transition-all whitespace-nowrap ${
                                    isSelected
                                      ? opt.activeClass
                                      : 'bg-white/70 text-slate-600 hover:bg-white border border-slate-200/70 dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-300'
                                  }`}
                                >
                                  {opt.fullLabel}
                                  {showPendingDot && (
                                    <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#2563EB] ring-2 ring-white dark:ring-slate-900" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </td>

                        <td className="py-2.5 pl-3">
                          <button
                            type="button"
                            onClick={() => setSelectedEmp(emp)}
                            className={`text-xs truncate max-w-[140px] block text-left hover:underline ${
                              att?.remarks
                                ? 'text-foreground font-medium'
                                : 'text-muted-foreground'
                            }`}
                          >
                            {att?.remarks || 'Add note'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Sticky Summary Panel */}
        <div className="lg:col-span-4 liquid-glass rounded-3xl p-5 lg:sticky lg:top-5 flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-base font-bold text-foreground">Today&apos;s summary</h2>
            <p className="mt-2 text-2xl font-bold text-foreground">
              {totalMarkedAll} of {employees.length}
            </p>
            <p className="text-xs text-muted-foreground">staff marked</p>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
              <div
                className="h-full rounded-full bg-[#3832B8] transition-all duration-500"
                style={{ width: `${markedPercentAll}%` }}
              />
            </div>

            <div className="mt-5 space-y-3">
              {[
                { label: 'Present', count: markCounts.P, dot: 'bg-emerald-600' },
                { label: 'Late', count: markCounts.L, dot: 'bg-amber-600' },
                { label: 'Leave', count: markCounts.LV, dot: 'bg-indigo-600' },
                { label: 'Absent', count: markCounts.A, dot: 'bg-rose-600' },
                { label: 'Unmarked', count: unmarkedAllCount, dot: 'bg-slate-400' },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-foreground font-medium">
                    <span className={`h-2 w-2 rounded-full ${row.dot}`} />
                    <span>{row.label}</span>
                  </div>
                  <span className="font-bold text-foreground">{row.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={handleMarkUnmarkedAsPresent}
              className="w-full rounded-full bg-white/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-white/10 py-2.5 px-4 text-xs font-semibold text-[#3832B8] dark:text-indigo-300 shadow-sm transition hover:bg-white active:scale-[0.99]"
            >
              Mark unmarked as present
            </button>

            <button
              type="button"
              disabled={savingBulk}
              onClick={handleSaveAll}
              className="w-full rounded-full bg-[#3832B8] py-2.5 px-4 text-sm font-semibold text-white shadow-[0_8px_20px_-4px_rgba(56,50,184,0.5)] transition-all hover:bg-[#2E279D] active:scale-[0.98] disabled:opacity-60"
            >
              {savingBulk ? 'Saving...' : 'Save attendance'}
            </button>
          </div>
        </div>
      </div>

      <GlassDatePicker
        open={calendarOpen}
        value={selectedDate}
        onChange={(d) => setSelectedDate(d)}
        onClose={() => setCalendarOpen(false)}
      />

      <WeeklyOffSwapModal
        open={swapModalOpen}
        onClose={() => setSwapModalOpen(false)}
        employees={employees}
      />
    </div>
  );
};
