import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Mail, KeyRound, Lock, ArrowLeft, Zap, CheckCircle } from 'lucide-react';
import { authAPI } from '../../api/apiClient';
import Spinner from '../../components/common/Spinner';

export default function ForgotPasswordPage() {
  const location = useLocation();
  const prefillEmail = (location.state as any)?.email || '';
  const readonly = !!(location.state as any)?.readonly;

  const [email, setEmail] = useState(prefillEmail);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSendOtp = async () => {
    if (!email) { toast.error('Please enter your email'); return; }
    setLoading(true);
    try {
      await authAPI.forgotPassword(email);
      setOtpSent(true);
      toast.success('OTP sent to your email!');
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to send OTP');
    } finally { setLoading(false); }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || !newPassword) { toast.error('Please fill all fields'); return; }
    setLoading(true);
    try {
      await authAPI.resetPassword({ emailId: email, otp, newPassword });
      setSuccess(true);
      toast.success('Password reset successfully!');
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Password reset failed');
    } finally { setLoading(false); }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'radial-gradient(ellipse at 30% 40%, rgba(249,115,22,0.07) 0%, transparent 60%), var(--bg-page)',
      padding: 'var(--space-4)',
    }}>
      <div style={{ width: '100%', maxWidth: 440 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <div style={{ width: 36, height: 36, borderRadius: 9, background: 'linear-gradient(135deg, var(--color-primary-500), var(--color-primary-600))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Zap size={18} color="#fff" fill="#fff" />
            </div>
            <span style={{ fontSize: 22, fontWeight: 800, fontFamily: 'var(--font-display)', background: 'linear-gradient(135deg, #fff, var(--color-primary-300))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              viro.exam
            </span>
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>Reset Password</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 4 }}>We'll send an OTP to your email</p>
        </div>

        {success ? (
          <div className="glass-card" style={{ padding: 40, textAlign: 'center' }}>
            <CheckCircle size={52} color="var(--color-success)" style={{ marginBottom: 16 }} />
            <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Password Updated!</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>Your password has been reset successfully.</p>
            <Link to="/login-user" className="btn btn-primary btn-lg w-full">Sign In Now</Link>
          </div>
        ) : (
          <div className="glass-card" style={{ padding: 32 }}>
            {/* Step 1: Email */}
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  id="forgot-email"
                  type="email"
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  readOnly={readonly}
                  placeholder="Enter your email"
                />
              </div>
            </div>
            <button
              id="send-otp-btn"
              type="button"
              className="btn btn-outline w-full"
              onClick={handleSendOtp}
              disabled={loading || otpSent}
              style={{ marginBottom: 20 }}
            >
              {loading && !otpSent ? <Spinner size="sm" /> : otpSent ? '✓ OTP Sent' : 'Send OTP'}
            </button>

            {otpSent && (
              <form onSubmit={handleReset}>
                <div className="form-group">
                  <label className="form-label">Enter OTP</label>
                  <div style={{ position: 'relative' }}>
                    <KeyRound size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                      id="otp-input"
                      type="text"
                      className="form-input"
                      style={{ paddingLeft: 38, letterSpacing: 6, fontSize: 18, fontWeight: 700 }}
                      value={otp}
                      onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="······"
                      maxLength={6}
                    />
                  </div>
                  <span style={{ fontSize: 12, color: 'var(--color-warning)' }}>⏱ OTP expires in 10 minutes</span>
                </div>
                <div className="form-group">
                  <label className="form-label">New Password</label>
                  <div style={{ position: 'relative' }}>
                    <Lock size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                      id="new-password-input"
                      type="password"
                      className="form-input"
                      style={{ paddingLeft: 38 }}
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      placeholder="At least 6 chars, letter, number, symbol"
                    />
                  </div>
                </div>
                <button
                  id="reset-password-btn"
                  type="submit"
                  className="btn btn-primary w-full btn-lg"
                  disabled={loading}
                >
                  {loading ? <Spinner size="sm" /> : 'Update Password'}
                </button>
              </form>
            )}
          </div>
        )}

        <p style={{ textAlign: 'center', marginTop: 20 }}>
          <Link to="/login-user" style={{ color: 'var(--color-primary-400)', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ArrowLeft size={14} /> Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}
