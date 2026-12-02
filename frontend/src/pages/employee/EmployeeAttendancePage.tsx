import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Card } from '../../components/ui/Primitives';
import { AttendanceCalendar, CalendarDay } from '../../components/AttendanceCalendar';

export const EmployeeAttendancePage: React.FC = () => {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [calendar, setCalendar] = useState<CalendarDay[]>([]);

  useEffect(() => {
    api
      .get('/attendance/me/calendar', { params: { month, year } })
      .then((res) => setCalendar(res.data));
  }, [month, year]);

  return (
    <div className="space-y-4">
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

      <Card className="p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold">Monthly Attendance Calendar</h2>
        <AttendanceCalendar days={calendar} />
      </Card>
    </div>
  );
};
