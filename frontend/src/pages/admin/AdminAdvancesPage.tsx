import React, { useEffect, useState } from 'react';
import { Plus, Download } from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Button, Card, Modal, Badge } from '../../components/ui/Primitives';

export const AdminAdvancesPage: React.FC = () => {
  const [advances, setAdvances] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    amount: '',
    paymentMode: 'UPI',
    description: '',
  });

  const load = async () => {
    const [advRes, empRes] = await Promise.all([
      api.get('/payroll/advances'),
      api.get('/employees'),
    ]);
    setAdvances(advRes.data);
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
    await api.post('/payroll/advances', {
      ...form,
      amount: Number(form.amount),
    });
    setModalOpen(false);
    setForm((f) => ({ ...f, amount: '', description: '' }));
    load();
  };

  const downloadReceipt = async (receiptId: string) => {
    const res = await api.get(`/payroll/receipts/${receiptId}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `advance-receipt-${receiptId}.pdf`;
    a.click();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Issue Advance Payment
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
            {advances.map((a) => (
              <tr key={a.id}>
                <td className="p-3">{new Date(a.paymentDate).toLocaleDateString('en-IN')}</td>
                <td className="p-3">
                  <p className="font-medium">{a.employee?.fullName}</p>
                  <p className="text-xs text-muted-foreground">{a.employee?.employeeCode}</p>
                </td>
                <td className="p-3 font-mono text-xs">{a.transactionId}</td>
                <td className="p-3">
                  <Badge variant="info">{a.paymentMode}</Badge>
                </td>
                <td className="p-3 font-bold">{formatINR(a.amount)}</td>
                <td className="p-3 text-right">
                  {a.receipt && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => downloadReceipt(a.receipt.id)}
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Issue Advance Payment">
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
            <option value="UPI">UPI</option>
            <option value="CASH">Cash</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
          </select>
          <input
            placeholder="Description / Reason"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <Button type="submit" className="w-full">
            Issue Advance & Generate Receipt
          </Button>
        </form>
      </Modal>
    </div>
  );
};
