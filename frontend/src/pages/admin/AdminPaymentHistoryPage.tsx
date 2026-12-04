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

  return receipts.length === 0 ? (
    <Card className="p-6 text-center text-sm text-muted-foreground">
      No payment receipts found.
    </Card>
  ) : (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {receipts.map((r) => (
        <Card key={r.id} className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-sm">{r.employee?.fullName}</p>
              <p className="text-xs text-muted-foreground">
                {r.employee?.employeeCode} • {new Date(r.paymentDate).toLocaleDateString('en-IN')}
              </p>
            </div>
            <p className="text-base font-bold">{formatINR(r.amount)}</p>
          </div>

          <div className="grid grid-cols-2 adaptive-grid-2 gap-2 rounded-xl bg-muted/50 p-2.5 text-xs">
            <div>
              <p className="text-[10px] uppercase text-muted-foreground">Receipt No</p>
              <p className="mt-0.5 font-mono font-semibold">{r.receiptNumber}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground">Transaction ID</p>
              <p className="mt-0.5 font-mono font-semibold break-all">{r.transactionId}</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <Badge variant="info">{r.paymentMode}</Badge>
            <Button size="sm" variant="outline" onClick={() => downloadReceipt(r.id)}>
              <Download className="h-3.5 w-3.5" /> PDF
            </Button>
          </div>
        </Card>
      ))}
    </div>
  );
};
