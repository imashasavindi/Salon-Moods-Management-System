import api from './api';

export const getAvailableSlots = async (stylistId, date, serviceId) => {
  const response = await api.get('/appointments/availability', {
    params: { stylist_id: stylistId, date, service_id: serviceId }
  });
  return response.data.available_slots;
};

export const bookAppointment = async (bookingData) => {
  const response = await api.post('/appointments', bookingData);
  return response.data;
};

export const getMyAppointments = async () => {
  const response = await api.get('/appointments/my-appointments');
  return response.data;
};

export const cancelAppointment = async (id) => {
  const response = await api.patch(`/appointments/${id}/cancel`);
  return response.data;
};

export const rescheduleAppointment = async (id, data) => {
  const response = await api.patch(`/appointments/${id}/reschedule`, data);
  return response.data;
};

