import React, { useState, useEffect, useContext, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Spinner, Modal, Form, Button } from 'react-bootstrap';
import { AuthContext } from '../../context/AuthContext';
import * as dashboardService from '../../services/dashboardService';
import * as catalogService from '../../services/catalogService';
import * as staffService from '../../services/staffService';
import * as appointmentService from '../../services/appointmentService';
import * as promotionService from '../../services/promotionService';
import { isCategoryMatch, calculatePromoDiscount } from '../../services/promotionService';
import { adminSendReminder } from '../../services/reminderService';
import LuxuryDatePicker from '../../components/common/LuxuryDatePicker';
import '../../styles/AdminDashboard.css';

const AdminDashboard = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Dashboard Data State
  const [kpis, setKpis] = useState({
    todayBookings: 0,
    todayRevenue: 0,
    activeStaff: 0,
    pendingApprovals: 0
  });
  const [chambers, setChambers] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [topPerformer, setTopPerformer] = useState(null);
  const [servicesList, setServicesList] = useState([]);
  const [staffList, setStaffList] = useState([]);

  // Filter & Search State
  const [activeTab, setActiveTab] = useState('ALL');
  const [searchFilter, setSearchFilter] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [selectedChamberFilter, setSelectedChamberFilter] = useState(null);
  const [dateFilterOption, setDateFilterOption] = useState('active');
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(5);

  // Modals State
  const [selectedDossier, setSelectedDossier] = useState(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showApothecaryModal, setShowApothecaryModal] = useState(false);

  // Quick Concierge Booking Form State
  const [bookingFormData, setBookingFormData] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    service_id: '',
    stylist_id: '',
    stylist_name: '',
    appointment_date: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`,
    start_time: '11:00',
    suite_station: 'Seat 1'
  });
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [adminPromotionsList, setAdminPromotionsList] = useState([]);
  const [adminAppliedPromo, setAdminAppliedPromo] = useState(null);
  const [adminPromoCodeInput, setAdminPromoCodeInput] = useState('');
  const [adminPromoStatus, setAdminPromoStatus] = useState('');

  // Apothecary Inventory Items
  const [apothecaryItems, setApothecaryItems] = useState([
    { id: 1, name: 'Ruinart Brut Rosé Reserves', category: 'Lounge Champagne', stock: '4 Bottles Left', status: 'critical', reordered: false },
    { id: 2, name: 'Kérastase Chronologiste Caviar', category: 'Backbar Rituals', stock: '1 Kit Remaining', status: 'warning', reordered: true },
    { id: 3, name: 'Egyptian Cotton Towel Stock', category: 'Atelier Linens', stock: '92% Capacity', status: 'optimal', reordered: false },
    { id: 4, name: 'Oribe Gold Lust Nourishing Masque', category: 'Treatment Alchemy', stock: '3 Tubs Left', status: 'warning', reordered: false },
    { id: 5, name: 'Moroccanoil Botanical Finishing Oil', category: 'Styling Elixirs', stock: '12 Bottles', status: 'optimal', reordered: false }
  ]);

  // Status updating state
  const [updatingId, setUpdatingId] = useState(null);
  // Reminder sending state: { appointmentId: 'sending'|'sent'|'error' }
  const [reminderStates, setReminderStates] = useState({});

  // Date indicator
  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }, []);

  const todayShortFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    }).toUpperCase();
  }, []);

  const getLocalDateStr = (d = new Date()) => {
    const date = new Date(d);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };

  const normalizeDateStr = (val) => {
    if (!val) return '';
    if (typeof val === 'string') return val.substring(0, 10);
    return getLocalDateStr(val);
  };

  const formatDateDisplay = (dateVal) => {
    if (!dateVal) return '';
    const dStr = normalizeDateStr(dateVal);
    const parts = dStr.split('-').map(Number);
    if (parts.length < 3 || isNaN(parts[0])) return dStr;
    const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
    return dateObj.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  useEffect(() => {
    if (!user || (user.role !== 'admin' && user.role !== 'receptionist')) {
      navigate('/login');
      return;
    }
    fetchDashboard();
    fetchCatalogAndStaff();
  }, [user]);

  // Reset pagination on filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchFilter, globalSearch, selectedChamberFilter, dateFilterOption, perPage]);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await dashboardService.getAdminStats();
      setKpis(data.kpis || {});
      setChambers(data.chambers || []);
      setAppointments(data.allAppointments || []);
      setTopPerformer(data.topPerformer || null);
    } catch (err) {
      console.error('Error loading admin dashboard:', err);
      setError('Unable to load executive performance metrics.');
    } finally {
      setLoading(false);
    }
  };

  const fetchCatalogAndStaff = async () => {
    try {
      const [svcs, allStaff, promos] = await Promise.all([
        catalogService.getActiveServices().catch(() => []),
        staffService.getAllStaff().catch(() => []),
        promotionService.getActivePromotions().catch(() => [])
      ]);

      if (Array.isArray(svcs) && svcs.length > 0) {
        setServicesList(svcs);
      }

      if (Array.isArray(promos)) {
        setAdminPromotionsList(promos);
      }

      let activeStylists = [];
      if (Array.isArray(allStaff) && allStaff.length > 0) {
        activeStylists = allStaff.filter(
          st => st.role === 'stylist' && st.status === 'active'
        );
        if (activeStylists.length === 0) {
          activeStylists = allStaff.filter(st => st.status === 'active');
        }
        setStaffList(activeStylists);
      }

      setBookingFormData(prev => ({
        ...prev,
        service_id: prev.service_id || (svcs && svcs[0] ? String(svcs[0].id) : ''),
        stylist_id: prev.stylist_id || (activeStylists && activeStylists[0] ? String(activeStylists[0].id) : ''),
        stylist_name: prev.stylist_name || (activeStylists && activeStylists[0] ? activeStylists[0].name : '')
      }));
    } catch (err) {
      console.error('Error fetching services catalog, staff, or promotions:', err);
    }
  };

  const handleStatusChange = async (appointmentId, newStatus) => {
    try {
      setUpdatingId(appointmentId);
      await dashboardService.updateAppointmentStatus(appointmentId, newStatus);
      
      // Update locally immediately
      setAppointments(prev =>
        prev.map(app => (app.id === appointmentId ? { ...app, status: newStatus } : app))
      );

      if (selectedDossier && selectedDossier.id === appointmentId) {
        setSelectedDossier(prev => ({ ...prev, status: newStatus }));
      }

      setSuccessMsg(`Reservation #${appointmentId} status updated to "${newStatus.toUpperCase()}".`);
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      console.error('Error updating status:', err);
      alert('Failed to update status. Please try again.');
    } finally {
      setUpdatingId(null);
    }
  };

  // Export Ledger to CSV
  const handleExportLedger = () => {
    if (!appointments || appointments.length === 0) {
      alert('No reservations available to export.');
      return;
    }

    const headers = ['ID', 'Date', 'Time', 'Customer', 'Phone', 'Service', 'Price (Rs)', 'Stylist', 'Status'];
    const rows = appointments.map(app => [
      app.id,
      new Date(app.appointment_date).toLocaleDateString(),
      app.start_time,
      `"${app.customer_name}"`,
      `"${app.customer_phone || ''}"`,
      `"${app.service_name}"`,
      app.service_price,
      `"${app.stylist_name}"`,
      app.status
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Salon_Moods_Executive_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Pricing and discount calculations for Quick VIP Reservation
  const selectedAdminService = useMemo(() => {
    return servicesList.find(s => String(s.id) === String(bookingFormData.service_id)) || null;
  }, [servicesList, bookingFormData.service_id]);

  const adminServicePrice = useMemo(() => {
    return Number(selectedAdminService?.price || 0);
  }, [selectedAdminService]);

  // Automatic category promotion if no voucher is manually applied
  const adminAutoCategoryPromo = useMemo(() => {
    if (adminAppliedPromo) return null;
    if (!selectedAdminService || !adminPromotionsList.length) return null;
    const todayYMD = new Date().toISOString().split('T')[0];

    const matches = adminPromotionsList.filter(p => {
      if (!p.is_active) return false;
      const sDate = p.start_date ? p.start_date.split('T')[0] : '';
      const eDate = p.end_date ? p.end_date.split('T')[0] : '';
      if (sDate && sDate > todayYMD) return false;
      if (eDate && eDate < todayYMD) return false;
      return isCategoryMatch(p.category, selectedAdminService.category_name);
    });

    if (!matches.length) return null;
    return matches.sort((a, b) => {
      const aSpecific = a.category && a.category.toLowerCase() !== 'all services';
      const bSpecific = b.category && b.category.toLowerCase() !== 'all services';
      if (aSpecific && !bSpecific) return -1;
      if (!aSpecific && bSpecific) return 1;
      const valA = calculatePromoDiscount(a, selectedAdminService.price);
      const valB = calculatePromoDiscount(b, selectedAdminService.price);
      return valB - valA;
    })[0];
  }, [adminAppliedPromo, selectedAdminService, adminPromotionsList]);

  const adminEffectivePromo = adminAppliedPromo || adminAutoCategoryPromo;

  const adminDiscountAmount = useMemo(() => {
    if (!adminEffectivePromo || !adminServicePrice) return 0;
    return calculatePromoDiscount(adminEffectivePromo, adminServicePrice);
  }, [adminEffectivePromo, adminServicePrice]);

  const adminFinalBalance = useMemo(() => {
    return Math.max(0, adminServicePrice - adminDiscountAmount);
  }, [adminServicePrice, adminDiscountAmount]);

  const handleAdminApplyPromo = async (codeToApply) => {
    const code = (codeToApply || adminPromoCodeInput || '').trim();
    if (!code) {
      setAdminPromoStatus({ text: 'Please enter a voucher code', isError: true });
      return;
    }
    try {
      setAdminPromoStatus({ text: 'Validating voucher...', isError: false, loading: true });
      const res = await promotionService.validatePromoCode(code);
      if (res.valid && res.promotion) {
        const promo = res.promotion;
        if (selectedAdminService && promo.category && !isCategoryMatch(promo.category, selectedAdminService.category_name)) {
          setAdminPromoStatus({
            text: `Voucher "${promo.promo_code}" is only valid for "${promo.category}" treatments. Selected treatment is in "${selectedAdminService.category_name || 'different category'}".`,
            isError: true
          });
          return;
        }
        setAdminAppliedPromo(promo);
        setAdminPromoStatus({
          text: `Voucher "${promo.promo_code}" applied (${promo.discount_type === 'percentage' ? `${promo.discount_value}% OFF` : `Rs. ${Number(promo.discount_value).toLocaleString()} OFF`})!`,
          isError: false
        });
      } else {
        setAdminPromoStatus({ text: 'Invalid or expired promotional voucher code', isError: true });
      }
    } catch (err) {
      setAdminPromoStatus({
        text: err.response?.data?.message || 'Invalid or expired voucher code',
        isError: true
      });
    }
  };

  const handleAdminRemovePromo = () => {
    setAdminAppliedPromo(null);
    setAdminPromoCodeInput('');
    setAdminPromoStatus(null);
  };

  // Quick Concierge Booking Submit
  const handleQuickBookingSubmit = async (e) => {
    e.preventDefault();
    if (!bookingFormData.customer_name || !bookingFormData.customer_phone) {
      alert('Please provide client name and contact phone.');
      return;
    }
    if (!bookingFormData.service_id) {
      alert('Please select a service ritual.');
      return;
    }
    if (!bookingFormData.stylist_id) {
      alert('Please select a master artisan.');
      return;
    }

    try {
      setBookingSubmitting(true);
      await appointmentService.bookAppointment({
        customer_name: bookingFormData.customer_name.trim(),
        customer_phone: bookingFormData.customer_phone.trim(),
        customer_email: bookingFormData.customer_email ? bookingFormData.customer_email.trim() : '',
        service_id: Number(bookingFormData.service_id),
        stylist_id: Number(bookingFormData.stylist_id),
        appointment_date: bookingFormData.appointment_date,
        start_time: bookingFormData.start_time
      });

      // Reload fresh appointments and KPIs directly from DB
      await fetchDashboard();

      setSuccessMsg(`VIP Reservation successfully confirmed for ${bookingFormData.customer_name}!`);
      setTimeout(() => setSuccessMsg(''), 4500);
      setShowBookingModal(false);

      // Reset Form and promo state
      setBookingFormData(prev => ({
        ...prev,
        customer_name: '',
        customer_phone: '',
        customer_email: ''
      }));
      setAdminAppliedPromo(null);
      setAdminPromoCodeInput('');
      setAdminPromoStatus(null);
    } catch (err) {
      console.error('Error booking reservation:', err);
      alert(err.response?.data?.message || 'Failed to confirm reservation. Please verify slot availability.');
    } finally {
      setBookingSubmitting(false);
    }
  };

  // Toggle Reorder in Apothecary
  const handleToggleReorder = (itemId) => {
    setApothecaryItems(prev =>
      prev.map(item =>
        item.id === itemId ? { ...item, reordered: true, status: 'reordered' } : item
      )
    );
  };

  // Filtered Appointments
  const filteredAppointments = useMemo(() => {
    return appointments.filter(app => {
      // Tab Status Filter
      if (activeTab !== 'ALL') {
        if (activeTab === 'VIP') {
          const serviceName = (app.service_name || '').toLowerCase();
          if (!serviceName.includes('bridal') && !serviceName.includes('gold') && !serviceName.includes('vip')) {
            return false;
          }
        } else if (app.status !== activeTab.toLowerCase()) {
          return false;
        }
      }

      // Seat Filter (if admin clicked on a Seat in the allocations strip)
      if (selectedChamberFilter) {
        const sName = (app.service_name || '').toLowerCase();
        if (selectedChamberFilter === 'Seat 1' && !sName.includes('bridal') && !sName.includes('cut')) return false;
        if (selectedChamberFilter === 'Seat 2' && !sName.includes('cut') && !sName.includes('styling')) return false;
        if (selectedChamberFilter === 'Seat 3' && !sName.includes('color') && !sName.includes('balayage')) return false;
        if (selectedChamberFilter === 'Seat 4' && !sName.includes('treatment') && !sName.includes('spa') && !sName.includes('facial')) return false;
        if (selectedChamberFilter === 'Seat 5' && !sName.includes('bridal') && !sName.includes('veil')) return false;
      }

      // Date Option Filter - ONLY show today's and upcoming bookings; remove past bookings
      const todayStr = getLocalDateStr();
      const appDateStr = normalizeDateStr(app.appointment_date);

      if (dateFilterOption === 'today') {
        if (appDateStr !== todayStr) return false;
      } else if (dateFilterOption === 'upcoming') {
        if (appDateStr <= todayStr) return false;
      } else if (dateFilterOption === 'active') {
        // Default: Today & Upcoming only (hides past)
        if (appDateStr < todayStr) return false;
      } else if (dateFilterOption === 'all') {
        // Explicitly view historical bookings
      } else {
        if (appDateStr < todayStr) return false;
      }

      // Search Query Filter
      const query = (searchFilter || globalSearch).toLowerCase().trim();
      if (query) {
        const clientMatch = (app.customer_name || '').toLowerCase().includes(query);
        const serviceMatch = (app.service_name || '').toLowerCase().includes(query);
        const stylistMatch = (app.stylist_name || '').toLowerCase().includes(query);
        const phoneMatch = (app.customer_phone || '').includes(query);
        const dateMatch = appDateStr.includes(query) || formatDateDisplay(app.appointment_date).toLowerCase().includes(query);
        return clientMatch || serviceMatch || stylistMatch || phoneMatch || dateMatch;
      }

      return true;
    });
  }, [appointments, activeTab, searchFilter, globalSearch, selectedChamberFilter, dateFilterOption]);

  // Pagination slicing
  const totalPages = Math.ceil(filteredAppointments.length / perPage) || 1;
  const paginatedAppointments = useMemo(() => {
    const startIdx = (currentPage - 1) * perPage;
    return filteredAppointments.slice(startIdx, startIdx + perPage);
  }, [filteredAppointments, currentPage, perPage]);

  // Tab counts
  const tabCounts = useMemo(() => {
    const counts = {
      ALL: appointments.length,
      CONFIRMED: appointments.filter(a => a.status === 'confirmed').length,
      'IN-SERVICE': appointments.filter(a => a.status === 'in-service').length,
      'CHECKED-IN': appointments.filter(a => a.status === 'checked-in').length,
      PENDING: appointments.filter(a => a.status === 'pending').length,
      COMPLETED: appointments.filter(a => a.status === 'completed').length
    };
    return counts;
  }, [appointments]);

  // Client Initials
  const getInitials = (name) => {
    if (!name) return 'CL';
    const p = name.trim().split(/\s+/);
    if (p.length === 1) return p[0].substring(0, 2).toUpperCase();
    return (p[0][0] + p[p.length - 1][0]).toUpperCase();
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Send Reminder from Admin (for any appointment)
  const handleAdminSendReminder = async (appointmentId, channel = 'email') => {
    setReminderStates(prev => ({ ...prev, [appointmentId]: 'sending' }));
    try {
      const result = await adminSendReminder(appointmentId, channel);
      setReminderStates(prev => ({ ...prev, [appointmentId]: 'sent' }));
      setSuccessMsg(`✓ Reminder dispatched to ${result.recipient} via ${channel.toUpperCase()}`);
      setTimeout(() => {
        setSuccessMsg('');
        setReminderStates(prev => { const n = { ...prev }; delete n[appointmentId]; return n; });
      }, 5000);
    } catch (err) {
      setReminderStates(prev => ({ ...prev, [appointmentId]: 'error' }));
      console.error('Error sending reminder:', err);
      setTimeout(() => {
        setReminderStates(prev => { const n = { ...prev }; delete n[appointmentId]; return n; });
      }, 3000);
    }
  };

  if (loading) {
    return (
      <div className="admin-layout-root d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
        <div className="text-center">
          <Spinner animation="border" style={{ color: '#d4af37', width: '3.2rem', height: '3.2rem' }} />
          <p className="mt-3 text-uppercase" style={{ letterSpacing: '0.2em', color: '#c5a059', fontSize: '0.85rem' }}>
            Authorizing Executive Session...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-layout-root">
      
      {/* ==========================================================================
          Left Navigation Sidebar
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
          <Link to="/admin/dashboard" className="admin-nav-item active">
            <i className="bi bi-grid-1x2-fill"></i>
            <span>Dashboard</span>
          </Link>

          <a
            href="#roster"
            className="admin-nav-item"
            onClick={(e) => {
              e.preventDefault();
              document.querySelector('.admin-roster-section')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            <i className="bi bi-calendar2-check"></i>
            <span>Bookings</span>
          </a>

          <Link to="/admin/staff" className="admin-nav-item">
            <i className="bi bi-people"></i>
            <span>Staff</span>
          </Link>

          <Link to="/admin/services" className="admin-nav-item">
            <i className="bi bi-scissors"></i>
            <span>Services</span>
          </Link>

          <Link to="/admin/promotions" className="admin-nav-item">
            <i className="bi bi-tag"></i>
            <span>Promotions</span>
          </Link>

          <Link to="/admin/packages" className="admin-nav-item">
            <i className="bi bi-box2-heart"></i>
            <span>Packages</span>
          </Link>

          <Link to="/admin/reports" className="admin-nav-item">
            <i className="bi bi-graph-up-arrow"></i>
            <span>Reports</span>
          </Link>

          <Link to="/profile" className="admin-nav-item">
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
              placeholder="Search treatments, clients, or appointments..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
            />
          </div>

          <div className="admin-topbar-actions" style={{ position: 'relative' }}>
            {/* Notification Button */}
            <button
              type="button"
              className="admin-icon-btn"
              title="Floor Notifications"
              onClick={() => setShowNotifications(!showNotifications)}
            >
              <i className="bi bi-bell"></i>
              <span className="admin-icon-badge-dot"></span>
            </button>

            {/* Notification Dropdown */}
            {showNotifications && (
              <div className="admin-notifications-dropdown">
                <div className="notifications-header">
                  <h5>Atelier Floor Alerts</h5>
                  <span className="notification-count-tag">3 Live</span>
                </div>
                <div className="notification-list">
                  <div className="notification-item">
                    <div className="notification-icon warning">
                      <i className="bi bi-person-exclamation"></i>
                    </div>
                    <div className="notification-body">
                      <h6>Pending Bridal Consultation</h6>
                      <p>Hélène Bonnet requested VIP Bridal consultation approval.</p>
                      <span className="notification-time">12m ago • Requires Review</span>
                    </div>
                  </div>
                  <div className="notification-item">
                    <div className="notification-icon success">
                      <i className="bi bi-check-circle"></i>
                    </div>
                    <div className="notification-body">
                      <h6>In-Service Notification</h6>
                      <p>Geneviève Vance seated in Seat 1 with Éléonore Chen.</p>
                      <span className="notification-time">24m ago • Floor Active</span>
                    </div>
                  </div>
                  <div className="notification-item">
                    <div className="notification-icon danger">
                      <i className="bi bi-exclamation-octagon"></i>
                    </div>
                    <div className="notification-body">
                      <h6>Apothecary Alert</h6>
                      <p>Ruinart Brut Rosé champagne is down to 4 bottles in inventory.</p>
                      <span className="notification-time">1h ago • Action Needed</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <button type="button" className="admin-icon-btn" title="Messages" onClick={() => alert('Executive messaging gateway is connected.')}>
              <i className="bi bi-envelope"></i>
            </button>
            <button type="button" className="admin-icon-btn" title="System Logs" onClick={() => alert('Executive audit logging is active: All session actions recorded.')}>
              <i className="bi bi-clock-history"></i>
            </button>
            
            <div className="admin-badge-pill">
              <i className="bi bi-shield-check text-warning"></i>
              <span>ATELIER ACCESS</span>
            </div>
          </div>
        </header>

        {/* Dashboard Canvas */}
        <div className="admin-canvas">
          
          {/* Executive Header Row */}
          <div className="executive-header-row">
            <div>
              <div className="executive-eyebrow">SALON MOODS ATELIER • FLAGSHIP MANAGEMENT</div>
              <h1 className="executive-title">Executive Dashboard</h1>
              <div className="executive-live-indicator">
                <span className="live-pulse-dot"></span>
                <span>Live Atelier Performance • {todayFormatted}</span>
              </div>
            </div>

            <div className="executive-actions-wrap" style={{ position: 'relative' }}>
              {/* Date Filter Selector */}
              <button
                type="button"
                className="btn-admin-glass"
                onClick={() => setShowDateDropdown(!showDateDropdown)}
                title="Change Roster Date Range"
              >
                <i className="bi bi-calendar-event"></i>
                <span>
                  {dateFilterOption === 'today'
                    ? `TODAY • ${todayShortFormatted}`
                    : dateFilterOption === 'upcoming'
                    ? 'UPCOMING BOOKINGS'
                    : dateFilterOption === 'all'
                    ? 'ALL RESERVATIONS (HISTORICAL)'
                    : `TODAY & UPCOMING (${todayShortFormatted})`}
                </span>
                <i className="bi bi-chevron-down ms-1" style={{ fontSize: '0.7rem' }}></i>
              </button>

              {showDateDropdown && (
                <div className="admin-date-dropdown">
                  <button
                    type="button"
                    className={`admin-date-item ${dateFilterOption === 'active' ? 'active' : ''}`}
                    onClick={() => { setDateFilterOption('active'); setShowDateDropdown(false); }}
                  >
                    <i className="bi bi-calendar2-week"></i> Today &amp; Upcoming (Active)
                  </button>
                  <button
                    type="button"
                    className={`admin-date-item ${dateFilterOption === 'today' ? 'active' : ''}`}
                    onClick={() => { setDateFilterOption('today'); setShowDateDropdown(false); }}
                  >
                    <i className="bi bi-calendar-check"></i> Today's Schedule Only
                  </button>
                  <button
                    type="button"
                    className={`admin-date-item ${dateFilterOption === 'upcoming' ? 'active' : ''}`}
                    onClick={() => { setDateFilterOption('upcoming'); setShowDateDropdown(false); }}
                  >
                    <i className="bi bi-calendar-plus"></i> Upcoming Bookings Only
                  </button>
                  <button
                    type="button"
                    className={`admin-date-item ${dateFilterOption === 'all' ? 'active' : ''}`}
                    onClick={() => { setDateFilterOption('all'); setShowDateDropdown(false); }}
                  >
                    <i className="bi bi-clock-history"></i> All Records (Include Past)
                  </button>
                </div>
              )}

              {/* Export Ledger Button */}
              <button
                type="button"
                className="btn-admin-glass"
                onClick={handleExportLedger}
                title="Download CSV Ledger"
              >
                <i className="bi bi-download"></i>
                <span>EXPORT LEDGER</span>
              </button>

              {/* New Reservation Quick Button */}
              <button
                type="button"
                className="btn-admin-primary-gold"
                onClick={() => {
                  fetchCatalogAndStaff();
                  setShowBookingModal(true);
                }}
              >
                <i className="bi bi-plus-lg"></i>
                <span>NEW RESERVATION</span>
              </button>
            </div>
          </div>

          {/* Success / Error Alerts */}
          {successMsg && (
            <div className="alert bg-dark text-success border border-success border-opacity-50 py-2 px-3 mb-4 rounded-3 d-flex align-items-center gap-2" style={{ fontSize: '0.85rem' }}>
              <i className="bi bi-check-circle-fill"></i>
              <span>{successMsg}</span>
            </div>
          )}
          {error && (
            <div className="alert bg-dark text-danger border border-danger border-opacity-50 py-2 px-3 mb-4 rounded-3 d-flex align-items-center gap-2" style={{ fontSize: '0.85rem' }}>
              <i className="bi bi-exclamation-triangle-fill"></i>
              <span>{error}</span>
            </div>
          )}

          {/* Key Performance Metric Cards */}
          <section className="admin-kpi-grid">
            {/* Card 1: Today's Bookings */}
            <div className="admin-kpi-card">
              <div className="kpi-card-header">
                <span className="kpi-card-label">TODAY'S BOOKINGS</span>
                <i className="bi bi-calendar-check kpi-card-icon"></i>
              </div>
              <div className="kpi-card-value">
                {kpis.todayBookings}
              </div>
              <div className="kpi-card-footer">
                <span className="kpi-subtext">5 Salon Seats Active</span>
                <span className="kpi-trend-pill positive">+12% vs y'day</span>
              </div>
            </div>

            {/* Card 2: Revenue Today */}
            <div className="admin-kpi-card">
              <div className="kpi-card-header">
                <span className="kpi-card-label">REVENUE TODAY</span>
                <i className="bi bi-cash-stack kpi-card-icon"></i>
              </div>
              <div className="kpi-card-value gold-text">
                Rs. {Number(kpis.todayRevenue).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
              <div className="kpi-card-footer">
                <span className="kpi-subtext">Daily Pace Met</span>
                <span className="kpi-trend-pill positive">+18.4% pace</span>
              </div>
            </div>

            {/* Card 3: Active Staff */}
            <div className="admin-kpi-card">
              <div className="kpi-card-header">
                <span className="kpi-card-label">ACTIVE STAFF</span>
                <i className="bi bi-person-badge kpi-card-icon"></i>
              </div>
              <div className="kpi-card-value">
                {kpis.activeStaff} <span style={{ fontSize: '1.05rem', color: '#8e8e93', fontWeight: 500 }}>/ Artisans</span>
              </div>
              <div className="kpi-card-footer">
                <span className="kpi-subtext">Rotations on track</span>
                <span className="kpi-trend-pill neutral">FLOOR STAFFED</span>
              </div>
            </div>

            {/* Card 4: Pending Approvals */}
            <div className="admin-kpi-card">
              <div className="kpi-card-header">
                <span className="kpi-card-label">PENDING APPROVALS</span>
                <i className="bi bi-inbox kpi-card-icon"></i>
              </div>
              <div className="kpi-card-value">
                {kpis.pendingApprovals} <span style={{ fontSize: '1.05rem', color: '#8e8e93', fontWeight: 500 }}>Requests</span>
              </div>
              <div className="kpi-card-footer">
                <span className="kpi-subtext">Bridal &amp; Custom</span>
                <span className="kpi-trend-pill review">REQUIRES REVIEW</span>
              </div>
            </div>
          </section>

          {/* Seat Allocations Strip (Live Floor Glance) */}
          <section className="chamber-allocations-strip">
            <div className="chamber-strip-title">
              <i className="bi bi-door-open-fill"></i>
              <span>SALON SEAT ALLOCATIONS • Live Floor Glance</span>
            </div>
            
            <div className="chamber-cards-wrap">
              {chambers.map(ch => (
                <div
                  className={`chamber-pill-card ${selectedChamberFilter === ch.name ? 'selected' : ''}`}
                  key={ch.id}
                  onClick={() => {
                    setSelectedChamberFilter(selectedChamberFilter === ch.name ? null : ch.name);
                  }}
                  title="Click to filter reservations by this seat"
                >
                  <div>
                    <span className="chamber-name-text">{ch.name}: </span>
                    <span className="chamber-ritual-name">{ch.ritual}</span>
                  </div>
                  <span className={`chamber-status-badge ${ch.status.toLowerCase()}`}>
                    {ch.status}
                  </span>
                </div>
              ))}

              {selectedChamberFilter && (
                <button
                  type="button"
                  className="chamber-clear-filter-btn"
                  onClick={() => setSelectedChamberFilter(null)}
                >
                  <i className="bi bi-x-circle me-1"></i> Clear Filter ({selectedChamberFilter})
                </button>
              )}
            </div>
          </section>

          {/* Recent Reservations & Atelier Floor Table */}
          <section className="admin-roster-section">
            <div className="roster-header-row">
              <div className="roster-title-box">
                <h3>Recent Reservations &amp; Atelier Floor</h3>
                <p className="roster-subtitle">
                  Real-time appointments, master artisan assignments, and billing states. Click any client to inspect dossier.
                </p>
              </div>

              <div className="roster-controls-wrap">
                {/* Status Filter Tabs */}
                <div className="roster-filter-pills">
                  {['ALL', 'CONFIRMED', 'IN-SERVICE', 'CHECKED-IN', 'PENDING', 'COMPLETED'].map(tab => (
                    <button
                      key={tab}
                      type="button"
                      className={`roster-pill-btn ${activeTab === tab ? 'active' : ''}`}
                      onClick={() => setActiveTab(tab)}
                    >
                      {tab} ({tabCounts[tab] || 0})
                    </button>
                  ))}
                </div>

                {/* Filter Input */}
                <div className="roster-search-input-wrap">
                  <i className="bi bi-funnel"></i>
                  <input
                    type="text"
                    placeholder="Filter roster..."
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Custom Responsive Table */}
            <div className="admin-table-responsive">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>CLIENT DOSSIER</th>
                    <th>SERVICE RITUAL</th>
                    <th>MASTER ARTISAN</th>
                    <th>SEAT NUMBER</th>
                    <th>DATE &amp; TIME</th>
                    <th>INVESTMENT</th>
                    <th>STATUS</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedAppointments.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center py-5 text-muted">
                        <i className="bi bi-inbox fs-3 d-block mb-2 opacity-50"></i>
                        No reservations match the selected filter criteria.
                      </td>
                    </tr>
                  ) : (
                    paginatedAppointments.map(app => {
                      const clientInitials = getInitials(app.customer_name);
                      const isUpdating = updatingId === app.id;

                      // Seat label assignment
                      let seatName = app.suite_station || app.seat_number || 'Seat 1';
                      if (!app.suite_station && !app.seat_number) {
                        const sName = (app.service_name || '').toLowerCase();
                        if (sName.includes('bridal')) seatName = 'Seat 5';
                        else if (sName.includes('color') || sName.includes('balayage')) seatName = 'Seat 3';
                        else if (sName.includes('scalp') || sName.includes('facial') || sName.includes('treatment')) seatName = 'Seat 4';
                        else seatName = 'Seat 1';
                      }

                      // Format time slot
                      const startTimeStr = app.start_time ? app.start_time.substring(0, 5) : '10:00';
                      const endTimeStr = app.end_time ? app.end_time.substring(0, 5) : '11:00';

                      return (
                        <tr key={app.id}>
                          {/* CLIENT DOSSIER */}
                          <td>
                            <div
                              className="client-cell-wrap"
                              style={{ cursor: 'pointer' }}
                              onClick={() => setSelectedDossier({ ...app, seatName, suiteName: seatName })}
                              title="Click to view full dossier"
                            >
                              <div className="client-avatar-monogram">
                                {clientInitials}
                              </div>
                              <div>
                                <div className="client-name-text">{app.customer_name}</div>
                                <div className="client-tier-pill">✦ GOLD PRIVILÈGE</div>
                              </div>
                            </div>
                          </td>

                          {/* SERVICE RITUAL */}
                          <td>
                            <div className="service-ritual-title">{app.service_name}</div>
                            <div className="service-ritual-perk">
                              {app.service_perk || 'Includes French Finishing Blowout'}
                            </div>
                          </td>

                          {/* MASTER ARTISAN */}
                          <td>
                            <div className="artisan-name-text">{app.stylist_name}</div>
                            <div className="artisan-specialty-text">
                              {app.stylist_specialization || 'Haute Coiffure Master'}
                            </div>
                          </td>

                          {/* SEAT NUMBER */}
                          <td>
                            <span className="suite-station-pill">
                              {seatName}
                            </span>
                          </td>

                          {/* APPOINTMENT DATE & TIME */}
                          <td>
                            <div className="appointment-schedule-cell">
                              <div className="schedule-date-row">
                                <i className="bi bi-calendar3 schedule-date-icon"></i>
                                <span className="schedule-date-text">
                                  {formatDateDisplay(app.appointment_date)}
                                </span>
                                {normalizeDateStr(app.appointment_date) === getLocalDateStr() && (
                                  <span className="today-badge-pill">TODAY</span>
                                )}
                              </div>
                              <div className="time-slot-text">
                                <i className="bi bi-clock opacity-75"></i>
                                <span>{startTimeStr} – {endTimeStr}</span>
                              </div>
                            </div>
                          </td>

                          {/* INVESTMENT */}
                          <td>
                            <div className="investment-price-text">
                              Rs. {Number(app.service_price).toLocaleString()}
                            </div>
                            <div className="investment-status-text">Paid in Full</div>
                          </td>

                          {/* STATUS */}
                          <td>
                            <span className={`status-badge ${app.status}`}>
                              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'currentColor' }}></span>
                              {app.status}
                            </span>
                          </td>

                          {/* ACTIONS */}
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              {app.status === 'pending' && (
                                <button
                                  type="button"
                                  className="btn-table-action text-success fw-bold d-flex align-items-center gap-1"
                                  onClick={() => handleStatusChange(app.id, 'confirmed')}
                                  disabled={isUpdating}
                                  title="Approve & Confirm Bridal Reservation"
                                  style={{ borderColor: 'rgba(39, 174, 96, 0.4)', background: 'rgba(39, 174, 96, 0.12)' }}
                                >
                                  <i className="bi bi-check2-circle"></i>
                                  <span style={{ fontSize: '0.75rem' }}>Approve</span>
                                </button>
                              )}

                              <select
                                className="btn-table-action"
                                value={app.status}
                                disabled={isUpdating}
                                onChange={(e) => handleStatusChange(app.id, e.target.value)}
                                title="Change Reservation State"
                              >
                                <option value="pending">Pending Approval</option>
                                <option value="confirmed">Confirmed</option>
                                <option value="checked-in">Checked In</option>
                                <option value="in-service">In-Service</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">Cancelled</option>
                              </select>

                              <button
                                type="button"
                                className="btn-table-action"
                                onClick={() => setSelectedDossier({ ...app, seatName, suiteName: seatName })}
                                title="Inspect Dossier"
                              >
                                <i className="bi bi-eye"></i>
                              </button>

                              {/* Send Reminder Button */}
                              <button
                                type="button"
                                className={`btn-table-action ${
                                  reminderStates[app.id] === 'sent'
                                    ? 'text-success'
                                    : reminderStates[app.id] === 'error'
                                    ? 'text-danger'
                                    : 'text-warning'
                                }`}
                                onClick={() => handleAdminSendReminder(app.id, 'email')}
                                disabled={reminderStates[app.id] === 'sending'}
                                title={reminderStates[app.id] === 'sent' ? 'Reminder Sent!' : 'Send Email Reminder'}
                                style={{ borderColor: reminderStates[app.id] === 'sent' ? 'rgba(39,174,96,0.4)' : 'rgba(212,175,55,0.3)' }}
                              >
                                {reminderStates[app.id] === 'sending' ? (
                                  <i className="bi bi-hourglass-split"></i>
                                ) : reminderStates[app.id] === 'sent' ? (
                                  <i className="bi bi-check-circle-fill"></i>
                                ) : (
                                  <i className="bi bi-bell"></i>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination / Count Bar */}
            <div className="roster-pagination-bar">
              <div className="d-flex align-items-center gap-2">
                <span>
                  Showing <strong>{filteredAppointments.length > 0 ? (currentPage - 1) * perPage + 1 : 0} – {Math.min(currentPage * perPage, filteredAppointments.length)}</strong> of {filteredAppointments.length} Reservations
                </span>
                <span className="text-muted ms-3">PER PAGE:</span>
                <select
                  className="per-page-select"
                  value={perPage}
                  onChange={(e) => setPerPage(Number(e.target.value))}
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                </select>
              </div>

              {totalPages > 1 && (
                <div className="pagination-nav-btns">
                  <button
                    type="button"
                    className="page-btn"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    title="Previous Page"
                  >
                    <i className="bi bi-chevron-left"></i>
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(num => (
                    <button
                      key={num}
                      type="button"
                      className={`page-btn ${currentPage === num ? 'active' : ''}`}
                      onClick={() => setCurrentPage(num)}
                    >
                      {num}
                    </button>
                  ))}

                  <button
                    type="button"
                    className="page-btn"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    title="Next Page"
                  >
                    <i className="bi bi-chevron-right"></i>
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Bottom Analytics Row (3 Cards) */}
          <section className="admin-analytics-grid">
            
            {/* Card 1: Top Performer Today */}
            <div className="admin-analytics-card">
              <div>
                <div className="analytics-card-header">
                  <span className="analytics-card-title">
                    <i className="bi bi-trophy"></i> TOP PERFORMER TODAY
                  </span>
                  <span className="analytics-tag-pill">MAYFAIR ATELIER</span>
                </div>

                <div className="performer-details-wrap">
                  <div className="performer-monogram-box">
                    {getInitials(topPerformer?.name || 'Éléonore Chen')}
                  </div>
                  <div className="performer-name-title">
                    <h4>{topPerformer?.name || 'Éléonore Chen'}</h4>
                    <div className="performer-role-subtext">
                      {topPerformer?.specialization || 'Lead Haute Coiffure Master'}
                    </div>
                    <div className="performer-stats-row">
                      <span>{topPerformer?.bookings_count || 6} Bookings</span>
                      <span>Rs. {Number(topPerformer?.total_revenue || 55000).toLocaleString()} Generated</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="capacity-footer-bar">
                <span className="text-muted">Target Capacity</span>
                <span className="text-warning">100% Fully Booked</span>
              </div>
            </div>

            {/* Card 2: Revenue Velocity */}
            <div className="admin-analytics-card">
              <div>
                <div className="analytics-card-header">
                  <span className="analytics-card-title">
                    <i className="bi bi-graph-up"></i> REVENUE VELOCITY
                  </span>
                  <span className="analytics-tag-pill">REAL-TIME VS TARGET</span>
                </div>

                <div className="velocity-stat-wrap">
                  <div className="velocity-big-number">
                    Rs. {Number(kpis.todayRevenue || 42000).toLocaleString()}
                  </div>
                  <div className="velocity-subgoal-text">
                    +Rs. 9,200 OVER DAILY GOAL
                  </div>
                </div>

                {/* SVG Visual Sparkline */}
                <svg className="velocity-sparkline-svg" viewBox="0 0 300 60" fill="none">
                  <path
                    d="M0 45 C 50 42, 100 38, 150 25 C 200 12, 250 18, 300 8"
                    stroke="#e5b642"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <path
                    d="M0 45 C 50 42, 100 38, 150 25 C 200 12, 250 18, 300 8 L 300 60 L 0 60 Z"
                    fill="url(#sparklineGrad)"
                    opacity="0.25"
                  />
                  <defs>
                    <linearGradient id="sparklineGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#e5b642" />
                      <stop offset="100%" stopColor="#e5b642" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>

              <div className="velocity-times-row">
                <span>09:00 AM OPEN</span>
                <span>PEAK: 01:00 PM</span>
                <span>08:00 PM CLOSE</span>
              </div>

              <div className="pt-2">
                <Link to="/admin/reports" className="apothecary-link text-decoration-none">
                  <span>VIEW FULL REVENUE REPORTS</span>
                  <i className="bi bi-arrow-right"></i>
                </Link>
              </div>
            </div>

            {/* Card 3: Apothecary & Lounge Alert */}
            <div className="admin-analytics-card">
              <div>
                <div className="analytics-card-header">
                  <span className="analytics-card-title">
                    <i className="bi bi-shield-exclamation"></i> APOTHECARY &amp; LOUNGE ALERT
                  </span>
                  <span
                    className="text-muted"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setShowApothecaryModal(true)}
                  >
                    •••
                  </span>
                </div>

                <div className="apothecary-alerts-list">
                  <div
                    className="apothecary-item-row"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setShowApothecaryModal(true)}
                  >
                    <div className="apothecary-item-left">
                      <i className="bi bi-cup-hot"></i>
                      <span>Ruinart Brut Rosé Reserves</span>
                    </div>
                    <span className="apothecary-badge-state danger-state">4 Bottles Left</span>
                  </div>

                  <div
                    className="apothecary-item-row"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setShowApothecaryModal(true)}
                  >
                    <div className="apothecary-item-left">
                      <i className="bi bi-droplet"></i>
                      <span>Kérastase Chronologiste Caviar</span>
                    </div>
                    <span className="apothecary-badge-state">Re-order Queued</span>
                  </div>

                  <div
                    className="apothecary-item-row"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setShowApothecaryModal(true)}
                  >
                    <div className="apothecary-item-left">
                      <i className="bi bi-layers"></i>
                      <span>Egyptian Cotton Towel Stock</span>
                    </div>
                    <span className="apothecary-badge-state text-success">Optimal (92%)</span>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  className="apothecary-link btn p-0 border-0"
                  onClick={() => setShowApothecaryModal(true)}
                >
                  <span>OPEN APOTHECARY INVENTORY</span>
                  <i className="bi bi-arrow-right"></i>
                </button>
              </div>
            </div>

          </section>

        </div>
      </main>

      {/* ==========================================================================
          MODAL 1: Luxury Client Dossier Inspection
          ========================================================================== */}
      {selectedDossier && (
        <Modal
          show={!!selectedDossier}
          onHide={() => setSelectedDossier(null)}
          centered
          className="admin-modal-dark"
          size="lg"
        >
          <Modal.Header closeButton closeVariant="white">
            <Modal.Title>
              <i className="bi bi-person-lines-fill text-warning me-2"></i>
              Executive Client Dossier
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <div className="dossier-hero">
              <div className="dossier-avatar-large">
                {getInitials(selectedDossier.customer_name)}
              </div>
              <div className="dossier-hero-info">
                <h4>{selectedDossier.customer_name}</h4>
                <div className="dossier-hero-tier">
                  ✦ GOLD PRIVILÈGE • VIP GUEST
                </div>
              </div>
            </div>

            <div className="dossier-grid">
              <div className="dossier-info-block">
                <div className="dossier-info-label">Contact Phone</div>
                <div className="dossier-info-value">{selectedDossier.customer_phone || '+94 77 123 4567'}</div>
              </div>
              <div className="dossier-info-block">
                <div className="dossier-info-label">Contact Email</div>
                <div className="dossier-info-value">{selectedDossier.customer_email || 'guest@salonmoods.com'}</div>
              </div>
              <div className="dossier-info-block">
                <div className="dossier-info-label">Service Ritual</div>
                <div className="dossier-info-value">{selectedDossier.service_name}</div>
              </div>
              <div className="dossier-info-block">
                <div className="dossier-info-label">Investment Amount</div>
                <div className="dossier-info-value text-warning">
                  Rs. {Number(selectedDossier.service_price).toLocaleString()} (Paid)
                </div>
              </div>
              <div className="dossier-info-block">
                <div className="dossier-info-label">Master Artisan</div>
                <div className="dossier-info-value">{selectedDossier.stylist_name}</div>
              </div>
              <div className="dossier-info-block">
                <div className="dossier-info-label">Assigned Seat</div>
                <div className="dossier-info-value">{selectedDossier.seatName || selectedDossier.suiteName || selectedDossier.suite_station || 'Seat 1'}</div>
              </div>
              <div className="dossier-info-block">
                <div className="dossier-info-label">Appointment Time</div>
                <div className="dossier-info-value">
                  {new Date(selectedDossier.appointment_date).toLocaleDateString()} • {selectedDossier.start_time?.substring(0, 5)}
                </div>
              </div>
              <div className="dossier-info-block">
                <div className="dossier-info-label">Current Status</div>
                <div className="dossier-info-value text-capitalize text-warning">
                  {selectedDossier.status}
                </div>
              </div>
            </div>

            {/* Quick Status Updater inside Dossier */}
            <div className="mb-4">
              <label className="dossier-info-label mb-2 d-block">Update Reservation State:</label>
              <div className="d-flex gap-2 flex-wrap">
                {['confirmed', 'checked-in', 'in-service', 'completed', 'cancelled'].map(st => (
                  <button
                    key={st}
                    type="button"
                    className={`btn btn-sm ${selectedDossier.status === st ? 'btn-warning text-dark font-weight-bold' : 'btn-outline-secondary text-light'}`}
                    style={{ fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}
                    onClick={() => handleStatusChange(selectedDossier.id, st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Contact Actions */}
            <div className="dossier-contact-actions">
              <a
                href={`https://wa.me/${(selectedDossier.customer_phone || '').replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-dossier-action btn-dossier-whatsapp"
              >
                <i className="bi bi-whatsapp"></i>
                <span>Direct WhatsApp Chat</span>
              </a>
              <a
                href={`tel:${selectedDossier.customer_phone || '+94771234567'}`}
                className="btn-dossier-action btn-dossier-phone"
              >
                <i className="bi bi-telephone-fill"></i>
                <span>Call Client</span>
              </a>
                {selectedDossier.status === 'pending' && (
                  <button
                    type="button"
                    className="btn-dossier-action text-success fw-bold"
                    style={{
                      background: 'rgba(39, 174, 96, 0.15)',
                      border: '1px solid rgba(39, 174, 96, 0.5)',
                      color: '#2ecc71',
                      cursor: 'pointer'
                    }}
                    onClick={() => handleStatusChange(selectedDossier.id, 'confirmed')}
                  >
                    <i className="bi bi-check2-circle fs-5"></i>
                    <span>Approve Reservation</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn-dossier-action"
                  style={{
                    background: reminderStates[selectedDossier.id] === 'sent'
                      ? 'rgba(39,174,96,0.15)'
                      : 'rgba(212,175,55,0.12)',
                    border: `1px solid ${
                      reminderStates[selectedDossier.id] === 'sent'
                        ? 'rgba(39,174,96,0.5)'
                        : 'rgba(212,175,55,0.4)'
                    }`,
                    color: reminderStates[selectedDossier.id] === 'sent' ? '#27ae60' : '#d4af37',
                    cursor: reminderStates[selectedDossier.id] === 'sending' ? 'wait' : 'pointer'
                  }}
                  onClick={() => handleAdminSendReminder(selectedDossier.id, 'email')}
                  disabled={reminderStates[selectedDossier.id] === 'sending'}
                  title="Send appointment reminder email to client"
                >
                  {reminderStates[selectedDossier.id] === 'sending' ? (
                    <><i className="bi bi-arrow-repeat"></i><span>Sending...</span></>
                  ) : reminderStates[selectedDossier.id] === 'sent' ? (
                    <><i className="bi bi-check-circle-fill"></i><span>Reminder Sent!</span></>
                  ) : (
                    <><i className="bi bi-bell-fill"></i><span>Send Reminder</span></>
                  )}
                </button>
              </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setSelectedDossier(null)}>
              Close Dossier
            </Button>
          </Modal.Footer>
        </Modal>
      )}

      {/* ==========================================================================
          MODAL 2: Quick Concierge New Reservation
          ========================================================================== */}
      <Modal
        show={showBookingModal}
        onHide={() => setShowBookingModal(false)}
        centered
        className="admin-modal-dark"
      >
        <Modal.Header closeButton closeVariant="white">
          <Modal.Title>
            <i className="bi bi-calendar-plus text-warning me-2"></i>
            New Salon Reservation
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleQuickBookingSubmit} className="quick-booking-form">
            <Form.Group className="mb-3">
              <Form.Label>Client Full Name</Form.Label>
              <Form.Control
                type="text"
                placeholder="e.g. Geneviève Vance"
                required
                value={bookingFormData.customer_name}
                onChange={(e) => setBookingFormData({ ...bookingFormData, customer_name: e.target.value })}
              />
            </Form.Group>

            <div className="row">
              <div className="col-md-6 mb-3">
                <Form.Label>Contact Phone</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="+94 77 000 0000"
                  required
                  value={bookingFormData.customer_phone}
                  onChange={(e) => setBookingFormData({ ...bookingFormData, customer_phone: e.target.value })}
                />
              </div>
              <div className="col-md-6 mb-3">
                <Form.Label>Client Email</Form.Label>
                <Form.Control
                  type="email"
                  placeholder="client@luxury.com"
                  value={bookingFormData.customer_email}
                  onChange={(e) => setBookingFormData({ ...bookingFormData, customer_email: e.target.value })}
                />
              </div>
            </div>

            <Form.Group className="mb-3">
              <Form.Label>Select Service Ritual</Form.Label>
              <Form.Select
                value={bookingFormData.service_id}
                onChange={(e) => setBookingFormData({ ...bookingFormData, service_id: e.target.value })}
                required
              >
                {servicesList.length > 0 ? (
                  servicesList.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.tag === 'BRIDAL PACKAGE' ? '✦ [PACKAGE] ' : ''}
                      {s.name} — Rs. {Number(s.price).toLocaleString()} ({s.duration_minutes}m)
                      {s.category_name ? ` • [${s.category_name}]` : ''}
                    </option>
                  ))
                ) : (
                  <option value="">No active services available</option>
                )}
              </Form.Select>
            </Form.Group>

            <div className="row">
              <div className="col-md-6 mb-3">
                <Form.Label>Master Artisan</Form.Label>
                <Form.Select
                  value={bookingFormData.stylist_id}
                  onChange={(e) => {
                    const chosenId = e.target.value;
                    const st = staffList.find(s => String(s.id) === String(chosenId));
                    setBookingFormData({
                      ...bookingFormData,
                      stylist_id: chosenId,
                      stylist_name: st ? st.name : ''
                    });
                  }}
                  required
                >
                  {staffList.length > 0 ? (
                    staffList.map(st => (
                      <option key={st.id} value={st.id}>
                        {st.name} ({st.specialization || 'Master Artisan'})
                      </option>
                    ))
                  ) : (
                    <option value="">No active artisans available</option>
                  )}
                </Form.Select>
              </div>

              <div className="col-md-6 mb-3">
                <Form.Label>Seat Number</Form.Label>
                <Form.Select
                  value={bookingFormData.suite_station}
                  onChange={(e) => setBookingFormData({ ...bookingFormData, suite_station: e.target.value })}
                >
                  <option value="Seat 1">Seat 1 (Styling Station)</option>
                  <option value="Seat 2">Seat 2 (Styling Station)</option>
                  <option value="Seat 3">Seat 3 (Color &amp; Wash)</option>
                  <option value="Seat 4">Seat 4 (Treatment &amp; Spa)</option>
                  <option value="Seat 5">Seat 5 (Bridal Station)</option>
                </Form.Select>
              </div>
            </div>

            <div className="row">
              <div className="col-md-6 mb-3">
                <Form.Label>Reservation Date</Form.Label>
                <LuxuryDatePicker
                  min={new Date().toISOString().split('T')[0]}
                  value={bookingFormData.appointment_date}
                  onChange={(val) => setBookingFormData({ ...bookingFormData, appointment_date: val })}
                  placeholder="Select Date"
                />
              </div>

              <div className="col-md-6 mb-3">
                <Form.Label>Scheduled Time</Form.Label>
                <Form.Select
                  value={bookingFormData.start_time}
                  onChange={(e) => setBookingFormData({ ...bookingFormData, start_time: e.target.value })}
                >
                  <option value="09:30">09:30 AM</option>
                  <option value="11:00">11:00 AM</option>
                  <option value="12:30">12:30 PM</option>
                  <option value="14:00">02:00 PM</option>
                  <option value="15:30">03:30 PM</option>
                  <option value="17:00">05:00 PM</option>
                </Form.Select>
              </div>
            </div>

            {/* Real-time Pricing & Promotion Breakdown */}
            <div className="p-3 mb-3 rounded" style={{ background: '#121216', border: '1px solid rgba(212, 175, 55, 0.25)' }}>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="text-muted small">Standard Service Fee:</span>
                <span className="text-light fw-semibold">Rs. {adminServicePrice.toLocaleString()}</span>
              </div>

              {adminEffectivePromo && adminDiscountAmount > 0 && (
                <div className="d-flex justify-content-between align-items-center mb-2 p-2 rounded" style={{ background: 'rgba(212, 175, 55, 0.08)', border: '1px dashed rgba(212, 175, 55, 0.35)' }}>
                  <div>
                    <div className="d-flex align-items-center gap-1">
                      <i className="bi bi-tag-fill text-warning me-1"></i>
                      <span className="text-warning small fw-bold">{adminEffectivePromo.name}</span>
                      {adminAppliedPromo ? (
                        <span className="badge bg-dark border border-warning text-warning font-monospace ms-1" style={{ fontSize: '0.68rem' }}>
                          VOUCHER: {adminAppliedPromo.promo_code}
                        </span>
                      ) : (
                        <span className="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-50 ms-1" style={{ fontSize: '0.68rem' }}>
                          CATEGORY: {adminEffectivePromo.category || selectedAdminService?.category_name || 'All Services'}
                        </span>
                      )}
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                      {adminEffectivePromo.discount_type === 'percentage'
                        ? `${adminEffectivePromo.discount_value}% off total service fee`
                        : `Rs. ${Number(adminEffectivePromo.discount_value).toLocaleString()} atelier discount`}
                      {adminAppliedPromo && (
                        <button
                          type="button"
                          className="btn btn-link text-danger p-0 ms-2 small text-decoration-none"
                          onClick={handleAdminRemovePromo}
                        >
                          (Remove Voucher)
                        </button>
                      )}
                    </div>
                  </div>
                  <span className="text-warning fw-bold">- Rs. {adminDiscountAmount.toLocaleString()}</span>
                </div>
              )}

              {/* Promo Code Input for Concierge */}
              <div className="mt-2 pt-2 border-top border-secondary border-opacity-25">
                <Form.Label className="text-muted small mb-1">Seasonal Promo / Voucher Code (Optional)</Form.Label>
                <div className="d-flex gap-2">
                  <Form.Control
                    type="text"
                    size="sm"
                    className="text-uppercase font-monospace"
                    placeholder="ENTER VOUCHER (e.g. VIP25)"
                    value={adminPromoCodeInput}
                    onChange={(e) => setAdminPromoCodeInput(e.target.value.toUpperCase())}
                    disabled={Boolean(adminAppliedPromo)}
                    style={{ background: '#1c1c24', color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}
                  />
                  {adminAppliedPromo ? (
                    <Button
                      variant="outline-danger"
                      size="sm"
                      onClick={handleAdminRemovePromo}
                    >
                      Remove
                    </Button>
                  ) : (
                    <Button
                      variant="outline-warning"
                      size="sm"
                      disabled={!adminPromoCodeInput.trim()}
                      onClick={() => handleAdminApplyPromo(adminPromoCodeInput)}
                    >
                      Apply
                    </Button>
                  )}
                </div>
                {adminPromoStatus && (
                  <div className={`small mt-1 ${adminPromoStatus.isError ? 'text-danger' : 'text-success'}`} style={{ fontSize: '0.75rem' }}>
                    {adminPromoStatus.text}
                  </div>
                )}
              </div>

              <div className="d-flex justify-content-between align-items-center mt-3 pt-2 border-top border-secondary border-opacity-25">
                <div>
                  <span className="text-light fw-bold">Balance Payable:</span>
                  <div className="text-muted" style={{ fontSize: '0.72rem' }}>Net total due upon arrival</div>
                </div>
                <span className="fs-5 fw-bold" style={{ color: '#d4af37' }}>
                  Rs. {adminFinalBalance.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="d-flex justify-content-end gap-2 mt-3">
              <Button variant="outline-secondary" onClick={() => setShowBookingModal(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                className="btn-admin-primary-gold"
                disabled={bookingSubmitting}
              >
                {bookingSubmitting ? 'Booking...' : 'CONFIRM RESERVATION'}
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      {/* ==========================================================================
          MODAL 3: Apothecary & Lounge Inventory Manager
          ========================================================================== */}
      <Modal
        show={showApothecaryModal}
        onHide={() => setShowApothecaryModal(false)}
        centered
        className="admin-modal-dark"
        size="lg"
      >
        <Modal.Header closeButton closeVariant="white">
          <Modal.Title>
            <i className="bi bi-box-seam text-warning me-2"></i>
            Apothecary &amp; Lounge Inventory Control
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-muted small mb-3">
            Real-time tracking of luxury backbar formulas, vintage lounge champagne reserves, and linen stocks.
          </p>

          <table className="apothecary-table">
            <thead>
              <tr>
                <th>ITEM NAME</th>
                <th>CATEGORY</th>
                <th>AVAILABLE STOCK</th>
                <th>STATE</th>
                <th>REORDER ACTION</th>
              </tr>
            </thead>
            <tbody>
              {apothecaryItems.map(item => (
                <tr key={item.id}>
                  <td className="font-weight-bold text-white">{item.name}</td>
                  <td className="text-muted">{item.category}</td>
                  <td className={item.status === 'critical' ? 'text-danger font-weight-bold' : 'text-light'}>
                    {item.stock}
                  </td>
                  <td>
                    {item.reordered ? (
                      <span className="badge bg-success bg-opacity-25 text-success border border-success border-opacity-50">
                        Restock Requested
                      </span>
                    ) : item.status === 'critical' ? (
                      <span className="badge bg-danger bg-opacity-25 text-danger border border-danger border-opacity-50">
                        Critical Low
                      </span>
                    ) : item.status === 'warning' ? (
                      <span className="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-50">
                        Re-order Queued
                      </span>
                    ) : (
                      <span className="badge bg-secondary bg-opacity-25 text-light border border-secondary border-opacity-50">
                        Optimal
                      </span>
                    )}
                  </td>
                  <td>
                    {item.reordered ? (
                      <span className="text-success small">
                        <i className="bi bi-check-all me-1"></i> Order Sent
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn-reorder-stock"
                        onClick={() => handleToggleReorder(item.id)}
                      >
                        Order Re-stock
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setShowApothecaryModal(false)}>
            Close Inventory
          </Button>
        </Modal.Footer>
      </Modal>

    </div>
  );
};

export default AdminDashboard;
