import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  Users, Trash2, Search, Plus, Building2, Mail,
  Phone, LogOut, Zap, BarChart3
} from 'lucide-react';
import { adminAPI } from '../../api/apiClient';
import { clearAuth } from '../../store/authSlice';
import type { RootState } from '../../store';
import { useNavigate } from 'react-router-dom';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Spinner from '../../components/common/Spinner';

interface Supervisor {
  id: string;
  email_id: string;
  name_of_sv: string;
  org_name: string;
  contact_number: string;
  photo: string;
  created_by: string;
  created_at: string;
}

export default function AdminPanel() {
  const { user } = useSelector((s: RootState) => s.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [candidateCount, setCandidateCount] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Supervisor | null>(null);

  const [form, setForm] = useState({ name: '', org: '', email: '', password: '', contact: '' });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await adminAPI.getSupervisors(user);
      setSupervisors(res.data.Sv_list || []);
      setCandidateCount(res.data.candidateCount || 0);
    } catch { toast.error('Failed to load supervisors'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.org || !form.email || !form.password || !form.contact) {
      toast.error('All fields are required'); return;
    }
    setCreating(true);
    try {
      const fd = new FormData();
      fd.append('EmailId', form.email);
      fd.append('Password', form.password);
      fd.append('createdby', user!);
      fd.append('nameofuser', form.name);
      fd.append('org', form.org);
      fd.append('ContactNumber', form.contact);
      if (photoFile) fd.append('photo', photoFile);
      const res = await adminAPI.createSupervisor(fd);
      setSupervisors(p => [res.data.newSv, ...p]);
      setForm({ name: '', org: '', email: '', password: '', contact: '' });
      setPhotoFile(null); setShowForm(false);
      toast.success('Supervisor created! Welcome email sent.');
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed to create supervisor'); }
    finally { setCreating(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminAPI.deleteSupervisor(deleteTarget.email_id);
      setSupervisors(p => p.filter(s => s.id !== deleteTarget.id));
      toast.success('Supervisor and all associated data deleted.');
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Delete failed'); }
    finally { setDeleteTarget(null); }
  };

  const handleLogout = () => {
    dispatch(clearAuth()); navigate('/');
  };

  const filtered = supervisors.filter(s =>
    s.name_of_sv.toLowerCase().includes(search.toLowerCase()) ||
    s.email_id.toLowerCase().includes(search.toLowerCase()) ||
    s.org_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-page)' }}>
      {/* Top Nav */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(15,17,23,0.9)', backdropFilter: 'blur(16px)',
        borderBottom: '1px solid var(--border-color)', padding: '0 32px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 64,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, var(--color-primary-500), var(--color-primary-600))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Zap size={16} color="#fff" fill="#fff" />
          </div>
          <span style={{ fontSize: 18, fontWeight: 800, fontFamily: 'var(--font-display)', background: 'linear-gradient(135deg, #fff, var(--color-primary-300))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>viro.exam</span>
          <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: 'rgba(249,115,22,0.15)', color: 'var(--color-primary-400)', border: '1px solid rgba(249,115,22,0.25)', marginLeft: 8 }}>SUPER ADMIN</span>
        </div>
        <button className="btn btn-ghost" onClick={handleLogout} style={{ gap: 8 }}>
          <LogOut size={16} /> Logout
        </button>
      </nav>

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '40px 24px' }}>
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="page-title">Admin Panel</h1>
            <p className="page-subtitle">Manage supervisors and monitor platform statistics</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowForm(s => !s)} style={{ gap: 8 }}>
            <Plus size={16} /> {showForm ? 'Cancel' : 'Add Supervisor'}
          </button>
        </div>

        {/* Stats */}
        <div className="grid-2 mb-8">
          <div className="stat-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 44, height: 44, borderRadius: 10, background: 'rgba(249,115,22,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Users size={22} color="var(--color-primary-400)" />
              </div>
              <div>
                <div className="stat-card-value">{supervisors.length}</div>
                <div className="stat-card-label">Total Supervisors</div>
              </div>
            </div>
          </div>
          <div className="stat-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 44, height: 44, borderRadius: 10, background: 'rgba(59,130,246,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BarChart3 size={22} color="var(--color-accent-400)" />
              </div>
              <div>
                <div style={{ fontSize: 36, fontWeight: 800, fontFamily: 'var(--font-display)', background: 'linear-gradient(135deg, var(--color-accent-400), var(--color-accent-300))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>{candidateCount}</div>
                <div className="stat-card-label">Total Candidates</div>
              </div>
            </div>
          </div>
        </div>

        {/* Create Form */}
        {showForm && (
          <div className="glass-card mb-8 animate-slide-up" style={{ padding: 32 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 24 }}>Create Supervisor Account</h2>
            <form onSubmit={handleCreate}>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Supervisor Name</label>
                  <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Full name" />
                </div>
                <div className="form-group">
                  <label className="form-label">Organization / School</label>
                  <input className="form-input" value={form.org} onChange={e => setForm(f => ({ ...f, org: e.target.value }))} placeholder="Organization name" />
                </div>
                <div className="form-group">
                  <label className="form-label">Email ID</label>
                  <input className="form-input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="supervisor@example.com" />
                </div>
                <div className="form-group">
                  <label className="form-label">Password</label>
                  <input className="form-input" type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder="Min 6 chars, letter+number+symbol" />
                </div>
                <div className="form-group">
                  <label className="form-label">Contact Number</label>
                  <input className="form-input" value={form.contact} onChange={e => setForm(f => ({ ...f, contact: e.target.value }))} placeholder="+91 98765 43210" />
                </div>
                <div className="form-group">
                  <label className="form-label">Profile Photo (optional)</label>
                  <input className="form-input" type="file" accept="image/*" onChange={e => setPhotoFile(e.target.files?.[0] || null)} style={{ padding: 8 }} />
                </div>
              </div>
              <div className="flex gap-3">
                <button type="submit" className="btn btn-primary" disabled={creating} style={{ gap: 8 }}>
                  {creating ? <Spinner size="sm" /> : <><Plus size={16} /> Create Supervisor</>}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
              </div>
            </form>
          </div>
        )}

        {/* Supervisor List */}
        <div className="glass-card" style={{ overflow: 'hidden' }}>
          <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <h2 style={{ fontSize: 17, fontWeight: 700 }}>Supervisors ({filtered.length})</h2>
            <div className="search-box" style={{ width: 260 }}>
              <Search size={15} className="search-icon" />
              <input className="form-input" placeholder="Search supervisors..." value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 36 }} />
            </div>
          </div>

          {loading ? (
            <div style={{ padding: 60, textAlign: 'center' }}><Spinner size="lg" /></div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-muted)' }}>
              <Users size={48} style={{ opacity: 0.3, marginBottom: 12 }} />
              <p>No supervisors found.</p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Supervisor</th>
                    <th>Organization</th>
                    <th>Email</th>
                    <th>Contact</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(sv => (
                    <tr key={sv.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <img
                            src={sv.photo?.startsWith('uploads/') ? `/uploads/${sv.photo.replace('uploads/', '')}` : `/${sv.photo}`}
                            alt={sv.name_of_sv}
                            className="avatar avatar-sm"
                            onError={e => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(sv.name_of_sv)}&background=f97316&color=fff`; }}
                          />
                          <span style={{ fontWeight: 600 }}>{sv.name_of_sv}</span>
                        </div>
                      </td>
                      <td><div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Building2 size={14} style={{ color: 'var(--text-muted)' }} />{sv.org_name}</div></td>
                      <td><div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Mail size={14} style={{ color: 'var(--text-muted)' }} />{sv.email_id}</div></td>
                      <td><div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Phone size={14} style={{ color: 'var(--text-muted)' }} />{sv.contact_number}</div></td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(sv)} style={{ gap: 6 }}>
                          <Trash2 size={14} /> Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete Supervisor"
        message={`This will permanently delete "${deleteTarget?.name_of_sv}" and ALL their associated exams, candidates, and results. This action cannot be undone.`}
        confirmLabel="Delete Everything"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
