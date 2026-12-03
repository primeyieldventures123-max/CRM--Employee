import React, { useEffect, useState } from 'react';
import { Plus, Search, UserX, Pencil } from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Badge, Button, Card, Modal, Pagination } from '../../components/ui/Primitives';
import { AttendanceCalendar, CalendarDay } from '../../components/AttendanceCalendar';

export const AdminEmployeesPage: React.FC = () => {
  const [employees, setEmployees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editEmp, setEditEmp] = useState<any>(null);
  const [calendarEmp, setCalendarEmp] = useState<any>(null);
  const [calendarDays, setCalendarDays] = useState<CalendarDay[]>([]);
  const [calMonth, setCalMonth] = useState(new Date().getMonth() + 1);
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    emergencyContactPhone: '',
    address: '',
    dateOfBirth: '',
    bloodGroup: '',
    maritalStatus: 'Single',
    govIdNumber: '',
    govIdPhotoUrl: '',
    designation: '',
    joiningDate: new Date().toISOString().slice(0, 10),
    branchId: '',
    departmentId: '',
    baseSalary: '20000',
  });

  const load = async () => {
    const [empRes, deptRes, branchRes] = await Promise.all([
      api.get('/employees', {
        params: {
          ...(search ? { search } : {}),
          ...(deptFilter ? { departmentId: deptFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        },
      }),
      api.get('/settings/departments'),
      api.get('/settings/branches'),
    ]);
    setEmployees(empRes.data);
    setDepartments(deptRes.data);
    setBranches(branchRes.data);
    if (branchRes.data[0] && !form.branchId) {
      setForm((f) => ({
        ...f,
        branchId: branchRes.data[0].id,
        departmentId: deptRes.data[0]?.id || '',
      }));
    }
  };

  useEffect(() => {
    load();
  }, [search, deptFilter, statusFilter]);

  useEffect(() => {
    if (!calendarEmp) return;
    api
      .get(`/attendance/employee/${calendarEmp.id}/calendar`, {
        params: { month: calMonth, year: calYear },
      })
      .then((res) => setCalendarDays(res.data));
  }, [calendarEmp, calMonth, calYear]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setForm((f) => ({ ...f, govIdPhotoUrl: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/employees', {
      ...form,
      email: form.email || undefined,
      dateOfBirth: form.dateOfBirth || undefined,
      baseSalary: Number(form.baseSalary),
    });
    setModalOpen(false);
    load();
  };

  const handleDeactivate = async (id: string) => {
    if (!confirm('Deactivate this employee?')) return;
    await api.delete(`/employees/${id}`);
    load();
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editEmp) return;
    await api.patch(`/employees/${editEmp.id}`, {
      fullName: editEmp.fullName,
      phone: editEmp.phone,
      emergencyContactPhone: editEmp.emergencyContactPhone,
      address: editEmp.address,
      designation: editEmp.designation,
      departmentId: editEmp.departmentId,
      baseSalary: Number(editEmp.baseSalary),
    });
    setEditEmp(null);
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap flex-1 items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, ID, phone..."
              className="w-full rounded-lg border border-border bg-card py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
          >
            <option value="">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Add Employee
        </Button>
      </div>

      {/* Desktop Table */}
      <Card className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">Employee ID</th>
              <th className="p-3">Name</th>
              <th className="p-3">Department</th>
              <th className="p-3">Designation</th>
              <th className="p-3">Base Salary</th>
              <th className="p-3">Gov ID</th>
              <th className="p-3">Phone / Emergency</th>
              <th className="p-3">Address</th>
              <th className="p-3">Blood / DOB / Marital</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {employees.slice((page - 1) * 10, page * 10).map((emp) => (
              <tr key={emp.id} className="hover:bg-muted/30">
                <td className="p-3 font-mono text-xs">{emp.employeeCode}</td>
                <td className="p-3">
                  <div className="flex items-center gap-2.5">
                    {emp.govIdPhotoUrl || emp.profilePhotoUrl ? (
                      <img
                        src={emp.govIdPhotoUrl || emp.profilePhotoUrl}
                        alt={emp.fullName}
                        className="h-9 w-9 shrink-0 rounded-full object-cover border border-border"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                        {emp.fullName?.charAt(0)?.toUpperCase()}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setCalendarEmp(emp)}
                      className="font-medium text-[#263B70] hover:underline text-left dark:text-blue-400"
                    >
                      {emp.fullName}
                    </button>
                  </div>
                </td>
                <td className="p-3">{emp.department?.name}</td>
                <td className="p-3">{emp.designation}</td>
                <td className="p-3 font-medium">
                  {formatINR(emp.salaryStructure?.baseSalary || 0)}
                </td>
                <td className="p-3 text-xs">
                  <div className="flex items-center gap-2">
                    {emp.govIdPhotoUrl && (
                      <img
                        src={emp.govIdPhotoUrl}
                        alt="Gov ID"
                        className="h-8 w-8 rounded object-cover border border-border"
                      />
                    )}
                    <span>{emp.govIdNumber || '—'}</span>
                  </div>
                </td>
                <td className="p-3 text-xs">
                  <p>{emp.phone}</p>
                  <p className="text-muted-foreground">
                    Emg: {emp.emergencyContactPhone || '—'}
                  </p>
                </td>
                <td className="p-3 text-xs max-w-[160px] truncate" title={emp.address || ''}>
                  {emp.address || '—'}
                </td>
                <td className="p-3 text-xs">
                  <p>
                    {emp.bloodGroup || '—'} • {emp.maritalStatus || '—'}
                  </p>
                  <p className="text-muted-foreground">
                    {emp.dateOfBirth
                      ? new Date(emp.dateOfBirth).toLocaleDateString('en-IN')
                      : '—'}
                  </p>
                </td>
                <td className="p-3">
                  <Badge variant={emp.status === 'ACTIVE' ? 'success' : 'neutral'}>
                    {emp.status}
                  </Badge>
                </td>
                <td className="p-3 text-right space-x-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setEditEmp({
                        ...emp,
                        baseSalary: emp.salaryStructure?.baseSalary || 0,
                      })
                    }
                    title="Edit"
                  >
                    <Pencil className="h-4 w-4 text-[#263B70]" />
                  </Button>
                  {emp.status === 'ACTIVE' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeactivate(emp.id)}
                      title="Deactivate"
                    >
                      <UserX className="h-4 w-4 text-rose-600" />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Pagination page={page} total={employees.length} onChange={setPage} />

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {employees.map((emp) => (
          <Card key={emp.id} className="p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <button
                  type="button"
                  onClick={() => setCalendarEmp(emp)}
                  className="font-semibold text-[#263B70] hover:underline text-left dark:text-blue-400"
                >
                  {emp.fullName}
                </button>
                <p className="text-xs text-muted-foreground">
                  {emp.employeeCode} • {emp.designation}
                </p>
              </div>
              <Badge variant={emp.status === 'ACTIVE' ? 'success' : 'neutral'}>
                {emp.status}
              </Badge>
            </div>
            <div className="text-xs text-muted-foreground space-y-1">
              <p>
                {emp.department?.name} •{' '}
                <strong className="text-foreground">
                  {formatINR(emp.salaryStructure?.baseSalary || 0)}
                </strong>
              </p>
              <p>
                Phone: {emp.phone} | Emg: {emp.emergencyContactPhone || '—'}
              </p>
              <p>
                Gov ID: {emp.govIdNumber || '—'} | Blood: {emp.bloodGroup || '—'} |{' '}
                {emp.maritalStatus || '—'}
              </p>
              <p>Address: {emp.address || '—'}</p>
            </div>
          </Card>
        ))}
      </div>
      <Pagination page={page} total={employees.length} onChange={setPage} />

      <Modal
        open={!!calendarEmp}
        onClose={() => setCalendarEmp(null)}
        title={`Attendance Calendar — ${calendarEmp?.fullName || ''}`}
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <select
              value={calMonth}
              onChange={(e) => setCalMonth(Number(e.target.value))}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  Month {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={calYear}
              onChange={(e) => setCalYear(Number(e.target.value))}
              className="w-24 rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
            />
          </div>
          <AttendanceCalendar days={calendarDays} />
        </div>
      </Modal>

      <Modal open={!!editEmp} onClose={() => setEditEmp(null)} title="Edit Employee">
        {editEmp && (
          <form onSubmit={handleEditSave} className="space-y-3">
            <input
              required
              placeholder="Full Name"
              value={editEmp.fullName || ''}
              onChange={(e) => setEditEmp({ ...editEmp, fullName: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Phone"
                value={editEmp.phone || ''}
                onChange={(e) => setEditEmp({ ...editEmp, phone: e.target.value })}
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <input
                placeholder="Emergency Number"
                value={editEmp.emergencyContactPhone || ''}
                onChange={(e) =>
                  setEditEmp({ ...editEmp, emergencyContactPhone: e.target.value })
                }
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <input
              placeholder="Address"
              value={editEmp.address || ''}
              onChange={(e) => setEditEmp({ ...editEmp, address: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Designation"
                value={editEmp.designation || ''}
                onChange={(e) => setEditEmp({ ...editEmp, designation: e.target.value })}
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <input
                required
                type="number"
                placeholder="Base Salary"
                value={editEmp.baseSalary || 0}
                onChange={(e) => setEditEmp({ ...editEmp, baseSalary: e.target.value })}
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <Button type="submit" className="w-full">
              Save Changes
            </Button>
          </form>
        )}
      </Modal>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add New Employee">
        <form onSubmit={handleCreate} className="space-y-3">
          <input
            required
            placeholder="Full Name"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Phone Number"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              placeholder="Emergency Number"
              value={form.emergencyContactPhone}
              onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
            <input
              placeholder="Address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">DOB</label>
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">Blood Group</label>
              <select
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="">Select</option>
                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">Marriage Status</label>
              <select
                value={form.maritalStatus}
                onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="Single">Single</option>
                <option value="Married">Married</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              placeholder="Government ID Number"
              value={form.govIdNumber}
              onChange={(e) => setForm({ ...form, govIdNumber: e.target.value })}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">
                Gov ID Card Photo
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="w-full text-xs"
              />
            </div>
          </div>
          <input
            required
            placeholder="Designation (e.g. Cashier)"
            value={form.designation}
            onChange={(e) => setForm({ ...form, designation: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              required
              value={form.branchId}
              onChange={(e) => setForm({ ...form, branchId: e.target.value })}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              required
              value={form.departmentId}
              onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              required
              type="number"
              placeholder="Base Monthly Salary (₹)"
              value={form.baseSalary}
              onChange={(e) => setForm({ ...form, baseSalary: e.target.value })}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
            <input
              required
              type="date"
              value={form.joiningDate}
              onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <Button type="submit" className="w-full">
            Create Employee
          </Button>
        </form>
      </Modal>
    </div>
  );
};
