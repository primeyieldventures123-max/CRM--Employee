import React, { useEffect, useState } from 'react';
import { Plus, LogOut, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Button, Card, Modal } from '../../components/ui/Primitives';

export const AdminSettingsPage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [pwDrawerOpen, setPwDrawerOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwMsg, setPwMsg] = useState('');

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg('');
    try {
      const res = await api.post('/auth/change-password', pwForm);
      setPwMsg(res.data.message || 'Password updated');
      setPwForm({ currentPassword: '', newPassword: '' });
    } catch (err: any) {
      setPwMsg(err.response?.data?.message || 'Failed to update password');
    }
  };
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);

  const [branchModal, setBranchModal] = useState(false);
  const [deptModal, setDeptModal] = useState(false);
  const [shiftModal, setShiftModal] = useState(false);

  const [branchForm, setBranchForm] = useState({ name: '', code: '', address: '', phone: '' });
  const [deptForm, setDeptForm] = useState({ name: '', code: '', branchId: '' });
  const [shiftForm, setShiftForm] = useState({
    name: '',
    startTime: '09:00',
    endTime: '18:00',
    graceMinutes: '15',
    branchId: '',
  });

  const load = async () => {
    const [b, d, s] = await Promise.all([
      api.get('/settings/branches'),
      api.get('/settings/departments'),
      api.get('/settings/shifts'),
    ]);
    setBranches(b.data);
    setDepartments(d.data);
    setShifts(s.data);
    if (b.data[0]) {
      setDeptForm((f) => ({ ...f, branchId: f.branchId || b.data[0].id }));
      setShiftForm((f) => ({ ...f, branchId: f.branchId || b.data[0].id }));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/settings/branches', branchForm);
    setBranchModal(false);
    setBranchForm({ name: '', code: '', address: '', phone: '' });
    load();
  };

  const createDept = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/settings/departments', deptForm);
    setDeptModal(false);
    setDeptForm((f) => ({ ...f, name: '', code: '' }));
    load();
  };

  const createShift = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/settings/shifts', {
      ...shiftForm,
      graceMinutes: Number(shiftForm.graceMinutes || 15),
    });
    setShiftModal(false);
    setShiftForm((f) => ({ ...f, name: '' }));
    load();
  };

  return (
    <>
      {/* ==================== DESKTOP VIEW (lg+) ==================== */}
      <div className="hidden lg:block space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">My profile</h2>
            <p className="text-sm text-muted-foreground">
              Your account, branches, and security
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => setPwDrawerOpen(true)}
            >
              Edit profile
            </Button>
            <Button
              variant="outline"
              className="rounded-full text-rose-600 border-rose-200 hover:bg-rose-50"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
            >
              <LogOut className="h-4 w-4" /> Log out
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-5 space-y-5">
            <Card className="p-5 flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-lg font-bold text-[#3B28CC]">
                  {user?.fullName?.charAt(0) || 'A'}
                </div>
                <div>
                  <p className="font-bold">{user?.fullName || 'Admin'}</p>
                  <p className="text-xs text-muted-foreground">{user?.email}</p>
                </div>
              </div>
              <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-[#3B28CC]">
                Admin
              </span>
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-bold">Account and security</h3>
              <button
                type="button"
                onClick={() => setPwDrawerOpen(true)}
                className="flex w-full items-center justify-between rounded-xl border border-border p-3 text-left hover:bg-muted/50"
              >
                <div>
                  <p className="text-sm font-semibold">Change password</p>
                  <p className="text-xs text-muted-foreground">Update your admin password</p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>
            </Card>
          </div>

          <div className="col-span-7">
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">My branches</h3>
                <Button size="sm" variant="outline" onClick={() => setBranchModal(true)}>
                  <Plus className="h-3.5 w-3.5" /> Add branch
                </Button>
              </div>
              <div className="divide-y divide-border">
                {branches.map((b, idx) => (
                  <div key={b.id} className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-[#3B28CC]">
                        {b.name?.charAt(0)}
                      </div>
                      <div>
                        <p className="text-sm font-semibold">{b.name}</p>
                        <p className="text-xs text-muted-foreground">{b.code} • {b.address}</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-[#3B28CC]">
                      {idx === 0 ? 'Current' : 'Active'}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>

        {/* Desktop Change Password Drawer */}
        {pwDrawerOpen && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
            <div className="flex h-full w-full max-w-md flex-col justify-between bg-card p-6 shadow-2xl">
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <h3 className="text-lg font-bold">Change password</h3>
                    <p className="text-xs text-muted-foreground">
                      Choose a strong password you don't use elsewhere
                    </p>
                  </div>
                  <button
                    onClick={() => setPwDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                  >
                    ✕
                  </button>
                </div>

                <form id="desktop-pw-form" onSubmit={handleChangePassword} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Current password</label>
                    <input
                      required
                      type="password"
                      value={pwForm.currentPassword}
                      onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">New password</label>
                    <input
                      required
                      type="password"
                      minLength={6}
                      value={pwForm.newPassword}
                      onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                    />
                  </div>
                  {pwMsg && <p className="text-xs text-blue-600">{pwMsg}</p>}
                </form>
              </div>

              <div className="flex gap-3 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 rounded-full"
                  onClick={() => setPwDrawerOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form="desktop-pw-form"
                  className="flex-1 rounded-full"
                >
                  Update password
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ==================== MOBILE VIEW (<1024px, UNCHANGED) ==================== */}
      <div className="lg:hidden space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold">Supermarket Branches</h3>
            <Button size="sm" variant="outline" onClick={() => setBranchModal(true)}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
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
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold">Departments</h3>
            <Button size="sm" variant="outline" onClick={() => setDeptModal(true)}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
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
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold">Shifts</h3>
            <Button size="sm" variant="outline" onClick={() => setShiftModal(true)}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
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

      <Modal open={branchModal} onClose={() => setBranchModal(false)} title="Add Branch">
        <form onSubmit={createBranch} className="space-y-3">
          <input required placeholder="Branch Name" value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          <input required placeholder="Code (e.g. SGM-02)" value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          <input required placeholder="Address" value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          <Button type="submit" className="w-full">Save Branch</Button>
        </form>
      </Modal>

      <Modal open={deptModal} onClose={() => setDeptModal(false)} title="Add Department">
        <form onSubmit={createDept} className="space-y-3">
          <input required placeholder="Department Name" value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          <input required placeholder="Code (e.g. DAIRY)" value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          <select required value={deptForm.branchId} onChange={(e) => setDeptForm({ ...deptForm, branchId: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <Button type="submit" className="w-full">Save Department</Button>
        </form>
      </Modal>

      <Modal open={shiftModal} onClose={() => setShiftModal(false)} title="Add Shift">
        <form onSubmit={createShift} className="space-y-3">
          <input required placeholder="Shift Name" value={shiftForm.name} onChange={(e) => setShiftForm({ ...shiftForm, name: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input required type="time" value={shiftForm.startTime} onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
            <input required type="time" value={shiftForm.endTime} onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          </div>
          <input type="number" placeholder="Grace Minutes" value={shiftForm.graceMinutes} onChange={(e) => setShiftForm({ ...shiftForm, graceMinutes: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          <Button type="submit" className="w-full">Save Shift</Button>
        </form>
      </Modal>
    </div>
    </>
  );
};
