import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BarChart3, Trash2, ChevronRight, Calendar, Users, Award, Search, X } from 'lucide-react';
import { resultAPI } from '../../../api/apiClient';
import type { RootState } from '../../../store';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import Spinner from '../../../components/common/Spinner';
import { format } from 'date-fns';

interface ResultItem {
  id: string;
  schedule_id: string;
  schedule_name: string;
  scheduled_time: string;
  exam_title: string;
  total_marks: number;
  sv_email_id: string;
  created_at: string;
  candidate_count: number;
}

export default function ResultList() {
  const { user } = useSelector((s: RootState) => s.auth);
  const navigate = useNavigate();
  const [results, setResults] = useState<ResultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<ResultItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    resultAPI.getResults(user)
      .then(res => setResults(res.data || []))
      .catch(() => toast.error('Failed to load results'))
      .finally(() => setLoading(false));
  }, [user]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await resultAPI.deleteResult(deleteTarget.id);
      setResults(p => p.filter(r => r.id !== deleteTarget.id));
      toast.success('Result deleted.');
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Delete failed'); }
    finally { setDeleteTarget(null); }
  };

  const filtered = results.filter(r => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return r.schedule_name?.toLowerCase().includes(q) || r.exam_title?.toLowerCase().includes(q);
  });

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Exam Results</h1>
        <p className="page-subtitle">Review detailed exam results and candidate performance</p>
      </div>

      {/* ── Search Bar ── */}
      <div style={{ marginBottom: 24, position: 'relative', maxWidth: 420 }}>
        <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
        <input
          className="form-input"
          style={{ paddingLeft: 38, paddingRight: searchQuery ? 36 : 12 }}
          placeholder="Search by schedule or exam name..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 2 }}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 80 }}><Spinner size="lg" /></div>
      ) : results.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 80, color: 'var(--text-muted)' }}>
          <BarChart3 size={56} style={{ opacity: 0.25, marginBottom: 16 }} />
          <p style={{ fontSize: 16 }}>No results yet. Results appear here after candidates submit exams.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 80, color: 'var(--text-muted)' }}>
          <Search size={40} style={{ opacity: 0.25, marginBottom: 16 }} />
          <p style={{ fontSize: 15 }}>No results match "<strong>{searchQuery}</strong>"</p>
          <button className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={() => setSearchQuery('')}>
            Clear search
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map(r => (
            <div
              key={r.id}
              className="glass-card glass-card-hover"
              style={{ padding: '20px 24px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 20 }}
              onClick={() => navigate('CandList', { state: { resultId: r.id, result: r } })}
            >
              <div style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(249,115,22,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <BarChart3 size={22} color="var(--color-primary-400)" />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: 15, fontWeight: 700 }}>{r.schedule_name}</h3>
                  <span className="badge badge-primary">{r.exam_title}</span>
                </div>
                <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Calendar size={13} /> {r.scheduled_time ? format(new Date(r.scheduled_time), 'dd MMM yyyy') : '—'}
                  </span>
                  <span style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Users size={13} /> {r.candidate_count} Submitted
                  </span>
                  <span style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Award size={13} /> Total: {r.total_marks} marks
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-danger btn-sm" onClick={e => { e.stopPropagation(); setDeleteTarget(r); }} style={{ gap: 6 }}>
                  <Trash2 size={13} /> Delete
                </button>
                <button className="btn btn-ghost btn-sm" style={{ gap: 6 }}>View <ChevronRight size={13} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete Result"
        message={`Permanently delete result for "${deleteTarget?.schedule_name}"? All candidate scores will be lost.`}
        confirmLabel="Delete Result"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
