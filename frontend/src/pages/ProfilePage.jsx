import { useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { authApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, PageHeader } from '../components/common/UiKit';
import { formatDateTime, getApiErrorMessage } from '../utils/formatters';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();

  const [profile, setProfile] = useState({
    name: user?.name || '',
    organization: user?.organization || '',
    bio: user?.bio || '',
  });
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authApi.updateProfile(profile);
      setUser(res.data.data.user);
      showToast('Profile updated.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to update profile.'), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await authApi.changePassword(passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      showToast('Password updated.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to update password.'), 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="User Profile & Security"
        subtitle={`Account: ${user?.email} · Role: ${user?.role} · Last login: ${formatDateTime(user?.lastLoginAt)}`}
      />

      <Card className="p-6">
        <h2 className="text-base font-semibold mb-4">Profile Information</h2>
        <form onSubmit={handleProfileSave} className="space-y-4 text-sm">
          <div>
            <label className="block font-medium mb-1">Full Name</label>
            <input
              required
              minLength={2}
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Organization</label>
            <input
              value={profile.organization}
              onChange={(e) => setProfile({ ...profile, organization: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Bio</label>
            <textarea
              rows={3}
              value={profile.bio}
              onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 text-white font-medium"
          >
            {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Profile
          </button>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-semibold mb-4">Change Password</h2>
        <form onSubmit={handlePasswordSave} className="space-y-4 text-sm">
          <div>
            <label className="block font-medium mb-1">Current Password</label>
            <input
              type="password"
              required
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">New Password (min 8 characters)</label>
            <input
              type="password"
              required
              minLength={8}
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white font-medium"
          >
            {savingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
            Update Password
          </button>
        </form>
      </Card>
    </div>
  );
}
