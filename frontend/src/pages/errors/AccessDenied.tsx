import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export default function AccessDenied() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-page)', padding: 24, textAlign: 'center' }}>
      <div className="animate-slide-up">
        <ShieldAlert size={72} color="var(--color-error)" style={{ marginBottom: 24, opacity: 0.8 }} />
        <h1 style={{ fontSize: 40, fontWeight: 900, fontFamily: 'var(--font-display)', color: 'var(--text-primary)', marginBottom: 12 }}>403</h1>
        <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>Access Denied</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 32, maxWidth: 400 }}>
          You don't have permission to view this page. Please log in with an account that has the required role.
        </p>
        <Link to="/login-user" className="btn btn-primary btn-lg" style={{ gap: 8 }}>
          <ArrowLeft size={18} /> Back to Login
        </Link>
      </div>
    </div>
  );
}

