import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../utils/api";

const Login = () => {
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [rememberMe, setRememberMe] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const { login } = useAuth();

    const validateForm = () => {
        if (!email || !email.includes("@")) {
            setError("Please enter a valid email address.");
            return false;
        }
        if (!password || password.length < 6) {
            setError("Password must be at least 6 characters long.");
            return false;
        }
        setError("");
        return true;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) return;

        setLoading(true);
        setError("");
            try {
                const res = await api.login(email, password, true); // admin portal login
                // expected shape: { success: true, data: { accesstoken, refreshToken, user } }
                if (res && res.success) {
                    const user = (res.data && res.data.user) || { email };
                    // prefer passing token into AuthContext to keep state in one place
                    const token = res.data && (res.data.accesstoken || res.data.accessToken || res.data.token) ? (res.data.accesstoken || res.data.accessToken || res.data.token) : null;
                    // store bearer token for cross-origin API calls (fallback when cookies are not sent)
                    try { if (token) localStorage.setItem('admin.token', token); } catch (e) {}
                    login(user, { remember: rememberMe, token });
                } else {
                    setError((res && (res.message || (res.data && res.data.message))) || 'Login failed');
                }
            } catch (err) {
                // prefer server message when available
                setError(err?.payload?.message || err?.message || 'Login failed');
            } finally {
                setLoading(false);
            }
    };

    const handleForgotPassword = () => {
        navigate("/forgot-password");
    };

    const handleGoogleLogin = () => {
        // TODO: implement OAuth flow. For now show a message.
        alert('Google login is not configured.');
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-100">
            <div className="bg-white p-10 rounded-2xl shadow-2xl w-full max-w-md border border-gray-200">
                <div className="text-center mb-8">
                    <img src="/logo.png" alt="GroceryWise Logo" className="w-32 h-24 mx-auto mb-4" />
                    <h2 className="text-3xl font-bold text-gray-800">Admin Portal</h2>
                    <p className="text-gray-600 mt-2">Secure access to your dashboard</p>
                </div>
                <form onSubmit={handleSubmit}>
                    <div className="mb-6">
                        <label className="block text-gray-700 font-semibold mb-2">Email Address</label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition duration-200 text-black"
                            placeholder="admin@example.com"
                            required
                        />
                    </div>
                    <div className="mb-6">
                        <label className="block text-gray-700 font-semibold mb-2">Password</label>
                        <div className="relative">
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition duration-200 text-black"
                                placeholder="Enter your password"
                                required
                            />
                        </div>
                    </div>
                    <div className="flex items-center justify-between mb-8">
                        <label className="flex items-center">
                            <input
                                type="checkbox"
                                checked={rememberMe}
                                onChange={(e) => setRememberMe(e.target.checked)}
                                className="mr-3 w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                            />
                            <span className="text-gray-700 font-medium">Remember me</span>
                        </label>
                        <button
                            type="button"
                            onClick={handleForgotPassword}
                            className="text-blue-600 hover:text-blue-800 text-sm font-medium underline"
                        >
                            Forgot Password?
                        </button>
                    </div>
                    {error && (
                        <div className="mb-6 text-red-600 text-sm font-medium bg-red-50 p-3 rounded-lg border border-red-200">
                            {error}
                        </div>
                    )}
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3 rounded-lg font-semibold transition duration-300 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105"
                    >
                        {loading ? (
                            <div className="flex items-center justify-center">
                                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Logging in...
                            </div>
                        ) : (
                            "Login"
                        )}
                    </button>
                </form>
                <div className="mt-6">
                    <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-gray-300"></div>
                        </div>
                        <div className="relative flex justify-center text-sm">
                            <span className="px-2 bg-white text-gray-500">Or continue with</span>
                        </div>
                    </div>
                    <div className="mt-6">
                        <button
                            onClick={() => alert("Google login not implemented yet.")}
                            className="w-full flex items-center justify-center px-4 py-3 border border-gray-300 rounded-lg shadow-sm bg-white text-gray-700 hover:bg-gray-50 transition duration-200"
                        >
                            <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                            </svg>
                            Login with Google
                        </button>
                    </div>
                </div>
                <div className="text-center mt-4">
                    <p className="text-sm text-gray-600">Don't have an account? <button type="button" onClick={() => navigate('/signup')} className="text-blue-600 font-medium underline">Sign up</button></p>
                </div>
                <div className="text-center mt-6">
                    <p className="text-gray-500 text-sm">© 2023 GroceryWise Admin. All rights reserved.</p>
                </div>
            </div>
        </div>
    );
};

export default Login;
