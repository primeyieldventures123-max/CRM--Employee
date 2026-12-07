import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { StaffAvatar } from '../../components/ui/Primitives';
import { GlassMonthPicker } from '../../components/ui/GlassDatePicker';
import { MONTH_NAMES } from './payroll/types';

type FilterMode = 'monthly' | 'yearly' | 'all';

const frostedCls =
  'bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md shadow-[0_2px_10px_rgba(15,23,42,0.05)]';

const formatCompactINR = (val: number | string) => {
  const num = Number(val || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
};

export const AdminPaymentHistoryPage: React.FC = () => {
  const now = new Date();
  const [receipts, setReceipts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<FilterMode>('monthly');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [editingYear, setEditingYear] = useState(false);
  const [yearInput, setYearInput] = useState(String(now.getFullYear()));
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .get('/payroll/receipts')
      .then((res) => setReceipts(res.data || []))
      .finally(() => setLoading(false));
  }, []);

  const filteredReceipts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return receipts.filter((r) => {
      const d = new Date(r.paymentDate);
      if (mode === 'monthly') {
        if (d.getMonth() + 1 !== month || d.getFullYear() !== year) return false;
      } else if (mode === 'yearly') {
        if (d.getFullYear() !== year) return false;
      }
      if (
        q &&
        !(r.employee?.fullName || '').toLowerCase().includes(q) &&
        !(r.employee?.employeeCode || '').toLowerCase().includes(q) &&
        !(r.receiptNumber || '').toLowerCase().includes(q) &&
        !(r.transactionId || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [receipts, mode, month, year, searchQuery]);

  const totalAmount = useMemo(
    () => filteredReceipts.reduce((s, r) => s + Number(r.amount || 0), 0),
    [filteredReceipts],
  );

  const prevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const downloadReceipt = async (id: string) => {
    const res = await api.get(`/payroll/receipts/${id}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt-${id}.pdf`;
    a.click();
  };

  return (
    <div className="space-y-3.5 pb-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
          Payment History
        </h2>
        <p className="text-xs text-muted-foreground">
          View and download receipts by month or year
        </p>
      </div>

      {/* Mode Pills + Period Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'monthly', label: 'Monthly' },
              { id: 'yearly', label: 'Yearly' },
              { id: 'all', label: 'All' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === tab.id
                  ? 'bg-[#3832B8] text-white shadow-sm'
                  : `${frostedCls} text-foreground hover:bg-white`
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mode === 'monthly' && (
          <div className={`flex items-center justify-between rounded-full ${frostedCls} px-1.5 py-1`}>
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMonthPickerOpen(true)}
              className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-foreground hover:bg-slate-100/80 dark:hover:bg-slate-800 transition"
            >
              {MONTH_NAMES[month - 1]} {year}
            </button>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {mode === 'yearly' && (
          <div className={`flex items-center justify-between rounded-full ${frostedCls} px-1.5 py-1`}>
            <button
              type="button"
              onClick={() => setYear((y) => y - 1)}
              aria-label="Previous year"
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            {editingYear ? (
              <input
                type="number"
                autoFocus
                value={yearInput}
                onChange={(e) => setYearInput(e.target.value)}
                onBlur={() => {
                  const parsed = Number(yearInput);
                  if (parsed >= 1900 && parsed <= 2100) setYear(parsed);
                  setEditingYear(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const parsed = Number(yearInput);
                    if (parsed >= 1900 && parsed <= 2100) setYear(parsed);
                    setEditingYear(false);
                  } else if (e.key === 'Escape') {
                    setEditingYear(false);
                  }
                }}
                className="w-16 rounded-full bg-slate-100 px-2 py-0.5 text-center text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setYearInput(String(year));
                  setEditingYear(true);
                }}
                title="Click to type year"
                className="rounded-full px-3 py-0.5 text-xs font-bold text-foreground hover:bg-slate-100/80 dark:hover:bg-slate-800 transition"
              >
                {year}
              </button>
            )}
            <button
              type="button"
              onClick={() => setYear((y) => y + 1)}
              aria-label="Next year"
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search name, receipt or transaction ID"
          className={`w-full rounded-full ${frostedCls} py-2.5 pl-10 pr-4 text-xs sm:text-sm text-foreground placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30`}
        />
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/60 dark:border-white/10 bg-[#3832B8]/[0.07] dark:bg-indigo-950/30 p-3.5">
        <div>
          <p className="text-[11px] text-muted-foreground">Receipts</p>
          <p className="mt-0.5 text-sm sm:text-base font-bold text-foreground">
            {filteredReceipts.length}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Total paid</p>
          <p className="mt-0.5 text-sm sm:text-base font-bold text-foreground">
            {formatCompactINR(totalAmount)}
          </p>
        </div>
      </div>

      {/* Receipts List */}
      {loading ? (
        <div className={`rounded-2xl ${frostedCls} p-8 text-center text-xs text-muted-foreground`}>
          Loading payment history...
        </div>
      ) : filteredReceipts.length === 0 ? (
        <div className={`rounded-2xl ${frostedCls} p-8 text-center text-xs text-muted-foreground`}>
          No payment receipts found for this period.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredReceipts.map((r) => (
            <div key={r.id} className={`rounded-2xl ${frostedCls} p-4 space-y-3`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <StaffAvatar
                    name={r.employee?.fullName}
                    photoUrl={r.employee?.profilePhotoUrl}
                    sizeClass="h-9 w-9 text-xs"
                    fallbackClass="bg-[#3832B8]/10 text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-sm text-foreground">
                      {r.employee?.fullName}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {r.employee?.employeeCode} ·{' '}
                      {new Date(r.paymentDate).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                </div>
                <p className="shrink-0 text-sm sm:text-base font-extrabold text-foreground">
                  {formatCompactINR(r.amount)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 p-2.5 text-xs">
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Receipt No</p>
                  <p className="mt-0.5 font-mono font-semibold text-foreground">
                    {r.receiptNumber}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Transaction ID</p>
                  <p className="mt-0.5 font-mono font-semibold break-all text-foreground">
                    {r.transactionId}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                  {r.paymentMode === 'BANK_TRANSFER' ? 'Bank' : r.paymentMode}
                </span>
                <button
                  type="button"
                  onClick={() => downloadReceipt(r.id)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#3832B8]/10 px-3 py-1.5 text-xs font-semibold text-[#3832B8] hover:bg-[#3832B8]/20 dark:bg-indigo-500/20 dark:text-indigo-200 transition"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <GlassMonthPicker
        open={monthPickerOpen}
        month={month}
        year={year}
        onChange={(m, y) => {
          setMonth(m);
          setYear(y);
        }}
        onClose={() => setMonthPickerOpen(false)}
      />
    </div>
  );
};
