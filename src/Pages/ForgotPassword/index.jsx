import React, { useState } from 'react';
import { Box, TextField, Button, Divider } from '@mui/material';
import { useNavigate, useLocation } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationsContext.jsx';

const ForgotPassword = () => {
  const location = useLocation();
  const initialEmail = location?.state?.email || '';
  const [email, setEmail] = useState(initialEmail);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { notify } = useNotifications();

  const validate = () => {
    const e = {};
    if (!email) e.email = 'Please enter your email';
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) e.email = 'Please enter a valid email';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const sendOtp = async (ev) => {
    ev?.preventDefault?.();
    if (!validate()) return notify('Please fix the form errors', 'error');
    setLoading(true);
    try {
      const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      const res = await fetch(`${base}/api/user/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data?.message || 'Failed to send OTP';
        notify(msg, 'error');
        setErrors((s) => ({ ...s, submit: msg }));
        return;
      }

  notify(data?.message || 'OTP sent to your email', 'success');
  // pass email so Verify can pre-fill or use it; indicate this is a forgot-password flow
  navigate('/verify', { state: { email, mode: 'forgot' } });
    } catch (err) {
      notify(err.message || 'Failed to send OTP', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[60vh] flex items-center justify-center py-12 px-4">
      <div className="max-w-md w-full p-1 rounded-2xl" style={{ background: 'linear-gradient(135deg,#D1FAE5 0%, #86EFAC 40%, #10B981 100%)' }}>
        <div className="bg-white/90 rounded-2xl shadow-lg p-6 backdrop-blur-sm" style={{ border: '1px solid rgba(255,255,255,0.6)' }}>
          <h2 className="text-2xl font-semibold mb-1">Forgot your password?</h2>
          <p className="text-sm text-gray-500 mb-4">Enter the email associated with your account and we'll send an OTP to reset your password.</p>

          <form onSubmit={sendOtp} className="flex flex-col gap-3">
            <TextField
              label="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              size="small"
              fullWidth
              error={Boolean(errors.email)}
              helperText={errors.email}
              autoComplete="email"
            />

            <div className="flex items-center gap-3">
              <Button type="submit" variant="contained" disabled={loading} className="btn-gradient !py-2 px-6">
                {loading ? 'Sending...' : 'Send OTP'}
              </Button>
              <Button variant="outlined" onClick={() => { setEmail(''); setErrors({}); }} className="ml-auto">Clear</Button>
            </div>

            <Divider className="my-2" />

            <div className="text-sm text-gray-600">Didn't receive the email? Check your spam folder or try again in a few minutes.</div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;