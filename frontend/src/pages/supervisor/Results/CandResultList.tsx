import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ChevronRight, Hash, CheckCircle, XCircle } from 'lucide-react';
import { resultAPI } from '../../../api/apiClient';
import Spinner from '../../../components/common/Spinner';

interface CandidateResult {
  id: string;
  email_id: string;
  name_of_cand: string;
  roll_no: number;
  marks: number;
  submitted_at: string;
}

interface ResultDetail {
  id: string;
  schedule_name: string;
  exam_title: string;
  total_marks: number;
  cand_data: CandidateResult[];
}

export default function CandResultList() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { resultId: string; result: any };
  const [detail, setDetail] = useState<ResultDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!state?.resultId) { navigate(-1); return; }
    resultAPI.getResultDetail(state.resultId)
      .then(res => setDetail(res.data))
      .catch(() => toast.error('Failed to load result detail'))
      .finally(() => setLoading(false));
  }, [state?.resultId]);

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spinner size="lg" /></div>;
  if (!detail) return null;

  // Sort by marks desc
  const sorted = [...detail.cand_data].sort((a, b) => b.marks - a.marks);
  const topScore = sorted[0]?.marks || 0;

  return (
    <div>
      <div className="flex items-center gap-4 page-header">
        <button className="btn btn-ghost btn-icon" onClick={() => navigate(-1)}><ArrowLeft size={18} /></button>
        <div>
          <h1 className="page-title">{detail.schedule_name}</h1>
          <p className="page-subtitle">{detail.exam_title} — {detail.cand_data.length} Submissions</p>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid-3 mb-8">
        <div className="stat-card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>Total Candidates</div>
          <div className="stat-card-value">{detail.cand_data.length}</div>
        </div>
        <div className="stat-card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>Highest Score</div>
          <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--color-success)' }}>{topScore}</div>
        </div>
        <div className="stat-card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>Total Marks</div>
          <div className="stat-card-value">{detail.total_marks}</div>
        </div>
      </div>

      {/* Candidate Score Table */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border-color)' }}>
          <h2 style={{ fontSize: 16, fontWeight: 700 }}>Candidate Scores (Ranked)</h2>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Candidate</th>
              <th>Roll No</th>
              <th>Score</th>
              <th>Percentage</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((c, idx) => {
              const pct = detail.total_marks > 0 ? Math.round((c.marks / detail.total_marks) * 100) : 0;
              const passed = pct >= 40;
              return (
                <tr key={c.id} onClick={() => navigate('qna', { state: { resultId: detail.id, candidateId: c.id, candidateName: c.name_of_cand, totalMarks: detail.total_marks } })} style={{ cursor: 'pointer' }}>
                  <td>
                    <div style={{ width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 13, background: idx === 0 ? 'rgba(245,158,11,0.2)' : idx === 1 ? 'rgba(148,163,184,0.15)' : idx === 2 ? 'rgba(180,83,9,0.15)' : 'transparent', color: idx === 0 ? '#fbbf24' : idx === 1 ? '#94a3b8' : idx === 2 ? '#b45309' : 'var(--text-muted)' }}>
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                    </div>
                  </td>
                  <td><span style={{ fontWeight: 600 }}>{c.name_of_cand}</span></td>
                  <td><span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}><Hash size={13} />{c.roll_no}</span></td>
                  <td><span style={{ fontSize: 16, fontWeight: 800, color: passed ? 'var(--color-success)' : 'var(--color-error)' }}>{c.marks}</span></td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ flex: 1, height: 6, background: 'rgba(255,255,255,0.08)', borderRadius: 99, overflow: 'hidden', maxWidth: 80 }}>
                        <div style={{ height: '100%', borderRadius: 99, width: `${pct}%`, background: passed ? 'var(--color-success)' : 'var(--color-error)', transition: 'width 1s ease' }} />
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 700, color: passed ? 'var(--color-success)' : 'var(--color-error)' }}>{pct}%</span>
                      {passed ? <CheckCircle size={14} color="var(--color-success)" /> : <XCircle size={14} color="var(--color-error)" />}
                    </div>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn btn-ghost btn-sm" style={{ gap: 5 }}>Q&A <ChevronRight size={13} /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

