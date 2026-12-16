import React, { useState, useEffect } from 'react';
import * as reminderService from '../../services/reminderService';
import SendReminderModal from './SendReminderModal';

const AppointmentReminderBanner = ({ onRefreshBookings }) => {
  const [banner, setBanner] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showSendModal, setShowSendModal] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [reminderSentNotice, setReminderSentNotice] = useState(false);

  useEffect(() => {
    fetchBanner();
  }, []);

  const fetchBanner = async () => {
    try {
      setLoading(true);
      const data = await reminderService.getUpcomingBanner();
      if (data && data.appointment_id) {
        setBanner(data);
      } else {
        setBanner(null);
      }
    } catch (err) {
      console.error('Error fetching reminder banner:', err);
      setBanner(null);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !banner || dismissed) return null;

  const handleReminderSuccess = () => {
    setReminderSentNotice(true);
    setBanner(prev => ({ ...prev, reminder_sent: true }));
    if (onRefreshBookings) onRefreshBookings();
    setTimeout(() => setReminderSentNotice(false), 5000);
  };

  return (
    <>
      <div className="luxury-reminder-banner mb-4 animate-fade-in">
        <div className="reminder-banner-content">
          {/* Left Urgency Badge */}
          <div className="reminder-badge-container">
            <span className={`reminder-urgency-pill ${banner.is_today ? 'pill-today' : 'pill-tomorrow'}`}>
              <span className="pulse-indicator"></span>
              {banner.urgency_label?.toUpperCase()} • {banner.time_formatted}
            </span>
            <div className="reminder-atelier-tag">
              <i className="bi bi-geo-alt me-1"></i>
              {banner.atelier}
            </div>
          </div>

          {/* Center Details */}
          <div className="reminder-details-container">
            <div className="reminder-eyebrow">Upcoming Appointment Reminder</div>
            <h4 className="reminder-service-name">
              {banner.service_name}
            </h4>
            <div className="reminder-meta-row">
              <span className="reminder-meta-item">
                <i className="bi bi-person me-1 text-gold"></i>
                Stylist: <strong>{banner.stylist_name}</strong>
              </span>
              <span className="reminder-separator">•</span>
              <span className="reminder-meta-item">
                <i className="bi bi-clock me-1 text-gold"></i>
                {banner.duration_minutes} Minutes
              </span>
              <span className="reminder-separator">•</span>
              <span className="reminder-meta-item">
                <i className="bi bi-calendar3 me-1 text-gold"></i>
                {banner.appointment_date}
              </span>
            </div>

            {reminderSentNotice ? (
              <div className="reminder-status-message text-success small mt-1">
                ✓ Reminder delivered to your email/phone!
              </div>
            ) : banner.reminder_sent ? (
              <div className="reminder-status-message text-gold small mt-1">
                <i className="bi bi-check2-circle me-1"></i> Reminder notice dispatched to {banner.customer_email}
              </div>
            ) : null}
          </div>

          {/* Right Action Buttons */}
          <div className="reminder-actions-container">
            {banner.google_calendar_url && (
              <a
                href={banner.google_calendar_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-reminder-action btn-calendar"
                title="Add to Google Calendar"
              >
                <span>📅</span>
                <span>Add to Calendar</span>
              </a>
            )}

            <button
              type="button"
              className="btn-reminder-action btn-send-reminder"
              onClick={() => setShowSendModal(true)}
              title="Send email or SMS reminder"
            >
              <span>🔔</span>
              <span>{banner.reminder_sent ? 'Resend Reminder' : 'Send Reminder'}</span>
            </button>

            <button
              type="button"
              className="btn-dismiss-reminder"
              onClick={() => setDismissed(true)}
              title="Dismiss reminder banner"
              aria-label="Dismiss reminder"
            >
              ✕
            </button>
          </div>
        </div>
      </div>

      {/* Send Reminder Modal */}
      {showSendModal && (
        <SendReminderModal
          show={showSendModal}
          onHide={() => setShowSendModal(false)}
          appointment={{
            id: banner.appointment_id,
            service_name: banner.service_name,
            stylist_name: banner.stylist_name,
            appointment_date: banner.appointment_date,
            start_time: banner.start_time,
            customer_email: banner.customer_email,
            customer_phone: banner.customer_phone
          }}
          onSuccess={handleReminderSuccess}
        />
      )}
    </>
  );
};

export default AppointmentReminderBanner;
