import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Eye, EyeOff } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

type ProfileView = 'profile' | 'change-password';

interface AdminProfile {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  branchId?: string | null;
  branch?: { id: string; name: string } | null;
}

interface BranchRow {
  id: string;
  name: string;
  code?: string;
}

const frostedCls =
  'bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md shadow-[0_2px_10px_rgba(15,23,42,0.05)]';

const evaluatePasswordStrength = (pwd: string) => {
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (/[0-9]/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;

  if (!pwd) return { score: 0, label: 'Weak', color: 'text-muted-foreground', bar: 'bg-slate-200' };
  if (score <= 1) return { score: 1, label: 'Weak', color: 'text-rose-600', bar: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'text-amber-600', bar: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'text-emerald-600', bar: 'bg-emerald-600' };
  return { score: 4, label: 'Strong', color: 'text-emerald-700', bar: 'bg-emerald-700' };
};

export const AdminProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout, updateUser } = useAuth();

  const [view, setView] = useState<ProfileView>('profile');
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [branches, setBranches] = useState<BranchRow[]>([]);
  const [employees, setEmployees] = useState<{ id: string; branchId?: string; branch?: { id: string } }[]>([]);
  const [loading, setLoading] = useState(true);
  const [switchingBranchId, setSwitchingBranchId] = useState<string | null>(null);

  // Edit profile modal/inline state
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, branchRes, empRes] = await Promise.all([
        api.get('/auth/me'),
        api.get('/settings/branches'),
        api.get('/employees'),
      ]);
      const me: AdminProfile = meRes.data;
      setProfile(me);
      setEditName(me?.fullName || '');
      setEditPhone(me?.phone || '');
      setBranches(branchRes.data || []);
      setEmployees(empRes.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const staffCountByBranch = useMemo(() => {
    const map = new Map<string, number>();
    employees.forEach((e) => {
      const bId = e.branchId || e.branch?.id;
      if (bId) map.set(bId, (map.get(bId) || 0) + 1);
    });
    return map;
  }, [employees]);

  const activeBranchId = profile?.branchId || branches[0]?.id || '';

  const handleSwitchBranch = async (branch: BranchRow) => {
    setSwitchingBranchId(branch.id);
    try {
      const res = await api.patch('/auth/me', { branchId: branch.id });
      setProfile(res.data);
      updateUser({ branchId: branch.id, branchName: branch.name });
    } finally {
      setSwitchingBranchId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    setSavingProfile(true);
    try {
      const res = await api.patch('/auth/me', {
        fullName: editName.trim(),
        phone: editPhone.trim(),
      });
      setProfile(res.data);
      updateUser({ fullName: res.data.fullName, phone: res.data.phone });
      setEditing(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');

    if (!currentPassword || !newPassword) {
      setPwdError('Please enter your current and new password.');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New password and confirmation do not match.');
      return;
    }

    setPwdSaving(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      setPwdSuccess('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setPwdSuccess('');
        setView('profile');
      }, 900);
    } catch (err: any) {
      setPwdError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setPwdSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const strength = evaluatePasswordStrength(newPassword);
  const displayName = profile?.fullName || user?.fullName || 'Admin';
  const displayEmail = profile?.email || user?.email || '';
  const displayPhone = profile?.phone || '—';

  return (
    <div className="space-y-4 pb-6">
      {/* ================================================================== */}
      {/* VIEW 1: My Profile (Image 2)                                       */}
      {/* ================================================================== */}
      {view === 'profile' && (
        <div className="space-y-4">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Back"
                className={`flex h-9 w-9 items-center justify-center rounded-full ${frostedCls} text-foreground hover:bg-white transition`}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h2 className="text-xl font-bold tracking-tight">My profile</h2>
            </div>

            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className={`rounded-full ${frostedCls} px-4 py-1.5 text-xs font-semibold text-[#3832B8] dark:text-indigo-300 hover:bg-white transition`}
            >
              {editing ? 'Close' : 'Edit'}
            </button>
          </div>

          {/* Identity Card */}
          <div className={`rounded-2xl ${frostedCls} p-4 flex items-center justify-between gap-3`}>
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#3832B8]/10 text-base font-bold text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-bold text-foreground">{displayName}</p>
                <p className="truncate text-xs text-muted-foreground">{displayPhone}</p>
                <p className="truncate text-xs text-muted-foreground">{displayEmail}</p>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-[#3832B8]/10 px-3 py-1 text-[11px] font-bold text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200">
              Admin
            </span>
          </div>

          {/* Inline Edit Form (when Edit clicked) */}
          {editing && (
            <form
              onSubmit={handleSaveProfile}
              className={`rounded-2xl ${frostedCls} p-4 space-y-3`}
            >
              <p className="text-xs font-bold text-foreground">Update profile details</p>
              <div className="space-y-2">
                <input
                  required
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#3832B8]/25"
                />
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="Phone number"
                  className="w-full rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#3832B8]/25"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-full px-4 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-full bg-[#3832B8] px-5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#2f299e] disabled:opacity-50"
                >
                  {savingProfile ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          )}

          {/* My branches */}
          <div className={`rounded-2xl ${frostedCls} p-4 space-y-3`}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-foreground">My branches</p>
              <span className="text-[11px] text-muted-foreground">Tap to switch</span>
            </div>

            {loading ? (
              <p className="text-xs text-muted-foreground">Loading branches...</p>
            ) : branches.length === 0 ? (
              <p className="text-xs text-muted-foreground">No branches found.</p>
            ) : (
              <div className="space-y-2.5">
                {branches.map((b, idx) => {
                  const isCurrent = b.id === activeBranchId;
                  const count = staffCountByBranch.get(b.id) || 0;
                  return (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3832B8]/10 text-xs font-bold text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200">
                          {b.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs sm:text-sm font-bold text-foreground">
                            {b.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {count} staff{idx === 0 ? ' · Main branch' : ''}
                          </p>
                        </div>
                      </div>

                      {isCurrent ? (
                        <span className="shrink-0 rounded-full bg-[#3832B8]/10 px-3 py-1 text-[11px] font-bold text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200">
                          Current
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={switchingBranchId === b.id}
                          onClick={() => handleSwitchBranch(b)}
                          className="shrink-0 text-xs font-semibold text-[#3832B8] hover:underline disabled:opacity-50 dark:text-indigo-300"
                        >
                          {switchingBranchId === b.id ? 'Switching...' : 'Switch'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Account and security */}
          <div className={`rounded-2xl ${frostedCls} p-4 space-y-2.5`}>
            <p className="text-xs font-bold text-foreground">Account and security</p>
            <button
              type="button"
              onClick={() => {
                setPwdError('');
                setPwdSuccess('');
                setView('change-password');
              }}
              className="flex w-full items-center justify-between gap-2 text-left hover:opacity-80 transition"
            >
              <div>
                <p className="text-xs sm:text-sm font-semibold text-foreground">
                  Change password
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Keep your admin account secure
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>

          {/* Log out */}
          <div className="pt-2 flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={handleLogout}
              className={`rounded-full ${frostedCls} px-8 py-2.5 text-xs sm:text-sm font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition`}
            >
              Log out
            </button>
            <p className="text-[11px] text-muted-foreground">
              Sangamam Staff Management · Version 1.0.0
            </p>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* VIEW 2: Change Password (Image 3)                                  */}
      {/* ================================================================== */}
      {view === 'change-password' && (
        <form onSubmit={handleUpdatePassword} className="space-y-4">
          {/* Header */}
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => setView('profile')}
              aria-label="Back to profile"
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${frostedCls} text-foreground hover:bg-white transition`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Change password</h2>
              <p className="text-xs text-muted-foreground">
                Choose a strong password you don&apos;t use elsewhere
              </p>
            </div>
          </div>

          {/* Current password */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted-foreground">
              Current password
            </label>
            <div className={`relative flex items-center rounded-full ${frostedCls} px-4 py-3`}>
              <input
                required
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full bg-transparent pr-8 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                aria-label="Toggle current password visibility"
                className="absolute right-3.5 text-muted-foreground hover:text-foreground"
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* New password + Strength Meter */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-muted-foreground">
              New password
            </label>
            <div className={`relative flex items-center rounded-full ${frostedCls} px-4 py-3`}>
              <input
                required
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full bg-transparent pr-8 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label="Toggle new password visibility"
                className="absolute right-3.5 text-muted-foreground hover:text-foreground"
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {/* 4-bar strength indicator */}
            <div className="rounded-2xl border border-white/60 dark:border-white/10 bg-[#3832B8]/[0.06] dark:bg-indigo-950/30 p-3 space-y-2">
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((barIdx) => (
                  <div
                    key={barIdx}
                    className={`h-1.5 rounded-full transition-colors ${
                      strength.score >= barIdx
                        ? strength.bar
                        : 'bg-white/80 dark:bg-slate-700'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className={`font-bold ${strength.color}`}>{strength.label}</span>
                <span className="text-muted-foreground">8+ characters · number · symbol</span>
              </div>
            </div>
          </div>

          {/* Confirm new password */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted-foreground">
              Confirm new password
            </label>
            <div className={`relative flex items-center rounded-full ${frostedCls} px-4 py-3`}>
              <input
                required
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className="w-full bg-transparent pr-8 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label="Toggle confirm password visibility"
                className="absolute right-3.5 text-muted-foreground hover:text-foreground"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {pwdError && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
              {pwdError}
            </p>
          )}
          {pwdSuccess && (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              {pwdSuccess}
            </p>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setView('profile')}
              className="px-4 py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pwdSaving}
              className="rounded-full bg-[#3832B8] px-7 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#2f299e] disabled:opacity-50 transition"
            >
              {pwdSaving ? 'Updating...' : 'Update password'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
