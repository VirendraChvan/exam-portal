import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  Users, Plus, Trash2, Upload, Search, Edit3,
  Mail, Hash, CheckCircle, X
} from 'lucide-react';
import { candidateAPI, signupAPI } from '../../../api/apiClient';
import type { RootState } from '../../../store';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import Spinner from '../../../components/common/Spinner';

interface Candidate {
  id: string;
  email_id: string;
  name_of_cand: string;
  roll_no: number;
  photo: string;
  created_by: string;
  created_at: string;
}

export default function ManageCandidate() {
  const { user } = useSelector((s: RootState) => s.auth);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Candidate | null>(null);
  const [editTarget, setEditTarget] = useState<Candidate | null>(null);
  const [editPhoto, setEditPhoto] = useState<File | null>(null);
  const [updating, setUpdating] = useState(false);

  const [form, setForm] = useState({ name: '', email: '', password: '', rollNo: '' });
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await candidateAPI.getCandidates(user);
      setCandidates(res.data || []);
    } catch { toast.error('Failed to load candidates'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.password || !form.rollNo) { toast.error('All fields required'); return; }
    setCreating(true);
    try {
      const fd = new FormData();
      fd.append('EmailId', form.email);
      fd.append('Password', form.password);
      fd.append('createdby', user!);
      fd.append('nameofCand', form.name);
      fd.append('rollNo', form.rollNo);
      if (photoFile) fd.append('photo', photoFile);
      const res = await signupAPI.createAccount(fd);
      setCandidates(p => [res.data.candidate, ...p]);
      setForm({ name: '', email: '', password: '', rollNo: '' });
      setPhotoFile(null); setShowCreate(false);
      toast.success('Candidate added! Welcome email sent.');
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed to create candidate'); }
    finally { setCreating(false); }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await candidateAPI.uploadCandidatesExcel(user!, file);
      toast.success(`${res.data.created_count} candidates added! ${res.data.skipped_count} skipped (duplicate).`);
      load();
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Upload failed'); }
    finally { setUploading(false); e.target.value = ''; }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await candidateAPI.deleteCandidate(deleteTarget.email_id);
      setCandidates(p => p.filter(c => c.id !== deleteTarget.id));
      toast.success('Candidate deleted.');
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Delete failed'); }
    finally { setDeleteTarget(null); }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setUpdating(true);
    try {
      const fd = new FormData();
      if (editTarget.name_of_cand) fd.append('nameofCand', editTarget.name_of_cand);
      if (editTarget.roll_no) fd.append('rollNo', editTarget.roll_no.toString());
      if (editPhoto) fd.append('photo', editPhoto);
      const res = await candidateAPI.updateCandidate(editTarget.email_id, fd);
      setCandidates(p => p.map(c => c.id === editTarget.id ? res.data.updatedCandidate : c));
      setEditTarget(null); setEditPhoto(null);
      toast.success('Candidate updated!');
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Update failed'); }
    finally { setUpdating(false); }
  };

  const filtered = candidates.filter(c =>
    c.name_of_cand.toLowerCase().includes(search.toLowerCase()) ||
    c.email_id.toLowerCase().includes(search.toLowerCase()) ||
    c.roll_no.toString().includes(search)
  );

  return (
    <div>
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Manage Candidates</h1>
          <p className="page-subtitle">Register and manage exam candidates</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <label className="btn btn-ghost" style={{ cursor: 'pointer', gap: 8 }}>
            {uploading ? <Spinner size="sm" /> : <><Upload size={15} /> Excel Upload</>}
            <input type="file" accept=".xlsx,.xls" style={{ display: 'none' }} onChange={handleExcelUpload} disabled={uploading} />
          </label>
          <button className="btn btn-primary" onClick={() => setShowCreate(s => !s)} style={{ gap: 8 }}>
            <Plus size={15} /> Add Candidate
          </button>
        </div>
      </div>

      {/* Stats Pill */}
      <div style={{ marginBottom: 24 }}>
        <span className="info-pill"><Users size={15} /> {candidates.length} Candidates Registered</span>
      </div>

      {/* Create Form */}
      {showCreate && (
        <div className="glass-card animate-slide-up mb-8" style={{ padding: 28 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Register New Candidate</h3>
          <form onSubmit={handleCreate}>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Candidate full name" />
              </div>
              <div className="form-group">
                <label className="form-label">Roll Number</label>
                <input className="form-input" type="number" value={form.rollNo} onChange={e => setForm(f => ({ ...f, rollNo: e.target.value }))} placeholder="e.g. 101" />
              </div>
              <div className="form-group">
                <label className="form-label">Email ID</label>
                <input className="form-input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="candidate@example.com" />
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <input className="form-input" type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder="Min 6 chars, letter+number+symbol" />
              </div>
              <div className="form-group">
                <label className="form-label">Photo (optional)</label>
                <input className="form-input" type="file" accept="image/*" onChange={e => setPhotoFile(e.target.files?.[0] || null)} style={{ padding: 8 }} />
              </div>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="btn btn-primary" disabled={creating} style={{ gap: 8 }}>
                {creating ? <Spinner size="sm" /> : <><Plus size={15} /> Add Candidate</>}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Search */}
      <div className="search-box mb-6">
        <Search size={15} className="search-icon" />
        <input className="form-input" style={{ paddingLeft: 36 }} placeholder="Search by name, email, or roll number..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 80 }}><Spinner size="lg" /></div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 80, color: 'var(--text-muted)' }}>
          <Users size={56} style={{ opacity: 0.25, marginBottom: 16 }} />
          <p style={{ fontSize: 16, marginBottom: 8 }}>No candidates yet</p>
          <p style={{ fontSize: 13 }}>Add candidates manually or upload an Excel file.</p>
        </div>
      ) : (
        <div className="glass-card" style={{ overflow: 'hidden' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Roll No</th>
                <th>Email</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(c => (
                <tr key={c.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <img
                        src={c.photo?.startsWith('uploads/') ? `/uploads/${c.photo.replace('uploads/', '')}` : `/${c.photo}`}
                        alt={c.name_of_cand}
                        className="avatar avatar-sm"
                        onError={e => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(c.name_of_cand)}&background=3b82f6&color=fff`; }}
                      />
                      <span style={{ fontWeight: 600 }}>{c.name_of_cand}</span>
                    </div>
                  </td>
                  <td><span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Hash size={13} style={{ color: 'var(--text-muted)' }} />{c.roll_no}</span></td>
                  <td><span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Mail size={13} style={{ color: 'var(--text-muted)' }} />{c.email_id}</span></td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => { setEditTarget(c); setEditPhoto(null); }} style={{ gap: 6 }}><Edit3 size={13} /> Edit</button>
                      <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(c)} style={{ gap: 6 }}><Trash2 size={13} /> Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit Modal */}
      {editTarget && (
        <div className="modal-overlay" onClick={() => setEditTarget(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-6">
              <h3 style={{ fontSize: 17, fontWeight: 700 }}>Edit Candidate</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setEditTarget(null)}><X size={16} /></button>
            </div>
            <form onSubmit={handleUpdate}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input className="form-input" value={editTarget.name_of_cand} onChange={e => setEditTarget(t => t ? { ...t, name_of_cand: e.target.value } : t)} />
              </div>
              <div className="form-group">
                <label className="form-label">Roll Number</label>
                <input className="form-input" type="number" value={editTarget.roll_no} onChange={e => setEditTarget(t => t ? { ...t, roll_no: parseInt(e.target.value) } : t)} />
              </div>
              <div className="form-group">
                <label className="form-label">Replace Photo</label>
                <input className="form-input" type="file" accept="image/*" onChange={e => setEditPhoto(e.target.files?.[0] || null)} style={{ padding: 8 }} />
              </div>
              <div className="flex gap-3">
                <button type="submit" className="btn btn-primary" disabled={updating} style={{ gap: 8 }}>
                  {updating ? <Spinner size="sm" /> : <><CheckCircle size={15} /> Save Changes</>}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setEditTarget(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete Candidate"
        message={`Permanently delete "${deleteTarget?.name_of_cand}" (Roll #${deleteTarget?.roll_no})? Their login account and photo will also be removed.`}
        confirmLabel="Delete Candidate"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
