import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Card } from '../../components/ui/Primitives';

export const AdminSettingsPage: React.FC = () => {
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([
      api.get('/settings/branches'),
      api.get('/settings/departments'),
      api.get('/settings/shifts'),
    ]).then(([b, d, s]) => {
      setBranches(b.data);
      setDepartments(d.data);
      setShifts(s.data);
    });
  }, []);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="p-4">
        <h3 className="mb-3 font-semibold">Supermarket Branches</h3>
        <div className="space-y-2 text-sm">
          {branches.map((b) => (
            <div key={b.id} className="rounded-lg border border-border p-2.5">
              <p className="font-medium">{b.name}</p>
              <p className="text-xs text-muted-foreground">{b.code} • {b.address}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 font-semibold">Departments</h3>
        <div className="space-y-2 text-sm">
          {departments.map((d) => (
            <div key={d.id} className="rounded-lg border border-border p-2.5">
              <p className="font-medium">{d.name}</p>
              <p className="text-xs text-muted-foreground">{d.code}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 font-semibold">Shifts</h3>
        <div className="space-y-2 text-sm">
          {shifts.map((s) => (
            <div key={s.id} className="rounded-lg border border-border p-2.5">
              <p className="font-medium">{s.name}</p>
              <p className="text-xs text-muted-foreground">
                {s.startTime} – {s.endTime} (Grace: {s.graceMinutes}m)
              </p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
