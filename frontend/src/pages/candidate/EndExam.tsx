import { Link } from 'react-router-dom';
import { CheckCircle, Home, Zap, Lock, BarChart, Mail } from 'lucide-react';

export default function EndExam() {
  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'radial-gradient(ellipse at 50% 30%, rgba(34,197,94,0.08) 0%, transparent 60%), var(--bg-page)',
      padding: 24,
    }}>
      <div style={{ textAlign: 'center', maxWidth: 520 }} className="animate-slide-up">
        {/* Success Icon */}
        <div style={{ width: 96, height: 96, borderRadius: '50%', background: 'rgba(34,197,94,0.12)', border: '2px solid rgba(34,197,94,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 28px', boxShadow: '0 0 40px rgba(34,197,94,0.2)' }}>
          <CheckCircle size={48} color="var(--color-success)" />
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
          <div style={{ width: 24, height: 24, borderRadius: 6, background: 'linear-gradient(135deg, var(--color-primary-500), var(--color-primary-600))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Zap size={12} color="#fff" fill="#fff" />
          </div>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-muted)', fontFamily: 'var(--font-display)' }}>viro.exam</span>
        </div>

        <h1 style={{ fontSize: 36, fontWeight: 900, fontFamily: 'var(--font-display)', marginBottom: 12, background: 'linear-gradient(135deg, var(--color-success), #86efac)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          Exam Submitted!
        </h1>
        <p style={{ fontSize: 17, color: 'var(--text-secondary)', marginBottom: 8, lineHeight: 1.6 }}>
          Your answers have been recorded successfully.
        </p>
        <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 36 }}>
          Results will be made available by your supervisor after the exam session closes.
        </p>

        <div className="glass-card" style={{ padding: 24, marginBottom: 28, textAlign: 'left' }}>
          {[
            { icon: <CheckCircle size={16} color="var(--color-success)" />, text: 'All your answers have been saved' },
            { icon: <Lock size={16} color="var(--text-muted)" />, text: 'The exam session has ended' },
            { icon: <BarChart size={16} color="var(--color-primary-400)" />, text: 'Your supervisor will review the results' },
            { icon: <Mail size={16} color="var(--text-muted)" />, text: 'You may receive results via email' },
          ].map((item, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: i < 3 ? '1px solid var(--border-color)' : 'none', fontSize: 14, color: 'var(--text-secondary)' }}>
              {item.icon}
              <span>{item.text}</span>
            </div>
          ))}
        </div>

        <Link to="/exam" className="btn btn-primary btn-lg" style={{ gap: 8 }}>
          <Home size={18} /> Back to Home
        </Link>
      </div>
    </div>
  );
}

