import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Badge, Button, Card } from '../../components/ui/Primitives';

export const AdminPaymentHistoryPage: React.FC = () => {
  const [receipts, setReceipts] = useState<any[]>([]);

  useEffect(() => {
    api.get('/payroll/receipts').then((res) => setReceipts(res.data));
  }, []);

  const downloadReceipt = async (id: string) => {
    const res = await api.get(`/payroll/receipts/${id}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt-${id}.pdf`;
    a.click();
  };

  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
          <tr>
            <th className="p-3">Receipt No</th>
            <th className="p-3">Employee</th>
            <th className="p-3">Date</th>
            <th className="p-3">Transaction ID</th>
            <th className="p-3">Mode</th>
            <th className="p-3">Amount</th>
            <th className="p-3 text-right">PDF</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {receipts.length === 0 ? (
            <tr>
              <td colSpan={7} className="p-6 text-center text-muted-foreground">
                No payment receipts found.
              </td>
            </tr>
          ) : (
            receipts.map((r) => (
              <tr key={r.id}>
                <td className="p-3 font-mono text-xs">{r.receiptNumber}</td>
                <td className="p-3">
                  <p className="font-medium">{r.employee?.fullName}</p>
                  <p className="text-xs text-muted-foreground">{r.employee?.employeeCode}</p>
                </td>
                <td className="p-3">{new Date(r.paymentDate).toLocaleDateString('en-IN')}</td>
                <td className="p-3 font-mono text-xs">{r.transactionId}</td>
                <td className="p-3">
                  <Badge variant="info">{r.paymentMode}</Badge>
                </td>
                <td className="p-3 font-bold">{formatINR(r.amount)}</td>
                <td className="p-3 text-right">
                  <Button size="sm" variant="outline" onClick={() => downloadReceipt(r.id)}>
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
