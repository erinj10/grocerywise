import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";

const Signup = () => {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [agree, setAgree] = useState(false);

  const validateForm = () => {
    if (!name || name.trim().length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return false;
    }
    if (!email || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return false;
    }
    if (!password || password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return false;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return false;
    }
    if (!agree) {
      setError('You must accept the terms and conditions to register.');
      return false;
    }
    setError("");
    return true;
  };

  // Simple password strength estimator (0-4)
  const getPasswordStrength = (pwd) => {
    if (!pwd) return { score: 0, label: "", color: "bg-gray-200" };
    let score = 0;
    if (pwd.length >= 8) score += 1;
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
    if (/[0-9]/.test(pwd)) score += 1;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

    let label = "";
    let color = "bg-red-500";
    if (score <= 1) {
      label = "Very weak";
      color = "bg-red-500";
    } else if (score === 2) {
      label = "Weak";
      color = "bg-orange-400";
    } else if (score === 3) {
      label = "Good";
      color = "bg-yellow-400";
    } else if (score === 4) {
      label = "Strong";
      color = "bg-green-500";
    }

    return { score, label, color };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setLoading(true);
    setError("");
    setSuccess("");
    try {
    // use api.register added to api.js — send role='admin' for accounts created via admin UI
    const res = await api.register(name.trim(), email.trim(), password, agree, undefined, undefined, 'admin');
      if (res && res.success) {
        setSuccess((res.message || 'Sign up successful. Please check your email to verify your account.'));
        // navigate to verify account and pass the email so the verify page can pre-fill
        setTimeout(() => navigate('/verify-account', { state: { email: email.trim(), from: 'signup' } }), 1400);
      } else {
        setError((res && (res.message || (res.data && res.data.message))) || 'Sign up failed');
      }
    } catch (err) {
      setError(err?.payload?.message || err?.message || 'Sign up failed');
    } finally {
      setLoading(false);
    }
  };

  const strength = getPasswordStrength(password);

  const passwordsMatch = password && confirmPassword && password === confirmPassword;

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-100">
      <div className="bg-white p-10 rounded-2xl shadow-2xl w-full max-w-md border border-gray-200">
        <div className="text-center mb-8">
          <img src="/logo.png" alt="GroceryWise Logo" className="w-32 h-24 mx-auto mb-4" />
          <h2 className="text-3xl font-bold text-gray-800">Create Admin Account</h2>
          <p className="text-gray-600 mt-2">Sign up to access the admin dashboard</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-gray-700 font-semibold mb-2">Full name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
              placeholder="Jane Doe"
              required
            />
          </div>

          <div className="mb-4">
            <label className="block text-gray-700 font-semibold mb-2">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
              placeholder="admin@example.com"
              required
            />
          </div>


          <div className="mb-4">
            <label className="block text-gray-700 font-semibold mb-2">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
              placeholder="Choose a password"
              required
            />
            {/* Password strength bar */}
            <div className="mt-3">
              <div className="w-full bg-gray-200 h-2 rounded overflow-hidden" aria-hidden>
                <div
                  className={`${strength.color} h-2 rounded`}
                  style={{ width: (strength.score / 4) * 100 + '%' }}
                  aria-valuenow={strength.score}
                  aria-valuemin={0}
                  aria-valuemax={4}
                />
              </div>
              <div className="flex items-center justify-between mt-2 text-sm">
                <div className="flex items-center gap-2 text-gray-700">
                  <svg className="w-4 h-4 text-gray-500" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" stroke="currentColor" strokeWidth="0" fill="currentColor"/>
                  </svg>
                  <span className="font-medium text-xs">{strength.label}</span>
                </div>
                {strength.score < 3 ? (
                  <div className="text-xs text-red-600">Use a unique password (mix length, upper/lower, numbers, symbols)</div>
                ) : (
                  <div className="text-xs text-green-600">Good password</div>
                )}
              </div>
            </div>
          </div>

          <div className="mb-6">
            <label className="block text-gray-700 font-semibold mb-2">Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-black ${confirmPassword ? (passwordsMatch ? 'border-green-400' : 'border-red-400') : 'border-gray-300'}`}
              placeholder="Repeat your password"
              required
            />
            <div className="mt-2 text-sm">
              {confirmPassword && !passwordsMatch && (
                <div className="text-red-600">Passwords do not match</div>
              )}
              {confirmPassword && passwordsMatch && (
                <div className="text-green-600">Passwords match</div>
              )}
            </div>
          </div>

          {/* Terms checkbox placed below confirm password as requested */}
          <div className="mb-4 flex items-start gap-3">
            <input id="agree" type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 w-4 h-4" />
            <label htmlFor="agree" className="text-gray-700 text-sm">I agree to the <a href="#" className="text-blue-600 underline">terms and conditions</a>.</label>
          </div>

          {error && <div className="mb-4 text-red-600 text-sm font-medium bg-red-50 p-3 rounded-lg border border-red-200">{error}</div>}
          {success && <div className="mb-4 text-green-700 text-sm font-medium bg-green-50 p-3 rounded-lg border border-green-200">{success}</div>}

          <button
            type="submit"
            disabled={loading || !(name.trim().length >= 2 && email.includes('@') && password.length >= 6 && password === confirmPassword && agree)}
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-3 rounded-lg font-semibold transition duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Creating account...' : 'Sign up'}
          </button>
        </form>

        <div className="text-center mt-6">
          <p className="text-gray-500 text-sm">By signing up you agree to the admin terms of service.</p>
        </div>
        <div className="text-center mt-4">
          <button onClick={() => navigate('/')} className="text-sm text-gray-600 hover:text-gray-800 underline">Back to login</button>
        </div>
      </div>
    </div>
  );
};

export default Signup;
