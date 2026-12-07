import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

interface GlassDatePickerProps {
  open: boolean;
  value: string; // YYYY-MM-DD
  onChange: (dateStr: string) => void;
  onClose: () => void;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const GlassDatePicker: React.FC<GlassDatePickerProps> = ({
  open,
  value,
  onChange,
  onClose,
}) => {
  const [viewYear, setViewYear] = useState<number>(() => Number(value.slice(0, 4)));
  const [yearInput, setYearInput] = useState<string>(() => value.slice(0, 4));
  const [editingYear, setEditingYear] = useState(false);
  const [viewMonth, setViewMonth] = useState<number>(() => Number(value.slice(5, 7)) - 1); // 0-indexed

  useEffect(() => {
    if (open && value) {
      const y = value.slice(0, 4);
      setViewYear(Number(y));
      setYearInput(y);
      setEditingYear(false);
      setViewMonth(Number(value.slice(5, 7)) - 1);
    }
  }, [open, value]);

  if (!open) return null;

  const todayStr = new Date().toISOString().slice(0, 10);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const cells: { day: number; dateStr: string; inMonth: boolean }[] = [];

  for (let i = firstDayOfMonth - 1; i >= 0; i--) {
    const d = daysInPrevMonth - i;
    const prevM = viewMonth === 0 ? 11 : viewMonth - 1;
    const prevY = viewMonth === 0 ? viewYear - 1 : viewYear;
    const dateStr = `${prevY}-${String(prevM + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, dateStr, inMonth: false });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, dateStr, inMonth: true });
  }

  const remaining = 42 - cells.length;
  for (let d = 1; d <= remaining; d++) {
    const nextM = viewMonth === 11 ? 0 : viewMonth + 1;
    const nextY = viewMonth === 11 ? viewYear + 1 : viewYear;
    const dateStr = `${nextY}-${String(nextM + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, dateStr, inMonth: false });
  }

  const prevMonth = () => {
    if (viewMonth === 0) {
      const nextY = viewYear - 1;
      setViewMonth(11);
      setViewYear(nextY);
      setYearInput(String(nextY));
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      const nextY = viewYear + 1;
      setViewMonth(0);
      setViewYear(nextY);
      setYearInput(String(nextY));
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const commitYear = () => {
    const parsed = Number(yearInput);
    if (Number.isInteger(parsed) && parsed >= 1900 && parsed <= 2100) {
      setViewYear(parsed);
      setYearInput(String(parsed));
    } else {
      setYearInput(String(viewYear));
    }
    setEditingYear(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[3px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[330px] rounded-3xl border border-white/90 bg-white/95 p-4 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-slate-900/95"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: Month Dropdown + Editable Year + Prev/Next */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {/* Month Dropdown */}
            <div className="relative">
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                aria-label="Select month"
                className="appearance-none rounded-xl bg-slate-100/90 dark:bg-slate-800/90 py-1.5 pl-2.5 pr-6 text-sm font-bold text-foreground cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#3832B8]/40"
              >
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>

            {/* Click-to-edit Year */}
            {editingYear ? (
              <input
                type="number"
                inputMode="numeric"
                min={1900}
                max={2100}
                autoFocus
                value={yearInput}
                onChange={(e) => {
                  const val = e.target.value.slice(0, 4);
                  setYearInput(val);
                  const num = Number(val);
                  if (val.length === 4 && num >= 1900 && num <= 2100) {
                    setViewYear(num);
                  }
                }}
                onBlur={commitYear}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitYear();
                  if (e.key === 'Escape') {
                    setYearInput(String(viewYear));
                    setEditingYear(false);
                  }
                }}
                aria-label="Edit year"
                className="w-16 rounded-xl border border-[#3832B8]/50 bg-white dark:bg-slate-800 px-2 py-1 text-center text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/40"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setYearInput(String(viewYear));
                  setEditingYear(true);
                }}
                title="Click to edit year"
                className="rounded-xl bg-slate-100/90 dark:bg-slate-800/90 px-2.5 py-1.5 text-sm font-bold text-foreground hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors"
              >
                {viewYear}
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100/90 dark:bg-slate-800/90 text-foreground hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100/90 dark:bg-slate-800/90 text-foreground hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Weekdays */}
        <div className="mb-1.5 grid grid-cols-7 text-center">
          {WEEKDAYS.map((w) => (
            <span
              key={w}
              className="py-1 text-[11px] font-semibold text-muted-foreground"
            >
              {w}
            </span>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {cells.map((cell) => {
            const isSelected = cell.dateStr === value;
            const isToday = cell.dateStr === todayStr;

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => {
                  onChange(cell.dateStr);
                  onClose();
                }}
                className={`flex h-9 w-9 mx-auto items-center justify-center rounded-full text-xs font-medium transition-all ${
                  isSelected
                    ? 'bg-[#3832B8] text-white font-bold shadow-md'
                    : isToday
                      ? 'ring-1 ring-[#3832B8]/60 text-[#3832B8] dark:text-indigo-300 font-semibold hover:bg-[#3832B8]/10'
                      : cell.inMonth
                        ? 'text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                        : 'text-slate-400/55 dark:text-slate-600/60 opacity-60 blur-[0.5px] hover:opacity-90 hover:blur-0 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {cell.day}
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="mt-3 flex items-center justify-between border-t border-black/5 dark:border-white/10 pt-3">
          <button
            type="button"
            onClick={() => {
              onChange(todayStr);
              onClose();
            }}
            className="rounded-full bg-[#3832B8]/10 px-3.5 py-1.5 text-xs font-semibold text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200 hover:bg-[#3832B8]/20"
          >
            Today
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

interface GlassMonthPickerProps {
  open: boolean;
  month: number; // 1-12
  year: number;
  onChange: (month: number, year: number) => void;
  onClose: () => void;
}

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr',
  'May', 'Jun', 'Jul', 'Aug',
  'Sep', 'Oct', 'Nov', 'Dec',
];

export const GlassMonthPicker: React.FC<GlassMonthPickerProps> = ({
  open,
  month,
  year,
  onChange,
  onClose,
}) => {
  const [viewYear, setViewYear] = useState(year);
  const [editingYear, setEditingYear] = useState(false);
  const [yearInput, setYearInput] = useState(String(year));

  useEffect(() => {
    if (open) {
      setViewYear(year);
      setYearInput(String(year));
      setEditingYear(false);
    }
  }, [open, year]);

  if (!open) return null;

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[320px] rounded-[28px] border border-white/60 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setViewYear((y) => y - 1)}
            aria-label="Previous year"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100/90 dark:bg-slate-800/90 text-foreground hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          {editingYear ? (
            <input
              type="number"
              autoFocus
              value={yearInput}
              onChange={(e) => setYearInput(e.target.value)}
              onBlur={() => {
                const parsed = Number(yearInput);
                if (parsed >= 1900 && parsed <= 2100) setViewYear(parsed);
                setEditingYear(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const parsed = Number(yearInput);
                  if (parsed >= 1900 && parsed <= 2100) setViewYear(parsed);
                  setEditingYear(false);
                } else if (e.key === 'Escape') {
                  setEditingYear(false);
                }
              }}
              className="w-20 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 px-2 py-1 text-center text-base font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setYearInput(String(viewYear));
                setEditingYear(true);
              }}
              title="Click to type year"
              className="rounded-xl px-2.5 py-1 text-base font-bold text-foreground hover:bg-slate-100/80 dark:hover:bg-slate-800 transition"
            >
              {viewYear}
            </button>
          )}
          <button
            type="button"
            onClick={() => setViewYear((y) => y + 1)}
            aria-label="Next year"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100/90 dark:bg-slate-800/90 text-foreground hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {SHORT_MONTHS.map((label, idx) => {
            const mNum = idx + 1;
            const isSelected = mNum === month && viewYear === year;
            const isCurrent = mNum === currentMonth && viewYear === currentYear;

            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  onChange(mNum, viewYear);
                  onClose();
                }}
                className={`rounded-2xl py-2.5 text-xs font-semibold transition-all ${
                  isSelected
                    ? 'bg-[#3832B8] text-white shadow-md'
                    : isCurrent
                      ? 'ring-1 ring-[#3832B8]/60 text-[#3832B8] dark:text-indigo-300 hover:bg-[#3832B8]/10'
                      : 'bg-slate-100/70 dark:bg-slate-800/70 text-foreground hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-black/5 dark:border-white/10 pt-3">
          <button
            type="button"
            onClick={() => {
              onChange(currentMonth, currentYear);
              onClose();
            }}
            className="rounded-full bg-[#3832B8]/10 px-3.5 py-1.5 text-xs font-semibold text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200 hover:bg-[#3832B8]/20"
          >
            This Month
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
