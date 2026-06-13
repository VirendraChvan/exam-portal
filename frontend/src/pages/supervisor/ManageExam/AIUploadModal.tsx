import { useState, useRef, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  X, Sparkles, Upload, FileText, Trash2, Globe,
  ChevronDown, Loader2, CheckCircle2, Brain, Zap
} from 'lucide-react';

import { aiAPI } from '../../../api/apiClient';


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
  exam_lang: string;
}

interface AIUploadModalProps {
  exam: ExamData;
  onClose: () => void;
  onQuestionsAdded: (questions: Question[]) => void;
  onExamLangUpdated: (newLang: string) => void;
}

// Common languages for the secondary language selector
const COMMON_LANGUAGES = [
  'Hindi', 'Marathi', 'Bengali', 'Gujarati', 'Tamil', 'Telugu',
  'Kannada', 'Malayalam', 'Punjabi', 'Odia', 'Urdu', 'Assamese',
  'Nepali', 'English', 'French', 'Spanish', 'Arabic', 'German',
  'Japanese', 'Chinese', 'Portuguese',
];

function parseLanguages(examLang: string): { primary: string; secondary: string | null } {
  if (!examLang || examLang.trim() === '' || examLang === 'Not Provided') {
    return { primary: 'English', secondary: null };
  }
  for (const sep of ['/', '-', ',']) {
    if (examLang.includes(sep)) {
      const parts = examLang.split(sep, 2).map(p => p.trim());
      if (parts.length === 2 && parts[1]) {
        return { primary: parts[0], secondary: parts[1] };
      }
    }
  }
  return { primary: examLang.trim(), secondary: null };
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const SUPPORTED_EXTS = ['.pdf', '.docx', '.txt', '.md', '.text', '.csv'];
const SUPPORTED_MIME = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain', 'text/markdown', 'text/csv',
];

export default function AIUploadModal({
  exam,
  onClose,
  onQuestionsAdded,
  onExamLangUpdated,
}: AIUploadModalProps) {
  const { primary, secondary } = parseLanguages(exam.exam_lang);

  const [instructions, setInstructions] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [secondaryLang, setSecondaryLang] = useState(secondary || '');
  const [customLang, setCustomLang] = useState('');
  const [showCustomLang, setShowCustomLang] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<Question[] | null>(null);
  const [step, setStep] = useState<'config' | 'generating' | 'preview'>('config');
  const [generatingDots, setGeneratingDots] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const needsSecondaryLang = !secondary;
  const effectiveSecondaryLang = secondary || (showCustomLang ? customLang : secondaryLang);

  // Animated dots for generating state
  const startDotAnimation = () => {
    let count = 0;
    const interval = setInterval(() => {
      count = (count + 1) % 4;
      setGeneratingDots('.'.repeat(count));
    }, 500);
    return interval;
  };

  const addFiles = useCallback((newFiles: File[]) => {
    const valid = newFiles.filter(f => {
      const ext = '.' + f.name.split('.').pop()?.toLowerCase();
      if (!SUPPORTED_EXTS.includes(ext) && !SUPPORTED_MIME.includes(f.type)) {
        toast.error(`"${f.name}" is not supported. Use PDF, DOCX, or TXT files.`);
        return false;
      }
      if (f.size > 20 * 1024 * 1024) {
        toast.error(`"${f.name}" exceeds 20MB limit.`);
        return false;
      }
      return true;
    });

    setFiles(prev => {
      const combined = [...prev, ...valid];
      if (combined.length > 5) {
        toast.error('Maximum 5 documents allowed.');
        return combined.slice(0, 5);
      }
      return combined;
    });
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    addFiles(Array.from(e.dataTransfer.files));
  }, [addFiles]);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(Array.from(e.target.files));
    e.target.value = '';
  };

  const removeFile = (idx: number) => {
    setFiles(prev => prev.filter((_, i) => i !== idx));
  };

  const getFileIcon = (file: File) => {
    if (file.type === 'application/pdf') return '📄';
    if (file.name.endsWith('.docx')) return '📝';
    return '📃';
  };

  const handleGenerate = async () => {
    if (!instructions.trim()) {
      toast.error('Please enter instructions for the AI.');
      return;
    }

    const finalSecondaryLang = secondary || (showCustomLang ? customLang : secondaryLang);
    if (!finalSecondaryLang?.trim()) {
      toast.error('Please select a secondary language first.');
      return;
    }

    setGenerating(true);
    setStep('generating');
    const dotInterval = startDotAnimation();

    try {
      // If no secondary language was configured, update it first
      if (needsSecondaryLang && finalSecondaryLang) {
        try {
          const langRes = await aiAPI.updateExamLanguage(exam.id, finalSecondaryLang);
          onExamLangUpdated(langRes.data.exam_lang);
        } catch {
          // Non-fatal — generation will use the provided secondaryLang param
        }
      }

      const fd = new FormData();
      fd.append('instructions', instructions);
      if (finalSecondaryLang && !secondary) {
        fd.append('secondary_language', finalSecondaryLang);
      }
      files.forEach(f => fd.append('documents', f));

      const res = await aiAPI.generateQuestions(exam.id, fd);
      const data = res.data;

      setGeneratedQuestions(data.questions);
      setStep('preview');
      toast.success(`✨ AI generated ${data.generated_count} questions successfully!`);
    } catch (err: any) {
      const msg = err.response?.data?.detail || err.message || 'AI generation failed';
      toast.error(msg);
      setStep('config');
    } finally {
      clearInterval(dotInterval);
      setGenerating(false);
    }
  };

  const handleAccept = () => {
    if (generatedQuestions) {
      onQuestionsAdded(generatedQuestions);
      onClose();
      toast.success(`${generatedQuestions.length} questions added to your exam! 🎉`);
    }
  };

  const handleRegenerate = () => {
    setGeneratedQuestions(null);
    setStep('config');
  };

  return (
    <div
      className="modal-overlay"
      onClick={e => { if (e.target === e.currentTarget && !generating) onClose(); }}
      style={{ zIndex: 1100, alignItems: 'flex-start', paddingTop: 40, paddingBottom: 40 }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 820,
          background: 'linear-gradient(135deg, rgba(15,17,23,0.98) 0%, rgba(20,22,35,0.98) 100%)',
          border: '1px solid rgba(249,115,22,0.2)',
          borderRadius: 24,
          overflow: 'hidden',
          boxShadow: '0 24px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(249,115,22,0.1)',
          animation: 'modal-in 250ms ease',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* ── Header ── */}
        <div style={{
          padding: '24px 28px',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
          background: 'linear-gradient(135deg, rgba(249,115,22,0.08), rgba(59,130,246,0.05))',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {/* AI Icon */}
              <div style={{
                width: 48, height: 48, borderRadius: 14,
                background: 'linear-gradient(135deg, #f97316, #ea580c)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 4px 16px rgba(249,115,22,0.4)',
              }}>
                <Brain size={24} color="#fff" />
              </div>
              <div>
                <h2 style={{
                  fontSize: 20, fontWeight: 800,
                  fontFamily: 'var(--font-display)',
                  background: 'linear-gradient(135deg, #fff 30%, #fb923c 100%)',
                  WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                  marginBottom: 2,
                }}>
                  AI Question Generator
                </h2>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Powered by AI via OpenRouter · {exam.exam_title}
                </p>
              </div>
            </div>
            <button
              className="btn btn-ghost btn-icon"
              onClick={onClose}
              disabled={generating}
              style={{ flexShrink: 0 }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Step indicator */}
          <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
            {[
              { key: 'config', label: '1. Configure', icon: <Zap size={12} /> },
              { key: 'generating', label: '2. Generating', icon: <Loader2 size={12} /> },
              { key: 'preview', label: '3. Review & Save', icon: <CheckCircle2 size={12} /> },
            ].map(s => (
              <div key={s.key} style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '5px 12px', borderRadius: 999,
                fontSize: 12, fontWeight: 600,
                background: step === s.key ? 'rgba(249,115,22,0.2)' : 'rgba(255,255,255,0.04)',
                color: step === s.key ? 'var(--color-primary-300)' : 'var(--text-muted)',
                border: `1px solid ${step === s.key ? 'rgba(249,115,22,0.3)' : 'rgba(255,255,255,0.06)'}`,
                transition: 'all 0.3s ease',
              }}>
                {s.icon} {s.label}
              </div>
            ))}
          </div>
        </div>

        {/* ── Body ── */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '24px 28px' }}>

          {/* ═══════════════════ STEP: CONFIG ═══════════════════ */}
          {step === 'config' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

              {/* Language Configuration */}
              <div style={{
                background: needsSecondaryLang
                  ? 'linear-gradient(135deg, rgba(245,158,11,0.08), rgba(249,115,22,0.05))'
                  : 'rgba(34,197,94,0.06)',
                border: `1px solid ${needsSecondaryLang ? 'rgba(245,158,11,0.25)' : 'rgba(34,197,94,0.2)'}`,
                borderRadius: 14, padding: '16px 20px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: needsSecondaryLang ? 14 : 0 }}>
                  <Globe size={16} color={needsSecondaryLang ? '#fbbf24' : '#4ade80'} />
                  <span style={{ fontSize: 14, fontWeight: 700, color: needsSecondaryLang ? '#fbbf24' : '#4ade80' }}>
                    {needsSecondaryLang ? 'Secondary Language Required' : 'Language Configured'}
                  </span>
                </div>

                {needsSecondaryLang ? (
                  <div>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
                      This exam has no secondary language configured. Select one for bilingual question generation.
                      This will also update your exam settings.
                    </p>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      {COMMON_LANGUAGES.slice(0, 10).map(lang => (
                        <button
                          key={lang}
                          onClick={() => { setSecondaryLang(lang); setShowCustomLang(false); }}
                          style={{
                            padding: '6px 14px', borderRadius: 999, fontSize: 13, fontWeight: 600,
                            cursor: 'pointer', border: '1px solid',
                            background: secondaryLang === lang && !showCustomLang ? 'rgba(249,115,22,0.2)' : 'rgba(255,255,255,0.04)',
                            borderColor: secondaryLang === lang && !showCustomLang ? 'rgba(249,115,22,0.4)' : 'rgba(255,255,255,0.1)',
                            color: secondaryLang === lang && !showCustomLang ? 'var(--color-primary-300)' : 'var(--text-secondary)',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          {lang}
                        </button>
                      ))}
                      <button
                        onClick={() => setShowCustomLang(s => !s)}
                        style={{
                          padding: '6px 14px', borderRadius: 999, fontSize: 13, fontWeight: 600,
                          cursor: 'pointer', border: '1px solid',
                          background: showCustomLang ? 'rgba(59,130,246,0.15)' : 'rgba(255,255,255,0.04)',
                          borderColor: showCustomLang ? 'rgba(59,130,246,0.3)' : 'rgba(255,255,255,0.1)',
                          color: showCustomLang ? 'var(--color-accent-300)' : 'var(--text-secondary)',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        Other... <ChevronDown size={11} style={{ display: 'inline', marginLeft: 2 }} />
                      </button>
                    </div>
                    {showCustomLang && (
                      <input
                        className="form-input"
                        style={{ marginTop: 10, maxWidth: 260 }}
                        value={customLang}
                        onChange={e => setCustomLang(e.target.value)}
                        placeholder="Type language name..."
                        autoFocus
                      />
                    )}
                  </div>
                ) : (
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>
                    Primary: <strong style={{ color: 'var(--text-primary)' }}>{primary}</strong>
                    {' '}· Secondary: <strong style={{ color: 'var(--text-primary)' }}>{secondary}</strong>
                    {' '}· Questions will be generated in both languages automatically.
                  </p>
                )}
              </div>

              {/* Instructions */}
              <div>
                <label style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)',
                  textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8,
                }}>
                  <Sparkles size={14} color="var(--color-primary-400)" />
                  AI Instructions
                </label>
                <textarea
                  className="form-textarea"
                  rows={5}
                  value={instructions}
                  onChange={e => setInstructions(e.target.value)}
                  placeholder={`Tell the AI what questions to generate. Examples:\n• "Generate 15 multiple choice questions about Chapter 3 - Photosynthesis"\n• "Create 20 questions covering Ohm's Law, circuits, and basic electricity"\n• "Extract 10 important questions from the attached notes about the French Revolution"`}
                  style={{ resize: 'vertical', minHeight: 120, lineHeight: 1.6 }}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {instructions.length} characters
                  </span>
                </div>
              </div>

              {/* Document Upload */}
              <div>
                <label style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)',
                  textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8,
                }}>
                  <FileText size={14} color="var(--color-accent-400)" />
                  Reference Documents
                  <span style={{
                    fontSize: 11, fontWeight: 500, padding: '2px 8px', borderRadius: 999,
                    background: 'rgba(148,163,184,0.1)', color: 'var(--text-muted)',
                    border: '1px solid rgba(255,255,255,0.06)',
                  }}>Optional · PDF, DOCX, TXT</span>
                </label>

                {/* Drop Zone */}
                <div
                  onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    border: `2px dashed ${dragOver ? 'var(--color-primary-500)' : 'rgba(255,255,255,0.1)'}`,
                    borderRadius: 14, padding: '28px 20px', textAlign: 'center',
                    cursor: 'pointer', transition: 'all 0.2s ease',
                    background: dragOver ? 'rgba(249,115,22,0.06)' : 'rgba(255,255,255,0.02)',
                  }}
                >
                  <Upload size={28} color={dragOver ? 'var(--color-primary-400)' : 'var(--text-muted)'}
                    style={{ marginBottom: 10, opacity: dragOver ? 1 : 0.5 }} />
                  <p style={{ fontSize: 14, fontWeight: 600, color: dragOver ? 'var(--color-primary-300)' : 'var(--text-secondary)', marginBottom: 4 }}>
                    {dragOver ? 'Drop files here' : 'Drag & drop or click to browse'}
                  </p>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    PDF, DOCX, TXT, MD · Max 20MB per file · Up to 5 files
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md,.text,.csv"
                  multiple
                  style={{ display: 'none' }}
                  onChange={handleFileInput}
                />

                {/* File List */}
                {files.length > 0 && (
                  <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {files.map((f, i) => (
                      <div key={i} style={{
                        display: 'flex', alignItems: 'center', gap: 12,
                        padding: '10px 14px', borderRadius: 10,
                        background: 'rgba(255,255,255,0.04)',
                        border: '1px solid rgba(255,255,255,0.07)',
                      }}>
                        <span style={{ fontSize: 20 }}>{getFileIcon(f)}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {f.name}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {formatFileSize(f.size)}
                          </div>
                        </div>
                        <button
                          className="btn btn-danger btn-icon"
                          style={{ width: 28, height: 28 }}
                          onClick={e => { e.stopPropagation(); removeFile(i); }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Tips */}
              <div style={{
                background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)',
                borderRadius: 12, padding: '14px 18px',
              }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-accent-400)', marginBottom: 8 }}>
                  💡 Tips for best results
                </div>
                <ul style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.8, paddingLeft: 16, margin: 0 }}>
                  <li>Be specific — mention the topic, chapter, or concept</li>
                  <li>Specify how many questions you want (e.g., "Generate 20 questions")</li>
                  <li>Upload notes, textbook pages, or study material for context</li>
                  <li>Mention difficulty level if desired (easy / medium / hard)</li>
                </ul>
              </div>
            </div>
          )}

          {/* ═══════════════════ STEP: GENERATING ═══════════════════ */}
          {step === 'generating' && (
            <div style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              justifyContent: 'center', padding: '60px 0', gap: 24,
            }}>
              {/* Animated AI brain */}
              <div style={{
                width: 96, height: 96, borderRadius: '50%',
                background: 'linear-gradient(135deg, rgba(249,115,22,0.15), rgba(59,130,246,0.1))',
                border: '2px solid rgba(249,115,22,0.3)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 0 40px rgba(249,115,22,0.2)',
                animation: 'ai-pulse 2s ease-in-out infinite',
              }}>
                <Brain size={44} color="var(--color-primary-400)" />
              </div>
              <div style={{ textAlign: 'center' }}>
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>
                  AI is analyzing your content{generatingDots}
                </h3>
                <p style={{ fontSize: 14, color: 'var(--text-muted)', maxWidth: 400 }}>
                  The AI is reading your documents and generating high-quality bilingual exam questions.
                  This may take up to 30–60 seconds.
                </p>
              </div>
              {/* Progress steps */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', maxWidth: 360 }}>
                {[
                  'Extracting text from documents',
                  'Analyzing study material',
                  'Generating questions & translations',
                  'Validating question format',
                ].map((step, i) => (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '8px 14px', borderRadius: 8,
                    background: 'rgba(255,255,255,0.03)',
                    animation: `fade-in-up ${0.3 + i * 0.15}s ease both`,
                  }}>
                    <Loader2 size={14} color="var(--color-primary-400)"
                      style={{ animation: 'spin 1.5s linear infinite', flexShrink: 0 }} />
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{step}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ═══════════════════ STEP: PREVIEW ═══════════════════ */}
          {step === 'preview' && generatedQuestions && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Summary banner */}
              <div style={{
                background: 'linear-gradient(135deg, rgba(34,197,94,0.1), rgba(34,197,94,0.05))',
                border: '1px solid rgba(34,197,94,0.25)',
                borderRadius: 14, padding: '16px 20px',
                display: 'flex', alignItems: 'center', gap: 14,
              }}>
                <CheckCircle2 size={28} color="#4ade80" />
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#4ade80', marginBottom: 2 }}>
                    {generatedQuestions.length} Questions Generated!
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    Review the questions below, then click Save to add them to your exam.
                  </div>
                </div>
              </div>

              {/* Question preview list */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {generatedQuestions.map((q, idx) => (
                  <PreviewQuestion key={idx} question={q} index={idx} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div style={{
          padding: '18px 28px',
          borderTop: '1px solid rgba(255,255,255,0.07)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          flexShrink: 0,
          background: 'rgba(0,0,0,0.2)',
        }}>
          <button
            className="btn btn-ghost"
            onClick={step === 'preview' ? handleRegenerate : onClose}
            disabled={generating}
            style={{ gap: 8 }}
          >
            {step === 'preview' ? <><Sparkles size={14} /> Regenerate</> : 'Cancel'}
          </button>

          {step === 'config' && (
            <button
              className="btn btn-primary"
              onClick={handleGenerate}
              disabled={generating || !instructions.trim() || (needsSecondaryLang && !effectiveSecondaryLang?.trim())}
              style={{
                gap: 10, padding: '11px 24px', fontSize: 15, fontWeight: 700,
                background: 'linear-gradient(135deg, #f97316, #ea580c)',
                boxShadow: '0 4px 20px rgba(249,115,22,0.4)',
              }}
            >
              <Brain size={16} />
              Generate Questions with AI
              <Sparkles size={14} />
            </button>
          )}

          {step === 'preview' && (
            <button
              className="btn btn-primary"
              onClick={handleAccept}
              style={{
                gap: 8, padding: '11px 24px', fontSize: 15, fontWeight: 700,
                background: 'linear-gradient(135deg, #22c55e, #16a34a)',
                boxShadow: '0 4px 20px rgba(34,197,94,0.35)',
              }}
            >
              <CheckCircle2 size={16} />
              Save {generatedQuestions?.length} Questions
            </button>
          )}
        </div>
      </div>

      {/* Inline styles for animations */}
      <style>{`
        @keyframes ai-pulse {
          0%, 100% { box-shadow: 0 0 20px rgba(249,115,22,0.2), 0 0 40px rgba(249,115,22,0.1); }
          50% { box-shadow: 0 0 40px rgba(249,115,22,0.4), 0 0 80px rgba(249,115,22,0.15); }
        }
        @keyframes fade-in-up {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

// ── Sub-component: Preview Question Card ──
function PreviewQuestion({ question, index }: { question: Question; index: number }) {
  const [expanded, setExpanded] = useState(false);
  const ansMap: Record<string, string> = {
    option1: 'A', option2: 'B', option3: 'C', option4: 'D'
  };
  const correctLetter = ansMap[question.ans] || '?';

  return (
    <div style={{
      border: '1px solid rgba(255,255,255,0.07)',
      borderRadius: 12, overflow: 'hidden',
      background: 'rgba(255,255,255,0.02)',
    }}>
      <div
        onClick={() => setExpanded(s => !s)}
        style={{
          padding: '14px 18px', cursor: 'pointer',
          display: 'flex', alignItems: 'flex-start', gap: 12,
        }}
      >
        <div style={{
          width: 28, height: 28, borderRadius: 7,
          background: 'rgba(249,115,22,0.12)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0, fontSize: 12, fontWeight: 700,
          color: 'var(--color-primary-400)',
        }}>
          {index + 1}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{
            fontSize: 14, fontWeight: 600, color: 'var(--text-primary)',
            lineHeight: 1.5, margin: 0,
            display: '-webkit-box', WebkitLineClamp: expanded ? 'unset' : 2,
            WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>
            {question.question}
          </p>
          {!expanded && question.que_trans && (
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3, fontStyle: 'italic' }}>
              {question.que_trans.slice(0, 80)}{question.que_trans.length > 80 ? '...' : ''}
            </p>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <span style={{
            padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700,
            background: 'rgba(34,197,94,0.15)', color: '#4ade80',
            border: '1px solid rgba(34,197,94,0.25)',
          }}>
            ✓ {correctLetter}
          </span>
          <ChevronDown size={14} color="var(--text-muted)"
            style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
        </div>
      </div>

      {expanded && (
        <div style={{ padding: '0 18px 16px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
          {question.que_trans && (
            <p style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic', padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              {question.que_trans}
            </p>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
            {(['option1', 'option2', 'option3', 'option4'] as const).map((opt, i) => {
              const isCorrect = question.ans === opt;
              const label = String.fromCharCode(65 + i);
              return (
                <div key={opt} style={{
                  padding: '8px 12px', borderRadius: 8, fontSize: 13,
                  background: isCorrect ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${isCorrect ? 'rgba(34,197,94,0.3)' : 'rgba(255,255,255,0.06)'}`,
                  color: isCorrect ? '#4ade80' : 'var(--text-secondary)',
                }}>
                  <span style={{ fontWeight: 700, marginRight: 6 }}>{label}.</span>
                  {question[opt]}
                  {isCorrect && <CheckCircle2 size={12} style={{ float: 'right', marginTop: 2 }} />}
                </div>
              );
            })}
          </div>
          {/* Translations */}
          {(question.option1t || question.option2t) && (
            <div style={{ marginTop: 8, padding: '8px 12px', borderRadius: 8, background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.1)' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-accent-400)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Translations
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {(['option1t', 'option2t', 'option3t', 'option4t'] as const).map((opt, i) => (
                  <div key={opt} style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    <span style={{ fontWeight: 600, marginRight: 4 }}>{String.fromCharCode(65 + i)}.</span>
                    {question[opt] || '—'}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
