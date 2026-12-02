import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Badge, Button, Card } from '../../components/ui/Primitives';

export const EmployeeSalaryPage: React.FC = () => {
  const [payrolls, setPayrolls] = useState<any[]>([]);

  useEffect(() => {
    api.get('/payroll/me').then((res) => setPayrolls(res.data));
  }, []);

  const downloadSlip = async (payrollId: string) => {
    const res = await api.get(`/payroll/${payrollId}/slip/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `salary-slip-${payrollId}.pdf`;
    a.click();
  };

  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
          <tr>
            <th className="p-3">Period</th>
            <th className="p-3">Base</th>
            <th className="p-3">Net Salary</th>
            <th className="p-3">Advances</th>
            <th className="p-3">Paid</th>
            <th className="p-3">Remaining</th>
            <th className="p-3">Status</th>
            <th className="p-3 text-right">Slip</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {payrolls.length === 0 ? (
            <tr>
              <td colSpan={8} className="p-6 text-center text-muted-foreground">
                No salary slips available yet.
              </td>
            </tr>
          ) : (
            payrolls.map((p) => (
              <tr key={p.id}>
                <td className="p-3 font-medium">
                  {p.month}/{p.year}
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
                <td className="p-3 text-right">
                  <Button size="sm" variant="outline" onClick={() => downloadSlip(p.id)}>
                    <Download className="h-3.5 w-3.5" /> PDF
                  </Button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </Card>
  );
};
