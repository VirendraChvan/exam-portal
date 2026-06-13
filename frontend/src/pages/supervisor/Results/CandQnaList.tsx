import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, CheckCircle, XCircle, MinusCircle } from 'lucide-react';
import { resultAPI } from '../../../api/apiClient';
import Spinner from '../../../components/common/Spinner';

interface SubmittedQuestion {
  id: string;
  question: string;
  option1: string; option2: string; option3: string; option4: string;
  correct_ans: string;
  given_ans: string | null;
}

interface CandidateDetail {
  id: string;
  email_id: string;
  name_of_cand: string;
  roll_no: number;
  marks: number;
  submitted_questions: SubmittedQuestion[];
}

export default function CandQnaList() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { resultId: string; candidateId: string; candidateName: string; totalMarks: number };
  const [candidateData, setCandidateData] = useState<CandidateDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!state?.resultId) { navigate(-1); return; }
    resultAPI.getResultDetail(state.resultId)
      .then(res => {
        const cand = res.data.cand_data?.find((c: CandidateDetail) => c.id === state.candidateId);
        setCandidateData(cand || null);
      })
      .catch(() => toast.error('Failed to load Q&A'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spinner size="lg" /></div>;
  if (!candidateData) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Candidate data not found.</div>;

  const questions = candidateData.submitted_questions || [];
  const correct = questions.filter(q => q.given_ans && q.given_ans === q.correct_ans).length;
  const incorrect = questions.filter(q => q.given_ans && q.given_ans !== q.correct_ans).length;
  const unanswered = questions.filter(q => !q.given_ans).length;

  const optionMap: Record<string, string> = { option1: 'A', option2: 'B', option3: 'C', option4: 'D' };
  const optionKeys = ['option1', 'option2', 'option3', 'option4'] as const;

  return (
    <div>
      <div className="flex items-center gap-4 page-header">
        <button className="btn btn-ghost btn-icon" onClick={() => navigate(-1)}><ArrowLeft size={18} /></button>
        <div>
          <h1 className="page-title">{candidateData.name_of_cand}</h1>
          <p className="page-subtitle">Roll #{candidateData.roll_no} · {candidateData.email_id}</p>
        </div>
      </div>

      {/* Score Summary */}
      <div className="grid-4 mb-8">
        {[
          { label: 'Score', value: `${candidateData.marks}/${state.totalMarks}`, color: 'var(--color-primary-400)' },
          { label: 'Correct', value: correct, color: 'var(--color-success)' },
          { label: 'Incorrect', value: incorrect, color: 'var(--color-error)' },
          { label: 'Skipped', value: unanswered, color: 'var(--text-muted)' },
        ].map(s => (
          <div key={s.label} className="stat-card" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 30, fontWeight: 800, color: s.color }}>{s.value}</div>
            <div className="stat-card-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Q&A List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {questions.map((q, idx) => {
          const isCorrect = q.given_ans === q.correct_ans;
          const isSkipped = !q.given_ans;
          let statusColor = isSkipped ? 'var(--text-muted)' : isCorrect ? 'var(--color-success)' : 'var(--color-error)';
          let StatusIcon = isSkipped ? MinusCircle : isCorrect ? CheckCircle : XCircle;

          return (
            <div key={q.id} className="glass-card" style={{ padding: 24, borderLeft: `4px solid ${statusColor}` }}>
              <div className="flex items-center gap-3 mb-4">
                <div style={{ width: 28, height: 28, borderRadius: 7, background: `${statusColor}22`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: statusColor }}>Q{idx + 1}</span>
                </div>
                <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', flex: 1, lineHeight: 1.5 }}>{q.question}</p>
                <StatusIcon size={18} color={statusColor} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {optionKeys.map(optKey => {
                  const optVal = q[optKey];
                  const isCorrectOpt = optKey === q.correct_ans;
                  const isGivenOpt = optKey === q.given_ans;
                  let bg = 'rgba(255,255,255,0.03)';
                  let border = 'var(--border-color)';
                  let color = 'var(--text-secondary)';
                  if (isCorrectOpt) { bg = 'rgba(34,197,94,0.12)'; border = 'rgba(34,197,94,0.35)'; color = '#4ade80'; }
                  if (isGivenOpt && !isCorrect) { bg = 'rgba(239,68,68,0.12)'; border = 'rgba(239,68,68,0.35)'; color = '#f87171'; }

                  return (
                    <div key={optKey} style={{ padding: '8px 14px', borderRadius: 8, background: bg, border: `1px solid ${border}`, color, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 800, opacity: 0.7 }}>{optionMap[optKey]}.</span>
                      <span>{optVal}</span>
                      {isCorrectOpt && <CheckCircle size={12} style={{ marginLeft: 'auto', flexShrink: 0 }} />}
                      {isGivenOpt && !isCorrect && <XCircle size={12} style={{ marginLeft: 'auto', flexShrink: 0 }} />}
                    </div>
                  );
                })}
              </div>
              {isSkipped && (
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <MinusCircle size={12} /> Not attempted
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

