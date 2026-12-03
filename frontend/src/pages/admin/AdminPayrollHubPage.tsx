import React, { useState } from 'react';
import { Button } from '../../components/ui/Primitives';
import { AdminPayrollPage } from './AdminPayrollPage';
import { AdminAdvancesPage } from './AdminAdvancesPage';
import { AdminDailyBataPage } from './AdminDailyBataPage';

export const AdminPayrollHubPage: React.FC = () => {
  const [tab, setTab] = useState<'payroll' | 'advances' | 'bata'>('payroll');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <Button
          size="sm"
          variant={tab === 'payroll' ? 'primary' : 'outline'}
          onClick={() => setTab('payroll')}
        >
          Salary & Payroll
        </Button>
        <Button
          size="sm"
          variant={tab === 'advances' ? 'primary' : 'outline'}
          onClick={() => setTab('advances')}
        >
          Salary Advances
        </Button>
        <Button
          size="sm"
          variant={tab === 'bata' ? 'primary' : 'outline'}
          onClick={() => setTab('bata')}
        >
          Daily Bata
        </Button>
      </div>

      {tab === 'payroll' && <AdminPayrollPage />}
      {tab === 'advances' && <AdminAdvancesPage />}
      {tab === 'bata' && <AdminDailyBataPage />}
    </div>
  );
};
