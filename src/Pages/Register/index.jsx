import React, { useState, useMemo } from 'react';
import { TextField, Button, Checkbox, FormControlLabel, Divider, IconButton, InputAdornment } from '@mui/material';
import { FaGoogle } from 'react-icons/fa';
import { HiOutlineEye, HiOutlineEyeOff } from 'react-icons/hi';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

import { getAuth, signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { firebaseapp } from '../../firebase.jsx';
const auth = getAuth(firebaseapp);
const googleProvider = new GoogleAuthProvider();

const mockRegister = ({ firstName, lastName, email, password, phone }) => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (email && password && firstName && lastName) resolve({ success: true, name: `${firstName} ${lastName}` });
      else reject(new Error('Invalid data'));
    }, 700);
  });
};

import { IoCloseSharp } from 'react-icons/io5';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { useLoginModal } from '../../context/LoginModalContext.jsx';

const Register = ({ onSuccess, onClose } = {}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [phone, setPhone] = useState('');
  const [agree, setAgree] = useState(true);
  const [dob, setDob] = useState('');
  const [dobError, setDobError] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const { notify } = useNotifications();
  const navigate = useNavigate();
  const { openLogin } = useLoginModal();
  const { login } = useAuth();

  // minimum age allowed for registration
  const MIN_AGE = 13;

  const computeAge = (value) => {
    if (!value) return null;
    const d = new Date(value);
    if (isNaN(d.getTime())) return null;
    const now = new Date();
    let age = now.getFullYear() - d.getFullYear();
    // adjust if birthday hasn't occurred yet this year
    const thisYearBirthday = new Date(now.getFullYear(), d.getMonth(), d.getDate());
    if (now < thisYearBirthday) age -= 1;
    return age;
  };

  const validate = () => {
    const e = {};
  if (!firstName) e.firstName = 'Please enter your first name';
  if (!lastName) e.lastName = 'Please enter your last name';
    if (!email) e.email = 'Please enter your email';
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) e.email = 'Please enter a valid email';
  if (!password) e.password = 'Please enter a password';
    else if (password.length < 8) e.password = 'Password must be at least 8 characters';
  if (!phone) e.phone = 'Please enter a phone number';
  else if (!/^[0-9]{11}$/.test(phone)) e.phone = 'Phone must be 11 digits (numbers only)';
    if (password !== confirm) e.confirm = 'Passwords do not match';
    if (!agree) e.agree = 'You must accept terms';
    // dob validation: required and age >= MIN_AGE
    if (!dob) e.dob = 'Please enter your date of birth';
    else {
      const d = new Date(dob);
      if (isNaN(d.getTime())) e.dob = 'Please enter a valid date';
      else {
        const now = new Date();
        if (d > now) e.dob = 'Date of birth cannot be in the future';
        const age = now.getFullYear() - d.getFullYear() - (now < new Date(now.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
        if (age < MIN_AGE) e.dob = `You must be at least ${MIN_AGE} years old`;
      }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // Password strength utilities
  const passwordScore = useMemo(() => {
    let score = 0;
    if (!password) return score;
    // length
    if (password.length >= 8) score += 1;
    if (password.length >= 12) score += 1;
    // variety: lowercase, uppercase, digits, symbols
    if (/[a-z]/.test(password)) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/\d/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;
    return Math.min(score, 6);
  }, [password]);

  const strengthLabel = useMemo(() => {
    switch (passwordScore) {
      case 0:
      case 1:
        return { label: 'Very weak', color: 'bg-red-500', pct: 16 };
      case 2:
        return { label: 'Weak', color: 'bg-orange-400', pct: 33 };
      case 3:
        return { label: 'Okay', color: 'bg-yellow-400', pct: 50 };
      case 4:
        return { label: 'Good', color: 'bg-emerald-400', pct: 66 };
      case 5:
        return { label: 'Strong', color: 'bg-green-500', pct: 83 };
      case 6:
      default:
        return { label: 'Very strong', color: 'bg-green-700', pct: 100 };
    }
  }, [passwordScore]);

  const suggestions = useMemo(() => {
    const s = [];
    if (!/[a-z]/.test(password)) s.push('Add lowercase letters');
    if (!/[A-Z]/.test(password)) s.push('Add uppercase letters');
    if (!/\d/.test(password)) s.push('Add numbers');
    if (!/[^A-Za-z0-9]/.test(password)) s.push('Add symbols (e.g. !@#$%)');
    if (password.length < 12) s.push('Use 12+ characters for better security');
    return s;
  }, [password]);

  const generatePassword = (len = 16) => {
    const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lower = 'abcdefghijklmnopqrstuvwxyz';
    const nums = '0123456789';
    const syms = '!@#$%^&*()-_=+[]{};:,.<>?~';
    const all = upper + lower + nums + syms;
    let out = '';
    // ensure at least one of each category
    out += upper[Math.floor(Math.random() * upper.length)];
    out += lower[Math.floor(Math.random() * lower.length)];
    out += nums[Math.floor(Math.random() * nums.length)];
    out += syms[Math.floor(Math.random() * syms.length)];
    for (let i = out.length; i < len; i += 1) out += all[Math.floor(Math.random() * all.length)];
    // shuffle
    out = out.split('').sort(() => Math.random() - 0.5).join('');
    return out;
  };

  const fillGenerated = () => {
    const p = generatePassword(16);
    setPassword(p);
    setConfirm(p);
    notify('Generated a strong password and filled both fields. Copy it somewhere safe.', 'info');
  };

  const submit = async (ev) => {
    ev?.preventDefault?.();
    if (!validate()) return notify('Please fix form errors', 'error');
    setLoading(true);
    try {
      const name = `${firstName} ${lastName}`.trim();
  const payload = { name, email, password, phone, dob, agree };
  const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
  const res = await fetch(`${base}/api/user/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        // server may return structured { message, error, success }
        const msg = data?.message || 'Registration failed';
        notify(msg, 'error');
        setErrors((s) => ({ ...s, submit: msg }));
      } else {
        notify(data?.message || 'Account created. Please verify your email.', 'success');
        // After registration, don't auto-login — redirect user to verify their email via OTP
        // pass the email so the Verify page can pre-fill or use it
  // persist pending verification email so Verify page can recover state
  try { localStorage.setItem('app.pendingVerifyEmail', email); } catch (e) { }
  if (typeof onSuccess === 'function') onSuccess({ ...data, email });
  else navigate('/verify', { state: { email } });
      }
    } catch (err) {
      notify(err.message || 'Registration failed', 'error');
      setErrors((s) => ({ ...s, submit: err.message }));
    } finally {
      setLoading(false);
    }
  };

  const authWithGoogle = async () => {
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      // Prefer the Google OAuth ID token from the OAuth credential (this is the token
      // that google-auth-library expects). fall back to Firebase ID token only if needed.
      let idToken = null;
      try {
        const credential = GoogleAuthProvider.credentialFromResult(result);
        idToken = credential?.idToken || null;
      } catch (e) {
        // ignore if credential extraction fails
      }
      if (!idToken) {
        // fallback (may be a Firebase Auth ID token which google-auth-library will reject)
        idToken = await result.user.getIdToken();
      }
      // DEBUG: log token presence and a small decoded payload for troubleshooting
      try {
        console.debug('Google sign-in idToken length:', idToken ? idToken.length : '<missing>');
        const parts = idToken.split('.');
        if (parts.length >= 2) {
          const payload = JSON.parse(decodeURIComponent(escape(atob(parts[1]))));
          console.debug('Google idToken payload (aud,iss,email):', { aud: payload.aud, iss: payload.iss, email: payload.email });
        }
      } catch (e) { console.debug('Failed to decode idToken for debug', e); }
      const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      const res = await fetch(`${base}/api/user/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data?.message || 'Google sign-in failed', 'error');
        return;
      }

      const returnedUser = data?.data?.user;
      const accesstoken = data?.data?.accesstoken;
      // update auth context
      try { login({ ...returnedUser, token: accesstoken }); } catch (e) { }

      notify(data?.message || 'Signed in with Google', 'success');
      if (typeof onSuccess === 'function') onSuccess(data);
      else navigate('/');
    } catch (err) {
      notify(err?.message || 'Google sign-in failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto p-1 rounded-2xl" style={{ background: 'linear-gradient(135deg,#D1FAE5 0%, #86EFAC 40%, #10B981 100%)' }}>
      <div className="bg-white rounded-2xl shadow-lg p-6 transform transition-all hover:scale-[1.01]">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-emerald-400 to-emerald-300 text-white shadow-inner" style={{ boxShadow: 'inset 0 -6px 12px rgba(0,0,0,0.06)' }}>
            <span aria-hidden className="text-xl">✦</span>
          </div>
          <div>
            <h3 className="text-2xl font-semibold">Create an account</h3>
            <p className="text-sm text-gray-500">Join GroceryWise for faster checkout and order tracking</p>
          </div>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <TextField label="First name" value={firstName} onChange={(e) => setFirstName(e.target.value)} size="small" fullWidth autoComplete="given-name" error={Boolean(errors.firstName)} helperText={errors.firstName} className="login-input" />
            <TextField label="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} size="small" fullWidth autoComplete="family-name" error={Boolean(errors.lastName)} helperText={errors.lastName} className="login-input" />
          </div>
          <TextField label="Email" value={email} onChange={(e) => setEmail(e.target.value)} size="small" fullWidth autoComplete="email" error={Boolean(errors.email)} helperText={errors.email} className="login-input" />
          <div>
            <TextField
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              size="small"
              fullWidth
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              error={Boolean(errors.password)}
              helperText={errors.password}
              className="login-input"
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => setShowPassword((s) => !s)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                      {showPassword ? <HiOutlineEyeOff /> : <HiOutlineEye />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            {/* strength bar + label */}
            <div className="mt-2 flex items-center justify-between">
              <div className="w-full mr-3 bg-gray-100 rounded-full h-2 overflow-hidden" aria-hidden>
                <div className={`${strengthLabel.color} h-2 rounded-full`} style={{ width: `${strengthLabel.pct}%`, transition: 'width 220ms ease' }} />
              </div>
              <div className="text-xs font-medium text-gray-700 w-28 text-right">{strengthLabel.label}</div>
            </div>

            {/* suggestions + generate/copy actions */}
            <div className="mt-2 flex items-start gap-2">
              <div className="flex-1 text-xs text-gray-500">
                {suggestions.length === 0 ? (
                  <div>Good password — consider saving it in a password manager.</div>
                ) : (
                  <ul className="list-disc ml-4">
                    {suggestions.slice(0, 3).map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <button type="button" className="px-3 py-1 rounded-md text-xs bg-emerald-600 text-white hover:bg-emerald-700" onClick={fillGenerated}>Generate</button>
                <button type="button" className="px-3 py-1 rounded-md text-xs bg-gray-100 text-gray-700 hover:bg-gray-200" onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(password);
                    notify('Password copied to clipboard', 'success');
                  } catch (err) {
                    notify('Unable to copy password', 'error');
                  }
                }}>Copy</button>
              </div>
            </div>
          </div>

          <TextField
            label="Confirm password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            size="small"
            fullWidth
            type={showConfirm ? 'text' : 'password'}
            autoComplete="new-password"
            error={Boolean(errors.confirm)}
            helperText={errors.confirm}
            className="login-input"
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setShowConfirm((s) => !s)} aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}>
                    {showConfirm ? <HiOutlineEyeOff /> : <HiOutlineEye />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
          {/* live match indicator */}
          <div className="text-xs mt-1">
            {confirm.length === 0 ? null : (
              password === confirm ? (
                <div className="text-emerald-600">Passwords match</div>
              ) : (
                <div className="text-red-600">Passwords do not match</div>
              )
            )}
          </div>
          <div>
            <TextField
              label="Date of birth"
              value={dob}
              onChange={(e) => {
                const v = e.target.value;
                setDob(v);
                // live validate
                if (!v) {
                  setDobError('Please enter your date of birth');
                  return;
                }
                const d = new Date(v);
                if (isNaN(d.getTime())) { setDobError('Please enter a valid date'); return; }
                const now = new Date();
                if (d > now) { setDobError('Date of birth cannot be in the future'); return; }
                const age = computeAge(v);
                if (age === null) { setDobError('Please enter a valid date'); return; }
                if (age < MIN_AGE) { setDobError(`You must be at least ${MIN_AGE} years old`); return; }
                setDobError('');
              }}
              size="small"
              fullWidth
              type="date"
              InputLabelProps={{ shrink: true }}
              error={Boolean(errors.dob || dobError)}
              helperText={errors.dob || dobError || ''}
              className="login-input"
            />
            {/* age indicator below input */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 12, color: '#6b7280' }} aria-hidden>
              <div>Min age: {MIN_AGE}</div>
              {dob ? (
                (() => {
                  const age = computeAge(dob);
                  if (age === null) return <WarningAmberIcon fontSize="small" style={{ color: '#f59e0b' }} />;
                  if (age >= MIN_AGE) return <CheckCircleIcon fontSize="small" style={{ color: '#10b981' }} />;
                  return <WarningAmberIcon fontSize="small" style={{ color: '#f59e0b' }} />;
                })()
              ) : null}
              {dob && computeAge(dob) !== null ? (
                <div style={{ marginLeft: 6, fontSize: 12, color: computeAge(dob) >= MIN_AGE ? '#065f46' : '#b45309' }}>
                  Age: {computeAge(dob)}
                </div>
              ) : null}
            </div>
          </div>
          <TextField
            label="Phone number"
            value={phone}
            onChange={(e) => {
              // allow digits only
              const cleaned = String(e.target.value || '').replace(/[^0-9]/g, '');
              // limit to 11 chars
              setPhone(cleaned.slice(0, 11));
            }}
            size="small"
            fullWidth
            autoComplete="tel"
            error={Boolean(errors.phone)}
            helperText={errors.phone || 'Enter 11 digits, numbers only'}
            className="login-input"
            inputProps={{ inputMode: 'numeric', pattern: '[0-9]*' }}
          />

          <div className="flex items-center justify-between">
            <FormControlLabel control={<Checkbox checked={agree} onChange={(e) => setAgree(e.target.checked)} />} label="I agree to the terms" />
            <button type="button" onClick={() => openLogin()} className="text-sm text-emerald-600 hover:underline">Already have an account?</button>
          </div>

          {errors.submit && <div className="text-sm text-red-600">{errors.submit}</div>}

          <div className="flex items-center gap-2">
            <Button type="submit" variant="contained" disabled={loading || password !== confirm || !agree || Boolean(dobError)} className="btn-gradient !py-2 px-6">{loading ? 'Creating...' : 'Create account'}</Button>
          </div>

          <Divider className="my-2" />

          <div className="flex items-center justify-center gap-2">
            <button type="button" className="px-3 py-2 rounded-md bg-white hover:bg-emerald-50 text-emerald-600 flex items-center gap-2 border border-emerald-100 btn-gradient" onClick={authWithGoogle}>
              <FaGoogle /> Continue with Google
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Register;
