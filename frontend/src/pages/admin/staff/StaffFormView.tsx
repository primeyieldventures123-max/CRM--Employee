import React, { useState } from 'react';
import { Camera, CheckCircle2, ChevronDown, ChevronLeft, Trash2, Upload } from 'lucide-react';
import { api } from '../../../lib/api';
import { GlassDatePicker } from '../../../components/ui/GlassDatePicker';
import { StaffProfileData } from './StaffProfileView';

interface StaffFormViewProps {
  mode: 'create' | 'edit';
  initialEmployee?: StaffProfileData | null;
  branches: { id: string; name: string }[];
  departments: { id: string; name: string; branchId?: string }[];
  shifts: { id: string; name: string; startTime: string; endTime: string; branchId?: string }[];
  onCancel: () => void;
  onSaved: (savedEmployeeId?: string) => Promise<void>;
}

const frostedCls =
  'bg-white/90 dark:bg-card/90 border border-white/70 dark:border-white/10 backdrop-blur-md shadow-[0_2px_10px_rgba(15,23,42,0.05)]';

const formatFriendlyDate = (dateStr: string) => {
  if (!dateStr) return 'Select date';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return 'Select date';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

export const StaffFormView: React.FC<StaffFormViewProps> = ({
  mode,
  initialEmployee,
  branches,
  departments,
  shifts,
  onCancel,
  onSaved,
}) => {
  const isEdit = mode === 'edit' && !!initialEmployee;

  const [fullName, setFullName] = useState(initialEmployee?.fullName || '');
  const [phone, setPhone] = useState(initialEmployee?.phone || '');
  const [joiningDate, setJoiningDate] = useState(
    initialEmployee?.joiningDate ? initialEmployee.joiningDate.slice(0, 10) : '',
  );
  const [branchId, setBranchId] = useState(
    initialEmployee?.branch?.id || branches[0]?.id || '',
  );
  const [departmentId, setDepartmentId] = useState(
    initialEmployee?.department?.id || '',
  );
  const [monthlySalary, setMonthlySalary] = useState(
    initialEmployee?.salaryStructure?.baseSalary
      ? String(Number(initialEmployee.salaryStructure.baseSalary))
      : '',
  );
  const [paymentMethod, setPaymentMethod] = useState<'BANK_ACCOUNT' | 'UPI' | 'CASH'>(
    (initialEmployee?.paymentMethod as any) || 'BANK_ACCOUNT',
  );
  const [bankAccountNumber, setBankAccountNumber] = useState(
    initialEmployee?.bankAccountNumber || '',
  );
  const [bankIfsc, setBankIfsc] = useState(initialEmployee?.bankIfsc || '');
  const [upiId, setUpiId] = useState(initialEmployee?.upiId || '');

  // Additional details for full Staff Profile (Image 3)
  const [showMore, setShowMore] = useState(isEdit);
  const [designation, setDesignation] = useState(initialEmployee?.designation || '');
  const [shiftId, setShiftId] = useState(initialEmployee?.shift?.id || '');
  const [weeklyOffDay, setWeeklyOffDay] = useState<number>(
    initialEmployee?.weeklyOffDays?.[0] ?? 0,
  );
  const [dateOfBirth, setDateOfBirth] = useState(
    initialEmployee?.dateOfBirth ? initialEmployee.dateOfBirth.slice(0, 10) : '',
  );
  const [gender, setGender] = useState(initialEmployee?.gender || '');
  const [bloodGroup, setBloodGroup] = useState(initialEmployee?.bloodGroup || '');
  const [alternatePhone, setAlternatePhone] = useState(
    initialEmployee?.alternatePhone || '',
  );
  const [address, setAddress] = useState(initialEmployee?.address || '');
  const [emergencyContactName, setEmergencyContactName] = useState(
    initialEmployee?.emergencyContactName || '',
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    initialEmployee?.emergencyContactPhone || '',
  );
  const [govIdNumber, setGovIdNumber] = useState(initialEmployee?.govIdNumber || '');
  const [govIdPhotoUrl, setGovIdPhotoUrl] = useState(initialEmployee?.govIdPhotoUrl || '');
  const [profilePhotoUrl, setProfilePhotoUrl] = useState(
    initialEmployee?.profilePhotoUrl || '',
  );
  const [bankPassbookUrl, setBankPassbookUrl] = useState(
    initialEmployee?.bankPassbookUrl || '',
  );

  const [salaryComponents, setSalaryComponents] = useState<
    { name: string; type: string; amount: string | number }[]
  >(() =>
    (initialEmployee?.salaryStructure?.components || []).map((c) => ({
      name: c.name,
      type: c.type,
      amount: Number(c.amount),
    })),
  );

  const [joinPickerOpen, setJoinPickerOpen] = useState(false);
  const [dobPickerOpen, setDobPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filteredDepartments = branchId
    ? departments.filter((d) => !d.branchId || d.branchId === branchId)
    : departments;

  const filteredShifts = branchId
    ? shifts.filter((s) => !s.branchId || s.branchId === branchId)
    : shifts;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !branchId || !departmentId) {
      setError('Please fill Full name, Phone, Branch, and Department.');
      return;
    }

    const selectedDept = departments.find((d) => d.id === departmentId);
    const effectiveDesignation =
      designation.trim() || selectedDept?.name || 'Staff';
    const effectiveJoiningDate = joiningDate || new Date().toISOString().slice(0, 10);
    const salaryNum = Math.max(0, Number(monthlySalary) || 0);

    setSaving(true);
    setError('');
    try {
      const payload: any = {
        fullName: fullName.trim(),
        phone: phone.trim(),
        alternatePhone: alternatePhone.trim() || undefined,
        address: address.trim() || undefined,
        dateOfBirth: dateOfBirth || undefined,
        gender: gender || undefined,
        bloodGroup: bloodGroup || undefined,
        govIdNumber: govIdNumber.trim() || undefined,
        govIdPhotoUrl: govIdPhotoUrl || undefined,
        profilePhotoUrl: profilePhotoUrl || (isEdit ? '' : undefined),
        bankPassbookUrl: bankPassbookUrl || undefined,
        paymentMethod,
        bankAccountNumber:
          paymentMethod === 'BANK_ACCOUNT' ? bankAccountNumber.trim() || undefined : undefined,
        bankIfsc: paymentMethod === 'BANK_ACCOUNT' ? bankIfsc.trim() || undefined : undefined,
        upiId: paymentMethod === 'UPI' ? upiId.trim() || undefined : undefined,
        emergencyContactName: emergencyContactName.trim() || undefined,
        emergencyContactPhone: emergencyContactPhone.trim() || undefined,
        designation: effectiveDesignation,
        joiningDate: effectiveJoiningDate,
        branchId,
        departmentId,
        shiftId: shiftId || undefined,
        weeklyOffDays: [weeklyOffDay],
        baseSalary: salaryNum,
      };

      let savedId = initialEmployee?.id;
      if (isEdit && initialEmployee) {
        await api.patch(`/employees/${initialEmployee.id}`, payload);
      } else {
        const res = await api.post('/employees', payload);
        savedId = res.data?.id;
      }

      if (savedId) {
        await api.post(`/payroll/structure/${savedId}`, {
          baseSalary: salaryNum,
          components: salaryComponents
            .filter((c) => c.name?.trim() && Number(c.amount) > 0)
            .map((c) => ({
              name: c.name.trim(),
              type: c.type,
              amount: Number(c.amount),
            })),
        });
      }

      window.dispatchEvent(new Event('staff-updated'));
      await onSaved(savedId);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save staff details');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Back"
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${frostedCls} text-foreground hover:bg-white transition`}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div>
          <h2 className="text-xl font-bold tracking-tight">
            {isEdit ? 'Edit staff' : 'Add new staff'}
          </h2>
          <p className="text-xs text-muted-foreground">
            Editing opens this same form, filled in
          </p>
        </div>
      </div>

      {/* Staff Photo Card (Add / Update / Remove) */}
      <div className={`flex items-center justify-between gap-3 rounded-2xl ${frostedCls} p-3.5`}>
        <div className="flex min-w-0 items-center gap-3">
          {profilePhotoUrl ? (
            <img
              src={profilePhotoUrl}
              alt={fullName || 'Staff photo'}
              className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-white shadow-sm"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#3832B8]/10 text-[#3832B8] dark:bg-indigo-500/20 dark:text-indigo-200">
              <Camera className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-bold text-foreground">Staff photo</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {profilePhotoUrl ? 'Photo added' : 'Optional profile picture'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <label className="cursor-pointer rounded-full bg-[#3832B8]/10 px-3.5 py-1.5 text-xs font-semibold text-[#3832B8] hover:bg-[#3832B8]/20 dark:bg-indigo-500/20 dark:text-indigo-200 transition">
            {profilePhotoUrl ? 'Change' : 'Add photo'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setProfilePhotoUrl(await fileToDataUrl(f));
                e.target.value = '';
              }}
            />
          </label>
          {profilePhotoUrl && (
            <button
              type="button"
              onClick={() => setProfilePhotoUrl('')}
              aria-label="Remove photo"
              title="Remove photo"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Full name */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted-foreground">
          Full name
        </label>
        <input
          required
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Enter name"
          className={`w-full rounded-2xl ${frostedCls} px-4 py-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30`}
        />
      </div>

      {/* Phone + Joining date */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-muted-foreground">
            Phone
          </label>
          <input
            required
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Mobile number"
            className={`w-full rounded-full ${frostedCls} px-4 py-3 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30`}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-muted-foreground">
            Joining date
          </label>
          <button
            type="button"
            onClick={() => setJoinPickerOpen(true)}
            className={`flex w-full items-center justify-between rounded-full ${frostedCls} px-4 py-3 text-xs sm:text-sm font-medium text-foreground hover:bg-white transition`}
          >
            <span className={joiningDate ? 'text-foreground' : 'text-foreground font-semibold'}>
              {formatFriendlyDate(joiningDate)}
            </span>
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* Branch + Department */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-muted-foreground">
            Branch
          </label>
          <select
            required
            value={branchId}
            onChange={(e) => {
              setBranchId(e.target.value);
              setDepartmentId('');
            }}
            className={`w-full rounded-full ${frostedCls} px-4 py-3 text-xs sm:text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30`}
          >
            <option value="">Select</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-muted-foreground">
            Department
          </label>
          <select
            required
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className={`w-full rounded-full ${frostedCls} px-4 py-3 text-xs sm:text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30`}
          >
            <option value="">Select</option>
            {filteredDepartments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Monthly salary */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted-foreground">
          Monthly salary
        </label>
        <div className={`flex items-center rounded-2xl ${frostedCls} px-4 py-3.5`}>
          <span className="mr-1 text-base font-bold text-muted-foreground">₹</span>
          <input
            type="number"
            min="0"
            value={monthlySalary}
            onChange={(e) => setMonthlySalary(e.target.value)}
            placeholder="0"
            className="w-full bg-transparent text-base font-bold text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
          />
        </div>
      </div>

      {/* Payment method */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted-foreground">
          Payment method
        </label>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'BANK_ACCOUNT', label: 'Bank account' },
              { id: 'UPI', label: 'UPI' },
              { id: 'CASH', label: 'Cash' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setPaymentMethod(m.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                paymentMethod === m.id
                  ? 'bg-[#3832B8] text-white shadow-sm'
                  : `${frostedCls} text-foreground hover:bg-white`
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Conditional Bank / UPI details */}
      {paymentMethod === 'BANK_ACCOUNT' && (
        <div className="space-y-2">
          <label className="block text-xs font-medium text-muted-foreground">
            Account number and IFSC
          </label>
          <div className={`rounded-2xl ${frostedCls} p-3 space-y-2`}>
            <input
              type="text"
              value={bankAccountNumber}
              onChange={(e) => setBankAccountNumber(e.target.value)}
              placeholder="Account number (e.g. 50100234894521)"
              className="w-full bg-transparent text-xs sm:text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
            />
            <div className="border-t border-border/30 pt-2">
              <input
                type="text"
                value={bankIfsc}
                onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
                placeholder="IFSC code (e.g. HDFC0000123)"
                className="w-full bg-transparent text-xs sm:text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {paymentMethod === 'UPI' && (
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-muted-foreground">
            UPI ID
          </label>
          <input
            type="text"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            placeholder="e.g. murugan@upi"
            className={`w-full rounded-2xl ${frostedCls} px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/30`}
          />
        </div>
      )}

      {/* Expandable Additional Profile & Document Details */}
      <div className={`rounded-3xl ${frostedCls} p-4 space-y-4`}>
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-bold text-[#3832B8] dark:text-indigo-300"
        >
          <span>Personal, Contact, Work &amp; Documents (Optional)</span>
          <ChevronDown
            className={`h-4 w-4 transition-transform ${showMore ? 'rotate-180' : ''}`}
          />
        </button>

        {showMore && (
          <div className="space-y-4 pt-3 border-t border-black/5 dark:border-white/10">
            {/* Work & Personal */}
            <div className="space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Personal &amp; Work
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-muted-foreground">
                    Designation / Role
                  </label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="e.g. Cashier"
                    className="w-full rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs font-medium text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/25"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-muted-foreground">
                    Date of birth
                  </label>
                  <button
                    type="button"
                    onClick={() => setDobPickerOpen(true)}
                    className="flex w-full items-center justify-between rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
                  >
                    <span className={dateOfBirth ? 'text-foreground' : 'text-muted-foreground'}>
                      {dateOfBirth ? formatFriendlyDate(dateOfBirth) : 'Select DOB'}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-muted-foreground">
                    Gender
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 px-3 py-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/25"
                  >
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-muted-foreground">
                    Blood group
                  </label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 px-3 py-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/25"
                  >
                    <option value="">Select</option>
                    {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-muted-foreground">
                    Weekly off
                  </label>
                  <select
                    value={weeklyOffDay}
                    onChange={(e) => setWeeklyOffDay(Number(e.target.value))}
                    className="w-full rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 px-3 py-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/25"
                  >
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, idx) => (
                      <option key={d} value={idx}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-muted-foreground">
                  Shift
                </label>
                <select
                  value={shiftId}
                  onChange={(e) => setShiftId(e.target.value)}
                  className="w-full rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#3832B8]/25"
                >
                  <option value="">Default Shift</option>
                  {filteredShifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.startTime}–{s.endTime})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Contact & Emergency */}
            <div className="space-y-2.5 pt-3 border-t border-black/5 dark:border-white/10">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Contact &amp; Emergency
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-muted-foreground">
                    Alternate phone
                  </label>
                  <input
                    type="tel"
                    value={alternatePhone}
                    onChange={(e) => setAlternatePhone(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs font-medium text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/25"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-muted-foreground">
                    Aadhaar / Gov ID
                  </label>
                  <input
                    type="text"
                    value={govIdNumber}
                    onChange={(e) => setGovIdNumber(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs font-medium text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/25"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-muted-foreground">
                  Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, area, city"
                  className="w-full rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs font-medium text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/25"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-muted-foreground">
                    Emergency contact
                  </label>
                  <input
                    type="text"
                    value={emergencyContactName}
                    onChange={(e) => setEmergencyContactName(e.target.value)}
                    placeholder="e.g. Selvi (Wife)"
                    className="w-full rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs font-medium text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/25"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-muted-foreground">
                    Emergency phone
                  </label>
                  <input
                    type="tel"
                    value={emergencyContactPhone}
                    onChange={(e) => setEmergencyContactPhone(e.target.value)}
                    placeholder="Mobile number"
                    className="w-full rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs font-medium text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-[#3832B8]/25"
                  />
                </div>
              </div>
            </div>

            {/* Documents */}
            <div className="space-y-2.5 pt-3 border-t border-black/5 dark:border-white/10">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Documents
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    label: 'Aadhaar card',
                    uploaded: !!govIdPhotoUrl,
                    onFile: async (f: File) => setGovIdPhotoUrl(await fileToDataUrl(f)),
                  },
                  {
                    label: 'Photo',
                    uploaded: !!profilePhotoUrl,
                    onFile: async (f: File) => setProfilePhotoUrl(await fileToDataUrl(f)),
                  },
                  {
                    label: 'Passbook',
                    uploaded: !!bankPassbookUrl,
                    onFile: async (f: File) => setBankPassbookUrl(await fileToDataUrl(f)),
                  },
                ].map((doc) => (
                  <label
                    key={doc.label}
                    className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl p-3 text-center transition ${
                      doc.uploaded
                        ? 'bg-emerald-50/90 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-slate-100/80 text-muted-foreground hover:bg-slate-200/70 dark:bg-slate-800/70'
                    }`}
                  >
                    {doc.uploaded ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Upload className="h-4 w-4 text-[#3832B8] dark:text-indigo-300" />
                    )}
                    <span className="text-[11px] font-semibold text-foreground">
                      {doc.label}
                    </span>
                    <span className="text-[10px]">
                      {doc.uploaded ? 'Uploaded' : 'Tap to upload'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) await doc.onFile(f);
                      }}
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Optional Salary Components */}
            <div className="space-y-2.5 pt-3 border-t border-black/5 dark:border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Optional Earnings &amp; Deductions
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSalaryComponents((prev) => [
                      ...prev,
                      { name: '', type: 'EARNING', amount: '' },
                    ])
                  }
                  className="rounded-full bg-[#3832B8]/10 px-3 py-1 text-[11px] font-semibold text-[#3832B8] hover:bg-[#3832B8]/20 dark:bg-indigo-500/20 dark:text-indigo-200 transition"
                >
                  + Add
                </button>
              </div>
              {salaryComponents.length === 0 ? (
                <p className="text-[11px] text-muted-foreground">
                  No extra earnings or deductions added.
                </p>
              ) : (
                <div className="space-y-2">
                  {salaryComponents.map((comp, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-[1fr_auto_76px_auto] gap-1.5 items-center"
                    >
                      <input
                        placeholder="e.g. HRA / PF"
                        value={comp.name}
                        onChange={(e) => {
                          const next = [...salaryComponents];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setSalaryComponents(next);
                        }}
                        className="rounded-xl bg-slate-100/80 dark:bg-slate-800/70 px-3 py-2 text-xs font-medium focus:outline-none"
                      />
                      <select
                        value={comp.type}
                        onChange={(e) => {
                          const next = [...salaryComponents];
                          next[idx] = { ...next[idx], type: e.target.value };
                          setSalaryComponents(next);
                        }}
                        className="rounded-xl bg-slate-100/80 dark:bg-slate-800/70 px-2 py-2 text-xs font-medium focus:outline-none"
                      >
                        <option value="EARNING">+ Earn</option>
                        <option value="DEDUCTION">- Ded</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        placeholder="₹0"
                        value={comp.amount}
                        onChange={(e) => {
                          const next = [...salaryComponents];
                          next[idx] = { ...next[idx], amount: e.target.value };
                          setSalaryComponents(next);
                        }}
                        className="rounded-xl bg-slate-100/80 dark:bg-slate-800/70 px-2.5 py-2 text-xs font-medium focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSalaryComponents((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Remove"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {error && (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      )}

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-[#3832B8] px-7 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#2f299e] disabled:opacity-50 transition"
        >
          {saving ? 'Saving...' : 'Save staff'}
        </button>
      </div>

      <GlassDatePicker
        open={joinPickerOpen}
        value={joiningDate || new Date().toISOString().slice(0, 10)}
        onChange={setJoiningDate}
        onClose={() => setJoinPickerOpen(false)}
      />
      <GlassDatePicker
        open={dobPickerOpen}
        value={dateOfBirth || '1995-01-01'}
        onChange={setDateOfBirth}
        onClose={() => setDobPickerOpen(false)}
      />
    </form>
  );
};
