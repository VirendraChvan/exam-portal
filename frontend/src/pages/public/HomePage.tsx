import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Zap, Shield, BarChart3, Users, Clock, BookOpen,
  CheckCircle, ArrowRight, Play, Star,
  Brain, Lock, Globe, Camera,
  FileSpreadsheet, Bell, Award, ExternalLink, Key, GraduationCap
} from 'lucide-react';

/* ── Animated Counter ── */
function AnimatedCounter({ end, duration = 2000, suffix = '' }: { end: number; duration?: number; suffix?: string }) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started.current) {
        started.current = true;
        let start = 0;
        const step = end / (duration / 16);
        const timer = setInterval(() => {
          start += step;
          if (start >= end) { setCount(end); clearInterval(timer); }
          else setCount(Math.floor(start));
        }, 16);
      }
    });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [end, duration]);
  return <div ref={ref}>{count.toLocaleString()}{suffix}</div>;
}

/* ── Feature Card ── */
function FeatureCard({ icon: Icon, title, desc, color }: { icon: any; title: string; desc: string; color: string }) {
  return (
    <div className="glass-card glass-card-hover" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ width: 48, height: 48, borderRadius: 12, background: color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={22} color="#fff" />
      </div>
      <div>
        <h3 style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>{title}</h3>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7 }}>{desc}</p>
      </div>
    </div>
  );
}

/* ── Step Card ── */
function StepCard({ num, title, desc }: { num: string; title: string; desc: string }) {
  return (
    <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
      <div style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(249,115,22,0.15)', border: '1px solid rgba(249,115,22,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <span style={{ fontSize: 18, fontWeight: 800, color: 'var(--color-primary-400)' }}>{num}</span>
      </div>
      <div>
        <h4 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>{title}</h4>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{desc}</p>
      </div>
    </div>
  );
}

export default function HomePage() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', handler);
    return () => window.removeEventListener('scroll', handler);
  }, []);

  const features = [
    { icon: BookOpen, title: 'Smart Exam Builder', desc: 'Create rich question banks with bilingual support, images, and bulk Excel import. Full CRUD management.', color: 'linear-gradient(135deg, #f97316, #ea6c00)' },
    { icon: Users, title: 'Candidate Management', desc: 'Register candidates individually or bulk-upload hundreds at once. Organize into smart groups.', color: 'linear-gradient(135deg, #3b82f6, #2563eb)' },
    { icon: Camera, title: 'Live Proctoring', desc: 'Real-time camera monitoring dashboard for supervisors. Watch all candidates simultaneously via WebRTC.', color: 'linear-gradient(135deg, #8b5cf6, #7c3aed)' },
    { icon: Shield, title: 'Anti-Cheating Engine', desc: 'Tab switch detection, copy prevention, DevTools blocking, right-click disable. Full exam integrity.', color: 'linear-gradient(135deg, #ef4444, #dc2626)' },
    { icon: BarChart3, title: 'Detailed Analytics', desc: 'Per-question result breakdowns, candidate score reports, and full Q&A audit trails.', color: 'linear-gradient(135deg, #22c55e, #16a34a)' },
    { icon: Clock, title: 'Scheduled Sessions', desc: 'Set precise exam start times. Candidates see a countdown; exams auto-unlock at the scheduled moment.', color: 'linear-gradient(135deg, #f59e0b, #d97706)' },
    { icon: FileSpreadsheet, title: 'Excel Bulk Upload', desc: 'Upload questions and candidates from .xlsx files with embedded image extraction support.', color: 'linear-gradient(135deg, #06b6d4, #0891b2)' },
    { icon: Globe, title: 'Multilingual Exams', desc: 'Display questions in two languages simultaneously. Perfect for regional and national examinations.', color: 'linear-gradient(135deg, #ec4899, #db2777)' },
    { icon: Brain, title: 'Auto-Grading', desc: 'Server-side grading with correct answer stripping. Marks computed instantly upon submission.', color: 'linear-gradient(135deg, #f97316, #3b82f6)' },
  ];

  return (
    <div style={{ background: 'var(--bg-page)', minHeight: '100vh' }}>
      {/* ── Navigation ── */}
      <nav style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 200,
        background: scrolled ? 'rgba(15,17,23,0.9)' : 'transparent',
        backdropFilter: scrolled ? 'blur(16px)' : 'none',
        borderBottom: scrolled ? '1px solid rgba(255,255,255,0.08)' : 'none',
        transition: 'all 0.3s ease',
        padding: '16px 0',
      }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 9, background: 'linear-gradient(135deg, var(--color-primary-500), var(--color-primary-600))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Zap size={18} color="#fff" fill="#fff" />
            </div>
            <span style={{ fontSize: 22, fontWeight: 800, fontFamily: 'var(--font-display)', background: 'linear-gradient(135deg, #fff, var(--color-primary-300))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              viro.exam
            </span>
          </div>
          <div style={{ display: 'flex', gap: 32, alignItems: 'center' }}>
            <a href="#features" style={{ color: 'var(--text-secondary)', fontSize: 14, fontWeight: 500, textDecoration: 'none', display: 'none' }}>Features</a>
            <a href="#how-it-works" style={{ color: 'var(--text-secondary)', fontSize: 14, fontWeight: 500, textDecoration: 'none' }}>How it Works</a>
            <Link to="/login-user" className="btn btn-primary" id="nav-login-btn">Login to Portal</Link>
          </div>
        </div>
      </nav>

      {/* ── Hero Section ── */}
      <section style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '120px 24px 80px',
        background: 'radial-gradient(ellipse at 50% 0%, rgba(249,115,22,0.12) 0%, transparent 60%), radial-gradient(ellipse at 100% 80%, rgba(59,130,246,0.08) 0%, transparent 50%)',
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Animated background orbs */}
        <div style={{ position: 'absolute', top: '15%', left: '10%', width: 300, height: 300, borderRadius: '50%', background: 'radial-gradient(circle, rgba(249,115,22,0.06) 0%, transparent 70%)', filter: 'blur(40px)', animation: 'pulse-glow 4s infinite' }} />
        <div style={{ position: 'absolute', bottom: '15%', right: '10%', width: 250, height: 250, borderRadius: '50%', background: 'radial-gradient(circle, rgba(59,130,246,0.06) 0%, transparent 70%)', filter: 'blur(40px)', animation: 'pulse-glow 4s infinite 2s' }} />

        <div style={{ maxWidth: 800, position: 'relative', zIndex: 1 }} className="animate-slide-up">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 16px', borderRadius: 999, background: 'rgba(249,115,22,0.1)', border: '1px solid rgba(249,115,22,0.2)', marginBottom: 28 }}>
            <Star size={14} color="var(--color-primary-400)" fill="var(--color-primary-400)" />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-primary-400)' }}>Professional Online Examination Platform</span>
          </div>

          <h1 style={{
            fontFamily: 'var(--font-display)', fontSize: 'clamp(48px, 8vw, 80px)',
            fontWeight: 900, lineHeight: 1.1, marginBottom: 24,
            background: 'linear-gradient(135deg, #fff 20%, var(--color-primary-300) 55%, var(--color-accent-300) 90%)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>
            viro.exam
          </h1>
          <p style={{ fontSize: 'clamp(18px, 3vw, 24px)', color: 'var(--text-secondary)', fontWeight: 500, marginBottom: 14, lineHeight: 1.4 }}>
            The smarter way to conduct online examinations
          </p>
          <p style={{ fontSize: 16, color: 'var(--text-muted)', marginBottom: 44, maxWidth: 580, margin: '0 auto 44px', lineHeight: 1.7 }}>
            A complete exam management ecosystem — create exams, manage candidates, schedule sessions, proctor in real-time, and analyze results with professional-grade tools.
          </p>
          <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/login-user" className="btn btn-primary btn-lg" id="hero-login-btn" style={{ gap: 8 }}>
              Login to Portal <ArrowRight size={18} />
            </Link>
            <a href="#features" className="btn btn-ghost btn-lg" style={{ gap: 8 }}>
              Explore Features <Play size={16} />
            </a>
          </div>

          {/* Stats Row */}
          <div style={{ display: 'flex', gap: 40, justifyContent: 'center', marginTop: 60, flexWrap: 'wrap' }}>
            {[
              { label: 'Questions Supported', end: 10000, suffix: '+' },
              { label: 'Anti-Cheat Rules', end: 9, suffix: '' },
              { label: 'Languages', end: 50, suffix: '+' },
            ].map((stat) => (
              <div key={stat.label} style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 36, fontWeight: 900, fontFamily: 'var(--font-display)', color: 'var(--color-primary-400)' }}>
                  <AnimatedCounter end={stat.end} suffix={stat.suffix} />
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features Section ── */}
      <section id="features" style={{ padding: '100px 24px', maxWidth: 1200, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 60 }}>
          <div style={{ display: 'inline-block', padding: '5px 14px', borderRadius: 999, background: 'rgba(249,115,22,0.1)', border: '1px solid rgba(249,115,22,0.2)', marginBottom: 16 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-primary-400)', letterSpacing: 1, textTransform: 'uppercase' }}>Everything You Need</span>
          </div>
          <h2 style={{ fontSize: 'clamp(28px, 4vw, 42px)', fontWeight: 800, fontFamily: 'var(--font-display)', color: 'var(--text-primary)', marginBottom: 14 }}>
            Built for Modern Examinations
          </h2>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', maxWidth: 560, margin: '0 auto', lineHeight: 1.7 }}>
            Every feature you need to run secure, scalable, and professional online exams — in one platform.
          </p>
        </div>
        <div className="grid-3">
          {features.map(f => <FeatureCard key={f.title} {...f} />)}
        </div>
      </section>

      {/* ── How It Works Section ── */}
      <section id="how-it-works" style={{ padding: '100px 24px', background: 'rgba(255,255,255,0.02)', borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 60 }}>
            <h2 style={{ fontSize: 'clamp(28px, 4vw, 40px)', fontWeight: 800, fontFamily: 'var(--font-display)', color: 'var(--text-primary)', marginBottom: 12 }}>
              How It Works
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 15 }}>Three roles. One seamless workflow.</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 48 }}>
            {/* Admin */}
            <div>
              <div style={{ marginBottom: 24, padding: '12px 20px', borderRadius: 10, background: 'rgba(249,115,22,0.08)', border: '1px solid rgba(249,115,22,0.15)', display: 'inline-block' }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-primary-400)', textTransform: 'uppercase', letterSpacing: 1, display: 'flex', alignItems: 'center', gap: 6 }}><Key size={16} /> Super Admin</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <StepCard num="1" title="Create Supervisor Accounts" desc="Admin sets up supervisor accounts with credentials. Welcome emails are sent automatically." />
                <StepCard num="2" title="Monitor Platform" desc="View platform-wide statistics: total supervisors and total candidates at a glance." />
              </div>
            </div>

            {/* Supervisor */}
            <div>
              <div style={{ marginBottom: 24, padding: '12px 20px', borderRadius: 10, background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.15)', display: 'inline-block' }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-accent-400)', textTransform: 'uppercase', letterSpacing: 1 }}>📋 Supervisor</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <StepCard num="1" title="Build Exam" desc="Create exam with questions, set duration, marks, and language. Bulk upload via Excel." />
                <StepCard num="2" title="Register Candidates" desc="Add candidates individually or upload a spreadsheet. Auto-generate credentials." />
                <StepCard num="3" title="Schedule & Launch" desc="Create groups, assign schedules, and monitor live sessions in real-time." />
                <StepCard num="4" title="Review Results" desc="Drill into per-candidate scores and question-by-question answer breakdowns." />
              </div>
            </div>

            {/* Candidate */}
            <div>
              <div style={{ marginBottom: 24, padding: '12px 20px', borderRadius: 10, background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.15)', display: 'inline-block' }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#4ade80', textTransform: 'uppercase', letterSpacing: 1, display: 'flex', alignItems: 'center', gap: 6 }}><GraduationCap size={16} /> Candidate</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <StepCard num="1" title="Login & See Exams" desc="View all assigned exams with schedule time and status (Pending / Completed)." />
                <StepCard num="2" title="Take the Exam" desc="Wait for exam time, read instructions, then answer questions with bilingual display." />
                <StepCard num="3" title="Auto-Submit" desc="Submit manually or the system auto-submits when time runs out. Results saved instantly." />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Security Section ── */}
      <section style={{ padding: '100px 24px' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 60, alignItems: 'center' }}>
          <div>
            <div style={{ display: 'inline-block', padding: '5px 14px', borderRadius: 999, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', marginBottom: 20 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#f87171', letterSpacing: 1, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}><Lock size={16} /> Security First</span>
            </div>
            <h2 style={{ fontSize: 'clamp(26px, 3.5vw, 38px)', fontWeight: 800, fontFamily: 'var(--font-display)', color: 'var(--text-primary)', marginBottom: 16, lineHeight: 1.2 }}>
              Enterprise-grade exam integrity
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 15, lineHeight: 1.8, marginBottom: 32 }}>
              Every exam is protected by a multi-layer anti-cheating engine. Correct answers never leave the server, and all suspicious activity is detected in real time.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                'Tab switch & window resize detection',
                'Copy/paste and right-click disabled',
                'DevTools keyboard shortcut blocking',
                'Server-side answer stripping & grading',
                'Duplicate submission prevention',
                'JWT token expiry & session security',
                'OTP-based password reset (10-min expiry)',
              ].map(item => (
                <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <CheckCircle size={16} color="var(--color-success)" />
                  <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{item}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {[
              { icon: Shield, label: 'JWT Auth', sub: '3-day expiry' },
              { icon: Lock, label: 'Bcrypt', sub: 'Salt factor 10' },
              { icon: Camera, label: 'Live Proctor', sub: 'WebRTC streams' },
              { icon: Bell, label: 'OTP Reset', sub: '10-min expiry' },
            ].map(item => (
              <div key={item.label} className="glass-card" style={{ padding: 24, textAlign: 'center' }}>
                <item.icon size={28} color="var(--color-primary-400)" style={{ marginBottom: 10 }} />
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{item.label}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{item.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Section ── */}
      <section style={{ padding: '80px 24px', textAlign: 'center' }}>
        <div style={{
          maxWidth: 700, margin: '0 auto', padding: '60px 40px', borderRadius: 28,
          background: 'linear-gradient(135deg, rgba(249,115,22,0.12) 0%, rgba(59,130,246,0.08) 100%)',
          border: '1px solid rgba(249,115,22,0.2)',
        }}>
          <Award size={48} color="var(--color-primary-400)" style={{ marginBottom: 20 }} />
          <h2 style={{ fontSize: 'clamp(24px, 4vw, 36px)', fontWeight: 800, fontFamily: 'var(--font-display)', color: 'var(--text-primary)', marginBottom: 14 }}>
            Ready to modernize your exams?
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 16, marginBottom: 32, lineHeight: 1.7 }}>
            Contact the administrator to get your supervisor account and start conducting professional online examinations today.
          </p>
          <Link to="/login-user" className="btn btn-primary btn-lg" id="cta-login-btn" style={{ gap: 8 }}>
            Login to Portal <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer style={{ borderTop: '1px solid var(--border-color)', padding: '48px 24px 32px', background: 'rgba(0,0,0,0.2)' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 24, marginBottom: 32 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, var(--color-primary-500), var(--color-primary-600))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Zap size={16} color="#fff" fill="#fff" />
              </div>
              <span style={{ fontSize: 18, fontWeight: 800, fontFamily: 'var(--font-display)', background: 'linear-gradient(135deg, #fff, var(--color-primary-300))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                viro.exam
              </span>
            </div>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              <Link to="/login-user" style={{ color: 'var(--text-secondary)', fontSize: 14, textDecoration: 'none' }}>Login</Link>
              <Link to="/Forgot-Password" style={{ color: 'var(--text-secondary)', fontSize: 14, textDecoration: 'none' }}>Reset Password</Link>
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              © {new Date().getFullYear()} viro.exam. All rights reserved.
            </p>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
              Developed by{' '}
              <strong style={{ color: 'var(--text-secondary)' }}>Virendra Chavan</strong>
              {' · '}
              <a
                href="https://instagram.com/virendra.exe"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--color-primary-400)', display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600 }}
                id="instagram-link"
              >
                <ExternalLink size={14} /> @virendra.exe
              </a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
