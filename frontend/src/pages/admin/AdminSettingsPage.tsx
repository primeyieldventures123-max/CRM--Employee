import React, { useEffect, useState } from 'react';
import { Plus, KeyRound } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Card, Modal } from '../../components/ui/Primitives';

export const AdminSettingsPage: React.FC = () => {
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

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

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwMsg, setPwMsg] = useState('');

  const load = async () => {
    const [b, d, s, a] = await Promise.all([
      api.get('/settings/branches'),
      api.get('/settings/departments'),
      api.get('/settings/shifts'),
      api.get('/settings/audit-logs'),
    ]);
    setBranches(b.data);
    setDepartments(d.data);
    setShifts(s.data);
    setAuditLogs(a.data);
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

  return (
    <div className="space-y-6">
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

      <Card className="max-w-md p-5 space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#263B70]" />
          <h3 className="font-semibold">Change Admin Password</h3>
        </div>
        <form onSubmit={handleChangePassword} className="space-y-3">
          <input
            required
            type="password"
            placeholder="Current Password"
            value={pwForm.currentPassword}
            onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <input
            required
            type="password"
            minLength={6}
            placeholder="New Password (min 6 chars)"
            value={pwForm.newPassword}
            onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          {pwMsg && <p className="text-xs text-blue-600">{pwMsg}</p>}
          <Button type="submit" size="sm">Update Password</Button>
        </form>
      </Card>

      <Card className="p-5 space-y-3">
        <h3 className="font-semibold">Recent Audit Logs</h3>
        <div className="max-h-64 overflow-y-auto space-y-2 text-xs">
          {auditLogs.map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2.5">
              <div>
                <span className="font-semibold">{log.action}</span> • {log.entity}
                <p className="text-muted-foreground">By {log.admin?.fullName || 'System'}</p>
              </div>
              <span className="text-muted-foreground">
                {new Date(log.createdAt).toLocaleString('en-IN')}
              </span>
            </div>
          ))}
        </div>
      </Card>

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
  );
};
