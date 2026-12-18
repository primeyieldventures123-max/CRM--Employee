import React, { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Plus, Trash2, UserPlus } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button, Modal, StaffAvatar } from '../../components/ui/Primitives';

interface AdminUserRow {
  id: string;
  fullName: string;
  email: string;
  isActive: boolean;
  createdAt: string;
}

const formatCreatedAt = (value: string) => {
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(dt);
};

export const AdminUsersPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Add User Modal state
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
  });

  // Delete Confirm Modal state
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/settings/users');
      setUsers(res.data || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to load users', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.email.trim() || !form.password) {
      showToast('Please fill name, email, and password', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.post('/settings/users', {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      showToast('User added successfully');
      setAddOpen(false);
      setForm({ fullName: '', email: '', password: '' });
      setShowPassword(false);
      await loadUsers();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to add user', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/settings/users/${deleteTarget.id}`);
      showToast('User deleted');
      setDeleteTarget(null);
      await loadUsers();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete user', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="space-y-3 px-0.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Add Users</h1>
            <p className="mt-0.5 text-xs sm:text-sm text-muted-foreground">
              Manage admin users who can access Sangamam CRM
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setForm({ fullName: '', email: '', password: '' });
              setShowPassword(false);
              setAddOpen(true);
            }}
            className="hidden lg:inline-flex shrink-0 items-center gap-2 rounded-full bg-[#3832B8] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-4px_rgba(56,50,184,0.45)] transition hover:bg-[#2E279D] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Add User</span>
          </button>
        </div>

        {/* Mobile: Add User + User Count Row | Desktop: User Count Pill */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setForm({ fullName: '', email: '', password: '' });
              setShowPassword(false);
              setAddOpen(true);
            }}
            className="lg:hidden inline-flex shrink-0 items-center gap-2 rounded-full bg-[#3832B8] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-[0_8px_20px_-4px_rgba(56,50,184,0.45)] transition hover:bg-[#2E279D] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Add User</span>
          </button>

          <span className="liquid-glass inline-flex items-center rounded-full px-3.5 py-1.5 text-xs font-semibold text-foreground">
            Total Users: {users.length}
          </span>
        </div>
      </div>

      {/* Loading State */}
      {loading && users.length === 0 ? (
        <div className="space-y-3">
          <div className="h-20 rounded-2xl liquid-glass animate-pulse" />
          <div className="h-20 rounded-2xl liquid-glass animate-pulse" />
        </div>
      ) : users.length === 0 ? (
        <div className="liquid-glass rounded-3xl p-8 text-center text-sm text-muted-foreground">
          No admin users found.
        </div>
      ) : (
        <>
          {/* ==================== DESKTOP TABLE VIEW (lg+) ==================== */}
          <div className="hidden lg:block liquid-glass rounded-3xl p-5">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/5 dark:border-white/10 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="py-3 pr-4">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Created At</th>
                    <th className="py-3 pl-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/10">
                  {users.map((u) => {
                    const isSelf = currentUser?.id === u.id;
                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-white/40 dark:hover:bg-white/5 transition-colors"
                      >
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <StaffAvatar
                              name={u.fullName}
                              sizeClass="h-9 w-9 text-xs"
                              fallbackClass="bg-[#E0E7FF] text-[#3832B8] dark:bg-indigo-900/60 dark:text-indigo-200"
                            />
                            <div className="min-w-0 flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-foreground">
                                {u.fullName}
                              </span>
                              {isSelf && (
                                <span className="shrink-0 rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-semibold text-[#3832B8] dark:bg-indigo-950/60 dark:text-indigo-200">
                                  You
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-sm text-foreground/90">{u.email}</td>
                        <td className="py-3 px-4 text-xs text-muted-foreground whitespace-nowrap">
                          {formatCreatedAt(u.createdAt)}
                        </td>
                        <td className="py-3 pl-4 text-right">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setDeleteTarget(u)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-900/50 dark:bg-slate-900/70 dark:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* ==================== MOBILE CARD VIEW (<1024px) ==================== */}
          <div className="lg:hidden space-y-3">
            {users.map((u) => {
              const isSelf = currentUser?.id === u.id;
              return (
                <div
                  key={u.id}
                  className="liquid-glass rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <StaffAvatar
                        name={u.fullName}
                        sizeClass="h-10 w-10 text-sm"
                        fallbackClass="bg-[#E0E7FF] text-[#3832B8] dark:bg-indigo-900/60 dark:text-indigo-200"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-bold text-foreground break-words leading-snug">
                            {u.fullName}
                          </p>
                          {isSelf && (
                            <span className="shrink-0 rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-semibold text-[#3832B8] dark:bg-indigo-950/60 dark:text-indigo-200">
                              You
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground break-all leading-snug">
                          {u.email}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 dark:border-white/10 pt-2.5">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        Created at
                      </p>
                      <p className="text-xs font-medium text-foreground">
                        {formatCreatedAt(u.createdAt)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isSelf}
                      onClick={() => setDeleteTarget(u)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rose-200 bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-900/50 dark:bg-slate-900/70 dark:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* ==================== ADD USER POPUP ==================== */}
      <Modal
        open={addOpen}
        onClose={() => {
          if (!saving) {
            setAddOpen(false);
            setShowPassword(false);
          }
        }}
        title="Add New User"
      >
        <form onSubmit={handleCreateUser} autoComplete="off" className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">Name</label>
            <input
              type="text"
              name="new_user_full_name"
              autoComplete="off"
              required
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              placeholder="Enter full name"
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">Email</label>
            <input
              type="email"
              name="new_user_email"
              autoComplete="off"
              readOnly
              onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="user@sangamam.com"
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="new_user_password"
                autoComplete="new-password"
                readOnly
                onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border border-border bg-background py-2.5 pl-3.5 pr-10 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setAddOpen(false)}
              className="rounded-full"
            >
              Cancel
            </Button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-[#3832B8] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#2E279D] disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              <span>{saving ? 'Adding...' : 'Create User'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* ==================== DELETE CONFIRMATION POPUP ==================== */}
      <Modal
        open={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete User"
      >
        <div className="space-y-4">
          <p className="text-sm text-foreground leading-relaxed">
            Are you sure you want to delete{' '}
            <span className="font-bold">{deleteTarget?.fullName}</span>{' '}
            <span className="text-muted-foreground break-all">({deleteTarget?.email})</span>?
          </p>
          <p className="text-xs text-muted-foreground">
            This user will no longer be able to sign in to the CRM.
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
              className="rounded-full"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="rounded-full"
            >
              {deleting ? 'Deleting...' : 'Delete User'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
