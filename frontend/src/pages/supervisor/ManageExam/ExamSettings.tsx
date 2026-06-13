import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Plus, Trash2, Upload, Save,
  Settings, BookOpen, CheckCircle, X, Edit3, Eye, EyeOff, Sparkles
} from 'lucide-react';
import { examAPI } from '../../../api/apiClient';
import api from '../../../api/apiClient';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import Spinner from '../../../components/common/Spinner';
import AIUploadModal from './AIUploadModal';

interface Question {
  id: string;
  question: string;
  que_trans: string;
  option1: string; option2: string; option3: string; option4: string;
  option1t: string; option2t: string; option3t: string; option4t: string;
  ans: string;
  photo?: string | null;
}

interface ExamData {
  id: string;
  exam_title: string;
  exam_desc: string;
  exam_lang: string;
  exam_duration: number;
  mark_per_que: number;
  created_by: string;
  questions: Question[];
}



const emptyQ = () => ({
  question: '', que_trans: '',
  option1: '', option2: '', option3: '', option4: '',
  option1t: '', option2t: '', option3t: '', option4t: '',
  ans: '', photo: null as File | null,
});

export default function ExamSettings() {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const [exam, setExam] = useState<ExamData | null>(null);
  const [loading, setLoading] = useState(true);

  // Settings form
  const [settingsMode, setSettingsMode] = useState(false);
  const [settings, setSettings] = useState({ examTitle: '', examDuration: '', MarkPerQue: '', examlang: '' });
  const [savingSettings, setSavingSettings] = useState(false);

  // Add question
  const [showAddQ, setShowAddQ] = useState(false);
  const [newQ, setNewQ] = useState(emptyQ());
  const [addingQ, setAddingQ] = useState(false);
  const [showTrans, setShowTrans] = useState(false);

  // Upload Excel
  const [uploading, setUploading] = useState(false);
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  // AI Upload
  const [showAIModal, setShowAIModal] = useState(false);

  // Delete
  const [deleteQ, setDeleteQ] = useState<Question | null>(null);

  // Edit question
  const [editQ, setEditQ] = useState<Question | null>(null);
  const [editPhoto, setEditPhoto] = useState<File | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/exam/${examId}`);
      const data = res.data;
      setExam(data);
      setSettings({
        examTitle: data.exam_title || '',
        examDuration: data.exam_duration?.toString() || '',
        MarkPerQue: data.mark_per_que?.toString() || '',
        examlang: data.exam_lang || '',
      });
    } catch { toast.error('Failed to load exam'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [examId]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const fd = new FormData();
      if (settings.examTitle) fd.append('examTitle', settings.examTitle);
      if (settings.examDuration) fd.append('examDuration', settings.examDuration);
      if (settings.MarkPerQue) fd.append('MarkPerQue', settings.MarkPerQue);
      if (settings.examlang) fd.append('examlang', settings.examlang);
      const res = await examAPI.updateExam(examId!, fd);
      setExam(p => p ? { ...p, ...res.data.exam } : p);
      setSettingsMode(false);
      toast.success('Exam settings updated!');
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Update failed'); }
    finally { setSavingSettings(false); }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQ.question || !newQ.option1 || !newQ.option2 || !newQ.option3 || !newQ.option4 || !newQ.ans) {
      toast.error('Question, all options, and correct answer are required'); return;
    }
    setAddingQ(true);
    try {
      const fd = new FormData();
      fd.append('question', newQ.question); fd.append('que_trans', newQ.que_trans);
      fd.append('option1', newQ.option1); fd.append('option2', newQ.option2);
      fd.append('option3', newQ.option3); fd.append('option4', newQ.option4);
      fd.append('option1t', newQ.option1t); fd.append('option2t', newQ.option2t);
      fd.append('option3t', newQ.option3t); fd.append('option4t', newQ.option4t);
      fd.append('ans', newQ.ans);
      if (newQ.photo) fd.append('photo', newQ.photo);
      const res = await examAPI.addQuestion(examId!, fd);
      setExam(p => p ? { ...p, questions: [...p.questions, res.data.newQue] } : p);
      setNewQ(emptyQ()); setShowAddQ(false);
      toast.success('Question added!');
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed to add question'); }
    finally { setAddingQ(false); }
  };

  const handleExcelUpload = async (file: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await examAPI.uploadQuestionsExcel(examId!, file);
      toast.success(`${res.data.addedQuestions.length} questions uploaded!`);
      setShowExcelModal(false);
      load();
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Upload failed'); }
    finally { setUploading(false); }
  };

  const handleExcelFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleExcelUpload(file);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.name.match(/\.xlsx?$/i)) { toast.error('Please upload an Excel file (.xlsx or .xls)'); return; }
    await handleExcelUpload(file);
  };

  const handleDeleteQuestion = async () => {
    if (!deleteQ) return;
    try {
      await examAPI.deleteQuestion(examId!, deleteQ.id);
      setExam(p => p ? { ...p, questions: p.questions.filter(q => q.id !== deleteQ.id) } : p);
      toast.success('Question deleted.');
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Delete failed'); }
    finally { setDeleteQ(null); }
  };

  const handleUpdateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editQ) return;
    try {
      const fd = new FormData();
      fd.append('question', editQ.question); fd.append('que_trans', editQ.que_trans);
      fd.append('option1', editQ.option1); fd.append('option2', editQ.option2);
      fd.append('option3', editQ.option3); fd.append('option4', editQ.option4);
      fd.append('option1t', editQ.option1t); fd.append('option2t', editQ.option2t);
      fd.append('option3t', editQ.option3t); fd.append('option4t', editQ.option4t);
      fd.append('ans', editQ.ans);
      if (editPhoto) fd.append('photo', editPhoto);
      const res = await examAPI.updateQuestion(examId!, editQ.id, fd);
      setExam(p => p ? { ...p, questions: p.questions.map(q => q.id === editQ.id ? res.data.updatedQuestion : q) } : p);
      setEditQ(null); setEditPhoto(null);
      toast.success('Question updated!');
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Update failed'); }
  };

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spinner size="lg" /></div>;
  if (!exam) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Exam not found.</div>;


  return (
    <div>
      {/* Header */}
      <div className="page-header flex items-center gap-4 mb-8">
        <button className="btn btn-ghost btn-icon" onClick={() => navigate(-1)}><ArrowLeft size={18} /></button>
        <div style={{ flex: 1 }}>
          <h1 className="page-title">{exam.exam_title}</h1>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
            {exam.exam_duration > 0 && <span className="badge badge-secondary">{exam.exam_duration} min</span>}
            {exam.mark_per_que > 0 && <span className="badge badge-accent">{exam.mark_per_que} mark/Q</span>}
            <span className="badge badge-secondary">{exam.questions.length} Questions</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            className="btn btn-ghost"
            style={{ cursor: 'pointer', gap: 8 }}
            onClick={() => setShowExcelModal(true)}
          >
            <Upload size={15} /> Excel Upload
          </button>
          <button
            className="btn btn-outline"
            style={{
              gap: 8,
              background: 'linear-gradient(135deg, rgba(249,115,22,0.08), rgba(59,130,246,0.06))',
              borderColor: 'rgba(249,115,22,0.35)',
              color: 'var(--color-primary-300)',
            }}
            onClick={() => setShowAIModal(true)}
          >
            <Sparkles size={15} /> Upload Questions with AI
          </button>
          <button className="btn btn-outline" onClick={() => setSettingsMode(s => !s)} style={{ gap: 8 }}>
            <Settings size={15} /> {settingsMode ? 'Cancel' : 'Settings'}
          </button>
          <button className="btn btn-primary" onClick={() => setShowAddQ(s => !s)} style={{ gap: 8 }}>
            <Plus size={15} /> Add Question
          </button>
        </div>
      </div>

      {/* Excel Upload Modal */}
      {showExcelModal && (
        <div className="modal-overlay" onClick={() => { if (!uploading) setShowExcelModal(false); }}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 500 }}>
            <div className="flex justify-between items-center mb-6">
              <h3 style={{ fontSize: 17, fontWeight: 700 }}>Upload Questions via Excel</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowExcelModal(false)} disabled={uploading}>
                <X size={16} />
              </button>
            </div>

            {/* Sample Download */}
            <div style={{ background: 'rgba(59,130,246,0.07)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 10, padding: '14px 18px', marginBottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 3 }}>Download Sample Sheet</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Use this template to prepare your questions correctly</div>
              </div>
              <a
                href="/api/static/sample_questions.xlsx"
                download="sample_questions.xlsx"
                className="btn btn-accent btn-sm"
                style={{ gap: 6, flexShrink: 0, textDecoration: 'none' }}
              >
                <Upload size={13} style={{ transform: 'rotate(180deg)' }} /> Download
              </a>
            </div>

            {/* Drag & Drop Zone */}
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              style={{
                border: `2px dashed ${dragOver ? 'var(--color-primary-500)' : 'var(--border-color)'}`,
                borderRadius: 12,
                padding: '36px 24px',
                textAlign: 'center',
                background: dragOver ? 'rgba(249,115,22,0.06)' : 'rgba(255,255,255,0.02)',
                transition: 'all 0.2s ease',
                marginBottom: 16,
                cursor: 'pointer',
              }}
            >
              {uploading ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                  <Spinner size="lg" />
                  <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Uploading questions...</p>
                </div>
              ) : (
                <>
                  <Upload size={36} color={dragOver ? 'var(--color-primary-400)' : 'var(--text-muted)'} style={{ marginBottom: 12, opacity: dragOver ? 1 : 0.5 }} />
                  <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                    {dragOver ? 'Drop your file here' : 'Drag & Drop your Excel file'}
                  </p>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>Supports .xlsx and .xls files</p>
                  <label className="btn btn-primary" style={{ cursor: 'pointer', gap: 8, display: 'inline-flex' }}>
                    <BookOpen size={14} /> Browse File
                    <input
                      type="file"
                      accept=".xlsx,.xls"
                      style={{ display: 'none' }}
                      onChange={handleExcelFileInput}
                      disabled={uploading}
                    />
                  </label>
                </>
              )}
            </div>

            <p style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
              Each row in the sheet = one question. Download the sample above for the correct format.
            </p>
          </div>
        </div>
      )}

      {/* Settings Form */}
      {settingsMode && (
        <div className="glass-card animate-slide-up mb-8" style={{ padding: 28 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Exam Settings</h3>
          <form onSubmit={handleSaveSettings}>
            <div className="grid-3">
              <div className="form-group">
                <label className="form-label">Exam Title</label>
                <input className="form-input" value={settings.examTitle} onChange={e => setSettings(s => ({ ...s, examTitle: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Duration (minutes)</label>
                <input className="form-input" type="number" value={settings.examDuration} onChange={e => setSettings(s => ({ ...s, examDuration: e.target.value }))} placeholder="e.g. 60" />
              </div>
              <div className="form-group">
                <label className="form-label">Marks Per Question</label>
                <input className="form-input" type="number" step="0.5" value={settings.MarkPerQue} onChange={e => setSettings(s => ({ ...s, MarkPerQue: e.target.value }))} placeholder="e.g. 1" />
              </div>
              <div className="form-group">
                <label className="form-label">Exam Language</label>
                <input className="form-input" value={settings.examlang} onChange={e => setSettings(s => ({ ...s, examlang: e.target.value }))} placeholder="e.g. English/Hindi" />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={savingSettings} style={{ gap: 8 }}>
              {savingSettings ? <Spinner size="sm" /> : <><Save size={15} /> Save Settings</>}
            </button>
          </form>
        </div>
      )}

      {/* Add Question Form */}
      {showAddQ && (
        <div className="glass-card animate-slide-up mb-8" style={{ padding: 28 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700 }}>Add Question</h3>
            <button className="btn btn-ghost btn-sm" onClick={() => setShowTrans(s => !s)} style={{ gap: 6 }}>
              {showTrans ? <EyeOff size={14} /> : <Eye size={14} />} {showTrans ? 'Hide Translation' : 'Show Translation Fields'}
            </button>
          </div>
          <form onSubmit={handleAddQuestion}>
            <div className="form-group">
              <label className="form-label">Question (Primary Language)</label>
              <textarea className="form-textarea" rows={2} value={newQ.question} onChange={e => setNewQ(q => ({ ...q, question: e.target.value }))} placeholder="Enter the question text..." />
            </div>
            {showTrans && (
              <div className="form-group">
                <label className="form-label">Question Translation</label>
                <textarea className="form-textarea" rows={2} value={newQ.que_trans} onChange={e => setNewQ(q => ({ ...q, que_trans: e.target.value }))} placeholder="Question in secondary language..." />
              </div>
            )}
            <div className="grid-2">
              {(['option1', 'option2', 'option3', 'option4'] as const).map((opt, i) => (
                <div key={opt} className="form-group">
                  <label className="form-label">Option {String.fromCharCode(65 + i)}</label>
                  <input className="form-input" value={newQ[opt]} onChange={e => setNewQ(q => ({ ...q, [opt]: e.target.value }))} placeholder={`Option ${String.fromCharCode(65 + i)}`} />
                </div>
              ))}
              {showTrans && (['option1t', 'option2t', 'option3t', 'option4t'] as const).map((opt, i) => (
                <div key={opt} className="form-group">
                  <label className="form-label">Option {String.fromCharCode(65 + i)} (Translation)</label>
                  <input className="form-input" value={newQ[opt]} onChange={e => setNewQ(q => ({ ...q, [opt]: e.target.value }))} />
                </div>
              ))}
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Correct Answer</label>
                <select className="form-select" value={newQ.ans} onChange={e => setNewQ(q => ({ ...q, ans: e.target.value }))}>
                  <option value="">Select correct answer</option>
                  <option value="option1">Option A</option>
                  <option value="option2">Option B</option>
                  <option value="option3">Option C</option>
                  <option value="option4">Option D</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Question Image (optional)</label>
                <input className="form-input" type="file" accept="image/*" onChange={e => setNewQ(q => ({ ...q, photo: e.target.files?.[0] || null }))} style={{ padding: 8 }} />
              </div>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="btn btn-primary" disabled={addingQ} style={{ gap: 8 }}>
                {addingQ ? <Spinner size="sm" /> : <><Plus size={15} /> Add Question</>}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setShowAddQ(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Questions List */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border-color)' }}>
          <h2 style={{ fontSize: 16, fontWeight: 700 }}>Questions ({exam.questions.length})</h2>
        </div>
        {exam.questions.length === 0 ? (
          <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-muted)' }}>
            <BookOpen size={48} style={{ opacity: 0.25, marginBottom: 12 }} />
            <p>No questions yet. Add questions manually or upload via Excel.</p>
          </div>
        ) : (
          <div>
            {exam.questions.map((q, idx) => (
              <div key={q.id} style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(249,115,22,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 13, fontWeight: 700, color: 'var(--color-primary-400)' }}>
                  {idx + 1}
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 14, color: 'var(--text-primary)', fontWeight: 600, marginBottom: 10, lineHeight: 1.5 }}>{q.question}</p>
                  {q.photo && <img src={`/${q.photo}`} alt="Question" style={{ maxHeight: 120, borderRadius: 8, marginBottom: 10 }} />}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 10 }}>
                    {['option1', 'option2', 'option3', 'option4'].map((opt, i) => {
                      const val = q[opt as keyof Question] as string;
                      const isCorrect = q.ans === opt;
                      return (
                        <div key={opt} style={{ padding: '6px 12px', borderRadius: 6, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, background: isCorrect ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.03)', border: `1px solid ${isCorrect ? 'rgba(34,197,94,0.3)' : 'var(--border-color)'}`, color: isCorrect ? '#4ade80' : 'var(--text-secondary)' }}>
                          <span style={{ fontWeight: 700 }}>{String.fromCharCode(65 + i)}.</span> {val}
                          {isCorrect && <CheckCircle size={13} style={{ marginLeft: 'auto' }} />}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  <button className="btn btn-ghost btn-icon" onClick={() => { setEditQ(q); setEditPhoto(null); }}><Edit3 size={14} /></button>
                  <button className="btn btn-danger btn-icon" onClick={() => setDeleteQ(q)}><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Question Modal */}
      {editQ && (
        <div className="modal-overlay" onClick={() => setEditQ(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <div className="flex justify-between items-center mb-6">
              <h3 style={{ fontSize: 17, fontWeight: 700 }}>Edit Question</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setEditQ(null)}><X size={16} /></button>
            </div>
            <form onSubmit={handleUpdateQuestion}>
              <div className="form-group">
                <label className="form-label">Question</label>
                <textarea className="form-textarea" rows={2} value={editQ.question} onChange={e => setEditQ(q => q ? { ...q, question: e.target.value } : q)} />
              </div>
              <div className="grid-2">
                {(['option1', 'option2', 'option3', 'option4'] as const).map((opt, i) => (
                  <div key={opt} className="form-group">
                    <label className="form-label">Option {String.fromCharCode(65 + i)}</label>
                    <input className="form-input" value={editQ[opt]} onChange={e => setEditQ(q => q ? { ...q, [opt]: e.target.value } : q)} />
                  </div>
                ))}
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Correct Answer</label>
                  <select className="form-select" value={editQ.ans} onChange={e => setEditQ(q => q ? { ...q, ans: e.target.value } : q)}>
                    <option value="option1">Option A</option>
                    <option value="option2">Option B</option>
                    <option value="option3">Option C</option>
                    <option value="option4">Option D</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Replace Image</label>
                  <input className="form-input" type="file" accept="image/*" onChange={e => setEditPhoto(e.target.files?.[0] || null)} style={{ padding: 8 }} />
                </div>
              </div>
              <div className="flex gap-3">
                <button type="submit" className="btn btn-primary" style={{ gap: 8 }}><Save size={15} /> Save Changes</button>
                <button type="button" className="btn btn-ghost" onClick={() => setEditQ(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteQ}
        title="Delete Question"
        message={`Delete question "${deleteQ?.question?.slice(0, 60)}..."? This also removes any associated image.`}
        confirmLabel="Delete"
        onConfirm={handleDeleteQuestion}
        onCancel={() => setDeleteQ(null)}
      />

      {/* AI Upload Modal */}
      {showAIModal && exam && (
        <AIUploadModal
          exam={exam}
          onClose={() => setShowAIModal(false)}
          onQuestionsAdded={(questions) => {
            setExam(p => p ? { ...p, questions: [...p.questions, ...questions] } : p);
          }}
          onExamLangUpdated={(newLang) => {
            setExam(p => p ? { ...p, exam_lang: newLang } : p);
            setSettings(s => ({ ...s, examlang: newLang }));
          }}
        />
      )}
    </div>
  );
}
