import React, { useState, useEffect, useContext, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import AdminLayout from '../../components/admin/AdminLayout';
import * as dashboardService from '../../services/dashboardService';

const getInitials = (name) => {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const TODAY = new Date().toISOString().split('T')[0];
const THIRTY_DAYS = new Date(new Date().setDate(new Date().getDate() + 30)).toISOString().split('T')[0];

const StaffWorkload = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [workloadData, setWorkloadData] = useState([]);
  const [summary, setSummary] = useState({});
  const [dateRange, setDateRange] = useState({ from: TODAY, to: THIRTY_DAYS });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedStaff, setExpandedStaff] = useState(null);

  useEffect(() => {
    if (user?.role !== 'admin' && user?.role !== 'receptionist') {
      navigate('/login');
      return;
    }
    fetchWorkload();
  }, [user]);

  const fetchWorkload = async (from, to) => {
    try {
      setLoading(true);
      setError('');
      const data = await dashboardService.getStaffWorkloadStats(
        from || dateRange.from,
        to || dateRange.to
      );
      setWorkloadData(data.staff_workload || []);
      setSummary(data.summary || {});
    } catch (err) {
      console.error('Error fetching staff workload:', err);
      setError(err.response?.data?.message || 'Failed to load staff workload data.');
    } finally {
      setLoading(false);
    }
  };

  const handleDateChange = (field, value) => {
    const newRange = { ...dateRange, [field]: value };
    setDateRange(newRange);
  };

  const handleApplyFilter = () => {
    fetchWorkload(dateRange.from, dateRange.to);
  };

  // Max appointments for relative bar sizing
  const maxAppointments = useMemo(() => {
    return Math.max(...workloadData.map(s => Number(s.total_appointments || 0)), 1);
  }, [workloadData]);

  const getLoadLevel = (count, max) => {
    const pct = (count / max) * 100;
    if (pct >= 80) return { label: 'HIGH', color: '#e74c3c', bg: 'rgba(231,76,60,0.1)', border: 'rgba(231,76,60,0.3)' };
    if (pct >= 50) return { label: 'MEDIUM', color: '#f39c12', bg: 'rgba(243,156,18,0.1)', border: 'rgba(243,156,18,0.3)' };
    if (pct >= 20) return { label: 'NORMAL', color: '#27ae60', bg: 'rgba(39,174,96,0.1)', border: 'rgba(39,174,96,0.3)' };
    return { label: 'LOW', color: '#6c757d', bg: 'rgba(108,117,125,0.1)', border: 'rgba(108,117,125,0.3)' };
  };

  const formatHours = (minutes) => {
    if (!minutes) return '0h';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  };

  return (
    <AdminLayout
      activeMenu="/admin/staff/workload"
      pageTitle="Staff Workload Distribution"
      pageEyebrow="SALON MOODS ATELIER • TALENT ANALYTICS"
      pageSubtitle="Analyze appointment distribution per artisan to distribute bookings appropriately and maintain team balance."
      actionButtons={
        <div className="d-flex gap-2 align-items-center flex-wrap">
          <div className="d-flex align-items-center gap-2">
            <label style={{ fontSize: '0.78rem', color: '#888', whiteSpace: 'nowrap' }}>From:</label>
            <input
              type="date"
              value={dateRange.from}
              onChange={e => handleDateChange('from', e.target.value)}
              style={{
                background: '#16161c', border: '1px solid rgba(255,255,255,0.12)',
                color: '#fff', borderRadius: '6px', padding: '5px 10px', fontSize: '0.8rem'
              }}
            />
            <label style={{ fontSize: '0.78rem', color: '#888' }}>To:</label>
            <input
              type="date"
              value={dateRange.to}
              onChange={e => handleDateChange('to', e.target.value)}
              style={{
                background: '#16161c', border: '1px solid rgba(255,255,255,0.12)',
                color: '#fff', borderRadius: '6px', padding: '5px 10px', fontSize: '0.8rem'
              }}
            />
            <button
              type="button"
              className="btn-admin-primary-gold border-0"
              onClick={handleApplyFilter}
              style={{ fontSize: '0.8rem', padding: '7px 14px' }}
            >
              <i className="bi bi-funnel me-1"></i>Apply
            </button>
          </div>
          <Link to="/admin/staff/schedules" className="btn btn-outline-secondary btn-sm" style={{ fontSize: '0.8rem' }}>
            <i className="bi bi-calendar-week me-1"></i>Schedules View
          </Link>
          <Link to="/admin/staff" className="btn btn-outline-secondary btn-sm" style={{ fontSize: '0.8rem' }}>
            <i className="bi bi-people me-1"></i>Staff Directory
          </Link>
        </div>
      }
    >
      {error && (
        <div className="alert bg-dark text-danger border border-danger border-opacity-50 py-2 px-3 mb-4 rounded-3 d-flex align-items-center gap-2">
          <i className="bi bi-exclamation-triangle-fill"></i><span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="d-flex justify-content-center align-items-center py-5">
          <div className="text-center">
            <div className="spinner-border" style={{ color: '#d4af37', width: '2.5rem', height: '2.5rem' }} role="status"></div>
            <p className="mt-3 text-muted small">Analyzing staff workload data...</p>
          </div>
        </div>
      ) : (
        <>
          {/* Summary KPI Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', marginBottom: '20px' }}>
            <div className="admin-kpi-card">
              <div className="kpi-card-header">
                <span className="kpi-card-label">TOTAL STYLISTS</span>
                <i className="bi bi-people kpi-card-icon"></i>
              </div>
              <div className="kpi-card-value">{summary.total_stylists || 0}</div>
              <div className="kpi-card-footer">
                <span className="kpi-subtext">Active artisans tracked</span>
              </div>
            </div>
            <div className="admin-kpi-card">
              <div className="kpi-card-header">
                <span className="kpi-card-label">TOTAL APPOINTMENTS</span>
                <i className="bi bi-calendar2-check kpi-card-icon"></i>
              </div>
              <div className="kpi-card-value">{Number(summary.total_appointments || 0).toLocaleString()}</div>
              <div className="kpi-card-footer">
                <span className="kpi-subtext">In selected date range</span>
              </div>
            </div>
            <div className="admin-kpi-card">
              <div className="kpi-card-header">
                <span className="kpi-card-label">PROJECTED REVENUE</span>
                <i className="bi bi-cash-stack kpi-card-icon"></i>
              </div>
              <div className="kpi-card-value gold-text" style={{ fontSize: '1.4rem' }}>
                Rs. {Number(summary.total_revenue || 0).toLocaleString()}
              </div>
              <div className="kpi-card-footer">
                <span className="kpi-subtext">Non-cancelled bookings</span>
              </div>
            </div>
          </div>

          {/* Date Range Badge */}
          <div style={{
            marginBottom: '16px', display: 'inline-flex', alignItems: 'center', gap: '8px',
            padding: '6px 14px', background: 'rgba(212,175,55,0.06)',
            border: '1px solid rgba(212,175,55,0.2)', borderRadius: '20px'
          }}>
            <i className="bi bi-calendar-range" style={{ color: '#d4af37', fontSize: '0.8rem' }}></i>
            <span style={{ fontSize: '0.78rem', color: '#aaa' }}>
              Showing workload from <strong style={{ color: '#d4af37' }}>{dateRange.from}</strong> to <strong style={{ color: '#d4af37' }}>{dateRange.to}</strong>
            </span>
          </div>

          {/* Workload Cards */}
          {workloadData.length === 0 ? (
            <div className="admin-card-container p-5 text-center">
              <i className="bi bi-person-x" style={{ fontSize: '2.5rem', color: '#555', display: 'block', marginBottom: '12px' }}></i>
              <p className="text-muted">No stylist workload data found for the selected date range.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {workloadData.map((staff, idx) => {
                const totalCount = Number(staff.total_appointments || 0);
                const barWidth = maxAppointments > 0 ? (totalCount / maxAppointments) * 100 : 0;
                const load = getLoadLevel(totalCount, maxAppointments);
                const isExpanded = expandedStaff === staff.stylist_id;
                const todayCount = (staff.today_appointments || []).length;

                return (
                  <div key={staff.stylist_id} className="admin-card-container" style={{ padding: 0, overflow: 'hidden' }}>
                    {/* Main Row */}
                    <div
                      style={{
                        padding: '16px 20px', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap',
                        transition: 'background 0.2s'
                      }}
                      onClick={() => setExpandedStaff(isExpanded ? null : staff.stylist_id)}
                    >
                      {/* Rank Badge */}
                      <div style={{
                        width: '28px', height: '28px', borderRadius: '8px', flexShrink: 0,
                        background: idx === 0 ? 'rgba(212,175,55,0.15)' : idx === 1 ? 'rgba(192,192,192,0.1)' : 'rgba(205,127,50,0.08)',
                        border: `1px solid ${idx === 0 ? 'rgba(212,175,55,0.4)' : idx === 1 ? 'rgba(192,192,192,0.3)' : 'rgba(205,127,50,0.2)'}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: idx === 0 ? '#d4af37' : idx === 1 ? '#c0c0c0' : '#cd7f32',
                        fontSize: '0.8rem', fontWeight: 700
                      }}>
                        #{idx + 1}
                      </div>

                      {/* Avatar */}
                      <div style={{
                        width: '42px', height: '42px', borderRadius: '11px', flexShrink: 0,
                        background: 'linear-gradient(135deg, #22222a, #16161c)',
                        border: `1px solid ${staff.staff_status === 'active' ? 'rgba(229,182,66,0.35)' : 'rgba(255,255,255,0.1)'}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: '#f0cc68', fontSize: '0.85rem', fontWeight: 700
                      }}>
                        {getInitials(staff.stylist_name)}
                      </div>

                      {/* Name & Info */}
                      <div style={{ minWidth: '160px', flex: '0 0 auto' }}>
                        <div style={{ color: '#fff', fontWeight: 600, fontSize: '0.95rem' }}>{staff.stylist_name}</div>
                        <div style={{ color: '#777', fontSize: '0.72rem' }}>
                          {staff.specialization || 'Master Artisan'}
                          {staff.category_name ? ` • ${staff.category_name}` : ''}
                        </div>
                      </div>

                      {/* Load Bar */}
                      <div style={{ flex: 1, minWidth: '200px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                          <span style={{ fontSize: '0.72rem', color: '#777' }}>Appointment Load</span>
                          <span style={{ fontSize: '0.72rem', color: load.color, fontWeight: 700 }}>{load.label}</span>
                        </div>
                        <div style={{ height: '6px', background: 'rgba(255,255,255,0.06)', borderRadius: '3px', overflow: 'hidden' }}>
                          <div style={{
                            height: '100%', width: `${barWidth}%`, borderRadius: '3px',
                            background: `linear-gradient(90deg, ${load.color}99, ${load.color})`,
                            transition: 'width 0.6s ease'
                          }}></div>
                        </div>
                      </div>

                      {/* Stats */}
                      <div style={{ display: 'flex', gap: '20px', flexShrink: 0 }}>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: '1.3rem', fontWeight: 700, color: '#d4af37', lineHeight: 1 }}>
                            {totalCount}
                          </div>
                          <div style={{ fontSize: '0.65rem', color: '#666', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Bookings</div>
                        </div>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#ccc', lineHeight: 1 }}>
                            Rs. {Number(staff.total_revenue || 0).toLocaleString()}
                          </div>
                          <div style={{ fontSize: '0.65rem', color: '#666', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Revenue</div>
                        </div>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: '1.1rem', fontWeight: 700, color: todayCount > 0 ? '#27ae60' : '#555', lineHeight: 1 }}>
                            {todayCount}
                          </div>
                          <div style={{ fontSize: '0.65rem', color: '#666', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Today</div>
                        </div>
                      </div>

                      {/* Expand Toggle */}
                      <i className={`bi bi-chevron-${isExpanded ? 'up' : 'down'}`} style={{ color: '#555', fontSize: '0.85rem', flexShrink: 0 }}></i>
                    </div>

                    {/* Status Breakdown Bar */}
                    {totalCount > 0 && (
                      <div style={{
                        padding: '0 20px 10px',
                        display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center'
                      }}>
                        {[
                          { key: 'confirmed_count', label: 'Confirmed', color: '#3498db' },
                          { key: 'pending_count', label: 'Pending', color: '#f39c12' },
                          { key: 'completed_count', label: 'Completed', color: '#27ae60' },
                          { key: 'inservice_count', label: 'In-Service', color: '#9b59b6' },
                          { key: 'cancelled_count', label: 'Cancelled', color: '#e74c3c' }
                        ].filter(s => Number(staff[s.key]) > 0).map(s => (
                          <span key={s.key} style={{
                            fontSize: '0.7rem', padding: '2px 8px', borderRadius: '12px',
                            background: `${s.color}15`, border: `1px solid ${s.color}40`, color: s.color
                          }}>
                            {staff[s.key]} {s.label}
                          </span>
                        ))}
                        {staff.total_minutes_booked > 0 && (
                          <span style={{ fontSize: '0.7rem', color: '#666', marginLeft: '4px' }}>
                            <i className="bi bi-clock me-1"></i>{formatHours(Number(staff.total_minutes_booked))} total service time
                          </span>
                        )}
                      </div>
                    )}

                    {/* Expanded: Today's Schedule */}
                    {isExpanded && (
                      <div style={{
                        borderTop: '1px solid rgba(255,255,255,0.06)',
                        background: 'rgba(0,0,0,0.15)',
                        padding: '14px 20px'
                      }}>
                        <div style={{ fontSize: '0.72rem', color: '#d4af37', fontWeight: 700, letterSpacing: '0.1em', marginBottom: '10px' }}>
                          <i className="bi bi-calendar-day me-2"></i>TODAY'S SCHEDULE
                        </div>
                        {(staff.today_appointments || []).length === 0 ? (
                          <p style={{ fontSize: '0.78rem', color: '#555', fontStyle: 'italic', margin: 0 }}>
                            No appointments scheduled today for this artisan.
                          </p>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {(staff.today_appointments || []).map((appt, i) => (
                              <div key={i} style={{
                                display: 'flex', alignItems: 'center', gap: '14px',
                                padding: '8px 12px', borderRadius: '8px',
                                background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)'
                              }}>
                                <span style={{
                                  fontSize: '0.8rem', color: '#d4af37', fontWeight: 600,
                                  minWidth: '90px', fontVariantNumeric: 'tabular-nums'
                                }}>
                                  {appt.start_time?.substring(0, 5)} – {appt.end_time?.substring(0, 5)}
                                </span>
                                <span style={{ fontSize: '0.8rem', color: '#ccc', flex: 1 }}>{appt.service_name}</span>
                                <span style={{ fontSize: '0.75rem', color: '#888' }}>{appt.customer_name}</span>
                                <span style={{
                                  fontSize: '0.68rem', padding: '2px 8px', borderRadius: '10px', textTransform: 'uppercase',
                                  background: appt.status === 'confirmed' ? 'rgba(52,152,219,0.1)' :
                                    appt.status === 'in-service' ? 'rgba(155,89,182,0.1)' :
                                    appt.status === 'completed' ? 'rgba(39,174,96,0.1)' : 'rgba(255,255,255,0.05)',
                                  border: `1px solid ${appt.status === 'confirmed' ? 'rgba(52,152,219,0.3)' :
                                    appt.status === 'in-service' ? 'rgba(155,89,182,0.3)' :
                                    appt.status === 'completed' ? 'rgba(39,174,96,0.3)' : 'rgba(255,255,255,0.1)'}`,
                                  color: appt.status === 'confirmed' ? '#3498db' :
                                    appt.status === 'in-service' ? '#9b59b6' :
                                    appt.status === 'completed' ? '#27ae60' : '#888'
                                }}>
                                  {appt.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.04)', display: 'flex', gap: '10px' }}>
                          <Link
                            to={`/admin/staff/${staff.stylist_id}/hours`}
                            style={{ fontSize: '0.73rem', color: '#d4af37', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}
                          >
                            <i className="bi bi-clock-history"></i> Edit Working Hours
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Workload Distribution Key */}
          <div style={{
            marginTop: '18px', display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap',
            padding: '10px 14px', background: 'rgba(255,255,255,0.02)',
            border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px'
          }}>
            <span style={{ fontSize: '0.7rem', color: '#444', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Workload Levels:</span>
            {[
              { label: 'LOW', color: '#6c757d' },
              { label: 'NORMAL', color: '#27ae60' },
              { label: 'MEDIUM', color: '#f39c12' },
              { label: 'HIGH', color: '#e74c3c' }
            ].map(l => (
              <span key={l.label} style={{ fontSize: '0.73rem', color: l.color, display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: l.color, display: 'inline-block' }}></span>
                {l.label}
              </span>
            ))}
            <span style={{ fontSize: '0.73rem', color: '#666' }}>· Click any row to expand today's schedule</span>
          </div>
        </>
      )}
    </AdminLayout>
  );
};

export default StaffWorkload;
