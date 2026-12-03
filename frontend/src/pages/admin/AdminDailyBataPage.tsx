import React, { useEffect, useState } from 'react';
import { Plus, Download } from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Badge, Button, Card, Modal } from '../../components/ui/Primitives';

export const AdminDailyBataPage: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    date: new Date().toISOString().slice(0, 10),
    amount: '',
    paymentMode: 'CASH',
    description: '',
    remarks: '',
  });

  const load = async () => {
    const [bataRes, empRes] = await Promise.all([
      api.get('/payroll/daily-bata'),
      api.get('/employees'),
    ]);
    setItems(bataRes.data);
    setEmployees(empRes.data);
    if (empRes.data[0] && !form.employeeId) {
      setForm((f) => ({ ...f, employeeId: empRes.data[0].id }));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/payroll/daily-bata', { ...form, amount: Number(form.amount) });
    setModalOpen(false);
    setForm((f) => ({ ...f, amount: '', description: '', remarks: '' }));
    load();
  };

  const downloadReceipt = async (receiptId: string) => {
    const res = await api.get(`/payroll/receipts/${receiptId}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-bata-receipt-${receiptId}.pdf`;
    a.click();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Record Daily Bata
        </Button>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">Date</th>
              <th className="p-3">Employee</th>
              <th className="p-3">Transaction ID</th>
              <th className="p-3">Mode</th>
              <th className="p-3">Amount</th>
              <th className="p-3 text-right">Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-muted-foreground">
                  No daily bata records yet.
                </td>
              </tr>
            ) : (
              items.map((b) => (
                <tr key={b.id}>
                  <td className="p-3">{new Date(b.date).toLocaleDateString('en-IN')}</td>
                  <td className="p-3">
                    <p className="font-medium">{b.employee?.fullName}</p>
                    <p className="text-xs text-muted-foreground">{b.employee?.employeeCode}</p>
                  </td>
                  <td className="p-3 font-mono text-xs">{b.transactionId}</td>
                  <td className="p-3">
                    <Badge variant="info">{b.paymentMode}</Badge>
                  </td>
                  <td className="p-3 font-bold">{formatINR(b.amount)}</td>
                  <td className="p-3 text-right">
                    {b.receipt && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => downloadReceipt(b.receipt.id)}
                      >
                        <Download className="h-3.5 w-3.5" /> PDF
                      </Button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Daily Bata">
        <form onSubmit={handleIssue} className="space-y-3">
          <select
            required
            value={form.employeeId}
            onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.fullName} ({emp.employeeCode})
              </option>
            ))}
          </select>
          <input
            required
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <input
            required
            type="number"
            placeholder="Amount (₹)"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <select
            value={form.paymentMode}
            onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
          </select>
          <input
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <Button type="submit" className="w-full">
            Save Daily Bata & Generate Receipt
          </Button>
        </form>
      </Modal>
    </div>
  );
};
