import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Search,
  Clock,
} from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Button, Card, Modal } from '../../components/ui/Primitives';
import { CalendarDay } from '../../components/AttendanceCalendar';
import { useToast } from '../../context/ToastContext';

export const AdminAttendancePage: React.FC = () => {
  const { showToast } = useToast();
  const [employees, setEmployees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [attendances, setAttendances] = useState<any[]>([]);

  // List filters
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Selected employee calendar state
  const [selectedEmp, setSelectedEmp] = useState<any>(null);
  const [calMonth, setCalMonth] = useState(new Date().getMonth() + 1);
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [calendarDays, setCalendarDays] = useState<CalendarDay[]>([]);

  // Daily Attendance Entry Modal state
  const [entryDate, setEntryDate] = useState<string | null>(null);
  const [existingRecord, setExistingRecord] = useState<any>(null);
  const [form, setForm] = useState({
    status: 'PRESENT',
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
    const [empRes, deptRes, attRes] = await Promise.all([
      api.get('/employees', {
        params: {
          status: 'ACTIVE',
          ...(search ? { search } : {}),
          ...(deptFilter ? { departmentId: deptFilter } : {}),
        },
      }),
      api.get('/settings/departments'),
      api.get('/attendance', { params: { date: selectedDate } }),
    ]);
    setEmployees(empRes.data);
    setDepartments(deptRes.data);
    setAttendances(attRes.data);
  };

  useEffect(() => {
    loadList();
  }, [selectedDate, search, deptFilter]);

  const loadCalendar = async (empId: string, m: number, y: number) => {
    const res = await api.get(`/attendance/employee/${empId}/calendar`, {
      params: { month: m, year: y },
    });
    setCalendarDays(res.data);
  };

  useEffect(() => {
    if (selectedEmp) {
      loadCalendar(selectedEmp.id, calMonth, calYear);
    }
  }, [selectedEmp, calMonth, calYear]);

  const attByEmp = new Map(attendances.map((a) => [a.employeeId, a]));

  const filteredEmployees = employees.filter((emp) => {
    if (!statusFilter) return true;
    const att = attByEmp.get(emp.id);
    if (statusFilter === 'UNMARKED') return !att;
    return att?.status === statusFilter;
  });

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

    return { lateMins, lateStatus, earlyMins, depStatus, workHrs, overtimeHrs };
  };

  const openDateEntry = async (dateStr: string) => {
    setEntryDate(dateStr);
    const res = await api.get('/attendance', {
      params: { employeeId: selectedEmp.id, date: dateStr },
    });
    const rec = res.data?.[0] || null;
    setExistingRecord(rec);
    if (rec) {
      setForm({
        status: rec.status,
        scheduledIn: rec.scheduledIn ? new Date(rec.scheduledIn).toISOString().slice(11, 16) : '09:00',
        clockIn: rec.clockIn ? new Date(rec.clockIn).toISOString().slice(11, 16) : '09:00',
        scheduledOut: rec.scheduledOut ? new Date(rec.scheduledOut).toISOString().slice(11, 16) : '18:00',
        clockOut: rec.clockOut ? new Date(rec.clockOut).toISOString().slice(11, 16) : '18:00',
        breakMinutes: String(rec.breakMinutes ?? 60),
        graceMinutes: '10',
        remarks: rec.remarks || '',
        reason: 'Admin correction',
      });
    } else {
      setForm({
        status: 'PRESENT',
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
    try {
      if (existingRecord) {
        await api.patch(`/attendance/${existingRecord.id}/correct`, {
          status: form.status,
          clockIn: form.clockIn,
          clockOut: form.clockOut,
          breakMinutes: Number(form.breakMinutes || 0),
          remarks: form.remarks,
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
          clockIn: form.clockIn,
          clockOut: form.clockOut,
          breakMinutes: Number(form.breakMinutes || 0),
          graceMinutes: Number(form.graceMinutes || 0),
          remarks: form.remarks,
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

  // VIEW 2: Employee Attendance Calendar
  if (selectedEmp) {
    const monthName = new Date(calYear, calMonth - 1).toLocaleString('en-IN', {
      month: 'long',
      year: 'numeric',
    });
    const preview = calcPreview();

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" size="sm" onClick={() => setSelectedEmp(null)}>
            <ArrowLeft className="h-4 w-4" /> Back to Employees
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={prevMonth}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[140px] text-center text-sm font-bold">{monthName}</span>
            <Button variant="outline" size="sm" onClick={nextMonth}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <Card className="p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-3 border-b border-border pb-3">
            {selectedEmp.govIdPhotoUrl || selectedEmp.profilePhotoUrl ? (
              <img
                src={selectedEmp.govIdPhotoUrl || selectedEmp.profilePhotoUrl}
                alt={selectedEmp.fullName}
                className="h-11 w-11 rounded-full object-cover border border-border"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#263B70] text-sm font-bold text-white">
                {selectedEmp.fullName?.charAt(0)}
              </div>
            )}
            <div>
              <h2 className="text-lg font-bold">{selectedEmp.fullName}</h2>
              <p className="text-xs text-muted-foreground">
                {selectedEmp.employeeCode} • {selectedEmp.designation} •{' '}
                {selectedEmp.department?.name}
              </p>
            </div>
          </div>

          <p className="mb-3 text-xs text-muted-foreground">
            Click any date on the calendar to record or edit attendance & time entries.
          </p>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="text-center text-xs font-semibold text-muted-foreground">
                {d}
              </div>
            ))}
            {calendarDays.map((day) => {
              const dayNum = Number(day.date.slice(-2));
              const isToday = day.date === new Date().toISOString().slice(0, 10);
              const colorMap: Record<string, string> = {
                PRESENT: 'bg-[#299B55] text-white',
                ABSENT: 'bg-rose-500 text-white',
                HALF_DAY: 'bg-orange-500 text-white',
                LEAVE: 'bg-blue-500 text-white',
                PERMISSION: 'bg-amber-400 text-slate-950',
                WEEKLY_OFF: 'bg-slate-400 text-white',
                HOLIDAY: 'bg-slate-300 text-slate-800',
                UNMARKED: 'bg-card border border-dashed border-slate-300 text-foreground',
              };
              const cls = day.isLate
                ? 'bg-purple-600 text-white'
                : colorMap[day.status] || colorMap.UNMARKED;

              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => openDateEntry(day.date)}
                  className={`flex min-h-[52px] flex-col items-center justify-center rounded-lg p-1 text-xs font-medium transition-transform hover:scale-[1.03] ${cls} ${
                    isToday ? 'ring-2 ring-[#263B70] ring-offset-1' : ''
                  }`}
                >
                  <span>{dayNum}</span>
                  {day.isLate ? (
                    <span className="text-[10px]">+{day.lateMinutes}m</span>
                  ) : day.workingHours ? (
                    <span className="text-[10px] opacity-90">{day.workingHours}h</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#299B55]" /> Present</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-purple-600" /> Late Comer</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-rose-500" /> Absent</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-orange-500" /> Half Day</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-blue-500" /> Approved Leave</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-amber-400" /> Permission</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-slate-400" /> Weekly Off / Holiday</span>
          </div>
        </Card>

        {/* VIEW 3: Daily Attendance Entry Modal */}
        <Modal
          open={!!entryDate}
          onClose={() => setEntryDate(null)}
          title={`Attendance Entry — ${entryDate || ''}`}
        >
          <form onSubmit={handleSaveEntry} className="space-y-3">
            <div className="rounded-lg bg-muted p-2.5 text-xs">
              <p className="font-semibold">{selectedEmp.fullName} ({selectedEmp.employeeCode})</p>
              <p className="text-muted-foreground">{selectedEmp.designation}</p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Attendance Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="LEAVE">Approved Leave</option>
                <option value="PERMISSION">Permission</option>
                <option value="WEEKLY_OFF">Weekly Off</option>
                <option value="HOLIDAY">Holiday</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Scheduled In</label>
                <input
                  type="time"
                  value={form.scheduledIn}
                  onChange={(e) => setForm({ ...form, scheduledIn: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Actual Check-In</label>
                <input
                  type="time"
                  value={form.clockIn}
                  onChange={(e) => setForm({ ...form, clockIn: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Scheduled Out</label>
                <input
                  type="time"
                  value={form.scheduledOut}
                  onChange={(e) => setForm({ ...form, scheduledOut: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Actual Check-Out</label>
                <input
                  type="time"
                  value={form.clockOut}
                  onChange={(e) => setForm({ ...form, clockOut: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Break (mins)</label>
                <input
                  type="number"
                  value={form.breakMinutes}
                  onChange={(e) => setForm({ ...form, breakMinutes: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Grace Period (mins)</label>
                <input
                  type="number"
                  value={form.graceMinutes}
                  onChange={(e) => setForm({ ...form, graceMinutes: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Live Automatic Calculations */}
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs">
              <div>
                <span className="text-muted-foreground">Late Arrival:</span>{' '}
                <strong className={preview.lateMins > 0 ? 'text-purple-600' : 'text-emerald-600'}>
                  {preview.lateMins}m ({preview.lateStatus})
                </strong>
              </div>
              <div>
                <span className="text-muted-foreground">Early Departure:</span>{' '}
                <strong className={preview.earlyMins > 0 ? 'text-orange-600' : 'text-emerald-600'}>
                  {preview.earlyMins}m ({preview.depStatus})
                </strong>
              </div>
              <div>
                <span className="text-muted-foreground">Working Hours:</span>{' '}
                <strong>{preview.workHrs}h</strong>
              </div>
              <div>
                <span className="text-muted-foreground">Overtime:</span>{' '}
                <strong className="text-blue-600">{preview.overtimeHrs}h</strong>
              </div>
            </div>

            <input
              placeholder="Notes / Remarks"
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />

            <Button type="submit" className="w-full">
              {existingRecord ? 'Update Attendance Record' : 'Save Attendance Record'}
            </Button>
          </form>
        </Modal>
      </div>
    );
  }

  // VIEW 1: Attendance Employee List
  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee by name or ID..."
            className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
        />
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="UNMARKED">Not Yet Entered</option>
          <option value="PRESENT">Present</option>
          <option value="ABSENT">Absent</option>
          <option value="HALF_DAY">Half Day</option>
          <option value="LEAVE">Leave</option>
          <option value="PERMISSION">Permission</option>
        </select>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filteredEmployees.map((emp) => {
          const att = attByEmp.get(emp.id);
          return (
            <Card
              key={emp.id}
              className="cursor-pointer p-4 transition-shadow hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => setSelectedEmp(emp)}
                className="w-full text-left space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    {emp.govIdPhotoUrl || emp.profilePhotoUrl ? (
                      <img
                        src={emp.govIdPhotoUrl || emp.profilePhotoUrl}
                        alt={emp.fullName}
                        className="h-10 w-10 shrink-0 rounded-full object-cover border border-border"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#263B70] text-sm font-bold text-white">
                        {emp.fullName?.charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{emp.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {emp.employeeCode} • {emp.department?.name}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      !att
                        ? 'neutral'
                        : att.status === 'PRESENT'
                          ? 'success'
                          : att.status === 'ABSENT'
                            ? 'danger'
                            : 'warning'
                    }
                  >
                    {att ? att.status : 'Not Entered'}
                  </Badge>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {att?.clockIn
                      ? `${new Date(att.clockIn).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} – ${
                          att.clockOut
                            ? new Date(att.clockOut).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                            : '—'
                        }`
                      : 'No time entry'}
                  </span>
                  {att?.isLate && (
                    <span className="font-semibold text-purple-600">
                      Late: {att.lateMinutes}m
                    </span>
                  )}
                </div>
              </button>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
