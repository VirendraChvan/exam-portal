import { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { Save, Camera, Mail, Building2, Phone } from 'lucide-react';
import { profileAPI } from '../../../api/apiClient';
import type { RootState } from '../../../store';
import { setAuth } from '../../../store/authSlice';
import Spinner from '../../../components/common/Spinner';

interface SVProfile {
  id: string;
  email_id: string;
  name_of_sv: string;
  org_name: string;
  contact_number: string;
  photo: string;
  created_by: string;
}

export default function ProfileManage() {
  const { user } = useSelector((s: RootState) => s.auth);
  const dispatch = useDispatch();
  const [profile, setProfile] = useState<SVProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', org: '' });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    profileAPI.getProfile(user)
      .then(res => {
        setProfile(res.data);
        setForm({ name: res.data.name_of_sv, org: res.data.org_name });
      })
      .catch(() => toast.error('Failed to load profile'))
      .finally(() => setLoading(false));
  }, [user]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      if (form.name) fd.append('nameofsv', form.name);
      if (form.org) fd.append('orgName', form.org);
      if (photoFile) fd.append('photo', photoFile);
      const res = await profileAPI.updateProfile(user!, fd);
      const updated = res.data.updatedsv;
      setProfile(p => p ? { ...p, ...updated } : p);
      // Update Redux store
      dispatch(setAuth({ nameofsv: updated.name_of_sv, orgName: updated.org_name, photo: updated.photo }));
      toast.success('Profile updated!');
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Update failed'); }
    finally { setSaving(false); }
  };

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spinner size="lg" /></div>;
  if (!profile) return null;

  const avatarSrc = preview
    || (profile.photo?.startsWith('uploads/')
      ? `/uploads/${profile.photo.replace('uploads/', '')}`
      : `/${profile.photo}`)
    || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.name_of_sv)}&background=f97316&color=fff`;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Profile Settings</h1>
        <p className="page-subtitle">Manage your supervisor profile information</p>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Profile Card */}
        <div className="glass-card" style={{ padding: 32 }}>
          {/* Avatar */}
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <img
                src={avatarSrc}
                alt={profile.name_of_sv}
                className="avatar avatar-xl"
                onError={e => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.name_of_sv)}&background=f97316&color=fff`; }}
                style={{ width: 100, height: 100 }}
              />
              <label style={{ position: 'absolute', bottom: 0, right: 0, width: 32, height: 32, borderRadius: '50%', background: 'var(--color-primary-500)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', border: '2px solid var(--bg-sidebar)' }}>
                <Camera size={14} color="#fff" />
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoChange} id="profile-photo-input" />
              </label>
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 800, marginTop: 16, marginBottom: 4 }}>{profile.name_of_sv}</h2>
            <span className="badge badge-primary">Supervisor</span>
          </div>

          {/* Info Items */}
          {[
            { icon: Mail, label: 'Email', value: profile.email_id },
            { icon: Building2, label: 'Organization', value: profile.org_name },
            { icon: Phone, label: 'Contact', value: profile.contact_number },
          ].map(item => (
            <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 0', borderBottom: '1px solid var(--border-color)' }}>
              <div style={{ width: 36, height: 36, borderRadius: 9, background: 'rgba(249,115,22,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <item.icon size={16} color="var(--color-primary-400)" />
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5 }}>{item.label}</div>
                <div style={{ fontSize: 14, color: 'var(--text-primary)', fontWeight: 500 }}>{item.value || '—'}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Edit Form */}
        <div className="glass-card" style={{ padding: 32 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 24 }}>Edit Profile</h2>
          <form onSubmit={handleSave}>
            <div className="form-group">
              <label className="form-label">Display Name</label>
              <input
                id="profile-name-input"
                className="form-input"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="Your full name"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Organization / Institution</label>
              <input
                id="profile-org-input"
                className="form-input"
                value={form.org}
                onChange={e => setForm(f => ({ ...f, org: e.target.value }))}
                placeholder="Your organization name"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Profile Photo</label>
              <label className="btn btn-ghost w-full" style={{ cursor: 'pointer', gap: 8, justifyContent: 'flex-start' }}>
                <Camera size={15} /> {photoFile ? photoFile.name : 'Choose new photo...'}
                <input id="profile-photo-input-2" type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoChange} />
              </label>
              {preview && (
                <img src={preview} alt="Preview" style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', marginTop: 10, border: '2px solid var(--color-primary-500)' }} />
              )}
            </div>
            <button type="submit" className="btn btn-primary w-full btn-lg" disabled={saving} id="save-profile-btn" style={{ gap: 8 }}>
              {saving ? <Spinner size="sm" /> : <><Save size={16} /> Save Changes</>}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
