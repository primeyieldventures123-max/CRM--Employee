import React, { useEffect, useState } from 'react';
import { Download, Play, CreditCard } from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Badge, Button, Card, Modal } from '../../components/ui/Primitives';

export const AdminPayrollPage: React.FC = () => {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [payrolls, setPayrolls] = useState<any[]>([]);
  const [selectedPayroll, setSelectedPayroll] = useState<any>(null);
  const [payModal, setPayModal] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('BANK_TRANSFER');

  const load = async () => {
    const res = await api.get('/payroll', { params: { month, year } });
    setPayrolls(res.data);
    if (res.data.length > 0 && !selectedPayroll) {
      setSelectedPayroll(res.data[0]);
    }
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

      {/* Desktop-Only Payslip Preview */}
      {selectedPayroll && (
        <div className="hidden lg:grid lg:grid-cols-12 lg:gap-5">
          <Card className="col-span-8 p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3B28CC] text-base font-bold text-white">
                  S
                </div>
                <div>
                  <h3 className="text-base font-bold">Sangamam Supermarket</h3>
                  <p className="text-xs text-muted-foreground">
                    123 Market Street, Chennai, Tamil Nadu
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold uppercase text-[#3B28CC]">Salary Slip</p>
                <p className="text-lg font-bold">
                  {new Date(selectedPayroll.year, selectedPayroll.month - 1).toLocaleString('en-IN', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 rounded-xl bg-muted/60 p-4 text-xs">
              <div>
                <p className="text-muted-foreground">Employee name</p>
                <p className="font-semibold text-sm">{selectedPayroll.employee?.fullName}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Employee ID</p>
                <p className="font-semibold text-sm">{selectedPayroll.employee?.employeeCode}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Department</p>
                <p className="font-semibold text-sm">{selectedPayroll.employee?.department?.name}</p>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-1 border-b border-border">
                <span>Base monthly salary</span>
                <span className="font-medium">{formatINR(selectedPayroll.baseSalary)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border">
                <span>Total earnings</span>
                <span className="font-medium">{formatINR(selectedPayroll.totalEarnings)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border">
                <span>Total deductions</span>
                <span className="font-medium text-rose-600">- {formatINR(selectedPayroll.totalDeductions)}</span>
              </div>
              <div className="flex justify-between rounded-lg bg-muted/60 px-3 py-2 font-bold">
                <span>Net salary</span>
                <span>{formatINR(selectedPayroll.netSalary)}</span>
              </div>
              <div className="flex justify-between py-1 text-xs text-muted-foreground">
                <span>Less: advance payments</span>
                <span>- {formatINR(selectedPayroll.totalAdvances)}</span>
              </div>
              <div className="flex justify-between py-1 text-xs text-muted-foreground">
                <span>Less: salary already paid</span>
                <span>- {formatINR(selectedPayroll.totalPaid)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-[#3B28CC] to-[#263B70] p-4 text-white">
              <div>
                <p className="text-sm font-bold">Remaining payable balance</p>
                <p className="text-xs text-white/80">Net salary - advances - salary already paid</p>
              </div>
              <p className="text-2xl font-bold">{formatINR(selectedPayroll.remainingAmount)}</p>
            </div>
          </Card>

          <div className="col-span-4 space-y-4">
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-bold">{selectedPayroll.employee?.fullName}</p>
                  <p className="text-xs text-muted-foreground">
                    {selectedPayroll.employee?.designation} • {selectedPayroll.employee?.employeeCode}
                  </p>
                </div>
                <Badge variant={selectedPayroll.status === 'PAID' ? 'success' : 'warning'}>
                  {selectedPayroll.status}
                </Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 border-t border-border pt-3 text-xs">
                <div>
                  <p className="text-muted-foreground">Net</p>
                  <p className="font-bold">{formatINR(selectedPayroll.netSalary)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Advance</p>
                  <p className="font-bold text-orange-600">{formatINR(selectedPayroll.totalAdvances)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Pending</p>
                  <p className="font-bold">{formatINR(selectedPayroll.remainingAmount)}</p>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <Button size="sm" variant="outline" className="flex-1" onClick={() => downloadSlip(selectedPayroll.id)}>
                  <Download className="h-3.5 w-3.5" /> PDF
                </Button>
                {Number(selectedPayroll.remainingAmount) > 0 && (
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      setPayModal(selectedPayroll);
                      setPayAmount(String(selectedPayroll.remainingAmount));
                    }}
                  >
                    Mark as paid
                  </Button>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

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
                <tr
                  key={p.id}
                  onClick={() => setSelectedPayroll(p)}
                  className="cursor-pointer hover:bg-muted/40"
                >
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
