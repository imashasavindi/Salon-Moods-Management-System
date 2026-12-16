import React, { useState, useEffect, useContext } from 'react';
import { Table, Button, Form, Alert } from 'react-bootstrap';
import { useParams, useNavigate, Link } from 'react-router-dom';
import * as staffService from '../../services/staffService';
import { AuthContext } from '../../context/AuthContext';
import AdminLayout from '../../components/admin/AdminLayout';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const StaffWorkingHours = () => {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [schedule, setSchedule] = useState([]);
  const [staffInfo, setStaffInfo] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (user?.role !== 'admin' && user?.role !== 'receptionist') {
      navigate('/login');
      return;
    }
    fetchWorkingHours();
  }, [id, user]);

  const fetchWorkingHours = async () => {
    try {
      const [hoursRes, allStaff] = await Promise.all([
        staffService.getStaffWorkingHours(id),
        staffService.getAllStaff().catch(() => [])
      ]);

      const existingHours = hoursRes || [];
      const currentStaff = (allStaff || []).find(s => s.id.toString() === id.toString());
      if (currentStaff) setStaffInfo(currentStaff);
      
      // Initialize schedule for all 7 days with clean HH:mm formatting
      const fullSchedule = DAYS_OF_WEEK.map(day => {
        const existingDay = existingHours.find(h => h.day_of_week === day);
        return existingDay ? {
          day_of_week: day,
          start_time: existingDay.start_time ? existingDay.start_time.substring(0, 5) : '',
          end_time: existingDay.end_time ? existingDay.end_time.substring(0, 5) : '',
          is_day_off: existingDay.is_day_off === 1 || existingDay.is_day_off === true
        } : {
          day_of_week: day,
          start_time: '09:00',
          end_time: '18:00',
          is_day_off: day === 'Sunday'
        };
      });
      
      setSchedule(fullSchedule);
      setError('');
    } catch (err) {
      console.error('Error loading working hours:', err);
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError('Your admin session has expired. Redirecting to sign in...');
      } else {
        setError(err.response?.data?.message || 'Failed to fetch working hours');
      }
    }
  };

  const handleTimeChange = (index, field, value) => {
    const updatedSchedule = [...schedule];
    updatedSchedule[index][field] = value;
    setSchedule(updatedSchedule);
  };

  const handleDayOffToggle = (index) => {
    const updatedSchedule = [...schedule];
    const newDayOff = !updatedSchedule[index].is_day_off;
    updatedSchedule[index].is_day_off = newDayOff;
    if (newDayOff) {
      updatedSchedule[index].start_time = '';
      updatedSchedule[index].end_time = '';
    } else {
      updatedSchedule[index].start_time = '09:00';
      updatedSchedule[index].end_time = '18:00';
    }
    setSchedule(updatedSchedule);
  };

  const applyPresetStandard = () => {
    const preset = DAYS_OF_WEEK.map(day => ({
      day_of_week: day,
      start_time: day === 'Sunday' ? '' : '09:00',
      end_time: day === 'Sunday' ? '' : '18:00',
      is_day_off: day === 'Sunday'
    }));
    setSchedule(preset);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const payload = schedule.map(day => {
        const isOff = !!day.is_day_off;
        let sTime = isOff ? null : (day.start_time || null);
        let eTime = isOff ? null : (day.end_time || null);
        if (sTime && sTime.length === 5) sTime = `${sTime}:00`;
        if (eTime && eTime.length === 5) eTime = `${eTime}:00`;
        return {
          day_of_week: day.day_of_week,
          is_day_off: isOff,
          start_time: sTime,
          end_time: eTime
        };
      });

      await staffService.updateStaffWorkingHours(id, payload);
      setSuccess('Working schedule saved successfully! Stylist availability is now live.');
      setTimeout(() => navigate('/admin/staff'), 1800);
    } catch (err) {
      console.error('Error saving schedule:', err);
      setError('Failed to update working hours');
    }
  };

  return (
    <AdminLayout
      activeMenu="/admin/staff"
      pageTitle={staffInfo ? `${staffInfo.name} • Weekly Schedule` : `Artisan Schedule • Specialist #${id}`}
      pageEyebrow="SALON MOODS ATELIER • ROSTER ALLOCATION"
      pageSubtitle="Configure working shifts and day-off allocations. Customers will strictly book within these active hours."
      actionButtons={
        <div className="d-flex gap-2">
          <Button
            type="button"
            variant="outline-warning"
            size="sm"
            onClick={applyPresetStandard}
            style={{ fontSize: '0.8rem', padding: '6px 14px' }}
          >
            <i className="bi bi-magic me-1"></i> Quick Preset (Mon–Sat 9am–6pm)
          </Button>
          <Link
            to="/admin/staff"
            className="btn btn-outline-light d-flex align-items-center gap-1"
            style={{ fontSize: '0.8rem', padding: '6px 14px' }}
          >
            <i className="bi bi-arrow-left me-1"></i> Staff Directory
          </Link>
        </div>
      }
    >
      {error && <Alert variant="danger" dismissible onClose={() => setError('')} className="mb-4">{error}</Alert>}
      {success && <Alert variant="success" className="mb-4">{success}</Alert>}

      <div className="admin-card-container p-4">
        <Form onSubmit={handleSubmit} className="quick-booking-form">
          <Table hover responsive className="align-middle mb-4">
            <thead>
              <tr>
                <th style={{ width: '180px' }}>DAY OF WEEK</th>
                <th style={{ width: '140px' }}>STATUS</th>
                <th>START TIME</th>
                <th>END TIME</th>
              </tr>
            </thead>
            <tbody>
              {schedule.map((day, index) => (
                <tr key={day.day_of_week}>
                  <td className="fw-bold text-white align-middle">{day.day_of_week}</td>
                  <td className="align-middle">
                    <Form.Check 
                      type="switch"
                      id={`switch-${day.day_of_week}`}
                      label={day.is_day_off ? <span className="text-secondary small">Off Day</span> : <span className="text-success small fw-semibold">Working</span>}
                      checked={!day.is_day_off}
                      onChange={() => handleDayOffToggle(index)}
                    />
                  </td>
                  <td>
                    <Form.Control 
                      type="time" 
                      value={day.start_time}
                      onChange={(e) => handleTimeChange(index, 'start_time', e.target.value)}
                      disabled={day.is_day_off}
                      required={!day.is_day_off}
                      style={{ 
                        background: day.is_day_off ? '#121214' : '#201e1c', 
                        borderColor: 'rgba(255,255,255,0.12)', 
                        color: day.is_day_off ? '#666' : '#fff',
                        maxWidth: '220px'
                      }}
                    />
                  </td>
                  <td>
                    <Form.Control 
                      type="time" 
                      value={day.end_time}
                      onChange={(e) => handleTimeChange(index, 'end_time', e.target.value)}
                      disabled={day.is_day_off}
                      required={!day.is_day_off}
                      style={{ 
                        background: day.is_day_off ? '#121214' : '#201e1c', 
                        borderColor: 'rgba(255,255,255,0.12)', 
                        color: day.is_day_off ? '#666' : '#fff',
                        maxWidth: '220px'
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="d-flex justify-content-end gap-3 mt-4 pt-3 border-top border-secondary border-opacity-25">
            <Button variant="outline-secondary" onClick={() => navigate('/admin/staff')}>
              Cancel
            </Button>
            <Button className="btn-admin-primary-gold border-0" type="submit">
              <i className="bi bi-check-lg me-1"></i> Save Working Schedule
            </Button>
          </div>
        </Form>
      </div>
    </AdminLayout>
  );
};

export default StaffWorkingHours;
