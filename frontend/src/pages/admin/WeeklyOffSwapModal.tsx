import React, { useEffect, useState } from 'react';
import { X, RefreshCw, Check, Ban, XCircle } from 'lucide-react';
import { api } from '../../lib/api';

interface EmployeeOption {
  id: string;
  fullName: string;
  employeeCode: string;
  weeklyOffDays?: number[];
}

interface SwapRecord {
  id: string;
  employeeId: string;
  originalOffDate: string;
  replacementOffDate: string;
  exchangeEmployeeId?: string | null;
  exchangeWorkingDate?: string | null;
  weekStartDate: string;
  reason?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  employee: EmployeeOption;
  exchangeEmployee?: EmployeeOption | null;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function formatWeeklyOffDays(days?: number[]): string {
  if (!days || days.length === 0) return 'Sunday';
  return days.map((d) => DAY_NAMES[d] ?? 'Sunday').join(', ');
}

interface WeeklyOffSwapModalProps {
  open: boolean;
  onClose: () => void;
  employees: EmployeeOption[];
  onSwapChanged?: () => void;
}

export const WeeklyOffSwapModal: React.FC<WeeklyOffSwapModalProps> = ({
  open,
  onClose,
  employees,
  onSwapChanged,
}) => {
  const [swaps, setSwaps] = useState<SwapRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [employeeId, setEmployeeId] = useState('');
  const [originalOffDate, setOriginalOffDate] = useState('');
  const [replacementOffDate, setReplacementOffDate] = useState('');
  const [exchangeEmployeeId, setExchangeEmployeeId] = useState('');
  const [exchangeWorkingDate, setExchangeWorkingDate] = useState('');
  const [reason, setReason] = useState('');

  const fetchSwaps = async () => {
    setLoading(true);
    try {
      const res = await api.get('/attendance/weekly-off-swaps');
      setSwaps(res.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchSwaps();
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || !originalOffDate || !replacementOffDate) {
      setError('Please select employee, original off date, and replacement off date.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await api.post('/attendance/weekly-off-swaps', {
        employeeId,
        originalOffDate,
        replacementOffDate,
        exchangeEmployeeId: exchangeEmployeeId || undefined,
        exchangeWorkingDate: exchangeWorkingDate || undefined,
        reason: reason || undefined,
      });
      setEmployeeId('');
      setOriginalOffDate('');
      setReplacementOffDate('');
      setExchangeEmployeeId('');
      setExchangeWorkingDate('');
      setReason('');
      await fetchSwaps();
      onSwapChanged?.();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create weekly off swap');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAction = async (id: string, action: 'approve' | 'reject' | 'cancel') => {
    try {
      await api.patch(`/attendance/weekly-off-swaps/${id}/${action}`);
      await fetchSwaps();
      onSwapChanged?.();
    } catch (err: any) {
      setError(err.response?.data?.message || `Failed to ${action} swap`);
    }
  };

  const selectedEmp = employees.find((e) => e.id === employeeId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5 text-purple-600" />
            <h2 className="text-lg font-bold text-foreground">Weekly Off Swap & History</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleCreate} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Employee *
            </label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              required
            >
              <option value="">Select employee</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({formatWeeklyOffDays(emp.weeklyOffDays)})
                </option>
              ))}
            </select>
            {selectedEmp && (
              <p className="mt-1 text-xs text-purple-600">
                Default Weekly Off: {formatWeeklyOffDays(selectedEmp.weeklyOffDays)}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Original Weekly Off Date *
            </label>
            <input
              type="date"
              value={originalOffDate}
              onChange={(e) => setOriginalOffDate(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Replacement Weekly Off Date *
            </label>
            <input
              type="date"
              value={replacementOffDate}
              onChange={(e) => setReplacementOffDate(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Exchange Employee (Optional)
            </label>
            <select
              value={exchangeEmployeeId}
              onChange={(e) => setExchangeEmployeeId(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">None</option>
              {employees
                .filter((emp) => emp.id !== employeeId)
                .map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({formatWeeklyOffDays(emp.weeklyOffDays)})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Exchange Working Date (Optional)
            </label>
            <input
              type="date"
              value={exchangeWorkingDate}
              onChange={(e) => setExchangeWorkingDate(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Reason / Note (Optional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Shift cover for Monday"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Create Weekly Off Swap'}
            </button>
          </div>
        </form>

        <div className="mt-6 border-t border-border pt-4">
          <h3 className="mb-3 text-sm font-semibold text-foreground">Swap History</h3>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading swaps...</p>
          ) : swaps.length === 0 ? (
            <p className="text-sm text-muted-foreground">No weekly off swaps recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3">Employee</th>
                    <th className="py-2 pr-3">Original Off</th>
                    <th className="py-2 pr-3">New Off</th>
                    <th className="py-2 pr-3">Exchange With</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {swaps.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-3 font-medium text-foreground">
                        {s.employee.fullName}
                      </td>
                      <td className="py-2.5 pr-3">
                        {new Date(s.originalOffDate).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 pr-3">
                        {new Date(s.replacementOffDate).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 pr-3">
                        {s.exchangeEmployee ? s.exchangeEmployee.fullName : '—'}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            s.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-700'
                              : s.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-700'
                              : s.status === 'REJECTED'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right space-x-1">
                        {s.status === 'PENDING' && (
                          <>
                            <button
                              onClick={() => handleAction(s.id, 'approve')}
                              title="Approve"
                              className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-white hover:bg-emerald-700"
                            >
                              <Check className="h-3 w-3" /> Approve
                            </button>
                            <button
                              onClick={() => handleAction(s.id, 'reject')}
                              title="Reject"
                              className="inline-flex items-center gap-1 rounded bg-red-600 px-2 py-1 text-white hover:bg-red-700"
                            >
                              <XCircle className="h-3 w-3" /> Reject
                            </button>
                          </>
                        )}
                        {(s.status === 'PENDING' || s.status === 'APPROVED') && (
                          <button
                            onClick={() => handleAction(s.id, 'cancel')}
                            title="Cancel / Reverse"
                            className="inline-flex items-center gap-1 rounded bg-slate-600 px-2 py-1 text-white hover:bg-slate-700"
                          >
                            <Ban className="h-3 w-3" /> {s.status === 'APPROVED' ? 'Reverse' : 'Cancel'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
