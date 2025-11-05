import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../../utils/api";

const VerifyAccount = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const initialEmail = location?.state?.email || "";
    const [email, setEmail] = useState(initialEmail);
    const [otp, setOtp] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const validateOtp = () => {
        if (!email || !email.includes('@')) {
            setError('Please provide your email address');
            return false;
        }
        if (!otp || otp.length !== 6 || !/^\d{6}$/.test(otp)) {
            setError("Please enter a valid 6-digit OTP.");
            return false;
        }
        setError("");
        return true;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateOtp()) return;

        setLoading(true);
        setError("");
        setSuccess("");

        try {
            const res = await api.verifyEmail(email, otp);
            if (res && res.success) {
                setSuccess(res.message || 'OTP verified successfully');
                setLoading(false);
                // If user came here from a forgot-password flow, navigate to change-password
                const from = location?.state?.from || '';
                if (String(from).toLowerCase() === 'forgot') {
                    setTimeout(() => navigate('/change-password', { state: { email } }), 1200);
                } else {
                    // otherwise send user to login/home
                    setTimeout(() => navigate('/'), 1200);
                }
            } else {
                setError((res && (res.message || res.data?.message)) || 'Invalid OTP. Please try again.');
                setLoading(false);
            }
        } catch (err) {
            setError(err?.payload?.message || err?.message || 'Invalid OTP. Please try again.');
            setLoading(false);
        }
    };

    const handleResend = async () => {
        if (!email || !email.includes('@')) {
            setError('Please provide a valid email to resend the code');
            return;
        }
        setLoading(true);
        setError("");
        setSuccess("");
        try {
            const res = await api.resendVerification(email);
            if (res && res.success) {
                setSuccess(res.message || 'New OTP sent to your email.');
            } else {
                setError((res && (res.message || res.data?.message)) || 'Failed to resend OTP');
            }
        } catch (err) {
            setError(err?.payload?.message || err?.message || 'Failed to resend OTP');
        } finally {
            setLoading(false);
            setTimeout(() => setSuccess(''), 3000);
        }
    };

    const handleBack = () => {
        navigate("/forgot-password");
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-100">
            <div className="bg-white p-10 rounded-2xl shadow-2xl w-full max-w-md border border-gray-200">
                <div className="text-center mb-8">
                    <img src="/logo.png" alt="GroceryWise Logo" className="w-32 h-24 mx-auto mb-4" />
                    <h2 className="text-3xl font-bold text-gray-800">Verify Account</h2>
                    <p className="text-gray-600 mt-2">Enter the 6-digit OTP sent to {email || "your email"}</p>
                </div>
                <form onSubmit={handleSubmit}>
                    {!initialEmail && (
                        <div className="mb-4">
                            <label className="block text-gray-700 font-semibold mb-2">Email</label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                placeholder="you@example.com"
                                required
                            />
                        </div>
                    )}
                    <div className="mb-6">
                        <label className="block text-gray-700 font-semibold mb-2">OTP Code</label>
                        <input
                            type="text"
                            value={otp}
                            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            maxLength={6}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition duration-200 text-center text-lg tracking-widest"
                            placeholder="123456"
                            required
                        />
                    </div>
                    {error && (
                        <div className="mb-6 text-red-600 text-sm font-medium bg-red-50 p-3 rounded-lg border border-red-200">
                            {error}
                        </div>
                    )}
                    {success && (
                        <div className="mb-6 text-green-600 text-sm font-medium bg-green-50 p-3 rounded-lg border border-green-200">
                            {success}
                        </div>
                    )}
                    <div className="flex items-center gap-3 mb-6">
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3 rounded-lg font-semibold transition duration-300 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105"
                        >
                            {loading ? (
                                <div className="flex items-center justify-center">
                                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    Verifying...
                                </div>
                            ) : (
                                "Verify OTP"
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={handleResend}
                            disabled={loading}
                            className="px-4 py-3 border border-gray-300 rounded-lg shadow-sm bg-white text-gray-700 hover:bg-gray-50 transition duration-200 disabled:opacity-50"
                        >
                            Resend
                        </button>
                    </div>
                </form>
                <div className="text-center mt-6">
                    <button
                        onClick={handleBack}
                        className="text-blue-600 hover:text-blue-800 text-sm font-medium underline"
                    >
                        Back to Forgot Password
                    </button>
                </div>
                <div className="text-center mt-6">
                    <p className="text-gray-500 text-sm">© 2023 GroceryWise Admin. All rights reserved.</p>
                </div>
            </div>
        </div>
    );
};

export default VerifyAccount;
