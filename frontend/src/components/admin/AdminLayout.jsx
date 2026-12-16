import React, { useContext } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import '../../styles/AdminDashboard.css';

const AdminLayout = ({ children, activeMenu, pageTitle, pageEyebrow, pageSubtitle, actionButtons }) => {
  const { user, logout } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getInitials = (name) => {
    if (!name) return 'AD';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const isCurrent = (path) => {
    if (activeMenu) return activeMenu === path;
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  return (
    <div className="admin-layout-root">
      {/* ==========================================================================
          Executive Admin Sidebar
          ========================================================================== */}
      <aside className="admin-sidebar">
        <div className="admin-sidebar-header">
          <Link to="/admin/dashboard" className="admin-brand-wrap" title="Executive Dashboard">
            <div className="admin-brand-icon-box">
              <i className="bi bi-gem"></i>
            </div>
            <div className="admin-brand-text">
              <h2>Salon Moods</h2>
              <span className="admin-brand-badge">ADMIN PORTAL</span>
            </div>
          </Link>
        </div>

        {/* Navigation Menu */}
        <nav className="admin-sidebar-nav">
          <Link
            to="/admin/dashboard"
            className={`admin-nav-item ${isCurrent('/admin/dashboard') ? 'active' : ''}`}
          >
            <i className="bi bi-grid-1x2-fill"></i>
            <span>Dashboard</span>
          </Link>

          <Link
            to="/admin/dashboard"
            className="admin-nav-item"
            title="View Live Floor Reservations"
          >
            <i className="bi bi-calendar2-check"></i>
            <span>Bookings</span>
          </Link>

          <Link
            to="/admin/staff"
            className={`admin-nav-item ${isCurrent('/admin/staff') && !isCurrent('/admin/staff/schedules') && !isCurrent('/admin/staff/workload') ? 'active' : ''}`}
          >
            <i className="bi bi-people"></i>
            <span>Staff</span>
          </Link>

          <Link
            to="/admin/staff/schedules"
            className={`admin-nav-item ${isCurrent('/admin/staff/schedules') ? 'active' : ''}`}
            title="View Staff Weekly Schedules & Availability"
          >
            <i className="bi bi-calendar-week"></i>
            <span>Staff Schedules</span>
          </Link>

          <Link
            to="/admin/staff/workload"
            className={`admin-nav-item ${isCurrent('/admin/staff/workload') ? 'active' : ''}`}
            title="View Staff Workload & Appointment Distribution"
          >
            <i className="bi bi-bar-chart-steps"></i>
            <span>Staff Workload</span>
          </Link>

          <Link
            to="/admin/services"
            className={`admin-nav-item ${isCurrent('/admin/services') ? 'active' : ''}`}
          >
            <i className="bi bi-scissors"></i>
            <span>Services</span>
          </Link>

          <Link
            to="/admin/promotions"
            className={`admin-nav-item ${isCurrent('/admin/promotions') ? 'active' : ''}`}
          >
            <i className="bi bi-tag"></i>
            <span>Promotions</span>
          </Link>

          <Link
            to="/admin/packages"
            className={`admin-nav-item ${isCurrent('/admin/packages') ? 'active' : ''}`}
          >
            <i className="bi bi-box2-heart"></i>
            <span>Packages</span>
          </Link>

          <Link
            to="/admin/reports"
            className={`admin-nav-item ${isCurrent('/admin/reports') ? 'active' : ''}`}
          >
            <i className="bi bi-graph-up-arrow"></i>
            <span>Reports</span>
          </Link>

          <Link
            to="/profile"
            className={`admin-nav-item ${isCurrent('/profile') ? 'active' : ''}`}
          >
            <i className="bi bi-sliders"></i>
            <span>System Settings</span>
          </Link>
        </nav>

        {/* Sidebar Footer */}
        <div className="admin-sidebar-footer">
          <div className="admin-director-info">
            <div className="admin-director-avatar">
              {getInitials(user?.name || 'Admin User')}
            </div>
            <div className="admin-director-text">
              <h4>{user?.name || 'Admin User'}</h4>
              <span>{user?.role === 'receptionist' ? 'FRONT DESK RECEPTIONIST' : 'SALON DIRECTOR'}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn-admin-logout"
            onClick={handleLogout}
            title="Sign Out"
          >
            <i className="bi bi-box-arrow-right"></i>
          </button>
        </div>
      </aside>

      {/* ==========================================================================
          Main Executive Content Area
          ========================================================================== */}
      <main className="admin-main-viewport">
        {/* Top Action Bar */}
        <header className="admin-topbar">
          <div className="admin-topbar-search">
            <i className="bi bi-search"></i>
            <input
              type="text"
              placeholder="Search treatments, staff, or settings..."
            />
          </div>

          <div className="admin-topbar-actions">
            <button type="button" className="admin-icon-btn" title="Notifications">
              <i className="bi bi-bell"></i>
              <span className="admin-icon-badge-dot"></span>
            </button>
            <button type="button" className="admin-icon-btn" title="Messages">
              <i className="bi bi-envelope"></i>
            </button>
            <div className="admin-badge-pill">
              <i className="bi bi-shield-check text-warning"></i>
              <span>ATELIER ACCESS</span>
            </div>
          </div>
        </header>

        {/* Dashboard Canvas Container */}
        <div className="admin-canvas">
          {(pageTitle || actionButtons) && (
            <div className="executive-header-row mb-4">
              <div>
                {pageEyebrow && <div className="executive-eyebrow">{pageEyebrow}</div>}
                {pageTitle && <h1 className="executive-title">{pageTitle}</h1>}
                {pageSubtitle && <p className="text-muted small mb-0">{pageSubtitle}</p>}
              </div>
              {actionButtons && (
                <div className="executive-actions-wrap">
                  {actionButtons}
                </div>
              )}
            </div>
          )}

          {children}
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;
