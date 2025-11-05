import React, { useState } from 'react';
import { TextField, Button, IconButton, InputAdornment } from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLoginModal } from '../../context/LoginModalContext.jsx';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

const PasswordChangeWithCurrent = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { openLogin } = useLoginModal();
    const { notify } = useNotifications();
    const { user, login: saveUser } = useAuth();

    // If navigated from Verify page we may have email/resetToken in location.state
    const email = location?.state?.email || '';
    const resetToken = location?.state?.resetToken || '';

    const [current, setCurrent] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [showCurrent, setShowCurrent] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(false);

    const isAuthChange = Boolean(user && !resetToken);

    const validate = () => {
        const e = {};
        if (isAuthChange && (!current || current.length === 0)) e.current = 'Current password is required';
        if (!password || password.length < 6) e.password = 'Password must be at least 6 characters';
        if (confirm !== password) e.confirm = 'Passwords do not match';
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const submit = async (ev) => {
        ev?.preventDefault?.();
        if (!validate()) return notify('Please fix the errors', 'error');
        setLoading(true);
        try {
            const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
            let res;
            let data;

            if (resetToken) {
                // reset via token (from email flow)
                res = await fetch(`${base}/api/user/reset-password`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${resetToken}`
                    },
                    body: JSON.stringify({ password, confirmPassword: confirm })
                });
                data = await res.json();
                if (!res.ok) {
                    notify(data?.message || 'Failed to reset password', 'error');
                } else {
                    notify('Password reset successfully. Please sign in.', 'success');
                    openLogin();
                    navigate('/');
                }
            } else if (user) {
                // authenticated user changing password — include current
                const payload = { password, confirmPassword: confirm, currentPassword: current };
                res = await fetch(`${base}/api/user/${user._id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify(payload),
                });
                data = await res.json();
                if (!res.ok) {
                    notify(data?.message || 'Failed to change password', 'error');
                } else {
                    notify('Password changed successfully. A confirmation email was sent.', 'success');
                    // Optionally update the user data returned by the API
                    if (data?.user) {
                        try { saveUser(data.user); } catch (e) {}
                    }
                    navigate('/myAccount/profile/change-password');
                }
            } else {
                // not signed in and no reset token — prompt login
                notify('Please sign in to change your password, or use the reset email link.', 'info');
                openLogin();
            }
        } catch (err) {
            console.error('Password change error', err);
            notify(err?.message || 'Failed to update password', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-[60vh] flex items-center justify-center py-12 px-4">
            <div className="max-w-md w-full p-1 rounded-2xl" style={{ background: 'linear-gradient(135deg,#EDFDF8 0%, #C6F6D5 40%, #68D391 100%)' }}>
                <div className="bg-white/95 rounded-2xl shadow-lg p-6 backdrop-blur-sm" style={{ border: '1px solid rgba(255,255,255,0.6)' }}>
                    <h2 className="text-2xl font-semibold mb-1">Set a new password</h2>
                    <p className="text-sm text-gray-500 mb-4">{email ? `Updating password for ${email}` : (isAuthChange ? 'Change your account password' : 'Enter a new password for your account.')}</p>

                    <form onSubmit={submit} className="flex flex-col gap-3">
                        {isAuthChange && (
                            <TextField
                                label="Current password"
                                value={current}
                                onChange={(e) => setCurrent(e.target.value)}
                                type={showCurrent ? 'text' : 'password'}
                                size="small"
                                fullWidth
                                error={Boolean(errors.current)}
                                helperText={errors.current}
                                InputProps={{
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <IconButton size="small" onClick={() => setShowCurrent((s) => !s)}>
                                                {showCurrent ? <VisibilityOff /> : <Visibility />}
                                            </IconButton>
                                        </InputAdornment>
                                    )
                                }}
                            />
                        )}

                        <TextField
                            label="New password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            type={showPassword ? 'text' : 'password'}
                            size="small"
                            fullWidth
                            error={Boolean(errors.password)}
                            helperText={errors.password}
                            InputProps={{
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <IconButton size="small" onClick={() => setShowPassword((s) => !s)}>
                                            {showPassword ? <VisibilityOff /> : <Visibility />}
                                        </IconButton>
                                    </InputAdornment>
                                )
                            }}
                        />

                        <TextField
                            label="Confirm password"
                            value={confirm}
                            onChange={(e) => setConfirm(e.target.value)}
                            type={showConfirm ? 'text' : 'password'}
                            size="small"
                            fullWidth
                            error={Boolean(errors.confirm)}
                            helperText={errors.confirm}
                            InputProps={{
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <IconButton size="small" onClick={() => setShowConfirm((s) => !s)}>
                                            {showConfirm ? <VisibilityOff /> : <Visibility />}
                                        </IconButton>
                                    </InputAdornment>
                                )
                            }}
                        />

                        <div className="flex items-center gap-3">
                            <Button type="submit" variant="contained" disabled={loading} className="btn-gradient !py-2 px-6">{loading ? 'Saving...' : (resetToken ? 'Save password' : 'Change password')}</Button>
                            <Button variant="outlined" onClick={() => openLogin()} className="ml-auto">Cancel</Button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default PasswordChangeWithCurrent;
