import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Badge, Button, Card, Modal } from '../../components/ui/Primitives';

export const AdminLeavesPage: React.FC = () => {
  const [requests, setRequests] = useState<any[]>([]);
  const [rejectItem, setRejectItem] = useState<any>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const load = async () => {
    const res = await api.get('/leaves');
    setRequests(res.data);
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

  return (
    <div className="space-y-4">
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">Employee</th>
              <th className="p-3">Leave Type</th>
              <th className="p-3">Dates</th>
              <th className="p-3">Days</th>
              <th className="p-3">Reason</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {requests.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-muted-foreground">
                  No leave requests found.
                </td>
              </tr>
            ) : (
              requests.map((r) => (
                <tr key={r.id}>
                  <td className="p-3">
                    <p className="font-medium">{r.employee?.fullName}</p>
                    <p className="text-xs text-muted-foreground">{r.employee?.employeeCode}</p>
                  </td>
                  <td className="p-3">{r.leaveType?.name}</td>
                  <td className="p-3 text-xs">
                    {new Date(r.startDate).toLocaleDateString('en-IN')} –{' '}
                    {new Date(r.endDate).toLocaleDateString('en-IN')}
                  </td>
                  <td className="p-3">{r.totalDays}</td>
                  <td className="p-3 max-w-xs truncate">{r.reason}</td>
                  <td className="p-3">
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
                  </td>
                  <td className="p-3 text-right space-x-2">
                    {r.status === 'PENDING' && (
                      <>
                        <Button size="sm" onClick={() => handleApprove(r.id)}>
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setRejectItem(r)}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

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
