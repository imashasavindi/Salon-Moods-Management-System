import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import * as reminderService from '../../services/reminderService';

const ReminderNotificationBell = () => {
  const [reminders, setReminders] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    fetchReminders();
    // Poll every 60 seconds for fresh reminders
    const interval = setInterval(fetchReminders, 60000);
    return () => clearInterval(interval);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const fetchReminders = async () => {
    try {
      const data = await reminderService.getReminders();
      if (data && data.reminders) {
        setReminders(data.reminders);
        setUnreadCount(data.unread_count || 0);
      }
    } catch (err) {
      console.error('Error loading reminders in bell:', err);
    }
  };

  const handleToggle = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
      fetchReminders();
    }
  };

  const handleMarkAsRead = async (id, e) => {
    e.stopPropagation();
    try {
      await reminderService.markAsRead(id);
      setReminders(prev =>
        prev.map(r => (r.id === id ? { ...r, is_read: true } : r))
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Error marking reminder read:', err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await reminderService.markAllRead();
      setReminders(prev => prev.map(r => ({ ...r, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Error marking all reminders read:', err);
    }
  };

  return (
    <div className="luxury-bell-wrapper position-relative" ref={dropdownRef}>
      {/* Bell Icon Button */}
      <button
        type="button"
        className="luxury-bell-btn position-relative"
        onClick={handleToggle}
        aria-label="Appointment Reminders"
        title="Appointment Reminders"
      >
        <span className="bell-icon-symbol">🔔</span>
        {unreadCount > 0 && (
          <span className="luxury-bell-badge">
            {unreadCount > 9 ? '9+' : unreadCount}
            <span className="bell-pulse"></span>
          </span>
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="luxury-reminders-dropdown shadow-lg animate-dropdown-fade">
          {/* Dropdown Header */}
          <div className="reminders-dropdown-header d-flex justify-content-between align-items-center">
            <div className="d-flex align-items-center gap-2">
              <span className="fs-6">⏰</span>
              <span className="fw-semibold text-light small text-uppercase letter-spacing-1">
                Reminders & Alerts
              </span>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                className="btn-mark-all-read"
                onClick={handleMarkAllRead}
              >
                Mark all read
              </button>
            )}
          </div>

          {/* List of Reminders */}
          <div className="reminders-dropdown-body">
            {reminders.length === 0 ? (
              <div className="text-center py-4 px-3 text-muted small">
                <div className="fs-3 mb-2 opacity-50">✨</div>
                <div>No pending appointment reminders.</div>
                <div className="text-muted-extra-small mt-1">
                  We'll remind you 24 hours prior to your sessions!
                </div>
              </div>
            ) : (
              reminders.map(rem => (
                <div
                  key={rem.id}
                  className={`reminder-item-card ${rem.is_read ? 'read' : 'unread'}`}
                  onClick={(e) => !rem.is_read && handleMarkAsRead(rem.id, e)}
                >
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                    <span className="reminder-item-title fw-bold text-gold small">
                      {rem.title}
                    </span>
                    {!rem.is_read && (
                      <span className="unread-dot" title="Unread reminder"></span>
                    )}
                  </div>

                  <p className="reminder-item-message text-light mb-2">
                    {rem.message}
                  </p>

                  <div className="d-flex justify-content-between align-items-center mt-1">
                    {rem.appointment?.google_calendar_url ? (
                      <a
                        href={rem.appointment.google_calendar_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-calendar-micro"
                        onClick={(e) => e.stopPropagation()}
                      >
                        📅 Add to Calendar
                      </a>
                    ) : (
                      <span className="text-muted extra-small">
                        {rem.channel === 'email' ? '✉️ Sent via Email' : '🔔 In-App Reminder'}
                      </span>
                    )}

                    <span className="extra-small text-muted">
                      {new Date(rem.created_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric'
                      })}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Dropdown Footer */}
          <div className="reminders-dropdown-footer text-center">
            <Link
              to="/customer/appointments"
              className="text-gold extra-small text-decoration-none fw-semibold"
              onClick={() => setIsOpen(false)}
            >
              View My Bookings & Manage Reminders →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReminderNotificationBell;
