import React, { useState, useEffect } from 'react';
import OtpBox from '../../components/OtpBox';
import { Button } from '@mui/material';
import { useNavigate, useLocation } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

const Verify = () => {
    const [otp, setOtp] = useState('');
    const [loading, setLoading] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(0);
    const resendTimerRef = React.useRef(null);
    const COOLDOWN_SECONDS = 60;
    const cooldownKeyForEmail = (em) => `verify:resend:${String(em || '').toLowerCase()}`;
    const navigate = useNavigate();
    const location = useLocation();
    const { notify } = useNotifications();
    const auth = useAuth();
    const urlParams = new URLSearchParams(window.location.search);
    const queryEmail = urlParams.get('email');
    const queryOtp = urlParams.get('otp');
    const queryMode = urlParams.get('mode');
    const persisted = localStorage.getItem('app.pendingVerifyEmail') || '';
    const initialEmail = location?.state?.email || queryEmail || persisted || '';
    const mode = location?.state?.mode || queryMode || '';
    const [email, setEmail] = useState(initialEmail);

    useEffect(() => {
        // auto-fill OTP from query and auto-submit when both email and otp are present
        if (queryOtp && queryEmail) {
            // set OTP locally for UI
            setOtp(queryOtp);
                const doAutoVerify = async () => {
                    // If this is a forgot-password link and the user is NOT signed in, send them to the reset page
                    // which will require them to sign in first before completing the reset.
                    if ((mode === 'forgot' || location?.state?.mode === 'forgot') && !auth?.user) {
                        navigate('/reset-password', { state: { email: queryEmail, otp: queryOtp, requireLogin: true, mode: 'forgot' } });
                        return;
                    }
                    setLoading(true);
                    try {
                        const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
                        // choose endpoint depending on mode (forgot-password or account verification)
                        const endpoint = (mode === 'forgot' || location?.state?.mode === 'forgot') ? '/api/user/verify-forgot-password-otp' : '/api/user/verifyEmail';
                        const res = await fetch(`${base}${endpoint}`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ email: queryEmail, otp: String(queryOtp).trim() }),
                        });
                        const data = await res.json();
                        if (!res.ok) {
                            notify(data?.message || 'Auto verification failed', 'error');
                        } else {
                            // If forgot-password mode, server should return a resetToken to proceed to reset page
                            notify(data?.message || 'Verified', 'success');
                            try { localStorage.removeItem('app.pendingVerifyEmail'); } catch (e) { }
                            if (mode === 'forgot' || location?.state?.mode === 'forgot') {
                                // expect resetToken in response
                                const resetToken = data?.resetToken || data?.resettoken || null;
                                navigate('/reset-password', { state: { email: queryEmail, resetToken, mode: 'forgot' } });
                            } else {
                                navigate('/login', { state: { email: queryEmail } });
                            }
                        }
                    } catch (err) {
                        notify(err.message || 'Auto verification failed', 'error');
                    } finally {
                        setLoading(false);
                    }
                };
                // small delay to allow UI to render
                const timer = setTimeout(() => { doAutoVerify(); }, 350);
                return () => clearTimeout(timer);
        }
    }, []); // run only once on mount

    // resume cooldown when mounting (per-email)
    useEffect(() => {
        try {
            const key = cooldownKeyForEmail(initialEmail);
            if (!initialEmail) return;
            const v = localStorage.getItem(key);
            if (!v) return;
            const start = Number(v);
            if (!start || isNaN(start)) return;
            const elapsed = Math.floor((Date.now() - start) / 1000);
            const remaining = COOLDOWN_SECONDS - elapsed;
            if (remaining > 0) {
                setResendCooldown(remaining);
                // start interval
                try { if (resendTimerRef.current) clearInterval(resendTimerRef.current); } catch (e) {}
                resendTimerRef.current = setInterval(() => {
                    setResendCooldown((s) => {
                        if (s <= 1) {
                            try { clearInterval(resendTimerRef.current); } catch (e) {}
                            resendTimerRef.current = null;
                            try { localStorage.removeItem(key); } catch (e) {}
                            return 0;
                        }
                        return s - 1;
                    });
                }, 1000);
            } else {
                try { localStorage.removeItem(key); } catch (e) {}
            }
        } catch (e) {}
        return () => {
            try { if (resendTimerRef.current) clearInterval(resendTimerRef.current); } catch (e) {}
            resendTimerRef.current = null;
        };
    }, [initialEmail]);

    const handleOtpChange = (value) => setOtp(value);

    const handleVerify = async () => {
    const usedEmail = email && String(email).trim();
    if (!usedEmail) return notify('Missing email to verify', 'error');
        if (!otp || String(otp).trim().length < 4) return notify('Enter valid OTP', 'error');
        setLoading(true);
        try {
            const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
            const endpoint = (mode === 'forgot' || location?.state?.mode === 'forgot') ? '/api/user/verify-forgot-password-otp' : '/api/user/verifyEmail';
            const res = await fetch(`${base}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: usedEmail, otp: String(otp).trim() }),
            });
            const data = await res.json();
            if (!res.ok) {
                notify(data?.message || 'Verification failed', 'error');
            } else {
                notify(data?.message || 'Verified', 'success');
                try { localStorage.removeItem('app.pendingVerifyEmail'); } catch (e) { }
                    if (mode === 'forgot' || location?.state?.mode === 'forgot') {
                    const resetToken = data?.resetToken || data?.resettoken || null;
                    navigate('/reset-password', { state: { email: usedEmail, resetToken, mode: 'forgot' } });
                } else {
                    navigate('/login', { state: { email: usedEmail } });
                }
            }
        } catch (err) {
            notify(err.message || 'Verification failed', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async () => {
    const usedEmail = email && String(email).trim();
    if (!usedEmail) return notify('Missing email to resend OTP', 'error');
        setLoading(true);
        try {
            const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
            let res;
            // If we're in forgot-password mode, call the forgot-password endpoint to resend the reset OTP
            if (mode === 'forgot' || location?.state?.mode === 'forgot') {
                res = await fetch(`${base}/api/user/forgot-password`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: usedEmail, source: 'forgot' }),
                });
            } else {
                // otherwise, resend verification for account signup
                res = await fetch(`${base}/api/user/resend-verification`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: usedEmail }),
                });
            }

            const data = await res.json();
            if (!res.ok) notify(data?.message || 'Unable to resend code', 'error');
            else notify(data?.message || (mode === 'forgot' ? 'Reset code resent' : 'Verification code resent'), 'success');

            // start persistent cooldown (per-email)
            const key = cooldownKeyForEmail(usedEmail);
            try { localStorage.setItem(key, String(Date.now())); } catch (e) {}
            setResendCooldown(COOLDOWN_SECONDS);
            try { if (resendTimerRef.current) clearInterval(resendTimerRef.current); } catch (e) {}
            resendTimerRef.current = setInterval(() => {
                setResendCooldown((s) => {
                    if (s <= 1) {
                        try { clearInterval(resendTimerRef.current); } catch (e) {}
                        resendTimerRef.current = null;
                        try { localStorage.removeItem(key); } catch (e) {}
                        return 0;
                    }
                    return s - 1;
                });
            }, 1000);
        } catch (err) {
            notify(err.message || 'Unable to resend code', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <section style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 16px' }}>
            <div style={{ width: 420, maxWidth: '96%' }}>
                {/* Gradient border */}
                <div style={{ padding: 2, borderRadius: 16, background: 'linear-gradient(90deg, rgba(16,185,129,0.18), rgba(59,130,246,0.18))', transition: 'transform 220ms ease' }}>
                    {/* Inner glass panel */}
                    <div style={{ borderRadius: 14, padding: 28, background: 'rgba(255,255,255,0.6)', boxShadow: '0 10px 30px rgba(2,6,23,0.08)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <img src="https://cdn-icons-png.flaticon.com/512/5362/5362616.png" alt="verify" style={{ width: 68, height: 68, marginBottom: 12 }} />
                        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>Verify your account</h2>
                        <p style={{ marginTop: 8, marginBottom: 18, color: 'rgba(0,0,0,0.6)', textAlign: 'center' }}>
                            Enter the One Time Password sent to your email.
                        </p>

                        {!email ? (
                            <div style={{ marginBottom: 12, textAlign: 'center' }}>
                                <div style={{ color: 'rgba(0,0,0,0.7)', marginBottom: 8 }}>We couldn't detect which email to verify.</div>
                                <a href="/register" style={{ color: '#3b82f6', textDecoration: 'underline' }}>Go to Register</a>
                            </div>
                        ) : null}

                        <OtpBox length={6} onChange={handleOtpChange} />

                        <div style={{ display: 'flex', gap: 12, marginTop: 20, width: '100%' }}>
                            <Button variant="outlined" fullWidth onClick={handleResend} sx={{ textTransform: 'none' }} disabled={!email || loading || resendCooldown > 0}>
                                {resendCooldown > 0 ? `Resend (${resendCooldown}s)` : 'Resend'}
                            </Button>
                            <Button variant="contained" fullWidth onClick={handleVerify} sx={{ textTransform: 'none' }} disabled={loading || !otp || String(otp).trim().length === 0}>{loading ? 'Verifying...' : 'Verify'}</Button>
                        </div>

                        <div style={{ marginTop: 14, fontSize: 13, color: 'rgba(0,0,0,0.65)' }}>
                            Didn’t receive the code? <span style={{ color: '#3b82f6', cursor: 'pointer' }} onClick={() => notify('Contact support', 'info')}>Contact support</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Verify;