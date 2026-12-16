import React, { useState, useEffect, useContext, useMemo } from 'react';
import { Modal, Spinner, Alert } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import * as appointmentService from '../services/appointmentService';
import { getServiceAesthetics } from '../utils/serviceAesthetics';
import LuxuryDatePicker from '../components/common/LuxuryDatePicker';
import { getGoogleCalendarUrl } from '../services/reminderService';
import '../styles/ClientReservations.css';

// Curated aesthetic fallback photography
const FALLBACK_HERO_IMAGES = {
  bridal: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=85',
  color: 'https://images.unsplash.com/photo-1560869713-7d0a29430803?auto=format&fit=crop&w=1200&q=85',
  cut: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=1200&q=85',
  spa: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=1200&q=85',
  treatment: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=1200&q=85',
  default: 'https://images.unsplash.com/photo-1560869713-7d0a29430803?auto=format&fit=crop&w=1200&q=85'
};

const CustomerAppointments = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [activeTab, setActiveTab] = useState('upcoming'); // 'upcoming' | 'past'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Cancel Modal State
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [selectedToCancel, setSelectedToCancel] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  // Reschedule Modal State
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [selectedToReschedule, setSelectedToReschedule] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlot, setRescheduleSlot] = useState('');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState('');

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchAppointments();
  }, [user]);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await appointmentService.getMyAppointments();
      setAppointments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching reservations:', err);
      setError('Failed to load your reservations. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  // Helper: check if appointment date/time is in the past
  const isAppointmentPast = (app) => {
    if (!app) return false;
    if (app.status === 'completed' || app.status === 'cancelled') return true;
    if (!app.appointment_date) return false;

    try {
      let year, month, day;
      if (typeof app.appointment_date === 'string') {
        const datePart = app.appointment_date.split('T')[0];
        const parts = datePart.split('-');
        if (parts.length === 3) {
          year = parseInt(parts[0], 10);
          month = parseInt(parts[1], 10) - 1;
          day = parseInt(parts[2], 10);
        }
      } else if (app.appointment_date instanceof Date) {
        year = app.appointment_date.getFullYear();
        month = app.appointment_date.getMonth();
        day = app.appointment_date.getDate();
      }

      if (year === undefined) {
        const d = new Date(app.appointment_date);
        year = d.getFullYear();
        month = d.getMonth();
        day = d.getDate();
      }

      let hours = 23;
      let minutes = 59;
      let seconds = 59;

      const timeStr = app.end_time || app.start_time;
      if (timeStr && typeof timeStr === 'string') {
        const timeParts = timeStr.split(':');
        if (timeParts.length >= 2) {
          hours = parseInt(timeParts[0], 10);
          minutes = parseInt(timeParts[1], 10);
          seconds = timeParts[2] ? parseInt(timeParts[2], 10) : 0;
        }
      }

      const appDateTime = new Date(year, month, day, hours, minutes, seconds);
      return appDateTime < new Date();
    } catch (e) {
      console.error('Error checking past reservation:', e);
      return false;
    }
  };

  // Split into Upcoming vs Past
  const { upcomingList, pastList } = useMemo(() => {
    const upcoming = [];
    const past = [];

    appointments.forEach((app) => {
      const pastCheck = isAppointmentPast(app);
      if (pastCheck) {
        const effectiveStatus = (app.status === 'cancelled') ? 'cancelled' : 'completed';
        past.push({
          ...app,
          status: effectiveStatus,
          isPast: true
        });
      } else {
        upcoming.push({
          ...app,
          isPast: false
        });
      }
    });

    return { upcomingList: upcoming, pastList: past };
  }, [appointments]);

  // Cancel handling
  const handleOpenCancelModal = (appointment) => {
    if (isAppointmentPast(appointment)) return;
    setSelectedToCancel(appointment);
    setShowCancelModal(true);
  };

  const handleConfirmCancel = async () => {
    if (!selectedToCancel) return;
    try {
      setCancelling(true);
      await appointmentService.cancelAppointment(selectedToCancel.id);
      setSuccess('Your reservation has been cancelled successfully.');
      setShowCancelModal(false);
      setSelectedToCancel(null);
      await fetchAppointments();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel appointment.');
    } finally {
      setCancelling(false);
    }
  };

  // Reschedule handling
  const handleOpenRescheduleModal = (appointment) => {
    if (isAppointmentPast(appointment)) return;
    setSelectedToReschedule(appointment);
    setRescheduleDate(todayStr);
    setRescheduleSlot('');
    setAvailableSlots([]);
    setRescheduleError('');
    setShowRescheduleModal(true);
    fetchSlotsForReschedule(appointment.stylist_id, todayStr, appointment.service_id);
  };

  const handleRescheduleDateChange = (valOrEvent) => {
    const newDate = typeof valOrEvent === 'string' ? valOrEvent : valOrEvent?.target?.value;
    setRescheduleDate(newDate);
    setRescheduleSlot('');
    if (selectedToReschedule && newDate) {
      fetchSlotsForReschedule(selectedToReschedule.stylist_id, newDate, selectedToReschedule.service_id);
    }
  };

  const fetchSlotsForReschedule = async (stylistId, date, serviceId) => {
    try {
      setLoadingSlots(true);
      setRescheduleError('');
      const slots = await appointmentService.getAvailableSlots(stylistId, date, serviceId);
      setAvailableSlots(slots || []);
    } catch (err) {
      console.error('Error loading slots for rescheduling:', err);
      setAvailableSlots([]);
      setRescheduleError('Unable to load available slots for this date.');
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleConfirmReschedule = async () => {
    if (!selectedToReschedule || !rescheduleDate || !rescheduleSlot) {
      setRescheduleError('Please choose a date and an available time slot.');
      return;
    }

    try {
      setRescheduling(true);
      setRescheduleError('');
      await appointmentService.rescheduleAppointment(selectedToReschedule.id, {
        appointment_date: rescheduleDate,
        start_time: rescheduleSlot
      });
      setSuccess('Reservation rescheduled successfully!');
      setShowRescheduleModal(false);
      setSelectedToReschedule(null);
      await fetchAppointments();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      console.error('Reschedule error:', err);
      setRescheduleError(err.response?.data?.message || 'Could not reschedule. Please choose another slot.');
    } finally {
      setRescheduling(false);
    }
  };

  // Helper: Format Date & Time string like "Thursday, Oct 24, 2024 • 11:00 AM (120 min)"
  const formatDateTime = (dateStr, timeStr, duration) => {
    try {
      const d = new Date(dateStr);
      const dateFormatted = d.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });

      let timeFormatted = timeStr;
      if (timeStr) {
        const [h, m] = timeStr.split(':');
        const hour = parseInt(h, 10);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const hour12 = hour % 12 || 12;
        timeFormatted = `${hour12.toString().padStart(2, '0')}:${m} ${ampm}`;
      }

      const durStr = duration ? ` (${duration} min)` : '';
      return `${dateFormatted} • ${timeFormatted}${durStr}`;
    } catch (e) {
      return `${dateStr} • ${timeStr}`;
    }
  };

  // Helper: Stylist Monogram Initials
  const getStylistInitials = (name) => {
    if (!name) return 'SM';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  // Helper: Seat Name Badge
  const getSuiteBadge = (app) => {
    if (app.seat_number) return `SEAT ${app.seat_number}`;
    if (app.suite_station) return app.suite_station.toUpperCase();
    const name = (app.service_name || '').toLowerCase();
    if (name.includes('bridal') || name.includes('veil')) return 'SEAT 5 (BRIDAL STATION)';
    if (name.includes('color') || name.includes('balayage') || name.includes('highlight')) return 'SEAT 3 (COLOR & WASH)';
    if (name.includes('keratin') || name.includes('treatment') || name.includes('facial')) return 'SEAT 4 (TREATMENT & SPA)';
    return 'SEAT 1 (STYLING STATION)';
  };

  // Helper: Hero Image
  const getHeroImage = (app) => {
    if (app.service_image && app.service_image.trim()) {
      return app.service_image.trim();
    }
    const aesthetics = getServiceAesthetics({ name: app.service_name });
    if (aesthetics?.image) return aesthetics.image;

    const name = (app.service_name || '').toLowerCase();
    if (name.includes('bridal')) return FALLBACK_HERO_IMAGES.bridal;
    if (name.includes('color') || name.includes('balayage')) return FALLBACK_HERO_IMAGES.color;
    if (name.includes('cut') || name.includes('blow')) return FALLBACK_HERO_IMAGES.cut;
    if (name.includes('facial') || name.includes('glow')) return FALLBACK_HERO_IMAGES.spa;
    return FALLBACK_HERO_IMAGES.default;
  };

  const displayedAppointments = activeTab === 'upcoming' ? upcomingList : pastList;

  return (
    <div className="reservations-page-wrapper">
      <div className="reservations-container">
        
        {/* --- Top Header Section --- */}
        <div className="reservations-header">
          <div className="reservations-header-left">
            <button 
              className="btn-circle-action" 
              onClick={() => navigate('/')} 
              title="Return to Atelier"
            >
              <i className="bi bi-arrow-left"></i>
            </button>
            <div className="header-title-box">
              <div className="header-brand-eyebrow">SALON MOODS</div>
              <h1 className="header-main-title">Client Reservations</h1>
            </div>
          </div>

          <Link 
            to="/book-appointment" 
            className="btn-circle-action" 
            title="Book a New Reservation"
          >
            <i className="bi bi-calendar-plus"></i>
          </Link>
        </div>

        {/* --- Feedback Alerts --- */}
        {error && (
          <Alert variant="danger" className="bg-dark border-danger text-danger mb-4" onClose={() => setError('')} dismissible>
            <i className="bi bi-exclamation-triangle-fill me-2"></i>
            {error}
          </Alert>
        )}
        {success && (
          <Alert variant="success" className="bg-dark border-warning text-warning mb-4" onClose={() => setSuccess('')} dismissible>
            <i className="bi bi-check-circle-fill me-2"></i>
            {success}
          </Alert>
        )}


        {/* --- Segmented Control (Pills Toggle) --- */}
        <div className="reservations-tabs-container">
          <button
            type="button"
            className={`reservations-tab-btn ${activeTab === 'upcoming' ? 'active' : ''}`}
            onClick={() => setActiveTab('upcoming')}
          >
            <span>Upcoming</span>
            <span>({upcomingList.length})</span>
          </button>
          <button
            type="button"
            className={`reservations-tab-btn ${activeTab === 'past' ? 'active' : ''}`}
            onClick={() => setActiveTab('past')}
          >
            <span>Past History</span>
            <span>({pastList.length})</span>
          </button>
        </div>

        {/* --- Loading Spinner --- */}
        {loading ? (
          <div className="text-center py-5">
            <Spinner animation="border" variant="warning" style={{ width: '3rem', height: '3rem' }} />
            <div className="mt-3 text-muted" style={{ letterSpacing: '0.1em' }}>
              RESTORING RESERVATIONS...
            </div>
          </div>
        ) : displayedAppointments.length === 0 ? (
          /* --- Empty State --- */
          <div className="empty-reservations-box">
            <div className="empty-icon-gold">
              <i className="bi bi-journal-bookmark"></i>
            </div>
            <h3 className="empty-title">
              {activeTab === 'upcoming' ? 'No Upcoming Reservations' : 'No Reservation History'}
            </h3>
            <p className="empty-description">
              {activeTab === 'upcoming'
                ? 'You do not have any scheduled appointments with our master stylists at this moment.'
                : 'Your completed or cancelled salon visits will be catalogued here for your records.'}
            </p>
            {activeTab === 'upcoming' && (
              <Link to="/book-appointment" className="btn-card-reschedule d-inline-flex px-4" style={{ textDecoration: 'none' }}>
                <i className="bi bi-sparkles me-2"></i>
                Reserve an Atelier Experience
              </Link>
            )}
          </div>
        ) : (
          /* --- Reservation Cards List --- */
          displayedAppointments.map((app) => {
            const heroImg = getHeroImage(app);
            const suiteName = getSuiteBadge(app);
            const statusClass = (app.status || 'confirmed').toLowerCase();
            const formattedPrice = Number(app.price || 0).toLocaleString();
            const stylistInitials = getStylistInitials(app.stylist_name);
            const isUpcoming = !app.isPast && (app.status === 'confirmed' || app.status === 'pending');

            return (
              <div key={app.id} className="booking-card">
                {/* Hero Photo Banner */}
                <div 
                  className="card-hero-banner" 
                  style={{ backgroundImage: `url(${heroImg})` }}
                >
                  <div className="card-hero-gradient"></div>

                  {/* Suite Tag */}
                  <div className="suite-pill-badge">
                    <i className="bi bi-gem"></i>
                    <span>{suiteName}</span>
                  </div>

                  {/* Status Badge */}
                  <div className={`status-pill-badge ${statusClass}`}>
                    <span className="status-dot"></span>
                    <span>{app.status === 'pending' ? 'Pending Approval' : app.status}</span>
                  </div>
                </div>

                {/* Card Content Body */}
                <div className="card-content-body">
                  {/* Service Title */}
                  <h2 className="card-service-title">{app.service_name}</h2>

                  {/* Date, Time & Duration */}
                  <div className="card-datetime-row">
                    <i className="bi bi-calendar3"></i>
                    <span>
                      {formatDateTime(app.appointment_date, app.start_time, app.duration_minutes)}
                    </span>
                  </div>

                  {/* Stylist & Pricing Row */}
                  <div className="stylist-price-container">
                    <div className="stylist-info-left">
                      <div className="stylist-avatar-monogram">
                        {stylistInitials}
                      </div>
                      <div className="stylist-name-title">
                        <span className="stylist-name">{app.stylist_name}</span>
                        <span className="stylist-specialization">
                          {app.stylist_specialization || 'Haute Coiffure Specialist'}
                        </span>
                      </div>
                    </div>

                    <div className="pricing-right">
                      <span className="price-value">Rs. {formattedPrice}</span>
                      <span className="price-subtitle">
                        {app.service_perk ? 'Deposit Confirmed' : 'Payment at Salon'}
                      </span>
                    </div>
                  </div>

                  {/* Perk / Cancellation Policy / Pending Notice */}
                  <div className="perk-policy-notice">
                    <i className={`bi ${app.status === 'pending' ? 'bi-hourglass-split text-warning' : 'bi-info-circle'}`}></i>
                    <span>
                      {app.status === 'pending'
                        ? '⏳ Reservation Pending Approval: Your bridal package booking is awaiting confirmation from the Salon Director. You will be notified once approved.'
                        : isUpcoming
                        ? (app.service_perk 
                            ? `${app.service_perk} • Complimentary rescheduling permitted up to 24 hours prior.`
                            : 'Complimentary rescheduling permitted up to 24 hours prior.')
                        : (app.service_perk 
                            ? `${app.service_perk} • Completed atelier ritual session.`
                            : 'Completed atelier ritual session. We hope you enjoyed your bespoke salon experience.')}
                    </span>
                  </div>

                  {/* Action Buttons */}
                  <div className="action-buttons-container">
                    {isUpcoming ? (
                      <>

                        <a
                          href={getGoogleCalendarUrl(app)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-card-calendar"
                          title="Add to Google Calendar"
                        >
                          <i className="bi bi-calendar-event"></i>
                          Calendar
                        </a>

                        <button
                          type="button"
                          className="btn-card-cancel"
                          onClick={() => handleOpenCancelModal(app)}
                        >
                          <i className="bi bi-x-circle"></i>
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="btn-card-reschedule"
                          onClick={() => handleOpenRescheduleModal(app)}
                        >
                          <i className="bi bi-arrow-repeat"></i>
                          Reschedule
                        </button>
                      </>
                    ) : (
                      <Link
                        to={`/book-appointment?serviceId=${app.service_id}`}
                        className="btn-card-book-again"
                      >
                        <i className="bi bi-arrow-clockwise me-2"></i>
                        Book Again
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}

      </div>

      {/* --- Cancel Confirmation Modal --- */}
      <Modal
        show={showCancelModal}
        onHide={() => !cancelling && setShowCancelModal(false)}
        centered
        className="modal-luxury-dark"
      >
        <Modal.Header closeButton closeVariant="white">
          <Modal.Title style={{ fontFamily: 'var(--font-serif)', color: '#ECC86A' }}>
            Cancel Reservation
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedToCancel && (
            <div>
              <p className="text-light mb-2">
                Are you sure you wish to cancel your reservation for{' '}
                <strong className="text-warning">{selectedToCancel.service_name}</strong>?
              </p>
              <div className="p-3 my-3" style={{ background: '#1c1c1c', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div className="small text-muted mb-1">RESERVATION DETAILS:</div>
                <div className="text-white font-weight-bold">{selectedToCancel.stylist_name}</div>
                <div className="small text-warning">
                  {formatDateTime(selectedToCancel.appointment_date, selectedToCancel.start_time, selectedToCancel.duration_minutes)}
                </div>
              </div>
              <p className="small text-muted mb-0">
                You may reschedule instead without losing your preferred styling artisan.
              </p>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <button
            type="button"
            className="btn-card-cancel px-4"
            onClick={() => setShowCancelModal(false)}
            disabled={cancelling}
          >
            Keep Reservation
          </button>
          <button
            type="button"
            className="btn btn-outline-danger px-4"
            style={{ borderRadius: '8px', letterSpacing: '0.1em', fontWeight: 600 }}
            onClick={handleConfirmCancel}
            disabled={cancelling}
          >
            {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
          </button>
        </Modal.Footer>
      </Modal>

      {/* --- Reschedule Modal --- */}
      <Modal
        show={showRescheduleModal}
        onHide={() => !rescheduling && setShowRescheduleModal(false)}
        centered
        size="lg"
        className="modal-luxury-dark"
      >
        <Modal.Header closeButton closeVariant="white">
          <Modal.Title style={{ fontFamily: 'var(--font-serif)', color: '#ECC86A' }}>
            Reschedule Reservation
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedToReschedule && (
            <div>
              <div className="p-3 mb-4" style={{ background: '#1c1c1c', borderRadius: '12px', border: '1px solid rgba(212,175,55,0.2)' }}>
                <div className="d-flex justify-content-between align-items-center">
                  <div>
                    <h5 className="mb-1 text-white" style={{ fontFamily: 'var(--font-serif)' }}>
                      {selectedToReschedule.service_name}
                    </h5>
                    <div className="small text-warning">
                      Artisan: {selectedToReschedule.stylist_name}
                    </div>
                  </div>
                  <div className="text-end">
                    <span className="badge bg-dark border border-warning text-warning">
                      {selectedToReschedule.duration_minutes || 60} MIN DURATION
                    </span>
                  </div>
                </div>
              </div>

              {rescheduleError && (
                <Alert variant="danger" className="bg-dark border-danger text-danger py-2 mb-3">
                  <i className="bi bi-exclamation-circle me-2"></i>
                  {rescheduleError}
                </Alert>
              )}

              {/* Luxury Date Picker */}
              <div className="mb-4">
                <label className="form-label text-warning small font-weight-bold text-uppercase" style={{ letterSpacing: '0.1em' }}>
                  Select New Date
                </label>
                <LuxuryDatePicker
                  min={todayStr}
                  value={rescheduleDate}
                  onChange={handleRescheduleDateChange}
                  placeholder="Select Reschedule Date"
                />
              </div>

              {/* Time Slots */}
              <div className="mb-3">
                <label className="form-label text-warning small font-weight-bold text-uppercase" style={{ letterSpacing: '0.1em' }}>
                  Select New Time Slot
                </label>
                {loadingSlots ? (
                  <div className="text-center py-3 text-muted">
                    <Spinner animation="border" size="sm" variant="warning" className="me-2" />
                    Checking stylist availability...
                  </div>
                ) : availableSlots.length === 0 ? (
                  <div className="p-3 text-center text-muted" style={{ background: '#202020', borderRadius: '8px' }}>
                    No slots available on this date for this stylist. Please pick another date.
                  </div>
                ) : (
                  <div className="d-flex flex-wrap gap-2" style={{ maxHeight: '200px', overflowY: 'auto' }}>
                    {availableSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        className={`slot-selection-pill ${rescheduleSlot === slot ? 'selected' : ''}`}
                        onClick={() => setRescheduleSlot(slot)}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <button
            type="button"
            className="btn-card-cancel px-4"
            onClick={() => setShowRescheduleModal(false)}
            disabled={rescheduling}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-card-reschedule px-4"
            onClick={handleConfirmReschedule}
            disabled={rescheduling || !rescheduleSlot}
          >
            {rescheduling ? 'Updating...' : 'Confirm Reschedule'}
          </button>
        </Modal.Footer>
      </Modal>


      {/* --- Luxury Bottom Navigation Bar matching reference --- */}
      <nav className="luxury-bottom-nav">
        <Link to="/" className="bottom-nav-item">
          <i className="bi bi-shop"></i>
          <span>Atelier</span>
        </Link>
        <Link to="/services" className="bottom-nav-item">
          <i className="bi bi-scissors"></i>
          <span>Services</span>
        </Link>
        <Link to="/customer/appointments" className="bottom-nav-item active">
          <i className="bi bi-calendar2-check"></i>
          <span>Bookings</span>
        </Link>
        <Link to="/book-appointment" className="bottom-nav-item">
          <i className="bi bi-gem"></i>
          <span>VIP Club</span>
        </Link>
        <Link to="/customer/appointments" className="bottom-nav-item">
          <i className="bi bi-person"></i>
          <span>Profile</span>
        </Link>
      </nav>
    </div>
  );
};

export default CustomerAppointments;
