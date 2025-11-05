import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const ChangePassword = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const email = location?.state?.email || "";
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // Password strength rules
    const checkStrength = (password) => {
        let score = 0;
        if (password.length >= 8) score++;
        if (/[a-z]/.test(password)) score++;
        if (/[A-Z]/.test(password)) score++;
        if (/[0-9]/.test(password)) score++;
        if (/[^A-Za-z0-9]/.test(password)) score++;
        return score;
    };

    const getStrengthColor = (score) => {
        if (score < 3) return "bg-red-500";
        if (score < 4) return "bg-yellow-500";
        return "bg-green-500";
    };

    const getStrengthText = (score) => {
        if (score < 3) return "Weak";
        if (score < 4) return "Medium";
        return "Strong";
    };

    const validateForm = () => {
        if (!newPassword || checkStrength(newPassword) < 3) {
            setError("Password must be strong (at least 8 characters, including uppercase, lowercase, number, and special character).");
            return false;
        }
        if (newPassword !== confirmPassword) {
            setError("Passwords do not match.");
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
        setSuccess("");

        // Simulate API call
        setTimeout(() => {
            setSuccess("Password changed successfully! Redirecting to login.");
            setLoading(false);
            // Navigate back to login after a short delay
            setTimeout(() => navigate("/"), 2000);
        }, 1000);
    };

    const handleBack = () => {
        navigate("/verify-account");
    };

    const strengthScore = checkStrength(newPassword);

    return (
        <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-100">
            <div className="bg-white p-10 rounded-2xl shadow-2xl w-full max-w-md border border-gray-200">
                <div className="text-center mb-8">
                    <img src="/logo.png" alt="GroceryWise Logo" className="w-32 h-24 mx-auto mb-4" />
                    <h2 className="text-3xl font-bold text-gray-800">Change Password</h2>
                    <p className="text-gray-600 mt-2">Create a new password for {email || "your account"}</p>
                </div>
                <form onSubmit={handleSubmit}>
                    <div className="mb-6">
                        <label className="block text-gray-700 font-semibold mb-2">New Password</label>
                        <div className="relative">
                            <input
                                type={showNewPassword ? "text" : "password"}
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition duration-200"
                                placeholder="Enter new password"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowNewPassword(!showNewPassword)}
                                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                            >
                                {showNewPassword ? "🙈" : "👁️"}
                            </button>
                        </div>
                        {/* Strength Bar */}
                        <div className="mt-2">
                            <div className="flex justify-between text-xs text-gray-500 mb-1">
                                <span>Password Strength</span>
                                <span>{getStrengthText(strengthScore)}</span>
                            </div>
                            <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                                <div
                                    className={`h-full rounded-full transition-all duration-300 ${getStrengthColor(strengthScore)}`}
                                    style={{ width: `${(strengthScore / 5) * 100}%` }}
                                ></div>
                            </div>
                            {/* Rules */}
                            <ul className="mt-2 text-xs text-gray-600 space-y-1">
                                <li className={`flex items-center ${newPassword.length >= 8 ? 'text-green-600' : 'text-gray-400'}`}>
                                    <span className={`w-2 h-2 rounded-full mr-2 ${newPassword.length >= 8 ? 'bg-green-500' : 'bg-gray-300'}`}></span>
                                    At least 8 characters
                                </li>
                                <li className={`flex items-center ${/[a-z]/.test(newPassword) ? 'text-green-600' : 'text-gray-400'}`}>
                                    <span className={`w-2 h-2 rounded-full mr-2 ${/[a-z]/.test(newPassword) ? 'bg-green-500' : 'bg-gray-300'}`}></span>
                                    One lowercase letter
                                </li>
                                <li className={`flex items-center ${/[A-Z]/.test(newPassword) ? 'text-green-600' : 'text-gray-400'}`}>
                                    <span className={`w-2 h-2 rounded-full mr-2 ${/[A-Z]/.test(newPassword) ? 'bg-green-500' : 'bg-gray-300'}`}></span>
                                    One uppercase letter
                                </li>
                                <li className={`flex items-center ${/[0-9]/.test(newPassword) ? 'text-green-600' : 'text-gray-400'}`}>
                                    <span className={`w-2 h-2 rounded-full mr-2 ${/[0-9]/.test(newPassword) ? 'bg-green-500' : 'bg-gray-300'}`}></span>
                                    One number
                                </li>
                                <li className={`flex items-center ${/[^A-Za-z0-9]/.test(newPassword) ? 'text-green-600' : 'text-gray-400'}`}>
                                    <span className={`w-2 h-2 rounded-full mr-2 ${/[^A-Za-z0-9]/.test(newPassword) ? 'bg-green-500' : 'bg-gray-300'}`}></span>
                                    One special character
                                </li>
                            </ul>
                        </div>
                    </div>
                    <div className="mb-6">
                        <label className="block text-gray-700 font-semibold mb-2">Confirm New Password</label>
                        <div className="relative">
                            <input
                                type={showConfirmPassword ? "text" : "password"}
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition duration-200"
                                placeholder="Confirm new password"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                            >
                                {showConfirmPassword ? "🙈" : "👁️"}
                            </button>
                        </div>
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
                    <button
                        type="submit"
                        disabled={loading || checkStrength(newPassword) < 3 || newPassword !== confirmPassword}
                        className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3 rounded-lg font-semibold transition duration-300 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105"
                    >
                        {loading ? (
                            <div className="flex items-center justify-center">
                                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Changing...
                            </div>
                        ) : (
                            "Change Password"
                        )}
                    </button>
                </form>
                <div className="text-center mt-6">
                    <button
                        onClick={handleBack}
                        className="text-blue-600 hover:text-blue-800 text-sm font-medium underline"
                    >
                        Back to Verify OTP
                    </button>
                </div>
                <div className="text-center mt-6">
                    <p className="text-gray-500 text-sm">© 2023 GroceryWise Admin. All rights reserved.</p>
                </div>
            </div>
        </div>
    );
};

export default ChangePassword;
