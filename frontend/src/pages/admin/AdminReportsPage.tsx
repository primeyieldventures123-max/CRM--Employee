import React, { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Card } from '../../components/ui/Primitives';

export const AdminReportsPage: React.FC = () => {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const exportPayroll = async () => {
    const res = await api.get('/reports/payroll/excel', {
      params: { month, year },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `payroll-${year}-${month}.xlsx`;
    a.click();
  };

  return (
    <div className="space-y-4">
      <Card className="p-6 space-y-4">
        <h2 className="text-lg font-bold">Export Payroll Report (Excel)</h2>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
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
            className="w-24 rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <Button onClick={exportPayroll}>
            <FileSpreadsheet className="h-4 w-4" /> Download Excel
          </Button>
        </div>
      </Card>
    </div>
  );
};
