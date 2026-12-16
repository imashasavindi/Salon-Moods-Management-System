import api from './api';

/**
 * Get Comprehensive Revenue Overview
 * @param {Object} params - { month, year }
 */
export const getRevenueOverview = async (params = {}) => {
  const response = await api.get('/reports/overview', { params });
  return response.data;
};

/**
 * Generate Detailed Fiscal Statement / Audit Report
 * @param {Object} params - { type: 'daily' | 'monthly', startDate, endDate, month, year }
 */
export const generateReport = async (params = {}) => {
  const response = await api.get('/reports/generate', { params });
  return response.data;
};
