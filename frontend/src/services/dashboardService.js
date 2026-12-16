import api from './api';

export const getAdminStats = async () => {
  const response = await api.get('/dashboard/admin');
  return response.data;
};

export const getStylistSchedule = async () => {
  const response = await api.get('/dashboard/stylist/schedule');
  return response.data;
};

export const completeAppointment = async (id) => {
  const response = await api.patch(`/dashboard/appointments/${id}/complete`);
  return response.data;
};

export const updateAppointmentStatus = async (id, status) => {
  const response = await api.patch(`/dashboard/appointments/${id}/status`, { status });
  return response.data;
};

export const getStaffScheduleOverview = async () => {
  const response = await api.get('/dashboard/staff-schedules');
  return response.data;
};

export const getStaffWorkloadStats = async (from, to) => {
  const params = {};
  if (from) params.from = from;
  if (to) params.to = to;
  const response = await api.get('/dashboard/staff-workload', { params });
  return response.data;
};


