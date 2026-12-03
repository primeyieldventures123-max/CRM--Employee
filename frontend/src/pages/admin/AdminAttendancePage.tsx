import React, { useEffect, useState } from 'react';
import { Plus, CheckSquare } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Button, Card, Modal } from '../../components/ui/Primitives';

export const AdminAttendancePage: React.FC = () => {
  const [records, setRecords] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDate, setBulkDate] = useState(new Date().toISOString().slice(0, 10));
  const [addOpen, setAddOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [reason, setReason] = useState('');

  const [addForm, setAddForm] = useState({
    employeeId: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'PRESENT',
    clockIn: '09:00',
    clockOut: '18:00',
    breakMinutes: '60',
    remarks: '',
  });

  const load = async () => {
    const [attRes, empRes] = await Promise.all([
      api.get('/attendance', {
        params: {
          ...(dateFilter ? { date: dateFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        },
      }),
      api.get('/employees'),
    ]);
    setRecords(attRes.data);
    setEmployees(empRes.data);
    if (empRes.data[0] && !addForm.employeeId) {
      setAddForm((f) => ({ ...f, employeeId: empRes.data[0].id }));
    }
  };

  useEffect(() => {
    load();
  }, [dateFilter, statusFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleBulk = async (status: string) => {
    if (!selectedIds.length) return alert('Select at least one employee');
    await api.post('/attendance/bulk', {
      employeeIds: selectedIds,
      date: bulkDate,
      status,
    });
    setSelectedIds([]);
    load();
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/attendance', {
      ...addForm,
      breakMinutes: Number(addForm.breakMinutes || 0),
    });
    setAddOpen(false);
    load();
  };

  const handleCorrect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    await api.patch(`/attendance/${editItem.id}/correct`, {
      status: editItem.status,
      clockIn: editItem.clockInStr || undefined,
      clockOut: editItem.clockOutStr || undefined,
      breakMinutes: Number(editItem.breakMinutes || 0),
      reason,
    });
    setEditItem(null);
    setReason('');
    load();
  };

  return (
    <div className="space-y-4">
      {/* Top Action Bar: Manual Entry + Bulk Mark */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">Bulk Mark Date:</span>
            <input
              type="date"
              value={bulkDate}
              onChange={(e) => setBulkDate(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
            />
            <Button size="sm" variant="accent" onClick={() => handleBulk('PRESENT')}>
              Mark Present
            </Button>
            <Button size="sm" variant="danger" onClick={() => handleBulk('ABSENT')}>
              Mark Absent
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleBulk('WEEKLY_OFF')}>
              Weekly Off
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleBulk('HOLIDAY')}>
              Holiday
            </Button>
          </div>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Attendance / Time Entry
          </Button>
        </div>

        {/* Quick Employee Checkboxes for Bulk */}
        <div className="flex flex-wrap gap-2 pt-1">
          {employees.map((emp) => {
            const checked = selectedIds.includes(emp.id);
            return (
              <button
                key={emp.id}
                type="button"
                onClick={() => toggleSelect(emp.id)}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  checked
                    ? 'border-[#263B70] bg-[#263B70] text-white'
                    : 'border-border bg-background text-foreground hover:bg-muted'
                }`}
              >
                <CheckSquare className="h-3.5 w-3.5" />
                {emp.fullName}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="PRESENT">Present</option>
          <option value="ABSENT">Absent</option>
          <option value="HALF_DAY">Half Day</option>
          <option value="LEAVE">Leave</option>
          <option value="PERMISSION">Permission</option>
          <option value="WEEKLY_OFF">Weekly Off</option>
          <option value="HOLIDAY">Holiday</option>
        </select>
        {(dateFilter || statusFilter) && (
          <Button size="sm" variant="ghost" onClick={() => { setDateFilter(''); setStatusFilter(''); }}>
            Clear Filters
          </Button>
        )}
      </div>

      {/* Unified Attendance & Time Entries Cards */}
      {records.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          No attendance records found.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {records.map((r) => (
            <Card key={r.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm">{r.employee?.fullName}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.employee?.employeeCode} • {new Date(r.date).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <Badge variant={r.status === 'PRESENT' ? 'success' : r.status === 'ABSENT' ? 'danger' : 'warning'}>
                  {r.status}
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/50 p-2.5 text-xs">
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Clock In</p>
                  <p className="mt-0.5 font-semibold">
                    {r.clockIn ? new Date(r.clockIn).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Clock Out</p>
                  <p className="mt-0.5 font-semibold">
                    {r.clockOut ? new Date(r.clockOut).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Working</p>
                  <p className="mt-0.5 font-semibold">{r.workingHours}h</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Overtime</p>
                  <p className="mt-0.5 font-semibold">{r.overtimeHours}h</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Late</p>
                  <p className="mt-0.5 font-semibold">{r.isLate ? `${r.lateMinutes}m` : '—'}</p>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setEditItem({
                      ...r,
                      clockInStr: r.clockIn ? new Date(r.clockIn).toISOString().slice(11, 16) : '',
                      clockOutStr: r.clockOut ? new Date(r.clockOut).toISOString().slice(11, 16) : '',
                    })
                  }
                >
                  Edit
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add Manual Attendance / Time Entry Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Attendance / Time Entry">
        <form onSubmit={handleAdd} className="space-y-3">
          <select
            required
            value={addForm.employeeId}
            onChange={(e) => setAddForm({ ...addForm, employeeId: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.fullName} ({emp.employeeCode})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              required
              type="date"
              value={addForm.date}
              onChange={(e) => setAddForm({ ...addForm, date: e.target.value })}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
            <select
              value={addForm.status}
              onChange={(e) => setAddForm({ ...addForm, status: e.target.value })}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="PRESENT">PRESENT</option>
              <option value="HALF_DAY">HALF_DAY</option>
              <option value="ABSENT">ABSENT</option>
              <option value="LEAVE">LEAVE</option>
              <option value="PERMISSION">PERMISSION</option>
              <option value="WEEKLY_OFF">WEEKLY_OFF</option>
              <option value="HOLIDAY">HOLIDAY</option>
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">Clock In</label>
              <input
                type="time"
                value={addForm.clockIn}
                onChange={(e) => setAddForm({ ...addForm, clockIn: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">Clock Out</label>
              <input
                type="time"
                value={addForm.clockOut}
                onChange={(e) => setAddForm({ ...addForm, clockOut: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">Break (mins)</label>
              <input
                type="number"
                value={addForm.breakMinutes}
                onChange={(e) => setAddForm({ ...addForm, breakMinutes: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>
          <input
            placeholder="Remarks (optional)"
            value={addForm.remarks}
            onChange={(e) => setAddForm({ ...addForm, remarks: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <Button type="submit" className="w-full">
            Save Attendance Entry
          </Button>
        </form>
      </Modal>

      {/* Edit / Correct Attendance Modal */}
      <Modal open={!!editItem} onClose={() => setEditItem(null)} title="Correct Attendance & Time">
        {editItem && (
          <form onSubmit={handleCorrect} className="space-y-3">
            <select
              value={editItem.status}
              onChange={(e) => setEditItem({ ...editItem, status: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="PRESENT">PRESENT</option>
              <option value="HALF_DAY">HALF_DAY</option>
              <option value="ABSENT">ABSENT</option>
              <option value="LEAVE">LEAVE</option>
              <option value="PERMISSION">PERMISSION</option>
            </select>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="time"
                value={editItem.clockInStr || ''}
                onChange={(e) => setEditItem({ ...editItem, clockInStr: e.target.value })}
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <input
                type="time"
                value={editItem.clockOutStr || ''}
                onChange={(e) => setEditItem({ ...editItem, clockOutStr: e.target.value })}
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <input
              required
              placeholder="Reason for correction (audit log)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
            <Button type="submit" className="w-full">
              Save Correction
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
};
