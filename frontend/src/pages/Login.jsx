import React, { useState, useContext, useMemo } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { LuxuryAuthHeader, LuxuryAuthFooter } from '../components/LuxuryAuthHeader';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  const queryParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const isSessionExpired = queryParams.get('session_expired') === 'true';
  const redirectPath = queryParams.get('redirect');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await login(email, password);
      
      // Redirect based on previous destination or role
      if (redirectPath && redirectPath.startsWith('/')) {
        navigate(redirectPath);
      } else if (data.user.role === 'admin' || data.user.role === 'receptionist') {
        navigate('/admin/dashboard');
      } else if (data.user.role === 'stylist') {
        navigate('/stylist/schedule');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="luxury-auth-page">
      <div className="luxury-auth-container">
        {/* Luxury Monogram & Brand Header */}
        <LuxuryAuthHeader subtitle="Experience bespoke beauty & tranquil indulgence. Begin your journey." />

        {/* Auth Form Card */}
        <div className="luxury-auth-card">
          {/* Top Switcher Tabs */}
          <div className="luxury-auth-tabs">
            <button type="button" className="luxury-auth-tab active">
              Sign In
            </button>
            <Link to="/register" className="luxury-auth-tab text-decoration-none">
              Create Account
            </Link>
          </div>

          {isSessionExpired && !error && (
            <div className="luxury-auth-alert luxury-auth-alert-warning mb-3" style={{ background: 'rgba(212, 175, 55, 0.12)', border: '1px solid rgba(212, 175, 55, 0.35)', color: '#f3d996', padding: '12px 16px', borderRadius: '8px', fontSize: '0.86rem' }}>
              <i className="bi bi-shield-exclamation me-2"></i>
              <span>Your security session has expired. Please sign in again to continue.</span>
            </div>
          )}

          {error && (
            <div className="luxury-auth-alert luxury-auth-alert-danger">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
              </svg>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {/* EMAIL ADDRESS */}
            <div className="luxury-auth-field">
              <div className="luxury-field-header">
                <label htmlFor="login-email" className="luxury-field-label">
                  Email Address
                </label>
                <span className="luxury-field-req">*required</span>
              </div>
              <div className="luxury-input-wrapper">
                <span className="luxury-input-icon">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                </span>
                <input
                  id="login-email"
                  type="email"
                  className="luxury-input-field"
                  placeholder="eleanor@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            {/* PASSWORD */}
            <div className="luxury-auth-field">
              <div className="luxury-field-header">
                <label htmlFor="login-password" className="luxury-field-label">
                  Password
                </label>
                <span className="luxury-field-req">*required</span>
              </div>
              <div className="luxury-input-wrapper">
                <span className="luxury-input-icon">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </span>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="luxury-input-field"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="luxury-input-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* PRIVATE ATELIER ACCESS HIGHLIGHT BOX */}
            <div className="luxury-atelier-box">
              <div className="luxury-atelier-title">
                <span>✦</span>
                <span>PRIVATE ATELIER ACCESS</span>
              </div>
              <p className="luxury-atelier-desc">
                Priority bookings, bespoke hair therapy consultations &amp; private lounge access.
              </p>
            </div>

            {/* SUBMIT BUTTON */}
            <button
              type="submit"
              className="btn-luxury-gold"
              disabled={loading}
            >
              {loading ? (
                <span>SIGNING IN...</span>
              ) : (
                <>
                  <span>SIGN IN</span>
                  <span className="btn-arrow">→</span>
                </>
              )}
            </button>

            {/* TERMS NOTICE */}
            <p className="luxury-terms-notice">
              By joining, you agree to our <a href="#terms">Terms of Service</a> &amp; <a href="#privacy">Privacy Policy</a>.
            </p>
          </form>
        </div>

        {/* BOTTOM FOOTER */}
        <LuxuryAuthFooter isLogin={true} />
      </div>
    </div>
  );
};

export default Login;
