import React, { useState } from 'react';
import { Box, TextField, Button, LinearProgress, IconButton, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CloseIcon from '@mui/icons-material/Close';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { useLocation, useNavigate } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

const ResetPassword = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { notify } = useNotifications();
  const prefilledEmail = location?.state?.email || '';
  const initialResetToken = location?.state?.resetToken || '';
  const requireLogin = location?.state?.requireLogin || false;
  // also check query params for email/otp (user clicked the email link)
  const qp = new URLSearchParams(location.search || '');
  const queryEmail = qp.get('email') || '';
  const queryOtp = qp.get('otp') || '';
  const queryMode = qp.get('mode') || '';
  const queryResetToken = qp.get('resetToken') || '';
  const [email, setEmail] = useState(prefilledEmail || queryEmail || '');
  const [otpEntry, setOtpEntry] = useState('');
  const [otpEntryLoading, setOtpEntryLoading] = useState(false);
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const auth = useAuth();
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);

  // incoming mode from query or navigation state (e.g. 'forgot' or 'account')
  const incomingMode = queryMode || location?.state?.mode || '';

  // indicate whether current password matches (for authenticated users)
  const [currentMatch, setCurrentMatch] = useState(null); // null = unknown, true = match, false = not match
  const currentCheckRef = React.useRef({ token: 0 });

  React.useEffect(() => {
    // If the server redirected here with a resetToken in the query string, use it
    // and move it into location.state so the component behaves as if it already
    // received a reset token (simplified forgot flow). Only do this when we
    // don't already have an initialResetToken.
    if (!initialResetToken && queryResetToken) {
      try {
        setResetToken(queryResetToken);
        navigate(location.pathname, { replace: true, state: { email: queryEmail, resetToken: queryResetToken, mode: queryMode } });
      } catch (e) { /* ignore */ }
      return; // skip autoVerify below since token is present
    }
    // Only attempt the server-side current-password check when we have a signed-in user
    if (!auth?.user) {
      // if not signed in, don't show check/X — keep state unknown
      setCurrentMatch(null);
      return;
    }
    if (!currentPassword) { setCurrentMatch(null); return; }
    const id = ++currentCheckRef.current.token;
    const t = setTimeout(async () => {
      try {
        const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
        const res = await fetch(`${base}/api/user/check-current-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ currentPassword }),
        });
        const d = await res.json();
        if (id !== currentCheckRef.current.token) return; // stale
        if (res.ok && typeof d.match === 'boolean') setCurrentMatch(Boolean(d.match));
        else setCurrentMatch(false);
      } catch (err) {
        console.error('Current password check failed', err);
        if (id === currentCheckRef.current.token) setCurrentMatch(false);
      }
    }, 500); // debounce 500ms
    return () => clearTimeout(t);
  }, [currentPassword, auth?.user]);

  const validate = () => {
    // password strength rules
    const pwd = String(newPassword || '');
    const checks = [
      { ok: pwd.length >= 8, msg: 'At least 8 characters' },
      { ok: /[a-z]/.test(pwd), msg: 'Lowercase letter' },
      { ok: /[A-Z]/.test(pwd), msg: 'Uppercase letter' },
      { ok: /[0-9]/.test(pwd), msg: 'Number' },
      { ok: /[^A-Za-z0-9]/.test(pwd), msg: 'Special character' },
    ];
    const failed = checks.filter(c => !c.ok).map(c => c.msg);
    if (failed.length > 0) {
      notify('Password must include: ' + failed.join(', '), 'error');
      return false;
    }
    if (newPassword !== confirmPassword) {
      notify('Passwords do not match', 'error');
      return false;
    }
    if (!resetToken) {
      notify('Missing reset token', 'error');
      return false;
    }
    return true;
  };

  // If user landed from the email link containing email+otp, automatically verify OTP to get resetToken
  React.useEffect(() => {
    let mounted = true;
    const autoVerify = async () => {
      // if a resetToken already exists or required params missing, do nothing
      if (initialResetToken || !queryEmail || !queryOtp) return;

      // Only require sign-in when the email link indicates an account-initiated flow.
      // For 'forgot' links we allow unauthenticated auto-verify so the simplified flow can proceed.
      if (incomingMode === 'account') {
        // If no one is signed in, show the sign-in prompt and preserve the intent
        if (!auth?.user) {
          try {
            navigate(location.pathname + location.search, { replace: true, state: { email: queryEmail, otp: queryOtp, requireLogin: true, mode: incomingMode, returnTo: location.pathname + location.search } });
          } catch (e) { /* ignore */ }
          return;
        }

        // If a different user is currently signed in on this browser, sign them out
        // and redirect to login prefilled with the recipient's email so the correct
        // account can sign in and confirm the change.
        try {
          const signedInEmail = (auth?.user?.email || '').toLowerCase();
          const recipientEmail = (queryEmail || '').toLowerCase();
          if (signedInEmail && recipientEmail && signedInEmail !== recipientEmail) {
            try { await auth.logout(); } catch (e) { /* ignore logout errors */ }
            try { navigate('/login', { state: { email: queryEmail, returnTo: location.pathname + location.search } }); } catch (e) { /* ignore */ }
            return;
          }
        } catch (e) {
          // fall through to attempt auto-verify if checking fails
          console.debug('account-mode check failed', e?.message || e);
        }
      }

      try {
        const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
        const res = await fetch(`${base}/api/user/verify-forgot-password-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: queryEmail, otp: queryOtp }),
        });
        const d = await res.json();
          if (res.ok && d?.resetToken) {
          if (!mounted) return;
          setResetToken(d.resetToken);
          // preserve mode when replacing state so the component keeps simplified forgot UI
          try { navigate(location.pathname, { replace: true, state: { email: queryEmail, resetToken: d.resetToken, mode: incomingMode } }); } catch (e) { /* ignore */ }
        } else {
          notify(d?.message || 'Failed to verify reset link', 'error');
        }
      } catch (err) {
        console.error('Auto verify error', err);
      }
    };
    autoVerify();
    return () => { mounted = false; };
  }, []); // run once on mount

  const canChange = Boolean(auth?.user || resetToken);
  const showRequireLogin = Boolean(requireLogin && !auth?.user && !resetToken);
  // If the visitor is not signed in and this is NOT an account-initiated link, allow entering OTP directly here
  const showInlineOtpEntry = (!auth?.user && !resetToken && incomingMode !== 'account');
  // Determine if this is the simplified forgot-password flow (only new + confirm fields).
  // Treat the flow as 'forgot' when the visitor is not authenticated and we see either:
  // - explicit mode=forgot, or
  // - an otp present in the query or location state, or
  // - a reset token was provided.
  const hasOtp = Boolean(queryOtp || location?.state?.otp);
  const hasResetToken = Boolean(initialResetToken || resetToken);
  const explicitModeForgot = (queryMode === 'forgot' || location?.state?.mode === 'forgot');
  const isForgotMode = (!auth?.user) && (explicitModeForgot || hasOtp || hasResetToken);

  // derived values for UI
  const pwd = String(newPassword || '');
  const strengthChecks = {
    length: pwd.length >= 8,
    lower: /[a-z]/.test(pwd),
    upper: /[A-Z]/.test(pwd),
    number: /[0-9]/.test(pwd),
    special: /[^A-Za-z0-9]/.test(pwd),
  };
  const passedCount = Object.values(strengthChecks).filter(Boolean).length;
  const strengthPercent = Math.round((passedCount / Object.keys(strengthChecks).length) * 100);
  const passwordsMatch = newPassword && confirmPassword && newPassword === confirmPassword;

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (!validate()) return;
    setLoading(true);
    try {
      const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      // prefer Authorization header if token present
      const headers = { 'Content-Type': 'application/json' };
      const authHeader = resetToken ? { Authorization: `Bearer ${resetToken}` } : {};
      // include currentPassword if user provided it (optional)
      const body = { newPassword, confirmPassword };
      if (currentPassword) body.currentPassword = currentPassword;

      const res = await fetch(`${base}/api/user/reset-password`, {
        method: 'PUT',
        headers: { ...headers, ...authHeader },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data?.message || 'Failed to reset password', 'error');
      } else {
        notify(data?.message || 'Password reset successful', 'success');
        // For security, force logout (clear session and local auth state) and direct user to login
        try {
          await auth.logout();
        } catch (e) {
          // ignore logout errors
        }
        notify('Please sign in with your new password', 'info');
        navigate('/login', { state: { email } });
      }
    } catch (err) {
      notify(err.message || 'Failed to reset password', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[60vh] flex items-center justify-center py-12 px-4">
      <div className="max-w-md w-full p-1 rounded-2xl" style={{ background: 'linear-gradient(135deg,#D1FAE5 0%, #86EFAC 40%, #10B981 100%)' }}>
        <div className="bg-white/90 rounded-2xl shadow-lg p-6 backdrop-blur-sm" style={{ border: '1px solid rgba(255,255,255,0.6)' }}>
          <h2 className="text-2xl font-semibold mb-1">Reset password</h2>
          <p className="text-sm text-gray-500 mb-4">Enter a new password for your account.</p>

          { showRequireLogin ? (
            <Box sx={{ display: 'grid', gap: 2 }}>
              <Typography variant="h6">Sign in to continue</Typography>
              <Typography variant="body1">You clicked the reset link from your email. For security, please sign in before changing your password.</Typography>
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <Button variant="contained" onClick={() => navigate('/login', { state: { email: prefilledEmail } })}>Sign in</Button>
                </Box>
            </Box>
          ) : !canChange ? (
            <Box sx={{ display: 'grid', gap: 2 }}>
              <Typography variant="body1">You need to be signed in to change your password, or use a valid reset token from your email.</Typography>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Button variant="contained" onClick={() => navigate('/login', { state: { email: prefilledEmail } })}>Sign in</Button>
              </Box>
            </Box>
          ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            {/* Inline OTP entry for users who landed on this page without query params */}
            {showInlineOtpEntry && !isForgotMode && (
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Typography variant="body2">Enter the OTP from your email to continue</Typography>
                <TextField label="Email" size="small" value={email} onChange={(e) => setEmail(e.target.value)} fullWidth />
                <TextField label="OTP" size="small" value={otpEntry} onChange={(e) => setOtpEntry(e.target.value)} fullWidth />
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button variant="outlined" onClick={async () => {
                    if (!email || !otpEntry) { notify('Email and OTP are required', 'error'); return; }
                    setOtpEntryLoading(true);
                    try {
                      const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
                      const res = await fetch(`${base}/api/user/verify-forgot-password-otp`, {
                        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, otp: otpEntry })
                      });
                      const d = await res.json();
                      if (!res.ok) { notify(d?.message || 'OTP verify failed', 'error'); return; }
                      if (d?.resetToken) {
                        setResetToken(d.resetToken);
                        notify('OTP verified — you may now set a new password', 'success');
                      }
                    } catch (err) {
                      notify(err?.message || 'OTP verify failed', 'error');
                    } finally { setOtpEntryLoading(false); }
                  }} disabled={otpEntryLoading}>{otpEntryLoading ? 'Verifying...' : 'Verify OTP'}</Button>
                </Box>
                <Box sx={{ borderTop: '1px solid', borderColor: 'divider', mt: 1, pt: 1 }} />
              </Box>
            )}
            {/* If this is a forgot-password flow, hide the current-password input and show a simplified form */}
            {!isForgotMode && (
              <TextField
                label="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                size="small"
                fullWidth
                type={showCurrentPassword ? 'text' : 'password'}
                InputProps={{
                  endAdornment: (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {auth?.user ? (
                        (currentMatch === true ? <CheckCircleIcon color="success" fontSize="small" /> : currentMatch === false ? <CloseIcon color="error" fontSize="small" /> : null)
                      ) : (
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>Sign in to verify</Typography>
                      )}
                      <IconButton onClick={() => setShowCurrentPassword((s) => !s)} edge="end" aria-label="toggle current password visibility">
                        {showCurrentPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </div>
                  ),
                }}
              />
            )}

            <TextField
              label={isForgotMode ? 'New password' : 'New password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              size="small"
              fullWidth
              type={showNewPassword ? 'text' : 'password'}
              InputProps={{
                endAdornment: (
                  <IconButton onClick={() => setShowNewPassword((s) => !s)} edge="end" aria-label="toggle password visibility">
                    {showNewPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                ),
              }}
            />

            {/* password strength progress */}
            <div style={{ width: '100%' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
                <Typography variant="body2">Password strength</Typography>
                <Typography variant="caption" color="text.secondary">{strengthPercent}%</Typography>
              </Box>
              {/* color-coded progress bar */}
              <LinearProgress
                variant="determinate"
                value={strengthPercent}
                sx={{
                  height: 8,
                  borderRadius: 2,
                  mb: 1,
                  '& .MuiLinearProgress-bar': {
                    backgroundColor: strengthPercent >= 80 ? '#16a34a' : strengthPercent >= 50 ? '#f59e0b' : '#ef4444'
                  }
                }}
              />
              <Typography variant="caption" sx={{ mb: 1, display: 'block', color: strengthPercent >= 80 ? 'success.main' : strengthPercent >= 50 ? 'warning.main' : 'error.main' }}>{strengthPercent >= 80 ? 'Strong' : strengthPercent >= 50 ? 'Medium' : 'Weak'}</Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {strengthChecks.length ? <CheckCircleIcon color={strengthChecks.length ? 'success' : 'disabled'} fontSize="small" /> : <CloseIcon fontSize="small" />}
                  <Typography variant="caption">At least 8 characters</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {strengthChecks.lower ? <CheckCircleIcon color="success" fontSize="small" /> : <CloseIcon fontSize="small" />}
                  <Typography variant="caption">Lowercase letter</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {strengthChecks.upper ? <CheckCircleIcon color="success" fontSize="small" /> : <CloseIcon fontSize="small" />}
                  <Typography variant="caption">Uppercase letter</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {strengthChecks.number ? <CheckCircleIcon color="success" fontSize="small" /> : <CloseIcon fontSize="small" />}
                  <Typography variant="caption">Number</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {strengthChecks.special ? <CheckCircleIcon color="success" fontSize="small" /> : <CloseIcon fontSize="small" />}
                  <Typography variant="caption">Special character</Typography>
                </Box>
              </Box>
            </div>

            <TextField
              label="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              size="small"
              fullWidth
              type={showConfirmPassword ? 'text' : 'password'}
              InputProps={{
                endAdornment: (
                  <IconButton onClick={() => setShowConfirmPassword((s) => !s)} edge="end" aria-label="toggle confirm password visibility">
                    {showConfirmPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                ),
              }}
            />

            {/* show a match indicator */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', mt: -1 }}>
              {confirmPassword ? (
                passwordsMatch ? <Typography variant="caption" color="success.main" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}><CheckCircleIcon fontSize="small" />Passwords match</Typography>
                : <Typography variant="caption" color="error" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}><CloseIcon fontSize="small" />Not matching</Typography>
              ) : null}
            </Box>

            <div className="flex items-center gap-3">
              <Button type="submit" variant="contained" disabled={loading || strengthPercent < 100 || !passwordsMatch || !resetToken} className="btn-gradient !py-2 px-6">
                {loading ? 'Resetting...' : 'Reset Password'}
              </Button>
            </div>
          </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
