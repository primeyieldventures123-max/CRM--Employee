import React, { useEffect, useState } from 'react';
import { Download, Play, CreditCard } from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Badge, Button, Card, Modal } from '../../components/ui/Primitives';

export const AdminPayrollPage: React.FC = () => {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [payrolls, setPayrolls] = useState<any[]>([]);
  const [payModal, setPayModal] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('BANK_TRANSFER');

  const load = async () => {
    const res = await api.get('/payroll', { params: { month, year } });
    setPayrolls(res.data);
  };

  useEffect(() => {
    load();
  }, [month, year]);

  const handleProcess = async () => {
    await api.post('/payroll/process', { month, year });
    load();
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal) return;
    await api.post('/payroll/pay', {
      payrollId: payModal.id,
      amount: Number(payAmount),
      paymentMode: payMode,
    });
    setPayModal(null);
    load();
  };

  const downloadSlip = async (payrollId: string) => {
    const res = await api.get(`/payroll/${payrollId}/slip/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `salary-slip-${payrollId}.pdf`;
    a.click();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                Month {m}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-24 rounded-lg border border-border bg-card px-3 py-2 text-sm"
          />
        </div>
        <Button onClick={handleProcess}>
          <Play className="h-4 w-4" /> Process Monthly Payroll
        </Button>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">Employee</th>
              <th className="p-3">Base</th>
              <th className="p-3">Net Salary</th>
              <th className="p-3">Advances</th>
              <th className="p-3">Paid</th>
              <th className="p-3">Remaining</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {payrolls.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-6 text-center text-muted-foreground">
                  No payroll processed for this period. Click "Process Monthly Payroll".
                </td>
              </tr>
            ) : (
              payrolls.map((p) => (
                <tr key={p.id}>
                  <td className="p-3">
                    <p className="font-medium">{p.employee?.fullName}</p>
                    <p className="text-xs text-muted-foreground">{p.employee?.employeeCode}</p>
                  </td>
                  <td className="p-3">{formatINR(p.baseSalary)}</td>
                  <td className="p-3 font-medium">{formatINR(p.netSalary)}</td>
                  <td className="p-3 text-orange-600">{formatINR(p.totalAdvances)}</td>
                  <td className="p-3 text-emerald-600">{formatINR(p.totalPaid)}</td>
                  <td className="p-3 font-bold">{formatINR(p.remainingAmount)}</td>
                  <td className="p-3">
                    <Badge variant={p.status === 'PAID' ? 'success' : 'warning'}>
                      {p.status}
                    </Badge>
                  </td>
                  <td className="p-3 text-right space-x-2">
                    {Number(p.remainingAmount) > 0 && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setPayModal(p);
                          setPayAmount(String(p.remainingAmount));
                        }}
                      >
                        <CreditCard className="h-3.5 w-3.5" /> Pay
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => downloadSlip(p.id)}>
                      <Download className="h-3.5 w-3.5" /> Slip
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

      <Modal open={!!payModal} onClose={() => setPayModal(null)} title="Record Salary Payment">
        <form onSubmit={handlePay} className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Employee: <strong className="text-foreground">{payModal?.employee?.fullName}</strong>
          </p>
          <input
            type="number"
            required
            step="0.01"
            max={payModal?.remainingAmount}
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <select
            value={payMode}
            onChange={(e) => setPayMode(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="UPI">UPI</option>
            <option value="CASH">Cash</option>
          </select>
          <Button type="submit" className="w-full">
            Confirm Payment & Generate Receipt
          </Button>
        </form>
      </Modal>
    </div>
  );
};
