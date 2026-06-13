import { useState, useEffect, useRef, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  BookOpen, Clock, CheckCircle, Play, Calendar,
  AlertTriangle, LogOut, Zap, Hash, FileText, AlertCircle, Shield, Lock, Camera,
  Sun, Moon, User, Mail, Key, X as XIcon
} from 'lucide-react';
import { candidateExamAPI } from '../../api/apiClient';
import type { RootState } from '../../store';
import { initExam } from '../../store/examSlice';
import { clearAuth, setAuth } from '../../store/authSlice';
import Spinner from '../../components/common/Spinner';
import { ThemeProvider, useTheme } from '../../components/common/ThemeContext';
import { format, isFuture } from 'date-fns';

interface ExamScheduleItem {
  id: string;
  schedule_name: string;
  scheduled_time: string;
  exam_id: string;
  camera_status: string;
  status: 'Pending' | 'Completed';
  exam?: {
    id: string;
    exam_title: string;
    exam_lang: string;
    exam_duration: number;
    mark_per_que: number;
  };
}

interface CandidateData {
  id: string;
  email_id: string;
  name_of_cand: string;
  roll_no: number;
  photo: string;
}

// ── Countdown Sub-component ─────────────────────────────────────────────────
interface CountdownProps {
  scheduledTime: Date;
  onExpired: () => void;
}

function CountdownTimer({ scheduledTime, onExpired }: CountdownProps) {
  const calcRemaining = useCallback(() => {
    const diff = scheduledTime.getTime() - Date.now();
    return diff > 0 ? diff : 0;
  }, [scheduledTime]);

  const [remaining, setRemaining] = useState(calcRemaining);
  const cbRef = useRef(onExpired);
  cbRef.current = onExpired;

  useEffect(() => {
    const id = setInterval(() => {
      const r = calcRemaining();
      setRemaining(r);
      if (r === 0) {
        clearInterval(id);
        cbRef.current();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [calcRemaining]);

  const totalSeconds = Math.floor(remaining / 1000);
  const d = Math.floor(totalSeconds / 86400);
  const h = Math.floor((totalSeconds % 86400) / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div style={{
      display: 'flex',
      gap: 6,
      justifyContent: 'center',
      alignItems: 'center',
      flexWrap: 'wrap',
    }}>
      {d > 0 && (
        <CountdownUnit value={d} label="day" />
      )}
      <CountdownUnit value={h} label="hr" />
      <CountdownSep />
      <CountdownUnit value={m} label="min" />
      <CountdownSep />
      <CountdownUnit value={s} label="sec" />
    </div>
  );
}

function CountdownUnit({ value, label }: { value: number; label: string }) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{
        fontSize: 28,
        fontWeight: 900,
        fontFamily: 'var(--font-display)',
        color: 'var(--color-primary-400)',
        lineHeight: 1,
        letterSpacing: 2,
        minWidth: 44,
      }}>
        {pad(value)}
      </div>
      <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1, marginTop: 2 }}>
        {label}
      </div>
    </div>
  );
}

function CountdownSep() {
  return (
    <div style={{
      fontSize: 22,
      fontWeight: 900,
      color: 'var(--text-muted)',
      lineHeight: 1,
      paddingBottom: 12,
      userSelect: 'none',
    }}>:</div>
  );
}

// ── Theme Toggle Button ──────────────────────────────────────────────────────
function ThemeToggleButton() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      className="btn btn-ghost btn-sm"
      onClick={toggleTheme}
      title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      style={{ gap: 6, minWidth: 36 }}
    >
      {theme === 'dark'
        ? <Sun size={15} color="var(--color-warning)" />
        : <Moon size={15} color="var(--color-primary-400)" />
      }
      <span style={{ fontSize: 12 }}>{theme === 'dark' ? 'Light' : 'Dark'}</span>
    </button>
  );
}

// ── Main Component ───────────────────────────────────────────────────────────
function CandidateHomeInner() {
  const { user } = useSelector((s: RootState) => s.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [candidateData, setCandidateData] = useState<CandidateData | null>(null);
  const [schedules, setSchedules] = useState<ExamScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState<string | null>(null);
  const [cameraChecking, setCameraChecking] = useState<string | null>(null);
  const [selectedSchedule, setSelectedSchedule] = useState<ExamScheduleItem | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  // Track which exam cards have become available (countdown expired)
  const [nowAvailable, setNowAvailable] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    candidateExamAPI.getScheduleExam(user)
      .then(res => {
        const cd: CandidateData = res.data.candidatedata;
        setCandidateData(cd);
        setSchedules(res.data.svSchedule || []);
        // Persist candidate identity to authSlice for use in ExamDisplay
        dispatch(setAuth({
          nameofcand: cd.name_of_cand,
          rollno: String(cd.roll_no),
          photo: cd.photo,
        }));
      })
      .catch(() => toast.error('Failed to load exams'))
      .finally(() => setLoading(false));
  }, [user]);

  const handleStartExam = async (schedule: ExamScheduleItem) => {
    if (!schedule.exam) { toast.error('Exam not assigned to this schedule'); return; }

    const scheduledTime = new Date(schedule.scheduled_time);
    const isAvailable = !isFuture(scheduledTime) || nowAvailable.has(schedule.id);
    if (!isAvailable) {
      toast.error('Exam has not started yet');
      return;
    }

    // Camera permission gate — only if camera monitoring is enabled
    if (schedule.camera_status === 'On') {
      setCameraChecking(schedule.id);
      try {
        const testStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        // Permission granted — immediately stop the test stream
        testStream.getTracks().forEach(t => t.stop());
      } catch (err: any) {
        setCameraChecking(null);
        const isNotAllowed = err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError';
        const isNotFound = err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError';
        if (isNotAllowed) {
          toast.error(
            '📷 Camera permission denied. Please allow camera access in your browser settings and refresh the page.',
            { duration: 7000 }
          );
        } else if (isNotFound) {
          toast.error('No camera found. Please connect a camera and try again.', { duration: 5000 });
        } else {
          toast.error('Camera is required for this exam. Please check your camera and try again.');
        }
        return;
      } finally {
        setCameraChecking(null);
      }
    }

    setStarting(schedule.id);
    try {
      const res = await candidateExamAPI.getExamQuestions(schedule.exam.id);
      const examData = res.data;
      if (!examData.questions || examData.questions.length === 0) {
        toast.error('This exam has no questions yet.'); return;
      }

      dispatch(initExam({
        questions: examData.questions,
        examInfo: {
          id: examData.id,
          exam_title: examData.exam_title,
          exam_type: examData.exam_type || 'MCQ',
          exam_lang: examData.exam_lang || 'English',
          exam_duration: examData.exam_duration || 60,
          mark_per_que: examData.mark_per_que || 1,
        },
        scheduleInfo: {
          id: schedule.id,
          schedule_name: schedule.schedule_name,
          scheduled_time: schedule.scheduled_time,
          exam_id: schedule.exam.id,
        },
      }));
      setSelectedSchedule(schedule);
      setShowInstructions(true);
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed to load exam'); }
    finally { setStarting(null); }
  };

  const beginExam = () => {
    if (!selectedSchedule) return;
    setShowInstructions(false);
    navigate(`/exam/${selectedSchedule.exam!.id}/${selectedSchedule.id}`);
  };

  const handleLogout = () => {
    dispatch(clearAuth()); navigate('/');
  };

  const avatarSrc = candidateData?.photo?.startsWith('uploads/')
    ? `/uploads/${candidateData.photo.replace('uploads/', '')}`
    : `/${candidateData?.photo}`;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-page)' }}>
      {/* Nav */}
      <nav style={{
        background: 'var(--bg-nav)',
        backdropFilter: 'blur(16px)',
        borderBottom: '1px solid var(--border-color)',
        padding: '0 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        height: 64,
        position: 'sticky', top: 0, zIndex: 100,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 28, height: 28, borderRadius: 7, background: 'linear-gradient(135deg, var(--color-primary-500), var(--color-primary-600))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Zap size={14} color="#fff" fill="#fff" />
          </div>
          <span style={{ fontSize: 16, fontWeight: 800, fontFamily: 'var(--font-display)', background: 'linear-gradient(135deg, var(--color-primary-500), var(--color-primary-600))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>viro.exam</span>
        </div>
        {candidateData && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <ThemeToggleButton />
            {/* Clickable avatar — opens profile modal */}
            <button
              onClick={() => setShowProfileModal(true)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', gap: 10, borderRadius: 8, transition: 'opacity 0.2s' }}
              title="View profile"
            >
              <img
                src={avatarSrc}
                alt={candidateData.name_of_cand}
                className="avatar avatar-sm"
                style={{ outline: '2px solid rgba(249,115,22,0.4)', outlineOffset: 2 }}
                onError={e => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(candidateData.name_of_cand)}&background=f97316&color=fff`; }}
              />
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{candidateData.name_of_cand}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Roll #{candidateData.roll_no}</div>
              </div>
            </button>
          </div>
        )}
      </nav>

      {/* ── Profile Modal ── */}
      {showProfileModal && candidateData && (
        <div
          className="modal-overlay"
          onClick={() => setShowProfileModal(false)}
          style={{ zIndex: 300 }}
        >
          <div
            className="modal-content"
            onClick={e => e.stopPropagation()}
            style={{ maxWidth: 380, textAlign: 'center', padding: '36px 32px' }}
          >
            {/* Close button */}
            <button
              className="btn btn-ghost btn-icon"
              onClick={() => setShowProfileModal(false)}
              style={{ position: 'absolute', top: 16, right: 16 }}
            >
              <XIcon size={16} />
            </button>

            {/* Avatar */}
            <img
              src={avatarSrc}
              alt={candidateData.name_of_cand}
              style={{ width: 104, height: 104, borderRadius: '50%', objectFit: 'cover', border: '3px solid rgba(249,115,22,0.5)', marginBottom: 16, boxShadow: '0 0 24px rgba(249,115,22,0.2)' }}
              onError={e => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(candidateData.name_of_cand)}&background=f97316&color=fff&size=128`; }}
            />

            {/* Name */}
            <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
              {candidateData.name_of_cand}
            </h2>

            {/* Roll No */}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(249,115,22,0.1)', border: '1px solid rgba(249,115,22,0.25)', borderRadius: 999, padding: '4px 12px', marginBottom: 16 }}>
              <Hash size={12} color="var(--color-primary-400)" />
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-primary-300)' }}>Roll {candidateData.roll_no}</span>
            </div>

            {/* Email */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', marginBottom: 24, color: 'var(--text-secondary)', fontSize: 13 }}>
              <Mail size={13} color="var(--text-muted)" />
              <span>{candidateData.email_id}</span>
            </div>

            <div style={{ width: '100%', height: 1, background: 'var(--border-color)', marginBottom: 20 }} />

            {/* Action Buttons */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                className="btn btn-ghost w-full"
                style={{ gap: 8, justifyContent: 'center', color: 'var(--color-primary-400)', border: '1px solid rgba(249,115,22,0.25)' }}
                onClick={() => {
                  setShowProfileModal(false);
                  navigate('/Forgot-Password', { state: { email: candidateData.email_id } });
                }}
              >
                <Key size={14} /> Change / Forgot Password
              </button>
              <button
                className="btn btn-danger w-full"
                style={{ gap: 8, justifyContent: 'center' }}
                onClick={() => { setShowProfileModal(false); handleLogout(); }}
              >
                <LogOut size={14} /> Logout
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '48px 24px' }}>
        {/* Greeting + candidate identity badge */}
        {candidateData && (
          <div style={{ marginBottom: 40 }}>
            <h1 style={{ fontSize: 28, fontWeight: 800, fontFamily: 'var(--font-display)', color: 'var(--text-primary)', marginBottom: 8 }}>
              Welcome, {candidateData.name_of_cand.split(' ')[0]}! 👋
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <p style={{ color: 'var(--text-secondary)', fontSize: 15 }}>
                Your assigned exams are listed below. Click "Start Exam" when you are ready.
              </p>
              {/* Identity badge */}
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                background: 'rgba(249,115,22,0.10)', border: '1px solid rgba(249,115,22,0.2)',
                borderRadius: 999, padding: '4px 14px',
              }}>
                <User size={12} color="var(--color-primary-400)" />
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-primary-400)' }}>
                  {candidateData.name_of_cand}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>·</span>
                <Hash size={11} color="var(--text-muted)" />
                <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
                  {candidateData.roll_no}
                </span>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div style={{ textAlign: 'center', padding: 80 }}><Spinner size="lg" /></div>
        ) : schedules.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 80, color: 'var(--text-muted)' }}>
            <BookOpen size={56} style={{ opacity: 0.25, marginBottom: 16 }} />
            <p style={{ fontSize: 16 }}>No exams assigned to you yet.</p>
            <p style={{ fontSize: 13, marginTop: 6 }}>Please check back later or contact your supervisor.</p>
          </div>
        ) : (
          // ── Exam Card Grid (1:1 square aspect ratio) ──
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 20,
          }}>
            {schedules.map(s => {
              const isCompleted = s.status === 'Completed';
              const scheduledTime = new Date(s.scheduled_time);
              const examNotStartedYet = isFuture(scheduledTime) && !nowAvailable.has(s.id);

              const accentColor = isCompleted
                ? 'var(--color-success)'
                : examNotStartedYet
                  ? 'var(--text-muted)'
                  : 'var(--color-primary-500)';

              return (
                <div
                  key={s.id}
                  className="glass-card glass-card-hover"
                  style={{
                    aspectRatio: '1 / 1',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    borderTop: `3px solid ${accentColor}`,
                    position: 'relative',
                  }}
                >
                  {/* Card Header */}
                  <div style={{ padding: '18px 20px 0', flex: '0 0 auto' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                      <div style={{
                        width: 38, height: 38, borderRadius: 10, flexShrink: 0,
                        background: isCompleted ? 'rgba(34,197,94,0.12)' : examNotStartedYet ? 'rgba(148,163,184,0.12)' : 'rgba(249,115,22,0.12)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {isCompleted
                          ? <CheckCircle size={18} color="var(--color-success)" />
                          : examNotStartedYet
                            ? <Clock size={18} color="var(--text-muted)" />
                            : <Play size={18} color="var(--color-primary-400)" fill="var(--color-primary-400)" />
                        }
                      </div>
                      <span className={`badge ${isCompleted ? 'badge-success' : examNotStartedYet ? 'badge-secondary' : 'badge-primary'}`}>
                        {isCompleted ? '✓ Done' : examNotStartedYet ? '⏳ Soon' : '● Ready'}
                      </span>
                    </div>

                    <h3 style={{
                      fontSize: 15, fontWeight: 700, color: 'var(--text-primary)',
                      lineHeight: 1.35, marginBottom: 4,
                      display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                    }}>
                      {s.schedule_name}
                    </h3>
                    {s.exam && (
                      <p style={{
                        fontSize: 13, color: 'var(--text-secondary)', marginBottom: 0,
                        display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                      }}>
                        {s.exam.exam_title}
                      </p>
                    )}
                  </div>

                  {/* Card Body — countdown or meta */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '12px 20px' }}>
                    {!isCompleted && examNotStartedYet ? (
                      // Live Countdown
                      <div style={{ textAlign: 'center', width: '100%' }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8, fontWeight: 700 }}>
                          Starts in
                        </div>
                        <CountdownTimer
                          scheduledTime={scheduledTime}
                          onExpired={() => setNowAvailable(prev => new Set([...prev, s.id]))}
                        />
                        <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'center' }}>
                          <Calendar size={11} />
                          {format(scheduledTime, 'dd MMM yyyy, hh:mm a')}
                        </div>
                      </div>
                    ) : (
                      // Meta info
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-muted)' }}>
                          <Calendar size={13} />
                          {format(scheduledTime, 'dd MMM yyyy, hh:mm a')}
                        </div>
                        {s.exam?.exam_duration && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-muted)' }}>
                            <Clock size={13} />
                            {s.exam.exam_duration} minutes
                          </div>
                        )}
                        {s.exam?.mark_per_que && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-muted)' }}>
                            <Hash size={13} />
                            {s.exam.mark_per_que} mark/question
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer — action */}
                  <div style={{ padding: '0 20px 18px', flex: '0 0 auto' }}>
                    {isCompleted ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-success)', fontWeight: 700, fontSize: 14, justifyContent: 'center' }}>
                        <CheckCircle size={18} /> Submitted
                      </div>
                    ) : (
                      <button
                        className="btn btn-primary w-full"
                        onClick={() => handleStartExam(s)}
                        disabled={!!starting || !!cameraChecking || examNotStartedYet}
                        style={{ gap: 8, justifyContent: 'center' }}
                      >
                        {(starting === s.id || cameraChecking === s.id) ? <Spinner size="sm" /> : <Play size={15} fill="currentColor" />}
                        {examNotStartedYet ? 'Not Yet Available' : 'Start Exam'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Instructions Modal */}
      {showInstructions && selectedSchedule && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: 560 }}>
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <div style={{ width: 56, height: 56, borderRadius: 14, background: 'rgba(249,115,22,0.12)', border: '1px solid rgba(249,115,22,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <AlertTriangle size={26} color="var(--color-primary-400)" />
              </div>
              <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 6 }}>Exam Instructions</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>{selectedSchedule.exam?.exam_title}</p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 28 }}>
              {[
                { icon: <Clock size={16} color="var(--text-muted)" />, text: `Duration: ${selectedSchedule.exam?.exam_duration} minutes` },
                { icon: <FileText size={16} color="var(--text-muted)" />, text: `Total Questions: Loading...` },
                { icon: <CheckCircle size={16} color="var(--color-success)" />, text: `Choose the best answer for each MCQ question` },
                { icon: <AlertCircle size={16} color="var(--color-error)" />, text: `Do NOT switch tabs — it will be detected` },
                { icon: <Shield size={16} color="var(--color-warning)" />, text: `Right-click and copy are disabled` },
                { icon: <Lock size={16} color="var(--text-muted)" />, text: `Do NOT close the browser window` },
                { icon: <Zap size={16} color="var(--color-primary-400)" />, text: `Auto-submit occurs when time runs out` },
                { icon: <Camera size={16} color="var(--text-muted)" />, text: selectedSchedule.camera_status === 'On' ? 'Camera required for proctoring' : 'Camera not required' },
              ].map((rule, i) => (
                <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14, color: 'var(--text-secondary)' }}>
                  {rule.icon}
                  <span>{rule.text}</span>
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              <button className="btn btn-ghost flex-1" onClick={() => setShowInstructions(false)}>Go Back</button>
              <button className="btn btn-primary flex-1 btn-lg" onClick={beginExam} style={{ gap: 8 }}>
                <Play size={16} fill="currentColor" /> Start Exam Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Wrap with ThemeProvider so candidate pages get theme support
export default function CandidateHome() {
  return (
    <ThemeProvider>
      <CandidateHomeInner />
    </ThemeProvider>
  );
}
