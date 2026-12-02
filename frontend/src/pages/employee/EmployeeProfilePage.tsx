import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Button, Card } from '../../components/ui/Primitives';

export const EmployeeProfilePage: React.FC = () => {
  const [profile, setProfile] = useState<any>(null);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get('/employees/me/profile').then((res) => {
      setProfile(res.data);
      setPhone(res.data.phone || '');
      setAddress(res.data.address || '');
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    await api.patch('/employees/me/profile', { phone, address });
    setSaved(true);
  };

  if (!profile) return <div className="p-6 text-sm text-muted-foreground">Loading...</div>;

  return (
    <Card className="max-w-xl p-6 space-y-4">
      <div>
        <h2 className="text-lg font-bold">{profile.fullName}</h2>
        <p className="text-sm text-muted-foreground">
          {profile.employeeCode} • {profile.designation} • {profile.department?.name}
        </p>
      </div>
      <form onSubmit={handleSave} className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-medium">Phone</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Address</label>
          <textarea
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
        </div>
        {saved && <p className="text-xs text-emerald-600">Profile updated successfully.</p>}
        <Button type="submit">Update Profile</Button>
      </form>
    </Card>
  );
};
