import { useState, useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Clock, ChevronLeft, ChevronRight, Flag,
  AlertTriangle, Camera, CameraOff, Zap, User, Hash, AlertOctagon, RefreshCw,
  Globe, CheckCircle2
} from 'lucide-react';
import { candidateExamAPI } from '../../api/apiClient';
import type { RootState } from '../../store';
import { setAnswer, decrementTimer, resetExamInfo } from '../../store/examSlice';
import Spinner from '../../components/common/Spinner';
import { ThemeProvider } from '../../components/common/ThemeContext';

function ExamDisplayInner() {
  const { examId, scheduleId } = useParams<{ examId: string; scheduleId: string }>();
  const { user, nameofcand, rollno, photo } = useSelector((s: RootState) => s.auth);
  const { questions, timeLeft, examInfo, scheduleInfo } = useSelector((s: RootState) => s.exam);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [currentIdx, setCurrentIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [tabWarnings, setTabWarnings] = useState(0);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [cameraLost, setCameraLost] = useState(false);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState(10);
  const videoRef = useRef<HTMLVideoElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Check if exam was already submitted (direct URL access guard)
  useEffect(() => {
    if (!scheduleId || !user || !questions.length) return;
    candidateExamAPI.checkSubmission(scheduleId, user)
      .then(res => {
        if (res.data?.submitted) {
          setAlreadySubmitted(true);
          // Stop camera immediately
          streamRef.current?.getTracks().forEach(t => t.stop());
          wsRef.current?.close();
        }
      })
      .catch(() => { /* silently ignore — allow exam to proceed */ });
  }, [scheduleId, user, questions.length]);

  // 10-second countdown to home when already-submitted
  useEffect(() => {
    if (!alreadySubmitted) return;
    if (redirectCountdown <= 0) { navigate('/exam/home'); return; }
    const t = setTimeout(() => setRedirectCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [alreadySubmitted, redirectCountdown]);

  // Start countdown timer
  useEffect(() => {
    timerRef.current = setInterval(() => {
      dispatch(decrementTimer());
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [dispatch]);

  // Auto-submit when time runs out
  useEffect(() => {
    if (timeLeft === 0 && questions.length > 0 && !submitting) {
      toast('Time\'s up! Auto-submitting your exam...', { duration: 3000, icon: <Clock size={16} color="var(--color-primary-400)" /> });
      handleSubmit(true);
    }
  }, [timeLeft]);

  // Anti-cheat: tab visibility detection
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        const count = tabWarnings + 1;
        setTabWarnings(count);
        toast.error(`Tab switch detected! Warning ${count}/3`, { duration: 4000, icon: <AlertTriangle size={16} color="var(--color-warning)" /> });
        if (count >= 3) {
          toast.error('Exam auto-submitted due to excessive tab switching.', { duration: 5000 });
          handleSubmit(true);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [tabWarnings]);

  // Anti-cheat: disable right-click
  useEffect(() => {
    const block = (e: Event) => e.preventDefault();
    const blockKeys = (e: KeyboardEvent) => {
      if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && e.key === 'I') || (e.ctrlKey && e.key === 'u')) {
        e.preventDefault();
      }
    };
    document.addEventListener('contextmenu', block);
    document.addEventListener('keydown', blockKeys);
    document.addEventListener('copy', block);
    return () => {
      document.removeEventListener('contextmenu', block);
      document.removeEventListener('keydown', blockKeys);
      document.removeEventListener('copy', block);
    };
  }, []);

  // Camera initialization
  useEffect(() => {
    if (examInfo && scheduleId) {
      initCamera();
    }
    return () => {
      streamRef.current?.getTracks().forEach(t => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
      wsRef.current?.close();
      peerRef.current?.close();
    };
  }, []);

  const initCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      setCameraStream(stream);
      setCameraEnabled(true);
      setCameraLost(false); // reset lost state on successful (re)init
      if (videoRef.current) videoRef.current.srcObject = stream;

      // Detect mid-exam camera shutdown
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.addEventListener('ended', () => {
          setCameraEnabled(false);
          setCameraLost(true);
        });
        videoTrack.onmute = () => {
          setCameraEnabled(false);
          setCameraLost(true);
        };
      }

      connectToExamRoom(stream);
    } catch (err) {
      console.warn('Camera not available:', err);
      setCameraEnabled(false);
    }
  };

  const connectToExamRoom = (stream: MediaStream) => {
    const candidateData = { user_id: user || '', name: nameofcand || user || '', roll_no: rollno || 0 };
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${proto}://${window.location.host}/ws/exam-room/${scheduleId}/candidate?user_id=${encodeURIComponent(candidateData.user_id)}&name=${encodeURIComponent(candidateData.name)}&roll_no=${candidateData.roll_no}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    peerRef.current = pc;

    stream.getTracks().forEach(track => pc.addTrack(track, stream));

    pc.onicecandidate = (event) => {
      if (event.candidate && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'webrtc_signal', to: 'supervisor', signal: { type: 'candidate', candidate: event.candidate } }));
      }
    };

    ws.onopen = async () => {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      ws.send(JSON.stringify({ type: 'webrtc_signal', to: 'supervisor', signal: offer }));
    };

    ws.onmessage = async (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === 'webrtc_signal') {
        if (msg.signal.type === 'answer') await pc.setRemoteDescription(new RTCSessionDescription(msg.signal));
        else if (msg.signal.type === 'candidate') await pc.addIceCandidate(new RTCIceCandidate(msg.signal.candidate));
      } else if (msg.type === 'supervisor_joined') {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        ws.send(JSON.stringify({ type: 'webrtc_signal', to: 'supervisor', signal: offer }));
      }
    };
  };

  const handleSubmit = async (autoSubmit = false) => {
    if (submitting) return;
    setSubmitting(true);
    setShowSubmitConfirm(false);
    if (timerRef.current) clearInterval(timerRef.current);

    try {
      const payload = {
        candEID: user!,
        ScheduleID: scheduleId!,
        examId: examId!,
        scheduleName: scheduleInfo?.schedule_name || '',
        scheduledTime: scheduleInfo?.scheduled_time || new Date().toISOString(),
        MarkPerQue: examInfo?.mark_per_que || 1,
        examTitle: examInfo?.exam_title || '',
        questions: questions.map(q => ({ questionID: q.id, givenAns: q.given_ans })),
      };
      await candidateExamAPI.submitExam(payload);
      dispatch(resetExamInfo());
      // Auto-shutdown camera on exam end
      streamRef.current?.getTracks().forEach(t => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
      wsRef.current?.close();
      peerRef.current?.close();
      toast.success(autoSubmit ? 'Exam auto-submitted!' : 'Exam submitted successfully!');
      navigate('/exam/End-Exam');
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Submission failed. Please try again.');
      setSubmitting(false);
    }
  };

  if (!questions.length) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-page)' }}>
        <div style={{ textAlign: 'center' }}>
          <Spinner size="lg" />
          <p style={{ color: 'var(--text-muted)', marginTop: 16 }}>Loading exam...</p>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIdx];
  const answeredCount = questions.filter(q => q.given_ans !== null).length;
  const optionKeys = ['option1', 'option2', 'option3', 'option4'] as const;
  const optionLabels = ['A', 'B', 'C', 'D'];

  // Format timer
  const hours = Math.floor(timeLeft / 3600);
  const minutes = Math.floor((timeLeft % 3600) / 60);
  const seconds = timeLeft % 60;
  const timerStr = hours > 0
    ? `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
    : `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  const timerUrgent = timeLeft < 300; // last 5 minutes

  return (
    <div style={{ height: '100dvh', background: 'var(--bg-page)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

      {/* Already-Submitted Overlay */}
      {alreadySubmitted && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          background: 'rgba(0,0,0,0.88)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(8px)',
        }}>
          <div style={{
            background: 'linear-gradient(135deg, rgba(34,197,94,0.1), rgba(16,185,129,0.08))',
            border: '1.5px solid rgba(34,197,94,0.35)',
            borderRadius: 24,
            padding: '48px 56px',
            textAlign: 'center',
            maxWidth: 480,
            boxShadow: '0 0 60px rgba(34,197,94,0.2)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
              <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'rgba(34,197,94,0.15)', border: '2px solid rgba(34,197,94,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CheckCircle2 size={40} color="#22c55e" />
              </div>
            </div>
            <h2 style={{ fontSize: 24, fontWeight: 800, color: '#22c55e', marginBottom: 12 }}>Exam Already Submitted</h2>
            <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.7)', lineHeight: 1.7, marginBottom: 28 }}>
              You have already submitted this exam.<br />
              Your results have been recorded.
            </p>
            <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: 12, padding: '16px 24px', marginBottom: 24 }}>
              <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', marginBottom: 4 }}>Redirecting to Home in</div>
              <div style={{ fontSize: 40, fontWeight: 900, fontFamily: 'var(--font-display)', color: '#22c55e' }}>{redirectCountdown}s</div>
            </div>
            <button className="btn btn-primary" onClick={() => navigate('/exam/home')} style={{ gap: 8 }}>
              Go to Home Now
            </button>
          </div>
        </div>
      )}

      {/* ── Top Bar ── */}
      <div className="exam-topbar" style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'var(--bg-nav)', backdropFilter: 'blur(16px)',
        borderBottom: '1px solid var(--border-color)',
        padding: '0 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        height: 64,
        gap: 12,
      }}>
        <div className="exam-topbar-title" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 28, height: 28, borderRadius: 7, background: 'linear-gradient(135deg, var(--color-primary-500), var(--color-primary-600))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Zap size={14} color="#fff" fill="#fff" />
          </div>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 200 }}>
            {examInfo?.exam_title}
          </span>
          {examInfo?.exam_lang && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 999, background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.25)', fontSize: 11, fontWeight: 600, color: 'var(--color-accent-400)', flexShrink: 0 }}>
              <Globe size={10} /> {examInfo.exam_lang}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          {/* Camera indicator */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: cameraEnabled ? 'var(--color-success)' : 'var(--text-muted)' }}>
            {cameraEnabled ? <Camera size={14} /> : <CameraOff size={14} />}
            {cameraEnabled ? 'Live' : 'No cam'}
          </div>
          {/* Timer */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '8px 16px', borderRadius: 8,
            background: timerUrgent ? 'rgba(239,68,68,0.15)' : 'rgba(249,115,22,0.12)',
            border: `1px solid ${timerUrgent ? 'rgba(239,68,68,0.35)' : 'rgba(249,115,22,0.25)'}`,
            animation: timerUrgent && timeLeft % 2 === 0 ? 'pulse-glow 1s infinite' : 'none',
          }}>
            <Clock size={15} color={timerUrgent ? 'var(--color-error)' : 'var(--color-primary-400)'} />
            <span style={{ fontSize: 18, fontWeight: 900, fontFamily: 'var(--font-display)', color: timerUrgent ? 'var(--color-error)' : 'var(--color-primary-400)', letterSpacing: 2 }}>
              {timerStr}
            </span>
          </div>
          {/* Progress */}
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Q {currentIdx + 1}/{questions.length}
          </span>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => setShowSubmitConfirm(true)}
            style={{ gap: 6 }}
          >
            <Flag size={13} /> Submit
          </button>
        </div>
      </div>

      <div className="exam-layout" style={{ display: 'flex', flex: 1, overflow: 'hidden', position: 'relative' }}>
        {/* ── Camera Lost Warning Overlay ── */}
        {cameraLost && (
          <div style={{
            position: 'absolute', inset: 0, zIndex: 200,
            background: 'rgba(0,0,0,0.72)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            backdropFilter: 'blur(4px)',
          }}>
            <div style={{
              background: 'linear-gradient(135deg, rgba(239,68,68,0.15), rgba(153,27,27,0.2))',
              border: '1.5px solid rgba(239,68,68,0.5)',
              borderRadius: 20,
              padding: '40px 48px',
              textAlign: 'center',
              maxWidth: 460,
              boxShadow: '0 0 60px rgba(239,68,68,0.3)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
                <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'rgba(239,68,68,0.2)', border: '2px solid rgba(239,68,68,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <AlertOctagon size={36} color="#ef4444" />
                </div>
              </div>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: '#ef4444', marginBottom: 10, letterSpacing: -0.3 }}>
                ⚠ Camera Disconnected
              </h2>
              <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.75)', lineHeight: 1.6, marginBottom: 28 }}>
                Your camera has been switched off or disconnected.<br />
                Please re-enable it immediately.<br />
                <span style={{ color: 'rgba(255,165,0,0.9)', fontWeight: 600 }}>Continued monitoring may be affected and flagged.</span>
              </p>
              <button
                className="btn btn-primary"
                style={{ gap: 8, background: 'rgba(239,68,68,0.85)', border: '1px solid rgba(239,68,68,0.6)' }}
                onClick={initCamera}
              >
                <RefreshCw size={15} /> Re-enable Camera
              </button>
              <p style={{ marginTop: 16, fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>
                You can still answer questions while this dialog is open
              </p>
            </div>
          </div>
        )}
        {/* ── Main Question Area ── */}
        <div className="exam-question-panel" style={{ flex: 1, padding: '32px 48px', minWidth: 0, overflowY: 'auto' }}>
          {/* Question Number + Progress Bar */}
          <div style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span className="badge badge-primary">Question {currentIdx + 1} of {questions.length}</span>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {Math.round((answeredCount / questions.length) * 100)}% completed
              </span>
            </div>
            <div style={{ height: 4, background: 'rgba(255,255,255,0.08)', borderRadius: 99, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${((currentIdx + 1) / questions.length) * 100}%`, background: 'linear-gradient(90deg, var(--color-primary-500), var(--color-accent-500))', borderRadius: 99, transition: 'width 0.4s ease' }} />
            </div>
          </div>

          {/* Question Image */}
          {currentQuestion.photo && (
            <div style={{ marginBottom: 20 }}>
              <img
                src={`/${currentQuestion.photo}`}
                alt="Question"
                style={{ maxHeight: 200, borderRadius: 12, border: '1px solid var(--border-color)' }}
              />
            </div>
          )}

          {/* Question Text */}
          <div style={{ marginBottom: 8 }}>
            <p style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.6, marginBottom: currentQuestion.que_trans ? 8 : 0 }}>
              {currentQuestion.question}
            </p>
            {currentQuestion.que_trans && (
              <p style={{ fontSize: 15, color: 'var(--text-secondary)', fontStyle: 'italic', lineHeight: 1.5 }}>
                {currentQuestion.que_trans}
              </p>
            )}
          </div>

          {/* Options */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 28 }}>
            {optionKeys.map((optKey, i) => {
              const optVal = currentQuestion[optKey as keyof typeof currentQuestion] as string;
              const optValT = currentQuestion[`${optKey}t` as keyof typeof currentQuestion] as string;
              const isSelected = currentQuestion.given_ans === optKey;
              return (
                <button
                  key={optKey}
                  onClick={() => dispatch(setAnswer({ questionId: currentQuestion.id, answer: optKey }))}
                  className={`answer-option ${isSelected ? 'selected' : ''}`}
                >
                  <div className="answer-option-label" style={{ background: isSelected ? 'rgba(249,115,22,0.3)' : 'rgba(255,255,255,0.08)', color: isSelected ? 'var(--color-primary-300)' : 'var(--text-secondary)' }}>
                    {optionLabels[i]}
                  </div>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={{ fontSize: 15, fontWeight: 500 }}>{optVal}</div>
                    {optValT && <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2, fontStyle: 'italic' }}>{optValT}</div>}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Navigation Buttons */}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 36 }}>
            <button
              className="btn btn-ghost"
              onClick={() => setCurrentIdx(i => Math.max(0, i - 1))}
              disabled={currentIdx === 0}
              style={{ gap: 8 }}
            >
              <ChevronLeft size={16} /> Previous
            </button>
            {currentIdx < questions.length - 1 ? (
              <button
                className="btn btn-primary"
                onClick={() => setCurrentIdx(i => i + 1)}
                style={{ gap: 8 }}
              >
                Next <ChevronRight size={16} />
              </button>
            ) : (
              <button
                className="btn btn-primary"
                onClick={() => setShowSubmitConfirm(true)}
                style={{ gap: 8 }}
              >
                <Flag size={15} /> Review & Submit
              </button>
            )}
          </div>
        </div>

        {/* ── Question Navigator Sidebar (RIGHT) ── */}
        <div className="exam-navigator" style={{
          width: 230,
          borderLeft: '1px solid var(--border-color)',
          padding: 16,
          overflowY: 'auto',
          background: 'rgba(0,0,0,0.15)',
          display: 'flex',
          flexDirection: 'column',
          gap: 0,
          flexShrink: 0,
          height: '100%',
        }}>
          {/* Candidate Identity Card */}
          <div style={{
            background: 'rgba(249,115,22,0.07)',
            border: '1px solid rgba(249,115,22,0.15)',
            borderRadius: 10,
            padding: '12px',
            marginBottom: 16,
          }}>
            {/* Avatar row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8 }}>
              <img
                src={
                  photo
                    ? (photo.startsWith('uploads/')
                        ? `/uploads/${photo.replace('uploads/', '')}`
                        : `/${photo}`)
                    : `https://ui-avatars.com/api/?name=${encodeURIComponent(nameofcand || user || 'C')}&background=f97316&color=fff&size=40`
                }
                alt={nameofcand || 'Candidate'}
                style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover', border: '2px solid rgba(249,115,22,0.35)', flexShrink: 0 }}
                onError={e => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(nameofcand || 'C')}&background=f97316&color=fff&size=40`; }}
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 2 }}>Candidate</div>
                <div style={{
                  fontSize: 13, fontWeight: 700, color: 'var(--text-primary)',
                  lineHeight: 1.3, wordBreak: 'break-word',
                }}>
                  {nameofcand || user || '—'}
                </div>
              </div>
            </div>
            {rollno && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--text-secondary)' }}>
                <Hash size={11} color="var(--text-muted)" />
                <span>Roll {rollno}</span>
              </div>
            )}
          </div>

          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 }}>Navigator</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            {questions.map((q, idx) => (
              <button
                key={q.id}
                onClick={() => setCurrentIdx(idx)}
                className={`q-status-circle ${idx === currentIdx ? 'current' : q.given_ans ? 'answered' : ''}`}
                style={{ fontSize: 12 }}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              { color: 'var(--color-success)', label: `Answered (${answeredCount})` },
              { color: 'var(--text-muted)', label: `Unanswered (${questions.length - answeredCount})` },
              { color: '#fff', label: 'Current' },
            ].map(item => (
              <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-secondary)' }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: item.color, flexShrink: 0 }} />
                {item.label}
              </div>
            ))}
          </div>

          {/* Camera preview */}
          {cameraEnabled && (
            <div style={{ marginTop: 24 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>You</div>
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                style={{ width: '100%', borderRadius: 8, background: '#000', aspectRatio: '4/3', objectFit: 'cover', border: '1px solid var(--border-color)' }}
              />
            </div>
          )}
        </div>
      </div>

      {/* ── Submit Confirmation Modal ── */}
      {showSubmitConfirm && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ textAlign: 'center' }}>
            <AlertTriangle size={48} color="var(--color-warning)" style={{ marginBottom: 16 }} />
            <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>Submit Exam?</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 8 }}>
              You have answered <strong style={{ color: 'var(--color-primary-400)' }}>{answeredCount}</strong> of {questions.length} questions.
            </p>
            {answeredCount < questions.length && (
              <p style={{ color: 'var(--color-warning)', fontSize: 14, marginBottom: 16 }}>
                <AlertTriangle size={14} style={{ display: 'inline', verticalAlign: 'text-bottom' }} /> {questions.length - answeredCount} questions are unanswered.
              </p>
            )}
            <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 10, padding: 14, marginBottom: 24 }}>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Time Remaining</div>
              <div style={{ fontSize: 24, fontWeight: 900, fontFamily: 'var(--font-display)', color: timerUrgent ? 'var(--color-error)' : 'var(--color-primary-400)' }}>{timerStr}</div>
            </div>
            <div className="flex gap-3">
              <button className="btn btn-ghost flex-1" onClick={() => setShowSubmitConfirm(false)}>Continue Exam</button>
              <button
                className="btn btn-primary flex-1"
                onClick={() => handleSubmit(false)}
                disabled={submitting}
                style={{ gap: 8 }}
              >
                {submitting ? <Spinner size="sm" /> : <><Flag size={15} /> Confirm Submit</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ExamDisplay() {
  return (
    <ThemeProvider>
      <ExamDisplayInner />
    </ThemeProvider>
  );
}
