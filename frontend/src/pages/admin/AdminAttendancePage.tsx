import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Badge, Button, Card, Modal } from '../../components/ui/Primitives';

export const AdminAttendancePage: React.FC = () => {
  const [records, setRecords] = useState<any[]>([]);
  const [editItem, setEditItem] = useState<any>(null);
  const [status, setStatus] = useState('PRESENT');
  const [editReason, setEditReason] = useState('');

  const load = async () => {
    const res = await api.get('/attendance');
    setRecords(res.data);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCorrect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    await api.patch(`/attendance/${editItem.id}/correct`, { status, editReason });
    setEditItem(null);
    setEditReason('');
    load();
  };

  return (
    <div className="space-y-4">
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">Date</th>
              <th className="p-3">Employee</th>
              <th className="p-3">Clock In</th>
              <th className="p-3">Clock Out</th>
              <th className="p-3">Hours</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {records.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-muted-foreground">
                  No attendance records found.
                </td>
              </tr>
            ) : (
              records.map((r) => (
                <tr key={r.id}>
                  <td className="p-3">{new Date(r.date).toLocaleDateString('en-IN')}</td>
                  <td className="p-3">
                    <p className="font-medium">{r.employee?.fullName}</p>
                    <p className="text-xs text-muted-foreground">{r.employee?.employeeCode}</p>
                  </td>
                  <td className="p-3">
                    {r.clockIn ? new Date(r.clockIn).toLocaleTimeString('en-IN') : '—'}
                  </td>
                  <td className="p-3">
                    {r.clockOut ? new Date(r.clockOut).toLocaleTimeString('en-IN') : '—'}
                  </td>
                  <td className="p-3">{r.workingHours}h</td>
                  <td className="p-3">
                    <Badge variant={r.status === 'PRESENT' ? 'success' : 'warning'}>
                      {r.status}
                    </Badge>
                  </td>
                  <td className="p-3 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditItem(r);
                        setStatus(r.status);
                      }}
                    >
                      Correct
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

      <Modal open={!!editItem} onClose={() => setEditItem(null)} title="Correct Attendance">
        <form onSubmit={handleCorrect} className="space-y-3">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="PRESENT">PRESENT</option>
            <option value="HALF_DAY">HALF_DAY</option>
            <option value="ABSENT">ABSENT</option>
            <option value="LEAVE_APPROVED">LEAVE_APPROVED</option>
          </select>
          <input
            required
            placeholder="Reason for correction (audit log)"
            value={editReason}
            onChange={(e) => setEditReason(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <Button type="submit" className="w-full">
            Save Correction
          </Button>
        </form>
      </Modal>
    </div>
  );
};
