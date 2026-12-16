import React, { useState } from 'react';
import { Modal, Button, Spinner, Alert } from 'react-bootstrap';
import * as reminderService from '../../services/reminderService';

const SendReminderModal = ({ show, onHide, appointment, onSuccess }) => {
  const [channel, setChannel] = useState('email'); // 'email' | 'sms' | 'in_app'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successResult, setSuccessResult] = useState(null);

  if (!appointment) return null;

  const recipientTarget = channel === 'sms'
    ? (appointment.customer_phone || '+1 (555) 019-2834')
    : (appointment.customer_email || 'client@salonmoods.com');

  const handleSend = async () => {
    try {
      setLoading(true);
      setError('');
      setSuccessResult(null);

      const res = await reminderService.sendReminder(appointment.id, channel);
      setSuccessResult(res);
      if (onSuccess) {
        onSuccess(res);
      }
    } catch (err) {
      console.error('Error sending reminder:', err);
      setError(err.response?.data?.message || 'Failed to dispatch appointment reminder.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setError('');
    setSuccessResult(null);
    onHide();
  };

  return (
    <Modal show={show} onHide={handleClose} centered className="luxury-reminder-modal">
      <Modal.Header closeButton className="border-0 bg-dark text-light pb-2">
        <Modal.Title className="d-flex align-items-center gap-2 fs-5 font-serif text-gold">
          <span>🔔</span>
          <span>Appointment Reminder</span>
        </Modal.Title>
      </Modal.Header>

      <Modal.Body className="bg-dark text-light pt-1">
        <p className="text-muted small mb-3">
          Send a dedicated reminder so you never miss your reserved atelier ritual.
        </p>

        {error && (
          <Alert variant="danger" className="py-2 small">
            {error}
          </Alert>
        )}

        {successResult && (
          <Alert variant="success" className="py-2 small mb-3">
            <div className="fw-bold mb-1">✓ Reminder Successfully Sent!</div>
            <div>{successResult.status_text}</div>
          </Alert>
        )}

        {/* Channel Selection */}
        <div className="mb-3">
          <label className="form-label text-gold-accent small text-uppercase fw-semibold mb-2">
            Delivery Channel
          </label>
          <div className="d-flex gap-2">
            <button
              type="button"
              className={`btn btn-sm flex-fill d-flex align-items-center justify-content-center gap-1 py-2 ${
                channel === 'email' ? 'btn-outline-gold active' : 'btn-outline-secondary text-light'
              }`}
              onClick={() => { setChannel('email'); setSuccessResult(null); }}
            >
              <span>✉️</span> <span>Email</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm flex-fill d-flex align-items-center justify-content-center gap-1 py-2 ${
                channel === 'sms' ? 'btn-outline-gold active' : 'btn-outline-secondary text-light'
              }`}
              onClick={() => { setChannel('sms'); setSuccessResult(null); }}
            >
              <span>📱</span> <span>SMS / WhatsApp</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm flex-fill d-flex align-items-center justify-content-center gap-1 py-2 ${
                channel === 'in_app' ? 'btn-outline-gold active' : 'btn-outline-secondary text-light'
              }`}
              onClick={() => { setChannel('in_app'); setSuccessResult(null); }}
            >
              <span>🔔</span> <span>In-App</span>
            </button>
          </div>
        </div>

        {/* Live Reminder Message Preview */}
        <div className="reminder-preview-box p-3 rounded mb-3 bg-black border border-secondary border-opacity-25">
          <div className="d-flex justify-content-between align-items-center mb-2 pb-2 border-bottom border-secondary border-opacity-25">
            <span className="small text-gold fw-bold">Live Preview</span>
            <span className="badge bg-secondary bg-opacity-50 text-light small">
              {channel.toUpperCase()} • {recipientTarget}
            </span>
          </div>

          <div className="small text-light-50 mb-2">
            <strong>Subject:</strong> ⏰ Salon Moods Appointment Reminder - {appointment.service_name || 'Hair Ritual'}
          </div>

          <div className="small text-light bg-dark p-2 rounded border border-secondary border-opacity-25">
            Dear valued client, this is your appointment reminder for{' '}
            <strong className="text-gold">"{appointment.service_name}"</strong> with{' '}
            <strong className="text-light">{appointment.stylist_name}</strong> on{' '}
            <span className="text-info">{appointment.appointment_date}</span> at{' '}
            <span className="text-info">{appointment.start_time?.substring(0, 5) || '10:00'}</span> at Salon Moods
            Manhattan Flagship Atelier. Please arrive 10 minutes prior to your session.
          </div>
        </div>
      </Modal.Body>

      <Modal.Footer className="border-0 bg-dark pt-0">
        <Button variant="outline-secondary" size="sm" onClick={handleClose} disabled={loading}>
          Close
        </Button>
        <Button
          variant="gold"
          size="sm"
          className="btn-luxury-gold px-3"
          onClick={handleSend}
          disabled={loading}
        >
          {loading ? (
            <>
              <Spinner size="sm" animation="border" className="me-1" />
              <span>Sending...</span>
            </>
          ) : (
            <span>🚀 Send Reminder Now</span>
          )}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default SendReminderModal;
