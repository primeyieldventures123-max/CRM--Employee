import React, { useEffect, useState } from 'react';
import { Plus, Search, UserX } from 'lucide-react';
import { api, formatINR } from '../../lib/api';
import { Badge, Button, Card, Modal } from '../../components/ui/Primitives';

export const AdminEmployeesPage: React.FC = () => {
  const [employees, setEmployees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    designation: '',
    joiningDate: new Date().toISOString().slice(0, 10),
    branchId: '',
    departmentId: '',
    shiftId: '',
    baseSalary: '20000',
  });

  const load = async () => {
    const [empRes, deptRes, branchRes, shiftRes] = await Promise.all([
      api.get('/employees', { params: search ? { search } : {} }),
      api.get('/settings/departments'),
      api.get('/settings/branches'),
      api.get('/settings/shifts'),
    ]);
    setEmployees(empRes.data);
    setDepartments(deptRes.data);
    setBranches(branchRes.data);
    setShifts(shiftRes.data);
    if (branchRes.data[0] && !form.branchId) {
      setForm((f) => ({
        ...f,
        branchId: branchRes.data[0].id,
        departmentId: deptRes.data[0]?.id || '',
        shiftId: shiftRes.data[0]?.id || '',
      }));
    }
  };

  useEffect(() => {
    load();
  }, [search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/employees', {
      ...form,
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

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, ID, email..."
            className="w-full rounded-lg border border-border bg-card py-2 pl-9 pr-3 text-sm"
          />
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
              <th className="p-3">ID</th>
              <th className="p-3">Name</th>
              <th className="p-3">Department</th>
              <th className="p-3">Designation</th>
              <th className="p-3">Base Salary</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {employees.map((emp) => (
              <tr key={emp.id} className="hover:bg-muted/30">
                <td className="p-3 font-mono text-xs">{emp.employeeCode}</td>
                <td className="p-3">
                  <p className="font-medium">{emp.fullName}</p>
                  <p className="text-xs text-muted-foreground">{emp.email}</p>
                </td>
                <td className="p-3">{emp.department?.name}</td>
                <td className="p-3">{emp.designation}</td>
                <td className="p-3 font-medium">
                  {formatINR(emp.salaryStructure?.baseSalary || 0)}
                </td>
                <td className="p-3">
                  <Badge variant={emp.status === 'ACTIVE' ? 'success' : 'neutral'}>
                    {emp.status}
                  </Badge>
                </td>
                <td className="p-3 text-right">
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

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {employees.map((emp) => (
          <Card key={emp.id} className="p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{emp.fullName}</p>
                <p className="text-xs text-muted-foreground">
                  {emp.employeeCode} • {emp.designation}
                </p>
              </div>
              <Badge variant={emp.status === 'ACTIVE' ? 'success' : 'neutral'}>
                {emp.status}
              </Badge>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{emp.department?.name}</span>
              <span className="font-semibold text-foreground">
                {formatINR(emp.salaryStructure?.baseSalary || 0)}
              </span>
            </div>
          </Card>
        ))}
      </div>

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
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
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
