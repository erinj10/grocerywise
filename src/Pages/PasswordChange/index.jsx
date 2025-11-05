import React, { useState } from 'react';
import { TextField, Button, IconButton, InputAdornment } from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLoginModal } from '../../context/LoginModalContext.jsx';
import { useNotifications } from '../../context/NotificationsContext.jsx';

const PasswordChange = () => {
    const location = useLocation();
    const email = location?.state?.email || '';
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const { openLogin } = useLoginModal();
    const { notify } = useNotifications();

    const validate = () => {
        const e = {};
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
            // simulate API call to update password
            await new Promise((res) => setTimeout(res, 800));
            notify('Password updated successfully', 'success');
            openLogin();
        } catch (err) {
            notify(err.message || 'Failed to update password', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-[60vh] flex items-center justify-center py-12 px-4">
            <div className="max-w-md w-full p-1 rounded-2xl" style={{ background: 'linear-gradient(135deg,#D1FAE5 0%, #86EFAC 40%, #10B981 100%)' }}>
                <div className="bg-white/90 rounded-2xl shadow-lg p-6 backdrop-blur-sm" style={{ border: '1px solid rgba(255,255,255,0.6)' }}>
                    <h2 className="text-2xl font-semibold mb-1">Set a new password</h2>
                    <p className="text-sm text-gray-500 mb-4">{email ? `Updating password for ${email}` : 'Enter a new password for your account.'}</p>

                    <form onSubmit={submit} className="flex flex-col gap-3">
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
                            <Button type="submit" variant="contained" disabled={loading} className="btn-gradient !py-2 px-6">{loading ? 'Saving...' : 'Save password'}</Button>
                            <Button variant="outlined" onClick={() => openLogin()} className="ml-auto">Cancel</Button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default PasswordChange;