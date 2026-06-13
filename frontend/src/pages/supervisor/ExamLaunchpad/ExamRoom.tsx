import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowLeft, Monitor, Users, Video, VideoOff, Wifi, WifiOff, Zap } from 'lucide-react';
import type { RootState } from '../../../store';
import Spinner from '../../../components/common/Spinner';

interface CandidateStream {
  user_id: string;
  name: string;
  roll_no: number;
  photo: string;
  stream?: MediaStream;
  isActive: boolean;
  joinedAt: string;
}

// Peer connectivity state mapped to a UI label/color
type ConnectivityStatus = 'connected' | 'connecting' | 'poor' | 'offline';

function getPeerStatus(state: RTCIceConnectionState | undefined): ConnectivityStatus {
  switch (state) {
    case 'connected':
    case 'completed':
      return 'connected';
    case 'checking':
    case 'new':
      return 'connecting';
    case 'disconnected':
      return 'poor';
    case 'failed':
    case 'closed':
      return 'offline';
    default:
      return 'connecting';
  }
}

const CONNECTIVITY_CONFIG: Record<ConnectivityStatus, { label: string; color: string; pulse: boolean }> = {
  connected:  { label: 'Live',        color: '#22c55e', pulse: true  },
  connecting: { label: 'Connecting',  color: '#f59e0b', pulse: true  },
  poor:       { label: 'Poor',        color: '#f97316', pulse: false },
  offline:    { label: 'Offline',     color: '#ef4444', pulse: false },
};

export default function ExamRoom() {
  const { scheduleId } = useParams<{ scheduleId: string }>();
  const { user, nameofsv } = useSelector((s: RootState) => s.auth);
  const navigate = useNavigate();

  const [candidates, setCandidates] = useState<Map<string, CandidateStream>>(new Map());
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  // Per-candidate RTCIceConnectionState
  const [peerStates, setPeerStates] = useState<Map<string, RTCIceConnectionState>>(new Map());

  const wsRef = useRef<WebSocket | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const streamsRef = useRef<Map<string, MediaStream>>(new Map());

  const getWsUrl = () => {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const host = window.location.host;
    return `${proto}://${host}/ws/exam-room/${scheduleId}/supervisor?user_id=${encodeURIComponent(user || '')}&name=${encodeURIComponent(nameofsv || 'Supervisor')}`;
  };

  const updatePeerState = useCallback((candidateId: string, state: RTCIceConnectionState) => {
    setPeerStates(prev => new Map(prev).set(candidateId, state));
  }, []);

  const createPeerConnection = useCallback((candidateId: string): RTCPeerConnection => {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }]
    });

    pc.ontrack = (event) => {
      const stream = event.streams[0];
      streamsRef.current.set(candidateId, stream);
      setCandidates(prev => {
        const next = new Map(prev);
        const c = next.get(candidateId);
        if (c) next.set(candidateId, { ...c, stream });
        return next;
      });
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          type: 'webrtc_signal',
          to: candidateId,
          signal: { type: 'candidate', candidate: event.candidate }
        }));
      }
    };

    // Real-time connectivity tracking
    pc.oniceconnectionstatechange = () => {
      updatePeerState(candidateId, pc.iceConnectionState);
    };

    peersRef.current.set(candidateId, pc);
    return pc;
  }, [user, nameofsv, updatePeerState]);

  const handleSignal = useCallback(async (fromId: string, signal: any) => {
    let pc = peersRef.current.get(fromId);
    if (!pc) pc = createPeerConnection(fromId);

    if (signal.type === 'offer') {
      await pc.setRemoteDescription(new RTCSessionDescription(signal));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      wsRef.current?.send(JSON.stringify({ type: 'webrtc_signal', to: fromId, signal: answer }));
    } else if (signal.type === 'answer') {
      await pc.setRemoteDescription(new RTCSessionDescription(signal));
    } else if (signal.type === 'candidate' && signal.candidate) {
      await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
    }
  }, [createPeerConnection]);

  useEffect(() => {
    const ws = new WebSocket(getWsUrl());
    wsRef.current = ws;

    ws.onopen = () => {
      setConnectionStatus('connected');
      ws.send(JSON.stringify({ type: 'request_snapshot' }));
      const ping = setInterval(() => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'ping' })); }, 25000);
      (ws as any)._ping = ping;
    };

    ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'room_snapshot') {
          const map = new Map<string, CandidateStream>();
          (msg.candidates || []).forEach((p: any) => {
            map.set(p.user_id, { user_id: p.user_id, name: p.name, roll_no: p.roll_no || 0, photo: p.photo || '', isActive: true, joinedAt: p.joined_at });
          });
          setCandidates(map);
        } else if (msg.type === 'candidate_joined') {
          const p = msg.participant;
          setCandidates(prev => new Map(prev).set(p.user_id, { user_id: p.user_id, name: p.name, roll_no: p.roll_no || 0, photo: p.photo || '', isActive: true, joinedAt: p.joined_at }));
        } else if (msg.type === 'candidate_left') {
          setCandidates(prev => {
            const next = new Map(prev);
            const c = next.get(msg.user_id);
            if (c) next.set(msg.user_id, { ...c, isActive: false });
            return next;
          });
          peersRef.current.get(msg.user_id)?.close();
          peersRef.current.delete(msg.user_id);
        } else if (msg.type === 'webrtc_signal') {
          await handleSignal(msg.from, msg.signal);
        }
      } catch (e) { console.error('WS message parse error:', e); }
    };

    ws.onclose = () => { setConnectionStatus('disconnected'); clearInterval((ws as any)._ping); };
    ws.onerror = () => { setConnectionStatus('disconnected'); };

    return () => {
      clearInterval((ws as any)._ping);
      ws.close();
      peersRef.current.forEach(pc => pc.close());
      peersRef.current.clear();
    };
  }, [scheduleId, handleSignal]);

  const candidateList = Array.from(candidates.values());
  const activeCount = candidateList.filter(c => c.isActive).length;

  return (
    <div style={{ minHeight: '100%' }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8 page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button className="btn btn-ghost btn-icon" onClick={() => navigate(-1)}><ArrowLeft size={18} /></button>
          <div>
            <h1 className="page-title" style={{ marginBottom: 4 }}>Live Exam Room</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: connectionStatus === 'connected' ? 'var(--color-success)' : connectionStatus === 'connecting' ? 'var(--color-warning)' : 'var(--color-error)', animation: connectionStatus === 'connected' ? 'pulse-glow 2s infinite' : 'none' }} />
              <span style={{ fontSize: 13, color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
                {connectionStatus === 'connected' ? 'Live — Monitoring Active' : connectionStatus === 'connecting' ? 'Connecting...' : 'Disconnected'}
              </span>
              {connectionStatus === 'connected' && (
                <span className="badge badge-success"><Users size={11} /> {activeCount} Active</span>
              )}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {connectionStatus === 'connected' ? <Wifi size={18} color="var(--color-success)" /> : <WifiOff size={18} color="var(--color-error)" />}
        </div>
      </div>

      {/* Connection Pending */}
      {connectionStatus === 'connecting' && (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <Spinner size="lg" />
          <p style={{ color: 'var(--text-muted)', marginTop: 16 }}>Connecting to exam room...</p>
        </div>
      )}

      {/* No Candidates */}
      {connectionStatus === 'connected' && candidateList.length === 0 && (
        <div style={{ textAlign: 'center', padding: 80, color: 'var(--text-muted)' }}>
          <Monitor size={56} style={{ opacity: 0.25, marginBottom: 16 }} />
          <p style={{ fontSize: 16, marginBottom: 8 }}>Waiting for candidates to join...</p>
          <p style={{ fontSize: 13 }}>Candidates appear here as they start their exam session.</p>
        </div>
      )}

      {/* Camera Grid */}
      {candidateList.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
          {candidateList.map(cand => (
            <CandidateVideoCard
              key={cand.user_id}
              candidate={cand}
              peerState={peerStates.get(cand.user_id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Candidate Video Card ─────────────────────────────────────────────────────
interface CardProps {
  candidate: CandidateStream;
  peerState?: RTCIceConnectionState;
}

function CandidateVideoCard({ candidate, peerState }: CardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    if (videoRef.current && candidate.stream) {
      videoRef.current.srcObject = candidate.stream;
      setVideoReady(true);
    } else {
      setVideoReady(false);
    }
  }, [candidate.stream]);

  const connStatus: ConnectivityStatus = candidate.isActive
    ? getPeerStatus(peerState)
    : 'offline';
  const conn = CONNECTIVITY_CONFIG[connStatus];

  const photoSrc = candidate.photo?.startsWith('uploads/')
    ? `/uploads/${candidate.photo.replace('uploads/', '')}`
    : candidate.photo || '';

  const fallbackSrc = `https://ui-avatars.com/api/?name=${encodeURIComponent(candidate.name)}&background=f97316&color=fff&size=96`;

  const hasVideo = !!candidate.stream && videoReady;

  return (
    <div
      className="glass-card"
      style={{
        overflow: 'hidden',
        opacity: candidate.isActive ? 1 : 0.55,
        transition: 'opacity 0.4s ease',
      }}
    >
      {/* Video / Profile area */}
      <div style={{ position: 'relative', background: '#08090f', aspectRatio: '16/9', overflow: 'hidden' }}>

        {/* Video stream */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={false}
          style={{
            width: '100%', height: '100%', objectFit: 'cover',
            position: 'absolute', inset: 0,
            opacity: hasVideo ? 1 : 0,
            transition: 'opacity 0.5s ease',
          }}
        />

        {/* Camera-off fallback: profile image */}
        <div
          style={{
            position: 'absolute', inset: 0,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            opacity: hasVideo ? 0 : 1,
            transition: 'opacity 0.5s ease',
            background: 'radial-gradient(ellipse at center, #1a1d30 0%, #08090f 100%)',
          }}
        >
          <img
            src={photoSrc || fallbackSrc}
            alt={candidate.name}
            style={{
              width: 72, height: 72,
              borderRadius: '50%', objectFit: 'cover',
              border: '3px solid rgba(249,115,22,0.4)',
              boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
              marginBottom: 10,
            }}
            onError={e => { (e.target as HTMLImageElement).src = fallbackSrc; }}
          />
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)', letterSpacing: 0.5 }}>
            {candidate.isActive ? 'Camera off' : 'Left the room'}
          </p>
        </div>

        {/* ── Connectivity Status Indicator (top-left) ── */}
        <div style={{
          position: 'absolute', top: 8, left: 8,
          display: 'flex', alignItems: 'center', gap: 5,
          background: 'rgba(0,0,0,0.6)',
          backdropFilter: 'blur(6px)',
          borderRadius: 999,
          padding: '3px 10px 3px 7px',
          border: `1px solid ${conn.color}30`,
        }}>
          <div style={{
            width: 7, height: 7, borderRadius: '50%',
            background: conn.color,
            boxShadow: conn.pulse ? `0 0 6px ${conn.color}` : 'none',
            animation: conn.pulse ? 'pulse-glow 1.5s infinite' : 'none',
          }} />
          <span style={{ fontSize: 10, fontWeight: 700, color: conn.color, letterSpacing: 0.4 }}>
            {conn.label}
          </span>
        </div>

        {/* ── Video stream indicator (top-right) ── */}
        <div style={{ position: 'absolute', top: 8, right: 8 }}>
          {hasVideo
            ? <span className="badge badge-success" style={{ fontSize: 10, gap: 3 }}><Video size={9} /> Streaming</span>
            : <span className="badge badge-secondary" style={{ fontSize: 10, gap: 3 }}><VideoOff size={9} /> No Camera</span>
          }
        </div>

      </div>

      {/* Card footer */}
      <div style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border-color)' }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 1 }}>{candidate.name}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Roll #{candidate.roll_no}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{
            width: 8, height: 8, borderRadius: '50%',
            background: conn.color,
            boxShadow: conn.pulse ? `0 0 5px ${conn.color}` : 'none',
          }} />
          <span style={{ fontSize: 11, color: conn.color, fontWeight: 600 }}>{conn.label}</span>
        </div>
      </div>
    </div>
  );
}
