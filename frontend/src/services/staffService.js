import api from './api';

export const getAllStaff = async () => {
  const response = await api.get('/staff');
  return response.data;
};

// Public endpoint to get only active stylists
export const getActiveStylists = async () => {
  const response = await api.get('/staff/stylists/public'); 
  return response.data;
};

export const createStaff = async (data) => {
  const response = await api.post('/staff', data);
  return response.data;
};

export const updateStaff = async (id, data) => {
  const response = await api.put(`/staff/${id}`, data);
  return response.data;
};

export const deleteStaff = async (id) => {
  const response = await api.delete(`/staff/${id}`);
  return response.data;
};

export const getStaffWorkingHours = async (id) => {
  const response = await api.get(`/staff/${id}/working-hours`);
  return response.data;
};

export const updateStaffWorkingHours = async (id, schedule) => {
  const response = await api.put(`/staff/${id}/working-hours`, { schedule });
  return response.data;
};

export const resetStaffPassword = async (id, password) => {
  const response = await api.put(`/staff/${id}/reset-password`, { password });
  return response.data;
};
