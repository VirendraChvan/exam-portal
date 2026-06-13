import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import {
  BookOpen, Users, Rocket, BarChart3,
  UserCog, LogOut, Settings, X, Zap
} from 'lucide-react';
import type { RootState } from '../../store';
import { clearAuth } from '../../store/authSlice';

const navLinks = [
  { to: 'manage-exam',     label: 'Manage Exam',      icon: BookOpen },
  { to: 'manage-candidate',label: 'Manage Candidate', icon: Users },
  { to: 'exam-launchpad',  label: 'Exam Launchpad',   icon: Rocket },
  { to: 'Result-List',     label: 'Results',          icon: BarChart3 },
  { to: 'profile-manage',  label: 'Profile',          icon: UserCog },
];

export default function SvDashboard() {
  const { user, nameofsv, photo } = useSelector((s: RootState) => s.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);

  const handleLogout = () => {
    dispatch(clearAuth());
    navigate('/');
  };

  const avatarSrc = photo
    ? (photo.startsWith('uploads/') ? `/uploads/${photo.replace('uploads/', '')}` : `/${photo}`)
    : `https://ui-avatars.com/api/?name=${encodeURIComponent(nameofsv || 'S')}&background=f97316&color=fff`;

  return (
    <div className="page-with-sidebar">
      {/* ── Sidebar ── */}
      <aside className="sidebar">
        {/* Logo */}
        <div style={{ padding: '24px 20px 16px', borderBottom: '1px solid var(--border-color)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, var(--color-primary-500), var(--color-primary-600))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Zap size={16} color="#fff" fill="#fff" />
            </div>
            <span style={{ fontSize: 18, fontWeight: 800, fontFamily: 'var(--font-display)', background: 'linear-gradient(135deg, #fff, var(--color-primary-300))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>viro.exam</span>
          </div>
          <div style={{ marginTop: 8, fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1 }}>Supervisor Dashboard</div>
        </div>

        {/* Nav Links */}
        <nav style={{ flex: 1, padding: '16px 0', overflowY: 'auto' }}>
          {navLinks.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `sidebar-nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Profile Card */}
        <div style={{ padding: 16, borderTop: '1px solid var(--border-color)' }}>
          <div className="glass-card" style={{ padding: 14, borderRadius: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden' }}>
                <img src={avatarSrc} alt={nameofsv || ''} className="avatar avatar-sm" style={{ flexShrink: 0 }} />
                <div style={{ overflow: 'hidden' }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nameofsv || 'Supervisor'}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user}</div>
                </div>
              </div>
              <button
                id="sv-profile-settings-btn"
                className="btn btn-ghost btn-icon"
                style={{ flexShrink: 0, padding: 6, width: 28, height: 28 }}
                onClick={() => setProfileOpen(true)}
              >
                <Settings size={14} />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* ── Main Content ── */}
      <main className="page-main">
        <Outlet />
      </main>

      {/* ── Profile Popup Modal ── */}
      {profileOpen && (
        <div className="modal-overlay" onClick={() => setProfileOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 380, textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
              <button className="btn btn-ghost btn-icon" onClick={() => setProfileOpen(false)}><X size={16} /></button>
            </div>
            <img
              src={avatarSrc}
              alt={nameofsv || ''}
              className="avatar avatar-xl"
              style={{ margin: '0 auto 16px' }}
            />
            <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>{nameofsv || 'Supervisor'}</h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>{user}</p>
            <span className="badge badge-primary" style={{ marginBottom: 24 }}>Supervisor</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <NavLink
                to="profile-manage"
                className="btn btn-outline w-full"
                onClick={() => setProfileOpen(false)}
                style={{ gap: 8 }}
              >
                <UserCog size={16} /> Edit Profile
              </NavLink>
              <button
                className="btn btn-danger w-full"
                onClick={handleLogout}
                style={{ gap: 8 }}
              >
                <LogOut size={16} /> Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
