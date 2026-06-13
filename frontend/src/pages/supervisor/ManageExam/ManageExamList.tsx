import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  BookOpen, Plus, Trash2, Settings, Search,
  FileText, HelpCircle, ChevronRight, Clock
} from 'lucide-react';
import { examAPI } from '../../../api/apiClient';
import type { RootState } from '../../../store';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import Spinner from '../../../components/common/Spinner';

interface ExamItem {
  id: string;
  exam_title: string;
  exam_type: string;
  exam_desc: string;
  exam_duration: number;
  mark_per_que: number;
  question_count: number;
  created_at: string;
}

export default function ManageExamList() {
  const { user } = useSelector((s: RootState) => s.auth);
  const navigate = useNavigate();
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ExamItem | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamDesc, setNewExamDesc] = useState('');

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await examAPI.getExams(user);
      setExams(res.data || []);
    } catch { toast.error('Failed to load exams'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExamTitle.trim()) { toast.error('Exam title is required'); return; }
    // Frontend duplicate check (case-insensitive)
    const duplicate = exams.some(e => e.exam_title.trim().toLowerCase() === newExamTitle.trim().toLowerCase());
    if (duplicate) { toast.error(`An exam titled "${newExamTitle}" already exists.`); return; }
    setCreating(true);
    try {
      const fd = new FormData();
      fd.append('examTitle', newExamTitle);
      fd.append('examDesc', newExamDesc);
      fd.append('createdby', user!);
      const res = await examAPI.addExam(fd);
      setExams(p => [res.data.exam, ...p]);
      setNewExamTitle(''); setNewExamDesc(''); setShowCreate(false);
      toast.success('Exam created!');
      navigate(`${res.data.exam.id}`);
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed to create exam'); }
    finally { setCreating(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await examAPI.deleteExam(deleteTarget.id);
      setExams(p => p.filter(e => e.id !== deleteTarget.id));
      toast.success('Exam deleted.');
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Delete failed'); }
    finally { setDeleteTarget(null); }
  };

  const filtered = exams.filter(e =>
    e.exam_title.toLowerCase().includes(search.toLowerCase()) ||
    (e.exam_type || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Manage Exams</h1>
          <p className="page-subtitle">Create and manage your question banks</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(s => !s)} style={{ gap: 8 }}>
          <Plus size={16} /> New Exam
        </button>
      </div>

      {/* Create Form */}
      {showCreate && (
        <div className="glass-card animate-slide-up mb-8" style={{ padding: 28 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Create New Exam</h3>
          <form onSubmit={handleCreate}>
            <div className="form-group">
              <label className="form-label">Exam Title</label>
              <input className="form-input" value={newExamTitle} onChange={e => setNewExamTitle(e.target.value)} placeholder="e.g. Computer Science Mid-Term 2024" />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-textarea" value={newExamDesc} onChange={e => setNewExamDesc(e.target.value)} placeholder="Brief description of this exam..." rows={3} />
            </div>
            <div className="flex gap-3">
              <button type="submit" className="btn btn-primary" disabled={creating} style={{ gap: 8 }}>
                {creating ? <Spinner size="sm" /> : <><Plus size={15} /> Create Exam</>}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Search */}
      <div className="search-box mb-6">
        <Search size={15} className="search-icon" />
        <input className="form-input" style={{ paddingLeft: 36 }} placeholder="Search exams..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 80 }}><Spinner size="lg" /></div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 80, color: 'var(--text-muted)' }}>
          <BookOpen size={56} style={{ opacity: 0.25, marginBottom: 16 }} />
          <p style={{ fontSize: 16, marginBottom: 8 }}>No exams yet</p>
          <p style={{ fontSize: 13 }}>Create your first exam using the button above.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map(exam => (
            <div
              key={exam.id}
              className="glass-card glass-card-hover"
              style={{ padding: '20px 24px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 20 }}
              onClick={() => navigate(`${exam.id}`)}
            >
              <div style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(249,115,22,0.12)', border: '1px solid rgba(249,115,22,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <BookOpen size={22} color="var(--color-primary-400)" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{exam.exam_title}</h3>
                  {exam.exam_type && <span className="badge badge-primary" style={{ fontSize: 11 }}>{exam.exam_type}</span>}
                </div>
                <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <HelpCircle size={13} /> {exam.question_count} Questions
                  </span>
                  {exam.exam_duration && (
                    <span style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Clock size={13} /> {exam.exam_duration} min
                    </span>
                  )}
                  {exam.mark_per_que && (
                    <span style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <FileText size={13} /> {exam.mark_per_que} mark/Q
                    </span>
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={e => { e.stopPropagation(); setDeleteTarget(exam); }}
                  style={{ gap: 6 }}
                >
                  <Trash2 size={13} /> Delete
                </button>
                <button className="btn btn-ghost btn-sm" style={{ gap: 6 }}>
                  <Settings size={13} /> Manage <ChevronRight size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete Exam"
        message={`Delete "${deleteTarget?.exam_title}"? This will also delete all questions and any associated images. This cannot be undone.`}
        confirmLabel="Delete Exam"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
