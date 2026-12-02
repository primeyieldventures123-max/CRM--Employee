import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Button, Card, Modal } from '../../components/ui/Primitives';

export const EmployeeLeavesPage: React.FC = () => {
  const [balances, setBalances] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [types, setTypes] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    leaveTypeId: '',
    startDate: '',
    endDate: '',
    reason: '',
  });

  const load = async () => {
    const [balRes, reqRes, typeRes] = await Promise.all([
      api.get('/leaves/me/balance'),
      api.get('/leaves/me/requests'),
      api.get('/leaves/types'),
    ]);
    setBalances(balRes.data);
    setRequests(reqRes.data);
    setTypes(typeRes.data);
    if (typeRes.data[0] && !form.leaveTypeId) {
      setForm((f) => ({ ...f, leaveTypeId: typeRes.data[0].id }));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/leaves/me/apply', form);
    setModalOpen(false);
    setForm((f) => ({ ...f, startDate: '', endDate: '', reason: '' }));
    load();
  };

  const handleCancel = async (id: string) => {
    await api.patch(`/leaves/me/requests/${id}/cancel`);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Apply for Leave
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {balances.map((b) => (
          <Card key={b.leaveTypeId} className="p-4">
            <p className="text-xs font-medium text-muted-foreground">{b.leaveTypeName}</p>
            <p className="mt-1 text-2xl font-bold">{b.remaining} days</p>
            <p className="text-xs text-muted-foreground">
              Used: {b.used} • Pending: {b.pending} • Quota: {b.annualQuota}
            </p>
          </Card>
        ))}
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">Type</th>
              <th className="p-3">Dates</th>
              <th className="p-3">Days</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {requests.map((r) => (
              <tr key={r.id}>
                <td className="p-3 font-medium">{r.leaveType?.name}</td>
                <td className="p-3 text-xs">
                  {new Date(r.startDate).toLocaleDateString('en-IN')} –{' '}
                  {new Date(r.endDate).toLocaleDateString('en-IN')}
                </td>
                <td className="p-3">{r.totalDays}</td>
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
                <td className="p-3 text-right">
                  {r.status === 'PENDING' && (
                    <Button size="sm" variant="outline" onClick={() => handleCancel(r.id)}>
                      Cancel
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Apply for Leave">
        <form onSubmit={handleApply} className="space-y-3">
          <select
            required
            value={form.leaveTypeId}
            onChange={(e) => setForm({ ...form, leaveTypeId: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              required
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
            <input
              required
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <textarea
            required
            rows={3}
            placeholder="Reason for leave"
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <Button type="submit" className="w-full">
            Submit Leave Request
          </Button>
        </form>
      </Modal>
    </div>
  );
};
