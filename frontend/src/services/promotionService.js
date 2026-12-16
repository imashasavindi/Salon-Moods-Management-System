import api from './api';

export const getActivePromotions = async () => {
  const response = await api.get('/promotions/active');
  return response.data;
};

export const getAllPromotions = async () => {
  const response = await api.get('/promotions');
  return response.data;
};

export const createPromotion = async (data) => {
  const response = await api.post('/promotions', data);
  return response.data;
};

export const updatePromotion = async (id, data) => {
  const response = await api.put(`/promotions/${id}`, data);
  return response.data;
};

export const deletePromotion = async (id) => {
  const response = await api.delete(`/promotions/${id}`);
  return response.data;
};

export const validatePromoCode = async (code) => {
  const response = await api.get(`/promotions/validate/${encodeURIComponent(code)}`);
  return response.data;
};

export const isCategoryMatch = (promoCategory, serviceCategoryName) => {
  if (!promoCategory) return true;
  const pCat = promoCategory.trim().toLowerCase();
  if (pCat === 'all services' || pCat === 'all' || pCat === 'all categories' || pCat === 'all offers') {
    return true;
  }
  if (!serviceCategoryName) return false;
  const sCat = serviceCategoryName.trim().toLowerCase();

  if (pCat === sCat) return true;
  if (pCat.includes(sCat) || sCat.includes(pCat)) return true;

  // Semantic mappings for legacy categories
  if (pCat === 'hair rituals' && (sCat.includes('hair') || sCat.includes('cut') || sCat.includes('color') || sCat.includes('treatment'))) {
    return true;
  }
  if (pCat === 'bridal & couture' && (sCat.includes('bridal') || sCat.includes('dressing'))) {
    return true;
  }
  if (pCat === 'spa & wellness' && (sCat.includes('facial') || sCat.includes('skin') || sCat.includes('spa'))) {
    return true;
  }

  return false;
};

export const calculatePromoDiscount = (promo, price) => {
  const numPrice = Number(price || 0);
  if (!promo || !numPrice) return 0;
  const val = Number(promo.discount_value || 0);
  if (promo.discount_type === 'percentage') {
    return Math.round((numPrice * val) / 100);
  }
  return Math.min(numPrice, Math.round(val));
};

