import React, { useState, useEffect, useContext } from 'react';
import { Container, Card, Table, Alert, Badge, Button } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import * as dashboardService from '../../services/dashboardService';

const StylistSchedule = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.role !== 'stylist') {
      navigate('/');
      return;
    }
    fetchSchedule();
  }, [user]);

  const fetchSchedule = async () => {
    try {
      const res = await dashboardService.getStylistSchedule();
      setAppointments(res);
    } catch (err) {
      setError('Failed to load schedule.');
    }
  };

  const handleComplete = async (id) => {
    if (!window.confirm('Mark this appointment as completed?')) return;
    try {
      await dashboardService.completeAppointment(id);
      fetchSchedule();
    } catch (err) {
      alert('Failed to complete appointment');
    }
  };

  return (
    <Container className="my-5">
      <h2 className="mb-4">My Schedule</h2>
      {error && <Alert variant="danger">{error}</Alert>}

      <Card className="shadow-sm">
        <Card.Body>
          <Table responsive hover>
            <thead className="table-light">
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th>Customer</th>
                <th>Phone</th>
                <th>Service (Duration)</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {appointments.length === 0 ? (
                <tr><td colSpan="7" className="text-center">No upcoming appointments scheduled.</td></tr>
              ) : (
                appointments.map(app => (
                  <tr key={app.id}>
                    <td>{new Date(app.appointment_date).toLocaleDateString()}</td>
                    <td>{app.start_time.substring(0, 5)} - {app.end_time.substring(0, 5)}</td>
                    <td>{app.customer_name}</td>
                    <td>{app.customer_phone || 'N/A'}</td>
                    <td>{app.service_name} ({app.duration_minutes} mins)</td>
                    <td>
                      <Badge bg={app.status === 'confirmed' ? 'primary' : 'success'}>
                        {app.status}
                      </Badge>
                    </td>
                    <td>
                      {app.status === 'confirmed' && (
                        <Button variant="outline-success" size="sm" onClick={() => handleComplete(app.id)}>
                          Complete
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default StylistSchedule;
