import React, { useState, useEffect, useContext } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import AdminLayout from '../../components/admin/AdminLayout';
import * as dashboardService from '../../services/dashboardService';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_SHORT = { Monday: 'MON', Tuesday: 'TUE', Wednesday: 'WED', Thursday: 'THU', Friday: 'FRI', Saturday: 'SAT', Sunday: 'SUN' };

const getInitials = (name) => {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const StaffScheduleOverview = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [staffData, setStaffData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('grid');

  useEffect(() => {
    if (user?.role !== 'admin' && user?.role !== 'receptionist') {
      navigate('/login');
      return;
    }
    fetchSchedules();
  }, [user]);

  const fetchSchedules = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await dashboardService.getStaffScheduleOverview();
      setStaffData(data.staff || []);
    } catch (err) {
      console.error('Error fetching staff schedules:', err);
      setError(err.response?.data?.message || 'Failed to load staff schedules.');
    } finally {
      setLoading(false);
    }
  };

  const getDaySchedule = (staff, dayName) => {
    return staff.schedule?.find(s => s.day_of_week === dayName) || null;
  };

  return (
    <AdminLayout
      activeMenu="/admin/staff/schedules"
      pageTitle="Staff Schedule Overview"
      pageEyebrow="SALON MOODS ATELIER • ROSTER INTELLIGENCE"
      pageSubtitle="View all stylists' weekly availability at a glance to plan and coordinate appointments effectively."
      actionButtons={
        <div className="d-flex gap-2 align-items-center flex-wrap">
          <div className="d-flex gap-1" style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '8px', padding: '3px' }}>
            <button type="button" onClick={() => setViewMode('grid')} style={{
              background: viewMode === 'grid' ? 'rgba(212,175,55,0.18)' : 'transparent',
              border: viewMode === 'grid' ? '1px solid rgba(212,175,55,0.4)' : '1px solid transparent',
              color: viewMode === 'grid' ? '#d4af37' : '#888',
              borderRadius: '6px', padding: '5px 12px', fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s'
            }}>
              <i className="bi bi-grid me-1"></i>Grid
            </button>
            <button type="button" onClick={() => setViewMode('table')} style={{
              background: viewMode === 'table' ? 'rgba(212,175,55,0.18)' : 'transparent',
              border: viewMode === 'table' ? '1px solid rgba(212,175,55,0.4)' : '1px solid transparent',
              color: viewMode === 'table' ? '#d4af37' : '#888',
              borderRadius: '6px', padding: '5px 12px', fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s'
            }}>
              <i className="bi bi-table me-1"></i>Table
            </button>
          </div>
          <Link to="/admin/staff/workload" className="btn btn-outline-secondary btn-sm" style={{ fontSize: '0.8rem' }}>
            <i className="bi bi-bar-chart-steps me-1"></i>Workload View
          </Link>
          <Link to="/admin/staff" className="btn btn-outline-secondary btn-sm" style={{ fontSize: '0.8rem' }}>
            <i className="bi bi-people me-1"></i>Staff Directory
          </Link>
          <button type="button" className="btn-admin-primary-gold border-0" onClick={fetchSchedules} style={{ fontSize: '0.8rem', padding: '7px 16px' }}>
            <i className="bi bi-arrow-clockwise me-1"></i>Refresh
          </button>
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
            <p className="mt-3 text-muted small">Loading staff schedules...</p>
          </div>
        </div>
      ) : staffData.length === 0 ? (
        <div className="admin-card-container p-5 text-center">
          <i className="bi bi-calendar-x" style={{ fontSize: '2.5rem', color: '#555', display: 'block', marginBottom: '12px' }}></i>
          <p className="text-muted">No stylist schedules found. Add stylists and configure their working hours first.</p>
          <Link to="/admin/staff" style={{ padding: '8px 18px', borderRadius: '8px', fontSize: '0.85rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(212,175,55,0.12)', color: '#d4af37', border: '1px solid rgba(212,175,55,0.3)', marginTop: '12px' }}>
            <i className="bi bi-people-fill"></i> Manage Staff
          </Link>
        </div>
      ) : viewMode === 'grid' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {staffData.map(staff => (
            <div key={staff.id} className="admin-card-container" style={{ padding: 0, overflow: 'hidden' }}>
              {/* Staff Header */}
              <div style={{
                padding: '14px 18px',
                background: 'linear-gradient(135deg, rgba(212,175,55,0.06), rgba(255,255,255,0.02))',
                borderBottom: '1px solid rgba(255,255,255,0.07)',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    width: '38px', height: '38px', borderRadius: '10px',
                    background: 'linear-gradient(135deg, #22222a, #16161c)',
                    border: `1px solid ${staff.status === 'active' ? 'rgba(229,182,66,0.4)' : 'rgba(255,255,255,0.1)'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#f0cc68', fontSize: '0.8rem', fontWeight: 700
                  }}>
                    {getInitials(staff.name)}
                  </div>
                  <div>
                    <div style={{ color: '#fff', fontWeight: 600, fontSize: '0.92rem' }}>{staff.name}</div>
                    <div style={{ color: '#888', fontSize: '0.72rem' }}>
                      {staff.specialization || 'Master Artisan'}{staff.category_name ? ` • ${staff.category_name}` : ''}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{
                    fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.06em', padding: '3px 9px',
                    borderRadius: '20px', textTransform: 'uppercase',
                    background: staff.status === 'active' ? 'rgba(39,174,96,0.1)' : 'rgba(255,255,255,0.05)',
                    border: `1px solid ${staff.status === 'active' ? 'rgba(39,174,96,0.4)' : 'rgba(255,255,255,0.12)'}`,
                    color: staff.status === 'active' ? '#27ae60' : '#777'
                  }}>
                    {staff.status === 'active' ? '● Active' : '○ Inactive'}
                  </span>
                  <Link to={`/admin/staff/${staff.id}/hours`} style={{
                    fontSize: '0.73rem', padding: '4px 11px', borderRadius: '6px',
                    background: 'rgba(212,175,55,0.08)', border: '1px solid rgba(212,175,55,0.3)',
                    color: '#d4af37', textDecoration: 'none'
                  }}>
                    <i className="bi bi-pencil-square me-1"></i>Edit Hours
                  </Link>
                </div>
              </div>

              {/* Day Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0 }}>
                {DAYS.map((day, idx) => {
                  const sched = getDaySchedule(staff, day);
                  const isOff = !sched || sched.is_day_off;
                  const isWeekend = day === 'Saturday' || day === 'Sunday';
                  return (
                    <div key={day} style={{
                      padding: '12px 8px',
                      borderRight: idx < 6 ? '1px solid rgba(255,255,255,0.05)' : 'none',
                      background: isOff ? 'transparent' : isWeekend ? 'rgba(212,175,55,0.03)' : 'transparent',
                      textAlign: 'center'
                    }}>
                      <div style={{
                        fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.1em',
                        color: isOff ? '#3a3a45' : '#d4af37', marginBottom: '8px'
                      }}>
                        {DAY_SHORT[day]}
                      </div>
                      {isOff ? (
                        <div>
                          <div style={{ color: '#2a2a35', fontSize: '1rem' }}>—</div>
                          <div style={{ fontSize: '0.65rem', color: '#3a3a45', marginTop: '2px' }}>Off</div>
                        </div>
                      ) : (
                        <div>
                          <div style={{
                            width: '6px', height: '6px', borderRadius: '50%',
                            background: '#27ae60', margin: '0 auto 6px', opacity: 0.9
                          }}></div>
                          <div style={{ fontSize: '0.7rem', color: '#ddd', lineHeight: 1.5 }}>
                            {sched.start_time}
                          </div>
                          <div style={{ fontSize: '0.62rem', color: '#555' }}>↓</div>
                          <div style={{ fontSize: '0.7rem', color: '#ddd', lineHeight: 1.5 }}>
                            {sched.end_time}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Summary Footer */}
              {(() => {
                const workingDays = DAYS.filter(d => {
                  const s = getDaySchedule(staff, d);
                  return s && !s.is_day_off;
                });
                return (
                  <div style={{
                    padding: '7px 18px',
                    borderTop: '1px solid rgba(255,255,255,0.05)',
                    background: 'rgba(0,0,0,0.12)',
                    display: 'flex', gap: '18px'
                  }}>
                    <span style={{ fontSize: '0.71rem', color: '#666' }}>
                      <span style={{ color: '#27ae60', fontWeight: 600 }}>{workingDays.length}</span> working days
                    </span>
                    <span style={{ fontSize: '0.71rem', color: '#666' }}>
                      <span style={{ color: '#444' }}>{7 - workingDays.length}</span> off days
                    </span>
                    {workingDays.length > 0 && (
                      <span style={{ fontSize: '0.71rem', color: '#666' }}>
                        Schedule: <span style={{ color: '#999' }}>{workingDays.map(d => DAY_SHORT[d]).join(' · ')}</span>
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>
          ))}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="admin-card-container" style={{ padding: 0, overflowX: 'auto' }}>
          <table className="admin-table" style={{ minWidth: '900px' }}>
            <thead>
              <tr>
                <th style={{ minWidth: '180px' }}>ARTISAN</th>
                {DAYS.map(d => (
                  <th key={d} style={{ textAlign: 'center', minWidth: '90px', fontSize: '0.7rem', letterSpacing: '0.1em' }}>{DAY_SHORT[d]}</th>
                ))}
                <th>EDIT</th>
              </tr>
            </thead>
            <tbody>
              {staffData.map(staff => (
                <tr key={staff.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{
                        width: '30px', height: '30px', borderRadius: '8px',
                        background: '#202028', border: '1px solid rgba(229,182,66,0.3)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: '#f0cc68', fontSize: '0.72rem', fontWeight: 700, flexShrink: 0
                      }}>
                        {getInitials(staff.name)}
                      </div>
                      <div>
                        <div style={{ color: '#fff', fontSize: '0.86rem', fontWeight: 600 }}>{staff.name}</div>
                        <div style={{ color: '#666', fontSize: '0.7rem' }}>{staff.specialization || 'Artisan'}</div>
                      </div>
                    </div>
                  </td>
                  {DAYS.map(day => {
                    const sched = getDaySchedule(staff, day);
                    const isOff = !sched || sched.is_day_off;
                    return (
                      <td key={day} style={{ textAlign: 'center', padding: '10px 4px' }}>
                        {isOff ? (
                          <span style={{ color: '#333', fontSize: '0.8rem' }}>—</span>
                        ) : (
                          <div style={{ fontSize: '0.7rem' }}>
                            <div style={{ color: '#d4af37', fontWeight: 600 }}>{sched.start_time}</div>
                            <div style={{ color: '#aaa' }}>{sched.end_time}</div>
                          </div>
                        )}
                      </td>
                    );
                  })}
                  <td>
                    <Link to={`/admin/staff/${staff.id}/hours`} className="btn btn-outline-warning" style={{ fontSize: '0.72rem', padding: '4px 10px' }}>
                      <i className="bi bi-pencil-square me-1"></i>Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Legend */}
      <div style={{
        marginTop: '16px', display: 'flex', gap: '18px', alignItems: 'center',
        padding: '10px 14px', background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px'
      }}>
        <span style={{ fontSize: '0.7rem', color: '#444', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Legend:</span>
        <span style={{ fontSize: '0.74rem', color: '#888', display: 'flex', alignItems: 'center', gap: '5px' }}>
          <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#27ae60', display: 'inline-block' }}></span>Working hours shown
        </span>
        <span style={{ fontSize: '0.74rem', color: '#888', display: 'flex', alignItems: 'center', gap: '5px' }}>
          <span style={{ color: '#3a3a45' }}>—</span>Day off
        </span>
        <span style={{ fontSize: '0.74rem', color: '#888' }}>
          Click <span style={{ color: '#d4af37' }}>Edit Hours</span> to modify any stylist's schedule
        </span>
      </div>
    </AdminLayout>
  );
};

export default StaffScheduleOverview;
