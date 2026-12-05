import React from 'react';

export interface CalendarDay {
  date: string;
  status: string;
  hasPendingLeave?: boolean;
  clockIn?: string | null;
  clockOut?: string | null;
  remarks?: string | null;
  workingHours?: number;
  isLate?: boolean;
  lateMinutes?: number;
}

const STATUS_COLORS: Record<string, string> = {
  PRESENT: 'bg-emerald-500 text-white',
  LATE: 'bg-purple-600 text-white',
  ABSENT: 'bg-rose-500 text-white',
  PERMISSION: 'bg-amber-400 text-slate-950',
  LEAVE: 'bg-blue-500 text-white',
  HALF_DAY: 'bg-orange-500 text-white',
  WEEKLY_OFF: 'bg-slate-300 text-slate-800 dark:bg-slate-700 dark:text-slate-200',
  HOLIDAY: 'bg-slate-400 text-white dark:bg-slate-600',
  UNMARKED: 'border border-dashed border-slate-400 text-foreground',
};

export const AttendanceCalendar: React.FC<{ days: CalendarDay[] }> = ({ days }) => {
  const presentCount = days.filter((d) => d.status === 'PRESENT' && !d.isLate).length;
  const lateCount = days.filter((d) => d.isLate).length;
  const absentCount = days.filter((d) => d.status === 'ABSENT').length;
  const halfDayCount = days.filter((d) => d.status === 'HALF_DAY').length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
        <div className="rounded-lg bg-emerald-50 p-2 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          Present: <strong>{presentCount}</strong>
        </div>
        <div className="rounded-lg bg-purple-50 p-2 text-purple-800 dark:bg-purple-950/40 dark:text-purple-300">
          Late Comer: <strong>{lateCount}</strong>
        </div>
        <div className="rounded-lg bg-rose-50 p-2 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
          Absent: <strong>{absentCount}</strong>
        </div>
        <div className="rounded-lg bg-orange-50 p-2 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300">
          Half Day: <strong>{halfDayCount}</strong>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="text-center text-xs font-semibold text-muted-foreground">
            {d}
          </div>
        ))}
        {days.map((day) => {
          const dayNum = Number(day.date.slice(-2));
          const effectiveKey = day.isLate ? 'LATE' : day.status;
          const colorClass = STATUS_COLORS[effectiveKey] || STATUS_COLORS.UNMARKED;
          return (
            <div
              key={day.date}
              title={`${day.date}: ${day.isLate ? `LATE (${day.lateMinutes || 0}m)` : day.status}`}
              className={`flex min-h-[46px] flex-col items-center justify-center rounded-lg p-1 text-xs font-medium ${colorClass}`}
            >
              <span>{dayNum}</span>
              {day.isLate ? (
                <span className="text-[10px] opacity-95">+{day.lateMinutes || 0}m</span>
              ) : day.workingHours ? (
                <span className="text-[10px] opacity-90">{day.workingHours}h</span>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-emerald-500" /> Present
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-purple-600" /> Late Comer
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-rose-500" /> Absent
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-orange-500" /> Half Day
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-blue-500" /> Approved Leave
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-amber-400" /> Permission
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-slate-400" /> Weekly Off / Holiday
        </span>
      </div>
    </div>
  );
};
