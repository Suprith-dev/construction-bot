import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ArrowRight, Loader2, Lock } from 'lucide-react';
import { Button } from '../components/ui';
import { useAuth } from '../context/AuthContext';

import { API_BASE } from '../lib/utils';

export default function Login() {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('login'); // login, forgot, verify, reset
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const { fetchMe } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password }),
        credentials: 'include'
      });
      const data = await res.json();

      if (data.success) {
        await fetchMe();
        navigate('/');
      } else {
        setError(data.error || 'Invalid credentials');
      }
    } catch (err) {
      setError('Network error. Make sure backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOTP = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) {
        setMode('verify');
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, otp }),
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) {
        setResetToken(data.resetToken);
        setMode('reset');
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetToken, newPassword }),
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) {
        alert('Password reset successful! Please login.');
        setMode('login');
        setPassword('');
        setError('');
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50/50 p-4 relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-orange-100/40 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3"></div>
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-rose-100/40 rounded-full blur-3xl translate-y-1/2 -translate-x-1/3"></div>

      <div className="w-full max-w-md relative z-10">
        <div className="bg-white rounded-3xl shadow-xl shadow-gray-200/50 border border-gray-100 p-8 sm:p-10">
          
          <div className="flex justify-center mb-8">
            <div className="w-14 h-14 bg-gradient-to-br from-orange-500 to-rose-600 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-200">
              <Building2 className="w-7 h-7 text-white" />
            </div>
          </div>

          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight mb-1">
              {mode === 'login' ? 'Welcome back' : mode === 'forgot' ? 'Forgot Password' : mode === 'verify' ? 'Verify OTP' : 'Reset Password'}
            </h1>
            <p className="text-sm text-gray-500">
              {mode === 'login' ? 'Sign in to the BuildTrack dashboard' : mode === 'forgot' ? 'We will send an OTP to your WhatsApp' : mode === 'verify' ? `Enter the 6-digit code sent to ${phone}` : 'Enter your new secure password'}
            </p>
          </div>

          {mode === 'login' && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Phone Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="Enter admin phone"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-800 placeholder:text-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-all"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">Password</label>
                  <button type="button" onClick={() => setMode('forgot')} className="text-[10px] font-bold text-orange-500 hover:underline">Forgot?</button>
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-800 placeholder:text-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-all"
                  required
                />
              </div>

              {error && (
                <div className="bg-red-50 text-red-600 text-[10px] px-4 py-3 rounded-xl flex items-start gap-2 border border-red-100 font-medium">
                  <Lock className="w-3.5 h-3.5 flex-shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              <Button
                type="submit"
                className="w-full h-12 text-sm mt-2 shadow-lg shadow-orange-500/20"
                icon={loading ? Loader2 : ArrowRight}
                loading={loading}
              >
                {loading ? 'Signing in…' : 'Sign In'}
              </Button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleRequestOTP} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Enter Registered Phone</label>
                <input
                  type="text"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="+91..."
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-800 placeholder:text-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-all"
                  required
                />
              </div>

              {error && <p className="text-[10px] text-red-500 font-medium text-center">{error}</p>}

              <Button type="submit" className="w-full h-12 text-sm" loading={loading}>
                {loading ? 'Sending...' : 'Send OTP via WhatsApp'}
              </Button>
              <button type="button" onClick={() => setMode('login')} className="w-full text-xs text-gray-400 hover:text-gray-600">Back to Login</button>
            </form>
          )}

          {mode === 'verify' && (
            <form onSubmit={handleVerifyOTP} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">6-Digit OTP Code</label>
                <input
                  type="text"
                  value={otp}
                  onChange={e => setOtp(e.target.value)}
                  placeholder="000000"
                  maxLength={6}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-center text-lg font-bold tracking-[0.5em] text-gray-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-all"
                  required
                />
              </div>

              {error && <p className="text-[10px] text-red-500 font-medium text-center">{error}</p>}

              <Button type="submit" className="w-full h-12 text-sm" loading={loading}>
                {loading ? 'Verifying...' : 'Verify & Proceed'}
              </Button>
              <button type="button" onClick={() => setMode('forgot')} className="w-full text-xs text-gray-400 hover:text-gray-600 font-medium">Re-send code</button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-all"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Confirm Password</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-all"
                  required
                />
              </div>

              {error && <p className="text-[10px] text-red-500 font-medium text-center">{error}</p>}

              <Button type="submit" className="w-full h-12 text-sm" loading={loading}>
                {loading ? 'Updating...' : 'Update Password'}
              </Button>
            </form>
          )}

        </div>
      </div>
    </div>
  );
}
