import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Button, Card, Modal } from '../../components/ui/Primitives';

export const AdminLeavesPage: React.FC = () => {
  const [requests, setRequests] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    employeeId: '',
    leaveTypeId: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: '',
  });
  const [rejectItem, setRejectItem] = useState<any>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const load = async () => {
    const [res, empRes, typeRes] = await Promise.all([
      api.get('/leaves'),
      api.get('/employees'),
      api.get('/leaves/types'),
    ]);
    setRequests(res.data);
    setEmployees(empRes.data);
    setLeaveTypes(typeRes.data);
    if (empRes.data[0] && !addForm.employeeId) {
      setAddForm((f) => ({
        ...f,
        employeeId: empRes.data[0].id,
        leaveTypeId: typeRes.data[0]?.id || '',
      }));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleApprove = async (id: string) => {
    await api.patch(`/leaves/${id}/review`, { decision: 'APPROVED' });
    load();
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectItem) return;
    await api.patch(`/leaves/${rejectItem.id}/review`, {
      decision: 'REJECTED',
      rejectionReason,
    });
    setRejectItem(null);
    setRejectionReason('');
    load();
  };

  const handleAddLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/leaves', addForm);
    setAddOpen(false);
    setAddForm((f) => ({ ...f, reason: '' }));
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" /> Record Leave
        </Button>
      </div>
      {requests.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          No leave requests found.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {requests.map((r) => (
            <Card key={r.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm">{r.employee?.fullName}</p>
                  <p className="text-xs text-muted-foreground">{r.employee?.employeeCode}</p>
                </div>
                <Badge
                  variant={
                    r.status === 'APPROVED'
                      ? 'success'
                      : r.status === 'REJECTED'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {r.status}
                </Badge>
              </div>

              <div className="grid grid-cols-2 adaptive-grid-2 gap-2 rounded-xl bg-muted/50 p-2.5 text-xs">
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Leave Type</p>
                  <p className="mt-0.5 font-semibold">{r.leaveType?.name}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Days</p>
                  <p className="mt-0.5 font-semibold">{r.totalDays}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-[10px] uppercase text-muted-foreground">Dates</p>
                  <p className="mt-0.5 font-semibold">
                    {new Date(r.startDate).toLocaleDateString('en-IN')} –{' '}
                    {new Date(r.endDate).toLocaleDateString('en-IN')}
                  </p>
                </div>
                {r.reason && (
                  <div className="col-span-2">
                    <p className="text-[10px] uppercase text-muted-foreground">Reason</p>
                    <p className="mt-0.5 text-foreground">{r.reason}</p>
                  </div>
                )}
              </div>

              {r.status === 'PENDING' && (
                <div className="flex justify-end gap-2">
                  <Button size="sm" onClick={() => handleApprove(r.id)}>
                    Approve
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => setRejectItem(r)}>
                    Reject
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Record Employee Leave">
        <form onSubmit={handleAddLeave} className="space-y-3">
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
          <select
            required
            value={addForm.leaveTypeId}
            onChange={(e) => setAddForm({ ...addForm, leaveTypeId: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            {leaveTypes.map((lt) => (
              <option key={lt.id} value={lt.id}>
                {lt.name} ({lt.isPaid ? 'Paid' : 'Unpaid'})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              type="date"
              value={addForm.startDate}
              onChange={(e) => setAddForm({ ...addForm, startDate: e.target.value })}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
            <input
              required
              type="date"
              value={addForm.endDate}
              onChange={(e) => setAddForm({ ...addForm, endDate: e.target.value })}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <textarea
            required
            rows={2}
            placeholder="Reason"
            value={addForm.reason}
            onChange={(e) => setAddForm({ ...addForm, reason: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <Button type="submit" className="w-full">
            Save Leave Record
          </Button>
        </form>
      </Modal>

      <Modal open={!!rejectItem} onClose={() => setRejectItem(null)} title="Reject Leave Request">
        <form onSubmit={handleReject} className="space-y-3">
          <textarea
            required
            rows={3}
            placeholder="Enter rejection reason..."
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <Button type="submit" variant="danger" className="w-full">
            Confirm Rejection
          </Button>
        </form>
      </Modal>
    </div>
  );
};
