import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { TextField, Button, IconButton, InputAdornment, Checkbox, FormControlLabel, Divider } from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { FaGoogle } from 'react-icons/fa';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { Link, useNavigate } from 'react-router-dom';
import { getAuth, signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { firebaseapp } from '../../firebase.jsx';
const authFirebase = getAuth(firebaseapp);
const googleProvider = new GoogleAuthProvider();

const mockAuthenticate = ({ email, password }) => {
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            if (email === 'user@example.com' && password === 'password') resolve({ success: true, name: 'Demo User' });
            else reject(new Error('Invalid credentials'));
        }, 700);
    });
};

import { IoCloseSharp } from 'react-icons/io5';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';

const Login = ({ onSuccess, onClose, onOpenRegister } = {}) => {

    const navigate = useNavigate();
    const auth = useAuth();
    const cart = useCart();

    const location = useLocation();
    const prefilled = location?.state?.email || localStorage.getItem('app.rememberedEmail') || '';
    const [email, setEmail] = useState(prefilled);
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
        const [loading, setLoading] = useState(false);
        const [remember, setRemember] = useState(true);
        const [errors, setErrors] = useState({});
    const { notify } = useNotifications();

        const validate = () => {
            const e = {};
            if (!email) e.email = 'Please enter your email';
            else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) e.email = 'Please enter a valid email';
            if (!password) e.password = 'Please enter your password';
            setErrors(e);
            return Object.keys(e).length === 0;
        };

    const submit = async (e) => {
        e?.preventDefault?.();
        const ok = validate();
        if (!ok) return notify('Please fix the form errors', 'error');
        setLoading(true);
        try {
            const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
            const res = await fetch(`${base}/api/user/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ email, password }),
            });
            const data = await res.json();
            if (!res.ok) {
                // if server indicates email not verified, redirect to verify
                const msg = data?.message || 'Login failed';
                notify(msg, 'error');
                setErrors((s) => ({ ...s, submit: msg }));
                if (/verify/i.test(String(msg))) {
                    try { localStorage.setItem('app.pendingVerifyEmail', email); } catch (e) {}
                    navigate('/verify', { state: { email } });
                }
                return;
            }

            // success: persist remembered email and set auth with the full user returned
            if (remember) localStorage.setItem('app.rememberedEmail', email);
            try {
                const accesstoken = data?.data?.accesstoken;
                const returnedUser = data?.data?.user;
                // store returned user (safe fields) and token
                auth.login({ ...returnedUser, token: accesstoken }, { remember });
                // refresh cart from server into CartContext (best-effort)
                try {
                    if (cart && typeof cart.fetchCartFromServer === 'function') {
                        cart.fetchCartFromServer().catch(() => {});
                    }
                } catch (e) {
                    // ignore
                }

                // Helper to fetch myList and populate localStorage + dispatch events
                const fetchAndPopulateMyList = async () => {
                    try {
                        const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
                        const res2 = await fetch(`${base}/api/myList/`, { credentials: 'include' });
                        if (!res2 || !res2.ok) return;
                        const d2 = await res2.json().catch(() => null);
                        const items = (d2 && d2.data) ? d2.data : [];
                        try { localStorage.setItem('app.myList', JSON.stringify(items)); } catch (e) {}
                        try { window.dispatchEvent(new CustomEvent('mylist-updated', { detail: { items } })); } catch (e) {}

                        // Also write into legacy `wishlist_items` used by UI components so wishlist survives logout/login.
                        try {
                            const mapped = Array.isArray(items) ? items.map(it => ({
                                id: it.productId || it.product || it.product_id || it._id || it.id,
                                name: it.productTitle || it.name || it.title || '',
                                title: it.productTitle || it.name || it.title || '',
                                image: it.image || it.images?.[0] || '',
                                price: typeof it.price !== 'undefined' ? it.price : (it.unitPrice || 0),
                                _mylistId: it._id || null,
                                productId: it.productId || (it.product || null),
                            })) : [];
                            try { localStorage.setItem('wishlist_items', JSON.stringify(mapped)); } catch (e) {}
                            try { window.dispatchEvent(new CustomEvent('wishlist-update', { detail: { items: mapped } })); } catch (e) {}
                        } catch (e) {
                            // ignore mapping errors
                        }
                    } catch (e) {
                        // ignore fetch errors
                    }
                };

                // fetch myList now before navigation so UI updates immediately
                try { await fetchAndPopulateMyList(); } catch (e) { /* ignore */ }
            } catch (e) {
                // ignore
            }

            notify(data?.message || 'Login successful', 'success');
            if (typeof onSuccess === 'function') onSuccess(data);

            // If login was initiated because user needs to return to a specific path, use that
            const returnTo = location?.state?.returnTo;
            try {
                if (returnTo) navigate(returnTo);
                else navigate('/');
            } catch (e) {
                // ignore navigation errors
            }
        } catch (err) {
            notify(err.message || 'Login failed', 'error');
            setErrors((s) => ({ ...s, submit: err.message || 'Login failed' }));
        } finally {
            setLoading(false);
        }
    };

        return (
                                <div className="max-w-md mx-auto p-1 rounded-2xl" style={{ background: 'linear-gradient(135deg,#D1FAE5 0%, #86EFAC 40%, #10B981 100%)' }}>
                                                                                                <div className="bg-white rounded-2xl shadow-lg p-6 transform transition-all hover:scale-[1.01]">
                                                                                                                    <div className="flex items-center gap-3 mb-3">
                                                                                        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-emerald-400 to-emerald-300 text-white shadow-inner" style={{ boxShadow: 'inset 0 -6px 12px rgba(0,0,0,0.06)' }}>
                                                                                            <span aria-hidden className="text-xl">❤</span>
                                                                                        </div>
                                                                                        <div>
                                                                                            <h3 className="text-2xl font-semibold">Welcome back</h3>
                                                                                            <p className="text-sm text-gray-500">Sign in to continue to GroceryWise</p>
                                                                                        </div>
                                                                                    </div>

                        <form onSubmit={submit} className="flex flex-col gap-3">
                    <TextField
                        label="Email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="login-input"
                        size="small"
                        fullWidth
                        autoComplete="email"
                        error={Boolean(errors.email)}
                        helperText={errors.email}
                        name='email'
                />

                    <TextField
                        label="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="login-input"
                        size="small"
                        fullWidth
                        type={showPassword ? 'text' : 'password'}
                        name='password'
                        autoComplete="current-password"
                        error={Boolean(errors.password)}
                        helperText={errors.password}
                        InputProps={{
                            endAdornment: (
                                <InputAdornment position="end">
                                    <IconButton size="small" onClick={() => setShowPassword((s) => !s)} aria-label="Toggle password visibility">
                                        {showPassword ? <VisibilityOff /> : <Visibility />}
                                    </IconButton>
                                </InputAdornment>
                            )
                        }}
                />

                            <div className="flex items-center justify-between">
                                <FormControlLabel control={<Checkbox checked={remember} onChange={(e) => setRemember(e.target.checked)} />} label="Remember me" />
                                <Link to="/forgot-password" state={{ email }} className="text-sm text-emerald-600 hover:underline" onClick={() => { if (typeof onClose === 'function') onClose(); }}>Forgot password?</Link>
                            </div>

                    {errors.submit && <div className="text-sm text-red-600">{errors.submit}</div>}

                                                                <div className="flex items-center gap-2">
                                                                <Button type="submit" variant="contained" disabled={loading} className="btn-gradient !py-2 px-6">
                                                                        {loading ? 'Signing in...' : 'Sign in'}
                                                                </Button>
                                                                {typeof onOpenRegister === 'function' ? (
                                                                    <button type="button" onClick={() => { if (typeof onClose === 'function') onClose(); onOpenRegister(); }} className="ml-auto text-sm font-medium text-emerald-600 hover:underline">Create account</button>
                                                                ) : (
                                                                    <Link to="/register" className="ml-auto text-sm font-medium text-emerald-600 hover:underline">Create account</Link>
                                                                )}
                                                        </div>

                    <Divider className="my-2" />

                            <div className="flex items-center justify-center gap-2">
                                <button type="button" className="px-3 py-2 rounded-md bg-white hover:bg-emerald-50 text-emerald-600 flex items-center gap-2 border border-emerald-100 btn-gradient" onClick={async () => {
                                    setLoading(true);
                                    try {
                                        const result = await signInWithPopup(authFirebase, googleProvider);
                                        // Prefer the Google OAuth ID token from the OAuth credential (what the server expects)
                                        let idToken = null;
                                        try {
                                            const credential = GoogleAuthProvider.credentialFromResult(result);
                                            idToken = credential?.idToken || null;
                                        } catch (e) {
                                            // ignore
                                        }
                                        if (!idToken) idToken = await result.user.getIdToken();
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
                                        try { auth.login({ ...returnedUser, token: accesstoken }, { remember }); } catch (e) { }
                                        notify(data?.message || 'Signed in with Google', 'success');
                                        // close modal if parent provided onSuccess/onClose
                                        try {
                                            if (typeof onSuccess === 'function') onSuccess(data);
                                            else if (typeof onClose === 'function') onClose();
                                        } catch (e) { /* ignore */ }
                                        // fetch myList (same logic as email login) so UI updates immediately
                                        try {
                                            const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
                                            const res2 = await fetch(`${base}/api/myList/`, { credentials: 'include' });
                                            if (res2 && res2.ok) {
                                                const d2 = await res2.json().catch(() => null);
                                                const items = (d2 && d2.data) ? d2.data : [];
                                                try { localStorage.setItem('app.myList', JSON.stringify(items)); } catch (e) {}
                                                try { window.dispatchEvent(new CustomEvent('mylist-updated', { detail: { items } })); } catch (e) {}
                                                try {
                                                    const mapped = Array.isArray(items) ? items.map(it => ({
                                                        id: it.productId || it.product || it.product_id || it._id || it.id,
                                                        name: it.productTitle || it.name || it.title || '',
                                                        title: it.productTitle || it.name || it.title || '',
                                                        image: it.image || it.images?.[0] || '',
                                                        price: typeof it.price !== 'undefined' ? it.price : (it.unitPrice || 0),
                                                        _mylistId: it._id || null,
                                                        productId: it.productId || (it.product || null),
                                                    })) : [];
                                                    try { localStorage.setItem('wishlist_items', JSON.stringify(mapped)); } catch (e) {}
                                                    try { window.dispatchEvent(new CustomEvent('wishlist-update', { detail: { items: mapped } })); } catch (e) {}
                                                } catch (e) {
                                                    // ignore mapping errors
                                                }
                                            }
                                        } catch (e) { /* ignore */ }
                                        // redirect to returnTo or home
                                        const returnTo = location?.state?.returnTo;
                                        if (returnTo) navigate(returnTo); else navigate('/');
                                    } catch (err) {
                                        notify(err?.message || 'Google sign-in failed', 'error');
                                    } finally { setLoading(false); }
                                }}>
                                    <FaGoogle /> Continue with Google
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
    );
};

export default Login;