import api from './api';

export const getActiveServices = async () => {
  const response = await api.get('/services'); // By default the query only returns active
  return response.data;
};

export const getServiceCategories = async () => {
  const response = await api.get('/services/categories');
  return response.data;
};

export const getActivePromotions = async () => {
  const response = await api.get('/promotions/active');
  return response.data;
};

export const getActivePackages = async () => {
  const response = await api.get('/bridal-packages/active');
  return response.data;
};

// Admin endpoints
export const getAllPromotions = async () => {
  const response = await api.get('/promotions');
  return response.data;
};

export const createPromotion = async (data) => {
  const response = await api.post('/promotions', data);
  return response.data;
};

export const getAllPackages = async () => {
  const response = await api.get('/bridal-packages');
  return response.data;
};

export const createPackage = async (data) => {
  const response = await api.post('/bridal-packages', data);
  return response.data;
};

export const updatePackage = async (id, data) => {
  const response = await api.put(`/bridal-packages/${id}`, data);
  return response.data;
};

export const deletePackage = async (id) => {
  const response = await api.delete(`/bridal-packages/${id}`);
  return response.data;
};

