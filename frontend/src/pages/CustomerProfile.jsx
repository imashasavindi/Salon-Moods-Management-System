import React, { useState, useEffect, useContext } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Spinner, Modal } from 'react-bootstrap';
import { AuthContext } from '../context/AuthContext';
import * as userService from '../services/userService';
import '../styles/ClientProfile.css';

// Default luxury portrait fallback
const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=500&q=85';

const CustomerProfile = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');

  // Profile Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [preferredAtelier, setPreferredAtelier] = useState('Manhattan Flagship Atelier (Suite 4)');
  const [preferences, setPreferences] = useState('');
  const [completedRituals, setCompletedRituals] = useState(0);
  const [memberSince, setMemberSince] = useState(2024);

  // Security Credentials State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Avatar Upload Modal State
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [customAvatarInput, setCustomAvatarInput] = useState('');

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchUserProfile();
  }, [user]);

  const fetchUserProfile = async () => {
    try {
      setLoading(true);
      setProfileError('');
      const data = await userService.getProfile();
      setName(data.name || '');
      setEmail(data.email || '');
      setPhone(data.phone || '');
      setAvatarUrl(data.avatar_url || '');
      setPreferredAtelier(data.preferred_atelier || 'Manhattan Flagship Atelier (Suite 4)');
      setPreferences(data.preferences || '');
      setCompletedRituals(data.completed_rituals || 0);
      setMemberSince(data.member_since || 2024);
    } catch (err) {
      console.error('Error fetching profile:', err);
      setProfileError('Failed to load your client profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSuccess('');
    setProfileError('');
    setSavingProfile(true);

    try {
      await userService.updateProfile({
        name,
        phone,
        avatar_url: avatarUrl,
        preferred_atelier: preferredAtelier,
        preferences
      });
      setProfileSuccess('Your client profile has been updated successfully.');
      setTimeout(() => setProfileSuccess(''), 4000);
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Failed to update profile details.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordSuccess('');
    setPasswordError('');

    if (newPassword !== confirmPassword) {
      return setPasswordError('New passwords do not match.');
    }

    if (newPassword.length < 8) {
      return setPasswordError('New password must be at least 8 characters long.');
    }

    setUpdatingPassword(true);

    try {
      await userService.changePassword({
        currentPassword,
        newPassword
      });
      setPasswordSuccess('Security credentials updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordSuccess(''), 4000);
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Failed to change password. Please check your current password.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleApplyAvatar = (url) => {
    setAvatarUrl(url);
    setShowAvatarModal(false);
    setCustomAvatarInput('');
  };

  const handleRemoveAvatar = () => {
    setAvatarUrl('');
  };

  if (loading) {
    return (
      <div className="client-dossier-page d-flex justify-content-center align-items-center" style={{ minHeight: '80vh' }}>
        <div className="text-center">
          <Spinner animation="border" style={{ color: '#d4af37', width: '3rem', height: '3rem' }} />
          <p className="mt-3 text-uppercase" style={{ letterSpacing: '0.2em', color: '#c5a059', fontSize: '0.85rem' }}>
            Accessing Client Profile...
          </p>
        </div>
      </div>
    );
  }

  const displayAvatar = avatarUrl && avatarUrl.trim() ? avatarUrl.trim() : DEFAULT_AVATAR;

  return (
    <div className="client-dossier-page">
      <div className="dossier-container">
        
        {/* --- Top Header --- */}
        <header className="dossier-top-bar">
          <div>
            <div className="dossier-header-brand">✦ SALON MOODS ATELIER</div>
            <h1 className="dossier-header-title">Client Profile</h1>
          </div>
          <div className="dossier-tier-badge">
            <span>✪</span> GOLD MEMBER
          </div>
        </header>

        {/* --- Hero Portrait Card --- */}
        <div className="dossier-hero-card">
          <div className="dossier-avatar-wrap">
            <img
              src={displayAvatar}
              alt={name || 'Client Portrait'}
              className="dossier-avatar-img"
              onError={(e) => { e.target.src = DEFAULT_AVATAR; }}
            />
            <button
              type="button"
              className="dossier-avatar-cam-badge"
              onClick={() => setShowAvatarModal(true)}
              title="Change Portrait"
            >
              <i className="bi bi-camera"></i>
            </button>
          </div>

          <h2 className="dossier-client-name">{name || 'Client Name'}</h2>
          <div className="dossier-membership-info">
            Member since {memberSince} • {completedRituals} Bespoke Ritual{completedRituals === 1 ? '' : 's'} Completed
          </div>

          <div className="dossier-portrait-actions">
            <button
              type="button"
              className="btn-dossier-action"
              onClick={() => setShowAvatarModal(true)}
            >
              <i className="bi bi-upload"></i> Upload Portrait
            </button>
            {avatarUrl && (
              <button
                type="button"
                className="btn-dossier-action btn-danger-soft"
                onClick={handleRemoveAvatar}
              >
                <i className="bi bi-trash"></i> Remove
              </button>
            )}
          </div>
        </div>

        {/* --- Profile Notifications --- */}
        {profileSuccess && (
          <div className="dossier-alert dossier-alert-success">
            <i className="bi bi-check-circle-fill"></i>
            <span>{profileSuccess}</span>
          </div>
        )}
        {profileError && (
          <div className="dossier-alert dossier-alert-danger">
            <i className="bi bi-exclamation-triangle-fill"></i>
            <span>{profileError}</span>
          </div>
        )}

        {/* --- Section 1: Personal Details --- */}
        <form onSubmit={handleSaveProfile} className="dossier-section">
          <div className="dossier-section-header">
            <h3 className="dossier-section-title">
              <i className="bi bi-person-badge"></i> Personal Details
            </h3>
            <span className="dossier-pill-tag">CONFIDENTIAL</span>
          </div>

          {/* Full Legal Name */}
          <div className="dossier-field">
            <div className="dossier-field-header">
              <label htmlFor="dossier-name" className="dossier-field-label">Full Legal Name</label>
            </div>
            <div className="dossier-input-wrapper">
              <span className="dossier-field-icon">
                <i className="bi bi-person"></i>
              </span>
              <input
                id="dossier-name"
                type="text"
                className="dossier-input"
                placeholder="e.g. Geneviève Vance"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Private Atelier Email */}
          <div className="dossier-field">
            <div className="dossier-field-header">
              <label htmlFor="dossier-email" className="dossier-field-label">Private Atelier Email</label>
              <span className="dossier-field-aside">
                <i className="bi bi-patch-check-fill"></i> Verified
              </span>
            </div>
            <div className="dossier-input-wrapper" style={{ opacity: 0.9 }}>
              <span className="dossier-field-icon">
                <i className="bi bi-at"></i>
              </span>
              <input
                id="dossier-email"
                type="email"
                className="dossier-input"
                value={email}
                readOnly
                title="Email is verified with your sanctuary account"
              />
            </div>
          </div>

          {/* Concierge Mobile Line */}
          <div className="dossier-field">
            <div className="dossier-field-header">
              <label htmlFor="dossier-phone" className="dossier-field-label">Concierge Mobile Line</label>
            </div>
            <div className="dossier-input-wrapper">
              <span className="dossier-country-code-pill">LK +94</span>
              <input
                id="dossier-phone"
                type="tel"
                className="dossier-input"
                placeholder="(77) 123-4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <span className="dossier-field-icon me-0">
                <i className="bi bi-telephone"></i>
              </span>
            </div>
          </div>

          {/* Preferred Salon Atelier */}
          <div className="dossier-field">
            <div className="dossier-field-header">
              <label htmlFor="dossier-atelier" className="dossier-field-label">Preferred Salon Atelier</label>
            </div>
            <div className="dossier-input-wrapper">
              <span className="dossier-field-icon">
                <i className="bi bi-shop"></i>
              </span>
              <select
                id="dossier-atelier"
                className="dossier-select"
                value={preferredAtelier}
                onChange={(e) => setPreferredAtelier(e.target.value)}
              >
                <option value="Manhattan Flagship Atelier (Suite 4)">Manhattan Flagship Atelier (Suite 4)</option>
                <option value="Colombo Flagship Atelier (Suite 1)">Colombo Flagship Atelier (Suite 1)</option>
                <option value="Kandy Royal Heritage Suite">Kandy Royal Heritage Suite</option>
                <option value="Galle Fort Seaside Atelier">Galle Fort Seaside Atelier</option>
              </select>
            </div>
          </div>

          {/* Treatment Sensitivities & Ritual Preferences */}
          <div className="dossier-field">
            <div className="dossier-field-header">
              <label htmlFor="dossier-preferences" className="dossier-field-label">
                Treatment Sensitivities &amp; Ritual Preferences
              </label>
            </div>
            <div className="dossier-textarea-wrapper">
              <textarea
                id="dossier-preferences"
                className="dossier-textarea"
                rows="3"
                placeholder="Prefers botanical ammonia-free gloss & French sparkling water"
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
              />
              <span className="dossier-textarea-icon">
                ✦
              </span>
            </div>
          </div>

          <button
            type="submit"
            className="btn-dossier-save"
            disabled={savingProfile}
          >
            {savingProfile ? 'Preserving Changes...' : 'Save Profile Changes'}
          </button>
        </form>

        {/* --- Section 2: Security & Credentials --- */}
        <form onSubmit={handleChangePassword} className="dossier-section">
          <div className="dossier-section-header">
            <h3 className="dossier-section-title">
              <i className="bi bi-shield-lock"></i> Security &amp; Credentials
            </h3>
            <span className="dossier-pill-tag verified">2FA ACTIVE</span>
          </div>

          {passwordSuccess && (
            <div className="dossier-alert dossier-alert-success">
              <i className="bi bi-check-circle-fill"></i>
              <span>{passwordSuccess}</span>
            </div>
          )}
          {passwordError && (
            <div className="dossier-alert dossier-alert-danger">
              <i className="bi bi-exclamation-triangle-fill"></i>
              <span>{passwordError}</span>
            </div>
          )}

          {/* Current Password */}
          <div className="dossier-field">
            <div className="dossier-field-header">
              <label htmlFor="current-pwd" className="dossier-field-label">Current Password</label>
            </div>
            <div className="dossier-input-wrapper">
              <span className="dossier-field-icon">
                <i className="bi bi-lock"></i>
              </span>
              <input
                id="current-pwd"
                type={showCurrentPassword ? 'text' : 'password'}
                className="dossier-input"
                placeholder="Enter existing password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="dossier-toggle-eye"
                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
              >
                <i className={`bi bi-eye${showCurrentPassword ? '-slash' : ''}`}></i>
              </button>
            </div>
          </div>

          {/* New Password */}
          <div className="dossier-field">
            <div className="dossier-field-header">
              <label htmlFor="new-pwd" className="dossier-field-label">New Password</label>
              <span className="dossier-pill-tag">At least 8 characters</span>
            </div>
            <div className="dossier-input-wrapper">
              <span className="dossier-field-icon">
                <i className="bi bi-shield-check"></i>
              </span>
              <input
                id="new-pwd"
                type={showNewPassword ? 'text' : 'password'}
                className="dossier-input"
                placeholder="Enter new strong password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="dossier-toggle-eye"
                onClick={() => setShowNewPassword(!showNewPassword)}
              >
                <i className={`bi bi-eye${showNewPassword ? '-slash' : ''}`}></i>
              </button>
            </div>
          </div>

          {/* Confirm New Password */}
          <div className="dossier-field">
            <div className="dossier-field-header">
              <label htmlFor="confirm-pwd" className="dossier-field-label">Confirm New Password</label>
            </div>
            <div className="dossier-input-wrapper">
              <span className="dossier-field-icon">
                <i className="bi bi-shield-check"></i>
              </span>
              <input
                id="confirm-pwd"
                type={showNewPassword ? 'text' : 'password'}
                className="dossier-input"
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn-dossier-save"
            disabled={updatingPassword}
          >
            {updatingPassword ? 'Updating Security...' : 'Update Security Credentials'}
          </button>
        </form>

      </div>

      {/* --- Portrait Upload Modal --- */}
      <Modal
        show={showAvatarModal}
        onHide={() => setShowAvatarModal(false)}
        centered
        contentClassName="bg-dark text-light border border-warning border-opacity-25"
      >
        <Modal.Header closeButton closeVariant="white">
          <Modal.Title className="fs-5" style={{ fontFamily: 'var(--font-serif)', color: '#f0cc68' }}>
            ✦ Upload Client Portrait
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="small text-muted mb-3">
            Provide a custom image URL for your bespoke portrait or select from our curated atelier studio portraits:
          </p>

          <div className="dossier-input-wrapper mb-3">
            <input
              type="url"
              className="dossier-input"
              placeholder="https://example.com/your-portrait.jpg"
              value={customAvatarInput}
              onChange={(e) => setCustomAvatarInput(e.target.value)}
            />
          </div>

          <div className="mb-2 small text-uppercase" style={{ letterSpacing: '0.1em', color: '#c5a059' }}>
            Curated Studio Portraits:
          </div>
          <div className="d-flex gap-3">
            {[
              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=500&q=85',
              'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=500&q=85',
              'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=500&q=85',
              'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=500&q=85'
            ].map((url, idx) => (
              <img
                key={idx}
                src={url}
                alt="Portrait Option"
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '12px',
                  objectFit: 'cover',
                  cursor: 'pointer',
                  border: avatarUrl === url ? '2px solid #e5b642' : '1px solid #444'
                }}
                onClick={() => handleApplyAvatar(url)}
              />
            ))}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <button
            type="button"
            className="btn-dossier-action"
            onClick={() => setShowAvatarModal(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-dossier-save py-2 px-3 m-0"
            disabled={!customAvatarInput.trim()}
            onClick={() => handleApplyAvatar(customAvatarInput.trim())}
          >
            Set Portrait
          </button>
        </Modal.Footer>
      </Modal>

      {/* --- Luxury Bottom Navigation Bar --- */}
      <nav className="luxury-bottom-nav">
        <Link to="/customer/appointments" className="bottom-nav-item">
          <i className="bi bi-calendar2-check"></i>
          <span>Rituals</span>
        </Link>
        <Link to="/" className="bottom-nav-item">
          <i className="bi bi-shop"></i>
          <span>Atelier</span>
        </Link>
        <Link to="/offers" className="bottom-nav-item">
          <i className="bi bi-gem"></i>
          <span>Offers</span>
        </Link>
        <Link to="/services" className="bottom-nav-item">
          <i className="bi bi-scissors"></i>
          <span>Concierge</span>
        </Link>
        <Link to="/profile" className="bottom-nav-item active">
          <i className="bi bi-person"></i>
          <span>Profile</span>
        </Link>
      </nav>
    </div>
  );
};

export default CustomerProfile;
