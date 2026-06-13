import { Link } from 'react-router-dom';
import { Ghost, Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-page)', padding: 24, textAlign: 'center' }}>
      <div className="animate-slide-up">
        <Ghost size={72} color="var(--color-primary-400)" style={{ marginBottom: 24, opacity: 0.7 }} />
        <h1 style={{ fontSize: 80, fontWeight: 900, fontFamily: 'var(--font-display)', background: 'linear-gradient(135deg, var(--color-primary-400), var(--color-accent-400))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', lineHeight: 1 }}>404</h1>
        <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>Page Not Found</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 32, maxWidth: 380 }}>
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Link to="/" className="btn btn-primary btn-lg" style={{ gap: 8 }}>
          <Home size={18} /> Go Home
        </Link>
      </div>
    </div>
  );
}

