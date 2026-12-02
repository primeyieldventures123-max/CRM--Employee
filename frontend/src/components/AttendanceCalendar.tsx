import React from 'react';

export interface CalendarDay {
  date: string;
  status: string;
  workingHours?: number;
  isLate?: boolean;
}

const STATUS_COLORS: Record<string, string> = {
  PRESENT: 'bg-emerald-500 text-white',
  ABSENT: 'bg-rose-500 text-white',
  LEAVE_PENDING: 'bg-amber-400 text-slate-950',
  LEAVE_APPROVED: 'bg-blue-500 text-white',
  HALF_DAY: 'bg-orange-500 text-white',
  WEEKLY_OFF: 'bg-slate-300 text-slate-800 dark:bg-slate-700 dark:text-slate-200',
  HOLIDAY: 'bg-slate-400 text-white dark:bg-slate-600',
  NOT_CLOCKED_IN: 'border border-dashed border-slate-400 text-foreground',
  UPCOMING: 'bg-muted/50 text-muted-foreground',
};

export const AttendanceCalendar: React.FC<{ days: CalendarDay[] }> = ({ days }) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="text-center text-xs font-semibold text-muted-foreground">
            {d}
          </div>
        ))}
        {days.map((day) => {
          const dayNum = Number(day.date.slice(-2));
          const colorClass = STATUS_COLORS[day.status] || STATUS_COLORS.UPCOMING;
          return (
            <div
              key={day.date}
              title={`${day.date}: ${day.status}`}
              className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg p-1 text-xs font-medium ${colorClass}`}
            >
              <span>{dayNum}</span>
              {day.workingHours ? (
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
          <span className="h-3 w-3 rounded bg-rose-500" /> Absent
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-amber-400" /> Pending Leave
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-blue-500" /> Approved Leave
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-orange-500" /> Half Day
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-slate-400" /> Weekly Off / Holiday
        </span>
      </div>
    </div>
  );
};
