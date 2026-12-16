import React, { useState, useEffect, useContext, useMemo } from 'react';
import { Row, Col, Spinner, Alert } from 'react-bootstrap';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import * as catalogService from '../services/catalogService';
import * as staffService from '../services/staffService';
import * as appointmentService from '../services/appointmentService';
import * as promotionService from '../services/promotionService';
import { isCategoryMatch, calculatePromoDiscount } from '../services/promotionService';
import { getServiceAesthetics, getStylistAesthetics, getCategoryAesthetics } from '../utils/serviceAesthetics';
import LuxuryDatePicker from '../components/common/LuxuryDatePicker';
import { getGoogleCalendarUrl } from '../services/reminderService';

const SEAT_NAMES = ['Seat 1', 'Seat 2', 'Seat 3', 'Seat 4'];

// Helper to format local date YYYY-MM-DD avoiding UTC timezone shifts
const formatLocalDate = (d) => {
  const dateObj = new Date(d);
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const BookAppointment = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedServiceId = searchParams.get('serviceId');
  const promoCode = searchParams.get('promo');
  const offerId = searchParams.get('offerId');
  const urlCategory = searchParams.get('category');

  // Promotion / Voucher state
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promotionsList, setPromotionsList] = useState([]);
  const [promoInput, setPromoInput] = useState(promoCode || '');
  const [promoStatus, setPromoStatus] = useState({ success: '', error: '', loading: false });

  // Multi-step booking state:
  // 1: CATEGORY, 2: SERVICE, 3: ARTISAN, 4: SCHEDULE, 5: CONFIRM, 6: SUCCESS
  const [step, setStep] = useState(1);
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stylists, setStylists] = useState([]);
  const [availableSlots, setAvailableSlots] = useState([]);

  // Selected Category object (e.g. { id, name, description })
  const [selectedCategory, setSelectedCategory] = useState(null);

  // Time slot filter: 'ALL' | 'MORNING' | 'AFTERNOON' | 'EVENING'
  const [timeFilter, setTimeFilter] = useState('ALL');

  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successBooking, setSuccessBooking] = useState(null);

  // Calendar week view state (initialized at noon 12:00:00 to prevent DST/UTC day shift)
  const [currentWeekStart, setCurrentWeekStart] = useState(() => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.getFullYear(), d.getMonth(), diff, 12, 0, 0);
    return monday;
  });

  const [bookingData, setBookingData] = useState({
    service_id: '',
    stylist_id: '',
    appointment_date: '',
    start_time: '',
    special_notes: ''
  });

  // Today ISO string YYYY-MM-DD
  const todayStr = useMemo(() => formatLocalDate(new Date()), []);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchInitialData();
  }, [user, preselectedServiceId]);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      setError('');
      const [servicesData, categoriesData, stylistsData, promotionsData] = await Promise.all([
        catalogService.getActiveServices(),
        catalogService.getServiceCategories().catch(() => []),
        staffService.getActiveStylists().catch(() => []),
        promotionService.getActivePromotions().catch(() => [])
      ]);

      const activeServices = servicesData || [];
      const activeCats = categoriesData || [];
      const activeStylists = stylistsData || [];
      const activePromos = promotionsData || [];

      // Combine categories from service_categories and any active services so no category is ever missing
      const catMap = new Map();
      activeCats.forEach(c => {
        if (c && c.name) {
          catMap.set(c.name.toLowerCase().trim(), {
            id: c.id,
            name: c.name.trim(),
            description: c.description || ''
          });
        }
      });

      activeServices.forEach(s => {
        if (s.category_name && !catMap.has(s.category_name.toLowerCase().trim())) {
          catMap.set(s.category_name.toLowerCase().trim(), {
            id: s.category_id || `cat_${s.category_name}`,
            name: s.category_name.trim(),
            description: 'Curated salon treatments'
          });
        }
      });

      let finalCategories = Array.from(catMap.values());
      if (finalCategories.length === 0) {
        finalCategories = [
          { id: 1, name: 'Haircuts', description: 'Standard and creative haircuts' },
          { id: 2, name: 'Hair Coloring', description: 'Full color, highlights, and touch-ups' },
          { id: 3, name: 'Hair Treatments', description: 'Keratin, relaxing, and scalp treatments' },
          { id: 4, name: 'Bridal', description: 'Bridal dressing and makeup' },
          { id: 5, name: 'Facial & Skin Care', description: 'Rejuvenating facials & skincare' }
        ];
      }

      setServices(activeServices);
      setCategories(finalCategories);
      setStylists(activeStylists);
      setPromotionsList(activePromos);

      // Resolve applied promotion if offerId or promoCode in query params
      let resolvedPromo = null;
      if (offerId) {
        resolvedPromo = activePromos.find(p => p.id?.toString() === offerId.toString());
      }
      if (!resolvedPromo && promoCode) {
        resolvedPromo = activePromos.find(p => p.promo_code && p.promo_code.toUpperCase() === promoCode.toUpperCase());
        if (!resolvedPromo) {
          try {
            const valRes = await promotionService.validatePromoCode(promoCode);
            if (valRes.valid && valRes.promotion) resolvedPromo = valRes.promotion;
          } catch (e) {
            console.log('Promo validation skipped:', e);
          }
        }
      }

      if (resolvedPromo) {
        setAppliedPromo(resolvedPromo);
        setPromoInput(resolvedPromo.promo_code || '');
        setPromoStatus({
          success: `Voucher "${resolvedPromo.name}" applied (${resolvedPromo.discount_type === 'percentage' ? `${resolvedPromo.discount_value}% OFF` : `Rs. ${Number(resolvedPromo.discount_value).toLocaleString()} OFF`})!`,
          error: '',
          loading: false
        });
      }

      // Default date to tomorrow or today
      const defaultDate = new Date();
      if (defaultDate.getHours() >= 18) {
        defaultDate.setDate(defaultDate.getDate() + 1);
      }
      const initialDateStr = formatLocalDate(defaultDate);

      // Default stylist (first active stylist)
      const defaultStylist = (activeStylists && activeStylists.length > 0) ? activeStylists[0].id.toString() : '';

      // If preselectedServiceId is in query params (e.g. from Services Catalog)
      if (preselectedServiceId) {
        const found = activeServices.find(s => s.id.toString() === preselectedServiceId.toString());
        if (found) {
          const cat = finalCategories.find(c =>
            (found.category_id && c.id?.toString() === found.category_id?.toString()) ||
            (found.category_name && c.name?.toLowerCase().trim() === found.category_name?.toLowerCase().trim())
          );
          if (cat) {
            setSelectedCategory(cat);
          } else if (found.category_name) {
            setSelectedCategory({ id: found.category_id || 'custom', name: found.category_name });
          }

          setBookingData(prev => ({
            ...prev,
            service_id: preselectedServiceId.toString(),
            stylist_id: defaultStylist,
            appointment_date: initialDateStr
          }));
          setStep(2);
          return;
        }
      }

      // If a category was specified in query or derived from promotion offer
      const targetCategoryStr = (urlCategory || resolvedPromo?.category || '').toLowerCase().trim();
      if (targetCategoryStr && targetCategoryStr !== 'all' && targetCategoryStr !== 'all offers' && targetCategoryStr !== 'all services') {
        const matchedCat = finalCategories.find(c => {
          const cName = c.name.toLowerCase().trim();
          return cName.includes(targetCategoryStr) || targetCategoryStr.includes(cName);
        });
        if (matchedCat) {
          setSelectedCategory(matchedCat);
          setBookingData(prev => ({
            ...prev,
            service_id: '',
            stylist_id: defaultStylist,
            appointment_date: initialDateStr
          }));
          setStep(2); // Jump directly to service selection within this category
          return;
        }
      }

      // Default initial state: User starts cleanly at Step 1 (CATEGORY)
      setBookingData(prev => ({
        ...prev,
        service_id: '',
        stylist_id: defaultStylist,
        appointment_date: initialDateStr
      }));
      setSelectedCategory(null);
      setStep(1);
    } catch (err) {
      console.error('Error loading booking data:', err);
      setError('Failed to load reservation atelier. Please refresh or try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyPromoCode = async (codeToApply) => {
    const code = (codeToApply || promoInput || '').trim();
    if (!code) {
      setPromoStatus({ success: '', error: 'Please enter a promotional voucher code', loading: false });
      return;
    }
    try {
      setPromoStatus({ success: '', error: '', loading: true });
      const res = await promotionService.validatePromoCode(code);
      if (res.valid && res.promotion) {
        const promo = res.promotion;
        // Verify category match if service is already selected
        if (selectedService?.id && promo.category && !isCategoryMatch(promo.category, selectedService.category_name)) {
          setPromoStatus({
            success: '',
            error: `Voucher "${promo.promo_code}" is only valid for "${promo.category}" treatments. Your selected treatment "${selectedService.name}" is in "${selectedService.category_name || 'a different category'}".`,
            loading: false
          });
          return;
        }

        setAppliedPromo(promo);
        setPromoStatus({
          success: `Promotion "${promo.name || promo.promo_code}" applied (${promo.discount_type === 'percentage' ? `${promo.discount_value}% OFF` : `Rs. ${Number(promo.discount_value).toLocaleString()} OFF`})!`,
          error: '',
          loading: false
        });
      } else {
        setPromoStatus({ success: '', error: 'Invalid or expired promotional voucher code', loading: false });
      }
    } catch (err) {
      setPromoStatus({
        success: '',
        error: err.response?.data?.message || 'Invalid or expired promotional voucher code',
        loading: false
      });
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoStatus({ success: '', error: '', loading: false });
  };

  // Fetch slots whenever stylist, date, or service changes
  useEffect(() => {
    if (bookingData.stylist_id && bookingData.appointment_date && bookingData.service_id) {
      fetchSlots();
    }
  }, [bookingData.stylist_id, bookingData.appointment_date, bookingData.service_id]);

  const fetchSlots = async () => {
    try {
      setSlotsLoading(true);
      const slots = await appointmentService.getAvailableSlots(
        bookingData.stylist_id,
        bookingData.appointment_date,
        bookingData.service_id
      );
      setAvailableSlots(slots || []);

      // If current start_time is not in new slots, reset or pick first
      if (slots && slots.length > 0) {
        if (!bookingData.start_time || !slots.includes(bookingData.start_time)) {
          setBookingData(prev => ({ ...prev, start_time: slots[0] }));
        }
      } else {
        setBookingData(prev => ({ ...prev, start_time: '' }));
      }
    } catch (err) {
      console.error('Error loading slots:', err);
      setAvailableSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  };

  // Filter services by currently chosen category
  const filteredServicesForCategory = useMemo(() => {
    if (!selectedCategory || selectedCategory.id === 'ALL') {
      return services;
    }
    return services.filter(s => {
      const matchId = selectedCategory.id && s.category_id && (s.category_id.toString() === selectedCategory.id.toString());
      const matchName = selectedCategory.name && s.category_name && (s.category_name.toLowerCase().trim() === selectedCategory.name.toLowerCase().trim());
      return matchId || matchName;
    });
  }, [services, selectedCategory]);

  // Currently selected service object
  const selectedService = useMemo(() => {
    return services.find(s => s.id.toString() === bookingData.service_id?.toString()) || {};
  }, [services, bookingData.service_id]);

  const serviceAesthetics = useMemo(() => getServiceAesthetics(selectedService), [selectedService]);

  // Detect if selected ritual is a Bridal Package
  const isBridalPackage = useMemo(() => {
    const catName = (selectedCategory?.name || selectedService?.category_name || '').toLowerCase();
    const sName = (selectedService?.name || '').toLowerCase();
    const sTag = (selectedService?.tag || '').toLowerCase();
    const catId = Number(selectedCategory?.id || selectedService?.category_id || 0);
    return (
      catId === 9 ||
      catName.includes('bridal') ||
      sTag.includes('bridal') ||
      sName.includes('bridal package')
    );
  }, [selectedCategory, selectedService]);

  // Minimum date for bridal bookings: 3 months in advance from today
  const minBridalDateStr = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 3);
    return formatLocalDate(d);
  }, []);

  const effectiveMinDateStr = useMemo(() => {
    return isBridalPackage ? minBridalDateStr : todayStr;
  }, [isBridalPackage, minBridalDateStr, todayStr]);

  // Automatically advance appointment date to minBridalDateStr if bridal package selected
  useEffect(() => {
    if (isBridalPackage && minBridalDateStr) {
      if (!bookingData.appointment_date || bookingData.appointment_date < minBridalDateStr) {
        setBookingData(prev => ({ ...prev, appointment_date: minBridalDateStr }));
        const [y, m, d] = minBridalDateStr.split('-').map(Number);
        const picked = new Date(y, m - 1, d, 12, 0, 0);
        const day = picked.getDay();
        const diff = picked.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(y, m - 1, diff, 12, 0, 0);
        setCurrentWeekStart(monday);
      }
    }
  }, [isBridalPackage, minBridalDateStr]);

  // Filter stylists strictly by the category of the selected service
  const filteredStylistsForCategory = useMemo(() => {
    // Target category comes primarily from the selected service
    const targetCatId = selectedService?.category_id || (selectedCategory?.id !== 'ALL' ? selectedCategory?.id : null);
    const targetCatName = (selectedService?.category_name || (selectedCategory?.name !== 'All Services' ? selectedCategory?.name : '') || '').trim().toLowerCase();

    // If neither a service nor a category is chosen, return all stylists
    if (!targetCatId && !targetCatName) {
      return stylists;
    }

    return stylists.filter(stylist => {
      // 1. Primary: Strict category_id match
      if (targetCatId && stylist.category_id) {
        return stylist.category_id.toString() === targetCatId.toString();
      }

      // 2. Strict category_name match (case-insensitive)
      if (targetCatName && stylist.category_name) {
        return stylist.category_name.trim().toLowerCase() === targetCatName;
      }

      // 3. Fallback ONLY for unassigned legacy stylists without any category_id
      if (!stylist.category_id && !stylist.category_name) {
        const spec = (stylist.specialization || '').trim().toLowerCase();
        if (targetCatName && spec) {
          return spec === targetCatName || spec.includes(targetCatName);
        }
      }

      return false;
    });
  }, [stylists, selectedCategory, selectedService]);

  // Selected stylist (strictly from filtered category list)
  const selectedStylist = useMemo(() => {
    const current = filteredStylistsForCategory.find(s => s.id?.toString() === bookingData.stylist_id?.toString());
    if (current) return current;
    return filteredStylistsForCategory[0] || {};
  }, [filteredStylistsForCategory, bookingData.stylist_id]);

  const stylistAesthetics = useMemo(() => getStylistAesthetics(selectedStylist), [selectedStylist]);

  // Ensure selected stylist stays in sync with category-filtered stylists
  useEffect(() => {
    if (filteredStylistsForCategory.length > 0) {
      const isCurrentInList = filteredStylistsForCategory.some(
        s => s.id?.toString() === bookingData.stylist_id?.toString()
      );
      if (!isCurrentInList) {
        setBookingData(prev => ({
          ...prev,
          stylist_id: filteredStylistsForCategory[0]?.id ? filteredStylistsForCategory[0].id.toString() : ''
        }));
      }
    } else {
      setBookingData(prev => ({
        ...prev,
        stylist_id: ''
      }));
    }
  }, [filteredStylistsForCategory, bookingData.stylist_id]);

  // Today, Tomorrow, Day after Tomorrow ISO strings
  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return formatLocalDate(d);
  }, []);

  const dayAfterTomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return formatLocalDate(d);
  }, []);

  const handleDateSelect = (dateStr) => {
    if (!dateStr) return;
    if (isBridalPackage && dateStr < minBridalDateStr) {
      setError(`Bridal package reservations must be scheduled at least 3 months in advance (earliest eligible date: ${minBridalDateStr}).`);
      return;
    }
    if (dateStr < todayStr) {
      setError('Past dates cannot be reserved. Please select today or a future date.');
      return;
    }
    setError('');
    setBookingData(prev => ({ ...prev, appointment_date: dateStr }));
    const [y, m, d] = dateStr.split('-').map(Number);
    const picked = new Date(y, m - 1, d, 12, 0, 0);
    const day = picked.getDay();
    const diff = picked.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(y, m - 1, diff, 12, 0, 0);
    setCurrentWeekStart(monday);
  };

  // Disable Previous Week arrow if the entire previous week is before today or min bridal date
  const isPrevWeekDisabled = useMemo(() => {
    const prevSunday = new Date(currentWeekStart);
    prevSunday.setDate(prevSunday.getDate() - 1);
    const minTarget = isBridalPackage ? minBridalDateStr : todayStr;
    return formatLocalDate(prevSunday) < minTarget;
  }, [currentWeekStart, isBridalPackage, minBridalDateStr, todayStr]);

  // Generate 7 days for the current week strip
  const weekDays = useMemo(() => {
    const days = [];
    const shortNames = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    for (let i = 0; i < 7; i++) {
      const date = new Date(currentWeekStart);
      date.setDate(date.getDate() + i);
      const dateStr = formatLocalDate(date);
      const dayNum = date.getDate();
      const monthStr = monthNames[date.getMonth()];
      const minLimit = isBridalPackage ? minBridalDateStr : todayStr;
      const isPast = dateStr < minLimit;
      const isToday = dateStr === todayStr;
      const isSelected = bookingData.appointment_date === dateStr;

      // Check day off: Sarah off on Sat/Sun, Emma off on Sun/Mon
      const dayIndex = date.getDay(); // 0 = Sun, 1 = Mon...
      let isOff = false;
      const stylistName = (selectedStylist.name || '').toLowerCase();
      if (stylistName.includes('sarah') && (dayIndex === 0 || dayIndex === 6)) isOff = true;
      if (stylistName.includes('emma') && (dayIndex === 0 || dayIndex === 1)) isOff = true;

      days.push({
        date,
        dateStr,
        dayNum,
        monthStr,
        shortName: shortNames[i],
        isPast,
        isToday,
        isSelected,
        isOff
      });
    }
    return days;
  }, [currentWeekStart, bookingData.appointment_date, selectedStylist, todayStr]);

  // Week navigation
  const handlePrevWeek = () => {
    setCurrentWeekStart(prev => {
      const next = new Date(prev);
      next.setDate(next.getDate() - 7);
      return next;
    });
  };

  const handleNextWeek = () => {
    setCurrentWeekStart(prev => {
      const next = new Date(prev);
      next.setDate(next.getDate() + 7);
      return next;
    });
  };

  // Month & Year title for header
  const formattedMonthYear = useMemo(() => {
    const d = new Date(currentWeekStart);
    return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }, [currentWeekStart]);

  // Format 24h slot "11:00" to "11:00 AM"
  const formatTime12 = (time24) => {
    if (!time24) return '';
    const [h, m] = time24.split(':');
    let hours = parseInt(h, 10);
    const period = hours >= 12 ? 'PM' : 'AM';
    if (hours === 0) hours = 12;
    else if (hours > 12) hours -= 12;
    return `${hours.toString().padStart(2, '0')}:${m} ${period}`;
  };

  // Calculate session end time
  const sessionEndTime = useMemo(() => {
    if (!bookingData.start_time || !selectedService.duration_minutes) return '';
    const [h, m] = bookingData.start_time.split(':');
    const startMins = parseInt(h, 10) * 60 + parseInt(m, 10);
    const endMins = startMins + parseInt(selectedService.duration_minutes, 10);
    const endH = Math.floor(endMins / 60);
    const endM = (endMins % 60).toString().padStart(2, '0');
    return formatTime12(`${endH.toString().padStart(2, '0')}:${endM}`);
  }, [bookingData.start_time, selectedService.duration_minutes]);

  // Formatted selected session date
  const formattedSessionDate = useMemo(() => {
    if (!bookingData.appointment_date) return '';
    const [year, month, day] = bookingData.appointment_date.split('-');
    const d = new Date(year, month - 1, day);
    return d.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  }, [bookingData.appointment_date]);

  // All available & booked slots list with assigned Seat numbers
  const allSlots = useMemo(() => {
    const allExpectedSlots = [
      '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
      '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
      '16:00', '16:30', '17:00', '17:30', '18:00'
    ];

    return allExpectedSlots.map((slot, idx) => {
      const h = parseInt(slot.split(':')[0], 10);
      const isAvailable = availableSlots.includes(slot);
      const isSelected = bookingData.start_time === slot;
      const seat = SEAT_NAMES[idx % SEAT_NAMES.length];

      let period = 'morning';
      if (h >= 12 && h < 16) period = 'afternoon';
      if (h >= 16) period = 'evening';

      return {
        slot,
        timeFormatted: formatTime12(slot),
        isAvailable,
        isSelected,
        seat,
        period
      };
    });
  }, [availableSlots, bookingData.start_time]);

  // Filtered slots by morning/afternoon/evening
  const filteredSlots = useMemo(() => {
    if (timeFilter === 'MORNING') return allSlots.filter(s => s.period === 'morning');
    if (timeFilter === 'AFTERNOON') return allSlots.filter(s => s.period === 'afternoon');
    if (timeFilter === 'EVENING') return allSlots.filter(s => s.period === 'evening');
    return allSlots;
  }, [allSlots, timeFilter]);

  // Slot counts for tab badges
  const slotCounts = useMemo(() => {
    return {
      all: allSlots.filter(s => s.isAvailable).length,
      total: allSlots.length,
      morning: allSlots.filter(s => s.period === 'morning' && s.isAvailable).length,
      afternoon: allSlots.filter(s => s.period === 'afternoon' && s.isAvailable).length,
      evening: allSlots.filter(s => s.period === 'evening' && s.isAvailable).length
    };
  }, [allSlots]);

  // Currently selected seat name
  const selectedSeatName = useMemo(() => {
    if (!bookingData.start_time) return 'Seat 1';
    const found = allSlots.find(s => s.slot === bookingData.start_time);
    return found?.seat || 'Seat 1';
  }, [bookingData.start_time, allSlots]);

  // Automatically identify category discount for the selected service if no voucher promo is manually applied
  const autoCategoryPromo = useMemo(() => {
    if (appliedPromo) return null; // Manually entered voucher has highest precedence
    if (!selectedService?.id || !promotionsList.length) return null;

    const todayYMD = formatLocalDate(new Date());

    // Filter active promotions valid today that match the selected service category
    const matchingPromos = promotionsList.filter(p => {
      if (!p.is_active) return false;
      const sDate = p.start_date ? p.start_date.split('T')[0] : '';
      const eDate = p.end_date ? p.end_date.split('T')[0] : '';
      if (sDate && sDate > todayYMD) return false;
      if (eDate && eDate < todayYMD) return false;
      return isCategoryMatch(p.category, selectedService.category_name);
    });

    if (matchingPromos.length === 0) return null;

    // Prioritize specific category match over 'All Services', then highest discount
    return matchingPromos.sort((a, b) => {
      const aSpecific = a.category && a.category.toLowerCase() !== 'all services';
      const bSpecific = b.category && b.category.toLowerCase() !== 'all services';
      if (aSpecific && !bSpecific) return -1;
      if (!aSpecific && bSpecific) return 1;

      const valA = calculatePromoDiscount(a, selectedService.price);
      const valB = calculatePromoDiscount(b, selectedService.price);
      return valB - valA;
    })[0];
  }, [appliedPromo, selectedService, promotionsList]);

  // The effective active promotion (voucher or category auto-discount)
  const activePromo = appliedPromo || autoCategoryPromo;

  // Helper to find matching active promotion for any service (for Step 2 service cards)
  const getPromoForService = (service) => {
    if (!service || !promotionsList.length) return null;
    const todayYMD = formatLocalDate(new Date());
    const matches = promotionsList.filter(p => {
      if (!p.is_active) return false;
      const sDate = p.start_date ? p.start_date.split('T')[0] : '';
      const eDate = p.end_date ? p.end_date.split('T')[0] : '';
      if (sDate && sDate > todayYMD) return false;
      if (eDate && eDate < todayYMD) return false;
      return isCategoryMatch(p.category, service.category_name);
    });
    if (!matches.length) return null;
    return matches.sort((a, b) => {
      const aVal = calculatePromoDiscount(a, service.price);
      const bVal = calculatePromoDiscount(b, service.price);
      return bVal - aVal;
    })[0];
  };

  // Pricing and discount calculations
  const servicePrice = useMemo(() => Number(selectedService.price || 0), [selectedService]);
  
  const discountAmount = useMemo(() => {
    if (!activePromo || !servicePrice) return 0;
    return calculatePromoDiscount(activePromo, servicePrice);
  }, [activePromo, servicePrice]);

  const finalTotal = useMemo(() => Math.max(0, servicePrice - discountAmount), [servicePrice, discountAmount]);

  // Final confirmation handler
  const handleConfirmReservation = async () => {
    try {
      setSubmitting(true);
      setError('');
      const payload = {
        stylist_id: bookingData.stylist_id,
        service_id: bookingData.service_id,
        appointment_date: bookingData.appointment_date,
        start_time: bookingData.start_time
      };

      const res = await appointmentService.bookAppointment(payload);
      const isPending = res?.status === 'pending' || isBridalPackage;

      setSuccessBooking({
        service: selectedService,
        stylist: selectedStylist,
        date: formattedSessionDate,
        time: `${formatTime12(bookingData.start_time)} - ${sessionEndTime}`,
        price: servicePrice,
        discount: discountAmount,
        finalPrice: finalTotal,
        promoName: activePromo?.name || activePromo?.promo_code || null,
        reference: `SM-${Math.floor(100000 + Math.random() * 900000)}`,
        isPendingApproval: isPending
      });
      setStep(6); // Success confirmation
    } catch (err) {
      setError(err.response?.data?.message || 'The selected appointment slot is no longer available. Please choose another time.');
    } finally {
      setSubmitting(false);
    }
  };

  // Stepper Back helper
  const handleBack = () => {
    if (step > 1) {
      setStep(prev => prev - 1);
    } else {
      navigate('/services');
    }
  };

  if (loading) {
    return (
      <div className="atelier-reservation-page d-flex justify-content-center align-items-center" style={{ minHeight: '80vh' }}>
        <div className="text-center">
          <Spinner animation="border" style={{ color: '#d4af37', width: '3rem', height: '3rem' }} />
          <p className="mt-3 text-uppercase" style={{ letterSpacing: '0.2em', color: '#b89047', fontSize: '0.82rem' }}>
            Preparing Atelier Reservation...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="atelier-reservation-page">
      <div className="reservation-container">

        {/* Top Atelier Navigation Header */}
        <header className="atelier-top-nav">
          <button
            className="btn-circle-action"
            onClick={handleBack}
            title="Go Back"
            aria-label="Previous step"
          >
            <i className="bi bi-chevron-left"></i>
          </button>

          <div className="atelier-nav-center">
            <div className="atelier-nav-eyebrow">SALON MOODS</div>
            <h1 className="atelier-nav-title">Atelier Reservation</h1>
          </div>

          <Link
            to="/customer/appointments"
            className="btn-circle-action"
            title="My Bookings"
            aria-label="My Bookings"
          >
            <i className="bi bi-person"></i>
          </Link>
        </header>

        {/* Active Promotional Offer Banner */}
        {appliedPromo && (
          <div
            className="alert bg-dark text-warning border border-warning border-opacity-50 py-2 px-3 mb-4 rounded-3 d-flex align-items-center justify-content-between flex-wrap gap-2"
            style={{ letterSpacing: '0.06em', fontSize: '0.84rem' }}
          >
            <div className="d-flex align-items-center gap-2">
              <i className="bi bi-gift-fill text-warning fs-6"></i>
              <span>
                ✦ Seasonal Offer Active: <strong className="text-light">{appliedPromo.name}</strong>{' '}
                {appliedPromo.promo_code && <span className="badge bg-dark border border-warning text-warning ms-1 font-monospace">{appliedPromo.promo_code}</span>}{' '}
                <span className="text-warning">
                  ({appliedPromo.discount_type === 'percentage' ? `${appliedPromo.discount_value}% OFF` : `Rs. ${Number(appliedPromo.discount_value).toLocaleString()} OFF`})
                </span>
              </span>
            </div>
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-warning text-dark font-monospace">VOUCHER ATTACHED</span>
              <button
                type="button"
                className="btn btn-sm btn-link text-danger p-0 ms-1 text-decoration-none"
                onClick={handleRemovePromo}
                title="Remove promotion"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* 5-Step Luxury Progress Stepper: CATEGORY -> SERVICE -> ARTISAN -> SCHEDULE -> CONFIRM */}
        <div className="atelier-stepper">
          {/* Step 1: CATEGORY */}
          <div
            className={`stepper-step ${step > 1 ? 'completed' : (step === 1 ? 'active' : '')}`}
            onClick={() => setStep(1)}
            style={{ cursor: 'pointer' }}
          >
            <div className="step-circle">
              {step > 1 ? <i className="bi bi-check-lg"></i> : 'I'}
            </div>
            <span className="step-label">CATEGORY</span>
          </div>

          <div className={`stepper-line ${step > 1 ? 'completed' : ''}`}></div>

          {/* Step 2: SERVICE */}
          <div
            className={`stepper-step ${step > 2 ? 'completed' : (step === 2 ? 'active' : '')}`}
            onClick={() => {
              if (selectedCategory) setStep(2);
            }}
            style={{ cursor: selectedCategory ? 'pointer' : 'default' }}
          >
            <div className="step-circle">
              {step > 2 ? <i className="bi bi-check-lg"></i> : 'II'}
            </div>
            <span className="step-label">SERVICE</span>
          </div>

          <div className={`stepper-line ${step > 2 ? 'completed' : ''}`}></div>

          {/* Step 3: ARTISAN */}
          <div
            className={`stepper-step ${step > 3 ? 'completed' : (step === 3 ? 'active' : '')}`}
            onClick={() => {
              if (bookingData.service_id) setStep(3);
            }}
            style={{ cursor: bookingData.service_id ? 'pointer' : 'default' }}
          >
            <div className="step-circle">
              {step > 3 ? <i className="bi bi-check-lg"></i> : 'III'}
            </div>
            <span className="step-label">ARTISAN</span>
          </div>

          <div className={`stepper-line ${step > 3 ? 'completed' : ''}`}></div>

          {/* Step 4: SCHEDULE */}
          <div
            className={`stepper-step ${step > 4 ? 'completed' : (step === 4 ? 'active' : '')}`}
            onClick={() => {
              if (bookingData.service_id && bookingData.stylist_id) setStep(4);
            }}
            style={{ cursor: (bookingData.service_id && bookingData.stylist_id) ? 'pointer' : 'default' }}
          >
            <div className="step-circle">
              {step > 4 ? <i className="bi bi-check-lg"></i> : 'IV'}
            </div>
            <span className="step-label">SCHEDULE</span>
          </div>

          <div className={`stepper-line ${step > 4 ? 'completed' : ''}`}></div>

          {/* Step 5: CONFIRM */}
          <div
            className={`stepper-step ${step === 5 ? 'active' : (step === 6 ? 'completed' : '')}`}
            onClick={() => {
              if (bookingData.service_id && bookingData.stylist_id && bookingData.appointment_date && bookingData.start_time) {
                setStep(5);
              }
            }}
            style={{ cursor: (bookingData.service_id && bookingData.stylist_id && bookingData.appointment_date && bookingData.start_time) ? 'pointer' : 'default' }}
          >
            <div className="step-circle">
              {step === 6 ? <i className="bi bi-check-lg"></i> : 'V'}
            </div>
            <span className="step-label">CONFIRM</span>
          </div>
        </div>

        {error && (
          <Alert variant="danger" className="bg-dark text-danger border-danger mb-4" dismissible onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        {/* ============================================================ */}
        {/* STEP 1: CHOOSE CATEGORY FIRST                                */}
        {/* ============================================================ */}
        {step === 1 && (
          <div>
            <div className="d-flex flex-wrap justify-content-between align-items-end mb-4 gap-2">
              <div>
                <span className="text-uppercase small" style={{ letterSpacing: '0.2em', color: '#d4af37' }}>
                  STEP 1 • SELECT DISCIPLINE
                </span>
                <h3 style={{ fontFamily: 'var(--font-serif)', color: '#f7f6f2', margin: '4px 0 2px' }}>
                  Choose Treatment Category
                </h3>
                <p className="small mb-0" style={{ color: '#b8b8c8' }}>
                  Select an atelier discipline to explore specialized treatments, bespoke coloring and styling rituals.
                </p>
              </div>
              <button
                className="btn btn-outline-warning btn-sm px-3"
                onClick={() => {
                  setSelectedCategory({ id: 'ALL', name: 'All Services' });
                  setStep(2);
                }}
              >
                View All Services ({services.length}) →
              </button>
            </div>

            <Row className="g-4">
              {categories.map(cat => {
                const aesthetics = getCategoryAesthetics(cat);
                const matchingServicesCount = services.filter(s =>
                  (s.category_id && s.category_id.toString() === cat.id?.toString()) ||
                  (s.category_name && s.category_name.toLowerCase().trim() === cat.name?.toLowerCase().trim())
                ).length;

                return (
                  <Col md={6} lg={4} key={cat.id || cat.name}>
                    <div
                      className="booking-category-card"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setStep(2); // Automatically advance to Step 2: SERVICE
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="category-card-visual">
                        <img
                          src={aesthetics.image}
                          alt={cat.name}
                          className="category-card-img"
                          loading="lazy"
                        />
                        <div className="category-card-scrim"></div>
                        <span className="category-card-count">
                          {matchingServicesCount} {matchingServicesCount === 1 ? 'Ritual' : 'Rituals'}
                        </span>
                      </div>

                      <div className="category-card-content">
                        <div>
                          <h4 className="category-card-title">{cat.name}</h4>
                          <p className="category-card-desc">
                            {cat.description || aesthetics.perk || 'Curated treatments with European luxury formulations.'}
                          </p>
                        </div>

                        <div className="category-card-footer">
                          <span className="category-explore-link">
                            Select Category <i className="bi bi-arrow-right"></i>
                          </span>
                        </div>
                      </div>
                    </div>
                  </Col>
                );
              })}
            </Row>
          </div>
        )}

        {/* ============================================================ */}
        {/* STEP 2: SELECT TREATMENT / SERVICE UNDER CATEGORY             */}
        {/* ============================================================ */}
        {step === 2 && (
          <div>
            {/* Category Header & Switcher */}
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
              <div className="d-flex align-items-center gap-2">
                <button
                  className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
                  onClick={() => setStep(1)}
                  title="Back to all categories"
                >
                  <i className="bi bi-arrow-left"></i> All Categories
                </button>
                <span className="text-muted small">/</span>
                <h4 className="mb-0" style={{ fontFamily: 'var(--font-serif)', color: '#f8f6f0' }}>
                  {selectedCategory?.name || 'All Services'}
                </h4>
                <span className="badge bg-secondary bg-opacity-25 text-warning border border-warning border-opacity-25 ms-1">
                  {filteredServicesForCategory.length} Treatments
                </span>
              </div>

              <button
                className="btn btn-sm btn-outline-light"
                onClick={() => setStep(1)}
              >
                Change Category
              </button>
            </div>

            {/* Horizontal Quick Category Switch Pills */}
            <div className="d-flex gap-2 overflow-auto pb-2 mb-4">
              <button
                className={`catalog-filter-pill ${(!selectedCategory || selectedCategory.id === 'ALL') ? 'active' : ''}`}
                style={{ padding: '6px 16px', fontSize: '0.72rem', whiteSpace: 'nowrap' }}
                onClick={() => setSelectedCategory({ id: 'ALL', name: 'All Services' })}
              >
                ALL SERVICES ({services.length})
              </button>
              {categories.map(cat => (
                <button
                  key={cat.id || cat.name}
                  className={`catalog-filter-pill ${selectedCategory?.id === cat.id || selectedCategory?.name === cat.name ? 'active' : ''}`}
                  style={{ padding: '6px 16px', fontSize: '0.72rem', whiteSpace: 'nowrap' }}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat.name ? cat.name.toUpperCase() : 'CATEGORY'}
                </button>
              ))}
            </div>

            {/* Services Grid */}
            <Row className="g-3">
              {filteredServicesForCategory.length > 0 ? (
                filteredServicesForCategory.map(service => {
                  const aesthetics = getServiceAesthetics(service);
                  const isSelected = bookingData.service_id === service.id.toString();

                  return (
                    <Col md={6} key={service.id}>
                      <div
                        className={`booking-choice-card ${isSelected ? 'selected' : ''}`}
                        onClick={() => {
                          const cat = categories.find(c =>
                            (service.category_id && c.id?.toString() === service.category_id?.toString()) ||
                            (service.category_name && c.name?.toLowerCase().trim() === service.category_name?.toLowerCase().trim())
                          );
                          if (cat) {
                            setSelectedCategory(cat);
                          } else if (service.category_name) {
                            setSelectedCategory({ id: service.category_id, name: service.category_name });
                          }
                          setBookingData(prev => ({ ...prev, service_id: service.id.toString() }));
                          setStep(3); // Advance to Step 3: ARTISAN
                        }}
                        role="button"
                        tabIndex={0}
                      >
                        <div className="d-flex gap-3 mb-3">
                          <img
                            src={aesthetics.image}
                            alt={service.name}
                            style={{ width: '82px', height: '82px', borderRadius: '8px', objectFit: 'cover' }}
                          />
                          <div className="flex-grow-1">
                            <div className="d-flex justify-content-between align-items-start">
                              <h5 style={{ fontFamily: 'var(--font-serif)', color: '#f8f6f0', fontSize: '1.15rem', margin: 0 }}>
                                {service.name}
                              </h5>
                              <span className="badge bg-secondary bg-opacity-25 text-warning border border-warning border-opacity-25" style={{ fontSize: '0.65rem' }}>
                                {aesthetics.tag}
                              </span>
                            </div>
                            <p className="small my-1" style={{ fontSize: '0.8rem', lineHeight: '1.4', color: '#b8b8c8' }}>
                              {service.description || 'Artisanal atelier ritual.'}
                            </p>
                          </div>
                        </div>

                        {(() => {
                          const sPromo = appliedPromo && isCategoryMatch(appliedPromo.category, service.category_name)
                            ? appliedPromo
                            : getPromoForService(service);
                          const sDiscount = sPromo ? calculatePromoDiscount(sPromo, service.price) : 0;
                          const sFinalPrice = Math.max(0, Number(service.price) - sDiscount);

                          return (
                            <div className="d-flex justify-content-between align-items-center pt-2 border-top border-secondary border-opacity-25">
                              <div>
                                <span className="small d-block" style={{ color: '#c4c4d4' }}>
                                  <i className="bi bi-clock me-1 text-warning"></i>{service.duration_minutes} mins
                                </span>
                                {sPromo && sDiscount > 0 && (
                                  <span className="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-50 mt-1" style={{ fontSize: '0.65rem' }}>
                                    <i className="bi bi-tag-fill me-1"></i>
                                    {sPromo.discount_type === 'percentage' ? `${sPromo.discount_value}% OFF` : `Rs. ${Number(sPromo.discount_value).toLocaleString()} OFF`}
                                  </span>
                                )}
                              </div>
                              <div className="d-flex align-items-center gap-3">
                                {sPromo && sDiscount > 0 ? (
                                  <div className="text-end">
                                    <span className="text-decoration-line-through text-muted small d-block" style={{ fontSize: '0.78rem' }}>
                                      Rs. {Number(service.price).toLocaleString()}
                                    </span>
                                    <span className="fw-bold" style={{ color: '#e5be4e', fontSize: '1.2rem', fontFamily: 'var(--font-serif)' }}>
                                      Rs. {sFinalPrice.toLocaleString()}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="fw-bold" style={{ color: '#e5be4e', fontSize: '1.2rem', fontFamily: 'var(--font-serif)' }}>
                                    Rs. {Number(service.price).toLocaleString()}
                                  </span>
                                )}
                                <button className="btn btn-outline-warning btn-sm py-1 px-3">
                                  Select Ritual →
                                </button>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </Col>
                  );
                })
              ) : (
                <Col xs={12}>
                  <div className="p-5 text-center bg-dark rounded border border-secondary border-opacity-25">
                    <i className="bi bi-scissors fs-2 text-warning d-block mb-2"></i>
                    <h5 className="text-light">No treatments in this category yet</h5>
                    <p className="text-muted small mb-3">Please select another category or view all available services.</p>
                    <button className="btn btn-warning btn-sm" onClick={() => setStep(1)}>
                      Browse Other Categories
                    </button>
                  </div>
                </Col>
              )}
            </Row>
          </div>
        )}

        {/* ============================================================ */}
        {/* STEP 3: SELECT MASTER ARTISAN (STYLIST)                      */}
        {/* ============================================================ */}
        {step === 3 && (
          <div>
            {/* Top Selected Service Strip */}
            {selectedService.id && (
              <div className="atelier-service-strip mb-4">
                <div className="service-strip-left">
                  <img
                    src={serviceAesthetics.image}
                    alt={selectedService.name}
                    className="service-strip-thumb"
                  />
                  <div>
                    <h4 className="service-strip-title">{selectedService.name}</h4>
                    <p className="service-strip-meta">
                      {selectedService.category_name ? `${selectedService.category_name} • ` : ''}Dedicated Styling Seat • {selectedService.duration_minutes} min
                    </p>
                  </div>
                </div>
                <div className="d-flex align-items-center gap-3">
                  <div className="service-strip-price">
                    Rs. {Number(selectedService.price).toLocaleString()}
                  </div>
                  <button
                    className="btn btn-sm btn-outline-secondary text-uppercase py-1 px-2"
                    style={{ fontSize: '0.65rem', letterSpacing: '0.1em' }}
                    onClick={() => setStep(2)}
                  >
                    Change Service
                  </button>
                </div>
              </div>
            )}

            <div className="d-flex justify-content-between align-items-center mb-4">
              <div>
                <span className="text-uppercase small" style={{ letterSpacing: '0.2em', color: '#d4af37' }}>
                  STEP 3 • MASTER ARTISAN
                </span>
                <h3 style={{ fontFamily: 'var(--font-serif)', color: '#f7f6f2', margin: '4px 0 2px' }}>
                  Select Master Artisan
                </h3>
                <p className="small mb-0" style={{ color: '#b8b8c8' }}>
                  Our premier artists specialize in bespoke hair architecture, balayage &amp; bridal styling.
                </p>
              </div>
            </div>

            <Row className="g-3">
              {filteredStylistsForCategory.length > 0 ? (
                filteredStylistsForCategory.map(stylist => {
                  const aesthetics = getStylistAesthetics(stylist);
                  const isSelected = bookingData.stylist_id === stylist.id.toString();

                  return (
                    <Col md={6} key={stylist.id}>
                      <div
                        className={`booking-choice-card ${isSelected ? 'selected' : ''}`}
                        onClick={() => {
                          setBookingData(prev => ({ ...prev, stylist_id: stylist.id.toString() }));
                          setStep(4); // Advance to Step 4: SCHEDULE
                        }}
                        role="button"
                        tabIndex={0}
                      >
                        <div className="d-flex gap-3 align-items-center mb-3">
                          <img
                            src={aesthetics.avatar}
                            alt={stylist.name}
                            className="artisan-avatar"
                            style={{ width: '64px', height: '64px' }}
                          />
                          <div className="flex-grow-1">
                            <div className="d-flex justify-content-between align-items-start">
                              <h5 className="artisan-name" style={{ fontSize: '1.2rem' }}>
                                {stylist.name}
                              </h5>
                              <span className="artisan-rating-pill">
                                <i className="bi bi-star-fill text-warning" style={{ fontSize: '0.75rem' }}></i>
                                {aesthetics.rating}
                              </span>
                            </div>
                            <p className="artisan-specialty" style={{ color: '#b8b8c8' }}>
                              {stylist.category_name ? `${stylist.category_name} Specialist` : aesthetics.title}
                            </p>
                          </div>
                        </div>

                        <div className="d-flex justify-content-between align-items-center pt-2 border-top border-secondary border-opacity-25">
                          <span className="small" style={{ color: '#c4c4d4' }}>
                            <i className="bi bi-geo-alt me-1 text-warning"></i>{aesthetics.suite}
                          </span>
                          <button className="btn btn-outline-warning btn-sm py-1 px-3">
                            Select Artisan →
                          </button>
                        </div>
                      </div>
                    </Col>
                  );
                })
              ) : (
                <Col xs={12}>
                  <div className="p-5 text-center bg-dark rounded border border-secondary border-opacity-25">
                    <i className="bi bi-person-x fs-2 text-warning d-block mb-2"></i>
                    <h5 className="text-light">No Stylists Assigned to this Category</h5>
                    <p className="text-muted small mb-3">
                      Currently no active artisans are assigned to &ldquo;{selectedCategory?.name || selectedService?.category_name}&rdquo;.
                    </p>
                    <button className="btn btn-outline-warning btn-sm me-2" onClick={() => setStep(1)}>
                      Choose Another Category
                    </button>
                  </div>
                </Col>
              )}
            </Row>
          </div>
        )}

        {/* ============================================================ */}
        {/* STEP 4: SCHEDULE (DATE & TIME)                               */}
        {/* ============================================================ */}
        {step === 4 && (
          <div>
            {/* 1. Selected Service Summary Strip */}
            {selectedService.id && (
              <div className="atelier-service-strip">
                <div className="service-strip-left">
                  <img
                    src={serviceAesthetics.image}
                    alt={selectedService.name}
                    className="service-strip-thumb"
                  />
                  <div>
                    <h4 className="service-strip-title">{selectedService.name}</h4>
                    <p className="service-strip-meta">
                      {selectedService.category_name ? `${selectedService.category_name} • ` : ''}Dedicated Styling Seat • {selectedService.duration_minutes} min
                    </p>
                  </div>
                </div>
                <div className="d-flex align-items-center gap-3">
                  <div className="service-strip-price">
                    Rs. {Number(selectedService.price).toLocaleString()}
                  </div>
                  <button
                    className="btn btn-sm btn-outline-secondary text-uppercase py-1 px-2"
                    style={{ fontSize: '0.65rem', letterSpacing: '0.1em' }}
                    onClick={() => setStep(2)}
                  >
                    Change
                  </button>
                </div>
              </div>
            )}

            {/* 2. Selected Master Artisan Strip */}
            {selectedStylist.id && (
              <div className="atelier-artisan-strip">
                <div className="artisan-strip-top">
                  <span className="artisan-eyebrow">MASTER ARTISAN</span>
                  <button
                    type="button"
                    className="artisan-change-btn"
                    onClick={() => setStep(3)}
                  >
                    CHANGE
                  </button>
                </div>
                <div className="artisan-strip-body">
                  <div className="artisan-info-left">
                    <img
                      src={stylistAesthetics.avatar}
                      alt={selectedStylist.name}
                      className="artisan-avatar"
                    />
                    <div>
                      <h4 className="artisan-name">{selectedStylist.name}</h4>
                      <p className="artisan-specialty">{stylistAesthetics.title}</p>
                    </div>
                  </div>
                  <div className="artisan-rating-pill">
                    <i className="bi bi-star-fill text-warning"></i>
                    <span>{stylistAesthetics.rating}</span>
                  </div>
                </div>
              </div>
            )}

            {/* 3. Date Selection Horizontal Strip + Direct Picker */}
            <div className="atelier-date-section">
              <div className="date-section-header">
                <div className="date-header-left">
                  <span className="date-header-eyebrow">SELECT APPOINTMENT DATE</span>
                  <h3 className="date-header-month">{formattedMonthYear}</h3>
                </div>
                <div className="date-nav-arrows">
                  <button
                    type="button"
                    className={`date-nav-btn ${isPrevWeekDisabled ? 'disabled' : ''}`}
                    onClick={handlePrevWeek}
                    disabled={isPrevWeekDisabled}
                    title={isPrevWeekDisabled ? "Cannot navigate to past weeks" : "Previous Week"}
                    style={isPrevWeekDisabled ? { opacity: 0.35, cursor: 'not-allowed' } : {}}
                  >
                    <i className="bi bi-chevron-left"></i>
                  </button>
                  <button
                    type="button"
                    className="date-nav-btn"
                    onClick={handleNextWeek}
                    title="Next Week"
                  >
                    <i className="bi bi-chevron-right"></i>
                  </button>
                </div>
              </div>

              {/* Bridal 3-Month Policy Alert Banner */}
              {isBridalPackage && (
                <div
                  className="alert bg-dark text-warning border border-warning border-opacity-50 py-3 px-4 mb-3 rounded-3 d-flex align-items-center gap-3"
                  style={{ letterSpacing: '0.04em' }}
                >
                  <i className="bi bi-calendar-heart fs-3 text-warning"></i>
                  <div>
                    <strong className="text-warning d-block fs-6" style={{ fontFamily: 'var(--font-serif)' }}>
                      ✦ BESPOKE BRIDAL RESERVATION POLICY
                    </strong>
                    <span className="small text-light">
                      Bridal packages require reservation at least <strong>3 months in advance</strong> to coordinate master artisans and reserve the private bridal chamber. Earliest available date: <strong className="text-warning">{minBridalDateStr}</strong>.
                    </span>
                  </div>
                </div>
              )}

              {/* Quick Date Shortcuts Bar */}
              <div className="quick-date-strip">
                {isBridalPackage ? (
                  <button
                    type="button"
                    className={`quick-date-chip ${bookingData.appointment_date === minBridalDateStr ? 'active' : ''}`}
                    onClick={() => handleDateSelect(minBridalDateStr)}
                  >
                    <i className="bi bi-calendar-heart text-warning"></i>
                    Earliest Eligible ({minBridalDateStr})
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className={`quick-date-chip ${bookingData.appointment_date === todayStr ? 'active' : ''}`}
                      onClick={() => handleDateSelect(todayStr)}
                    >
                      <i className="bi bi-lightning-charge-fill text-warning"></i>
                      Today
                    </button>
                    <button
                      type="button"
                      className={`quick-date-chip ${bookingData.appointment_date === tomorrowStr ? 'active' : ''}`}
                      onClick={() => handleDateSelect(tomorrowStr)}
                    >
                      <i className="bi bi-sun"></i>
                      Tomorrow
                    </button>
                    <button
                      type="button"
                      className={`quick-date-chip ${bookingData.appointment_date === dayAfterTomorrowStr ? 'active' : ''}`}
                      onClick={() => handleDateSelect(dayAfterTomorrowStr)}
                    >
                      <i className="bi bi-calendar-check"></i>
                      In 2 Days
                    </button>
                  </>
                )}
                
                {/* Luxury Date Picker Chip */}
                <LuxuryDatePicker
                  variant="chip"
                  chipLabel="Pick Any Date"
                  align="right"
                  min={effectiveMinDateStr}
                  value={bookingData.appointment_date || ''}
                  onChange={(val) => {
                    if (val && val >= effectiveMinDateStr) {
                      handleDateSelect(val);
                    }
                  }}
                  ariaLabel="Pick any date from calendar"
                />
              </div>

              {/* Week Strip 7 Days Grid */}
              <div className="week-strip-grid">
                {weekDays.map(item => {
                  return (
                    <div
                      key={item.dateStr}
                      className={`week-day-card ${item.isSelected ? 'selected' : ''} ${item.isPast ? 'past' : ''} ${item.isOff ? 'off-day' : ''}`}
                      onClick={() => {
                        if (!item.isPast && !item.isOff) {
                          handleDateSelect(item.dateStr);
                        }
                      }}
                      role="button"
                      tabIndex={item.isPast || item.isOff ? -1 : 0}
                    >
                      <span className="day-initial">{item.shortName}</span>
                      <span className="day-number">{item.dayNum}</span>
                      <span className="day-month-text">{item.monthStr}</span>

                      {item.isToday && !item.isSelected && <span className="day-badge-pill today">Today</span>}
                      {item.isOff && <span className="day-badge-pill off">Off</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4. Time Slot Selection Section */}
            <div className="atelier-time-section">
              <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <div>
                  <h3 className="time-section-title mb-1">Select Available Time Slot</h3>
                  <div className="small text-muted">
                    Showing available seats &amp; appointment times for {selectedStylist.name}
                  </div>
                </div>
                <div className="slot-legend-pills">
                  <span className="legend-item"><span className="legend-dot available"></span> Available</span>
                  <span className="legend-item"><span className="legend-dot booked"></span> Booked</span>
                </div>
              </div>

              {/* Time of Day Filter Tabs */}
              <div className="time-filter-tabs">
                <button
                  type="button"
                  className={`time-filter-tab-btn ${timeFilter === 'ALL' ? 'active' : ''}`}
                  onClick={() => setTimeFilter('ALL')}
                >
                  All Slots ({slotCounts.all})
                </button>
                <button
                  type="button"
                  className={`time-filter-tab-btn ${timeFilter === 'MORNING' ? 'active' : ''}`}
                  onClick={() => setTimeFilter('MORNING')}
                >
                  🌅 Morning ({slotCounts.morning})
                </button>
                <button
                  type="button"
                  className={`time-filter-tab-btn ${timeFilter === 'AFTERNOON' ? 'active' : ''}`}
                  onClick={() => setTimeFilter('AFTERNOON')}
                >
                  ☀️ Afternoon ({slotCounts.afternoon})
                </button>
                <button
                  type="button"
                  className={`time-filter-tab-btn ${timeFilter === 'EVENING' ? 'active' : ''}`}
                  onClick={() => setTimeFilter('EVENING')}
                >
                  🌙 Evening ({slotCounts.evening})
                </button>
              </div>

              {slotsLoading ? (
                <div className="text-center py-5">
                  <Spinner animation="border" size="sm" variant="warning" />
                  <span className="ms-2 text-muted small">Checking real-time seat availability...</span>
                </div>
              ) : filteredSlots.length === 0 || slotCounts.all === 0 ? (
                <div className="no-slots-box">
                  <i className="bi bi-calendar-x no-slots-icon d-block"></i>
                  <div className="no-slots-title">No Slots Available on this Day</div>
                  <p className="no-slots-desc">
                    {selectedStylist.name} is fully booked or off on {formattedSessionDate}. You can quickly select another date to view openings.
                  </p>
                  <button
                    type="button"
                    className="btn-slot-shortcut"
                    onClick={() => handleDateSelect(tomorrowStr)}
                  >
                    Check Tomorrow's Openings →
                  </button>
                </div>
              ) : (
                <div className="time-slots-modern-grid">
                  {filteredSlots.map(item => (
                    <div
                      key={item.slot}
                      className={`modern-slot-card ${item.isSelected ? 'selected' : ''} ${!item.isAvailable ? 'booked' : ''}`}
                      onClick={() => {
                        if (item.isAvailable) {
                          setBookingData(prev => ({ ...prev, start_time: item.slot }));
                        }
                      }}
                    >
                      <div className="slot-card-time">
                        {item.isSelected && <i className="bi bi-check-circle-fill me-1"></i>}
                        {item.timeFormatted}
                      </div>
                      <div className="slot-seat-pill">
                        {item.seat}
                      </div>
                      <div className="slot-status-pill">
                        {item.isSelected ? (
                          <span className="text-dark fw-bold">Selected</span>
                        ) : item.isAvailable ? (
                          <span className="text-success">Available</span>
                        ) : (
                          <span className="text-muted">Booked</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Selected Session Confirmation Callout Bar */}
              {bookingData.start_time && (
                <div className="selected-session-bar">
                  <div className="selected-session-info">
                    <div className="selected-session-icon">
                      <i className="bi bi-check2-circle"></i>
                    </div>
                    <div>
                      <div className="selected-session-title">
                        {formattedSessionDate} • {formatTime12(bookingData.start_time)} – {sessionEndTime}
                      </div>
                      <div className="selected-session-meta">
                        <span><i className="bi bi-chair me-1"></i>Assigned: <strong>{selectedSeatName}</strong></span>
                        <span>•</span>
                        <span><i className="bi bi-person me-1"></i>Stylist: <strong>{selectedStylist.name}</strong></span>
                        <span>•</span>
                        <span><i className="bi bi-stopwatch me-1"></i>{selectedService.duration_minutes} mins</span>
                      </div>
                    </div>
                  </div>
                  <div className="selected-session-badge">
                    <i className="bi bi-check-lg"></i>
                    <span>Ready to Confirm</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* STEP 5: CONFIRMATION REVIEW                                  */}
        {/* ============================================================ */}
        {step === 5 && (
          <div style={{ paddingBottom: '120px' }}>
            <div className="atelier-ticket-card mb-5">
              <div className="d-flex justify-content-between align-items-start mb-4 border-bottom border-secondary border-opacity-25 pb-3">
                <div>
                  <span className="text-uppercase small fw-bold" style={{ letterSpacing: '0.2em', color: '#edd177' }}>
                    ATELIER PASSPORT
                  </span>
                  <h2 style={{ fontFamily: 'var(--font-serif)', color: '#ffffff', margin: '4px 0' }}>
                    Reservation Review
                  </h2>
                  <p className="small mb-0" style={{ color: '#c4c4d4', letterSpacing: '0.03em' }}>
                    Salon Moods Haute Coiffure &amp; Luxury Spa
                  </p>
                </div>
                <div className="text-end">
                  <span className="badge bg-warning text-dark px-3 py-2 fw-bold" style={{ letterSpacing: '0.1em' }}>
                    VIP GUEST
                  </span>
                </div>
              </div>

              <Row className="g-4 mb-4">
                <Col sm={6}>
                  <span className="small text-uppercase fw-bold d-block" style={{ letterSpacing: '0.14em', color: '#edd177' }}>
                    Treatment
                  </span>
                  <h5 className="text-light mt-1 mb-1">{selectedService.name}</h5>
                  <span className="small" style={{ color: '#c4c4d4' }}>
                    {selectedService.duration_minutes} minutes ritual
                  </span>
                  <button
                    className="btn btn-link text-warning p-0 ms-2 small text-decoration-none fw-semibold"
                    onClick={() => setStep(2)}
                  >
                    (Edit)
                  </button>
                </Col>
                <Col sm={6}>
                  <span className="small text-uppercase fw-bold d-block" style={{ letterSpacing: '0.14em', color: '#edd177' }}>
                    Master Artisan
                  </span>
                  <h5 className="text-light mt-1 mb-1">{selectedStylist.name}</h5>
                  <span className="small" style={{ color: '#c4c4d4' }}>
                    {stylistAesthetics.title}
                  </span>
                  <button
                    className="btn btn-link text-warning p-0 ms-2 small text-decoration-none fw-semibold"
                    onClick={() => setStep(3)}
                  >
                    (Edit)
                  </button>
                </Col>
                <Col sm={6}>
                  <span className="small text-uppercase fw-bold d-block" style={{ letterSpacing: '0.14em', color: '#edd177' }}>
                    Date &amp; Schedule
                  </span>
                  <h5 className="text-light mt-1 mb-1">{formattedSessionDate}</h5>
                  <span className="small fw-semibold" style={{ color: '#edd177' }}>
                    {formatTime12(bookingData.start_time)} – {sessionEndTime}
                  </span>
                  <button
                    className="btn btn-link text-warning p-0 ms-2 small text-decoration-none fw-semibold"
                    onClick={() => setStep(4)}
                  >
                    (Edit)
                  </button>
                </Col>
                <Col sm={6}>
                  <span className="small text-uppercase fw-bold d-block" style={{ letterSpacing: '0.14em', color: '#edd177' }}>
                    Assigned Salon Seat
                  </span>
                  <h5 className="text-light mt-1 mb-1">{selectedSeatName}</h5>
                  <span className="small" style={{ color: '#c4c4d4' }}>
                    Salon Main Floor Station
                  </span>
                </Col>
              </Row>

              {/* Special Requests */}
              <div className="mb-4 pt-3 border-top border-secondary border-opacity-25">
                <label className="small text-uppercase fw-bold d-block mb-2" style={{ letterSpacing: '0.14em', color: '#edd177' }}>
                  Special Requests / Consultation Notes (Optional)
                </label>
                <textarea
                  className="form-control"
                  rows="2"
                  style={{
                    backgroundColor: '#111116',
                    color: '#f0f0f8',
                    borderColor: 'rgba(255, 255, 255, 0.18)',
                    fontSize: '0.9rem'
                  }}
                  placeholder="Any styling preferences, allergies, or notes for your artisan..."
                  value={bookingData.special_notes}
                  onChange={(e) => setBookingData(prev => ({ ...prev, special_notes: e.target.value }))}
                />
              </div>

              <div className="border-top border-secondary border-opacity-25 pt-4">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span style={{ color: '#d8d8e6', fontSize: '0.95rem' }}>Artisanal Service Fee:</span>
                  <span className="text-light fw-semibold">Rs. {servicePrice.toLocaleString()}</span>
                </div>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span style={{ color: '#d8d8e6', fontSize: '0.95rem' }}>Salon Seat Reservation:</span>
                  <span className="fw-semibold" style={{ color: '#4ade80' }}>Complimentary</span>
                </div>

                {activePromo && discountAmount > 0 && (
                  <div className="d-flex justify-content-between align-items-center mb-3 p-3 rounded-3" style={{ background: 'rgba(212, 175, 55, 0.08)', border: '1px dashed rgba(212, 175, 55, 0.4)' }}>
                    <div>
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <i className="bi bi-tag-fill text-warning"></i>
                        <span className="text-warning fw-semibold">{activePromo.name}</span>
                        {appliedPromo ? (
                          <span className="badge bg-dark border border-warning text-warning font-monospace" style={{ fontSize: '0.72rem' }}>
                            VOUCHER: {appliedPromo.promo_code}
                          </span>
                        ) : (
                          <span className="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-50" style={{ fontSize: '0.72rem' }}>
                            CATEGORY DISCOUNT: {activePromo.category || selectedService.category_name || 'All Services'}
                          </span>
                        )}
                      </div>
                      <div className="text-muted small mt-1">
                        {activePromo.discount_type === 'percentage'
                          ? `${activePromo.discount_value}% off total service fee`
                          : `Rs. ${Number(activePromo.discount_value).toLocaleString()} atelier discount`}
                        {appliedPromo && (
                          <button
                            type="button"
                            className="btn btn-link text-danger p-0 ms-2 small text-decoration-none"
                            onClick={handleRemovePromo}
                            title="Remove voucher"
                          >
                            (Remove Voucher)
                          </button>
                        )}
                      </div>
                    </div>
                    <span className="fs-5 fw-bold text-warning text-nowrap ms-2">- Rs. {discountAmount.toLocaleString()}</span>
                  </div>
                )}

                {/* Promo / Voucher Code Input Box */}
                <div className="my-3 p-3 rounded-3" style={{ background: '#16161c', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div className="small fw-semibold text-uppercase mb-2" style={{ color: '#d4af37', letterSpacing: '0.08em', fontSize: '0.78rem' }}>
                    <i className="bi bi-ticket-perforated me-1"></i>
                    {appliedPromo ? 'Applied Voucher Code' : (autoCategoryPromo ? 'Have an Exclusive Voucher Code?' : 'Apply Seasonal Voucher / Promo Code')}
                  </div>
                  <div className="d-flex gap-2">
                    <input
                      type="text"
                      className="form-control text-uppercase font-monospace"
                      placeholder="ENTER VOUCHER CODE (e.g. SUMMER25)"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      disabled={Boolean(appliedPromo)}
                      style={{ background: '#0e0e12', color: '#fff', borderColor: 'rgba(255,255,255,0.18)', fontSize: '0.85rem' }}
                    />
                    {appliedPromo ? (
                      <button
                        type="button"
                        className="btn btn-outline-danger text-nowrap px-3 fw-semibold"
                        onClick={handleRemovePromo}
                        style={{ fontSize: '0.85rem' }}
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-outline-warning text-nowrap px-3 fw-semibold"
                        disabled={promoStatus.loading || !promoInput.trim()}
                        onClick={() => handleApplyPromoCode(promoInput)}
                        style={{ fontSize: '0.85rem' }}
                      >
                        {promoStatus.loading ? 'Checking...' : 'Apply Code'}
                      </button>
                    )}
                  </div>
                  {promoStatus.error && <div className="text-danger small mt-2">{promoStatus.error}</div>}
                  {promoStatus.success && <div className="text-success small mt-2">{promoStatus.success}</div>}
                </div>

                <div className="d-flex justify-content-between align-items-center pt-3 border-top border-secondary border-opacity-25">
                  <div>
                    <span className="fs-5 fw-bold text-light d-block">Balance Payable:</span>
                    <span className="small text-muted" style={{ fontSize: '0.78rem' }}>
                      {discountAmount > 0 ? `Net total after Rs. ${discountAmount.toLocaleString()} discount` : 'Total service investment'}
                    </span>
                  </div>
                  <span className="fs-4 fw-bold" style={{ color: '#e5be4e', fontFamily: 'var(--font-serif)' }}>
                    Rs. {finalTotal.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* STEP 6: SUCCESS CONFIRMATION                                 */}
        {/* ============================================================ */}
        {step === 6 && successBooking && (
          <div className="text-center py-5" style={{ paddingBottom: '80px' }}>
            <div
              className="d-inline-flex align-items-center justify-content-center mb-4"
              style={{
                width: '84px',
                height: '84px',
                borderRadius: '50%',
                background: successBooking.isPendingApproval
                  ? 'linear-gradient(135deg, #f39c12 0%, #d35400 100%)'
                  : 'linear-gradient(135deg, #e5be4e 0%, #caa034 100%)',
                color: '#0d0d10',
                fontSize: '2.5rem',
                boxShadow: successBooking.isPendingApproval
                  ? '0 0 35px rgba(243, 156, 18, 0.45)'
                  : '0 0 35px rgba(229, 190, 78, 0.45)'
              }}
            >
              {successBooking.isPendingApproval ? (
                <i className="bi bi-hourglass-split"></i>
              ) : (
                <i className="bi bi-check-lg"></i>
              )}
            </div>

            <span className="text-uppercase small fw-bold" style={{ letterSpacing: '0.24em', color: '#edd177' }}>
              {successBooking.isPendingApproval ? 'BRIDAL RESERVATION SUBMITTED' : 'RESERVATION CONFIRMED'}
            </span>
            <h2 className="display-6 my-2" style={{ fontFamily: 'var(--font-serif)', color: '#ffffff' }}>
              {successBooking.isPendingApproval ? 'Awaiting Director Approval' : 'Your Atelier Session is Booked'}
            </h2>
            <p className="mx-auto mb-4" style={{ maxWidth: '560px', lineHeight: '1.65', color: '#c8c8d8', fontSize: '1rem' }}>
              {successBooking.isPendingApproval ? (
                <>
                  Your bespoke bridal package reservation for <strong style={{ color: '#ffffff' }}>{successBooking.service?.name}</strong> has been submitted. Because bridal suites require executive scheduling and artisan coordination, your reservation will be officially confirmed once reviewed and approved by the Salon Director.
                </>
              ) : (
                <>
                  We have reserved your salon seat ({selectedSeatName}) with <strong style={{ color: '#ffffff' }}>{successBooking.stylist?.name}</strong> for{' '}
                  <strong style={{ color: '#ffffff' }}>{successBooking.service?.name}</strong>.
                </>
              )}
            </p>

            {/* Luxury Voucher Confirmation Card */}
            <div
              className="d-inline-block text-start p-4 p-md-5 rounded-4 mb-5"
              style={{
                backgroundColor: '#16161c',
                border: '1px solid rgba(212, 175, 55, 0.4)',
                minWidth: '360px',
                maxWidth: '600px',
                width: '100%',
                boxShadow: '0 16px 45px rgba(0, 0, 0, 0.6)'
              }}
            >
              <div className="d-flex justify-content-between align-items-center pb-3 mb-3 border-bottom border-secondary border-opacity-25">
                <div>
                  <div className="small fw-bold text-uppercase" style={{ letterSpacing: '0.14em', color: '#edd177' }}>
                    BOOKING REFERENCE
                  </div>
                  <div className="fw-bold fs-3 mt-1" style={{ letterSpacing: '0.08em', color: '#ffffff', fontFamily: 'monospace' }}>
                    {successBooking.reference}
                  </div>
                </div>
                {successBooking.isPendingApproval ? (
                  <span className="badge px-3 py-2 fw-bold" style={{ backgroundColor: 'rgba(243, 156, 18, 0.15)', color: '#f39c12', border: '1px solid rgba(243, 156, 18, 0.3)', letterSpacing: '0.08em' }}>
                    PENDING APPROVAL
                  </span>
                ) : (
                  <span className="badge px-3 py-2 fw-bold" style={{ backgroundColor: 'rgba(74, 222, 128, 0.15)', color: '#4ade80', border: '1px solid rgba(74, 222, 128, 0.3)', letterSpacing: '0.08em' }}>
                    CONFIRMED
                  </span>
                )}
              </div>

              <div className="row g-3">
                <div className="col-6">
                  <div className="small fw-bold text-uppercase" style={{ letterSpacing: '0.12em', color: '#edd177' }}>TREATMENT</div>
                  <div className="fw-semibold text-light mt-1">{successBooking.service?.name}</div>
                  <div className="small" style={{ color: '#b8b8c8' }}>
                    {successBooking.discount > 0 ? (
                      <>
                        <span className="text-decoration-line-through me-1">Rs. {Number(successBooking.price).toLocaleString()}</span>
                        <span className="text-warning fw-bold">Rs. {Number(successBooking.finalPrice).toLocaleString()}</span>
                      </>
                    ) : (
                      `Rs. ${Number(successBooking.price || 0).toLocaleString()}`
                    )}
                  </div>
                </div>
                <div className="col-6">
                  <div className="small fw-bold text-uppercase" style={{ letterSpacing: '0.12em', color: '#edd177' }}>MASTER ARTISAN</div>
                  <div className="fw-semibold text-light mt-1">{successBooking.stylist?.name}</div>
                  <div className="small" style={{ color: '#b8b8c8' }}>{selectedSeatName} (Main Floor)</div>
                </div>

                {successBooking.discount > 0 && (
                  <div className="col-12 pt-2 border-top border-secondary border-opacity-25">
                    <div className="d-flex justify-content-between align-items-center">
                      <span className="small text-warning">
                        <i className="bi bi-tag-fill me-1"></i> Promotion Discount ({successBooking.promoName || 'Voucher'}):
                      </span>
                      <span className="small text-warning fw-bold">- Rs. {Number(successBooking.discount).toLocaleString()}</span>
                    </div>
                  </div>
                )}

                <div className="col-12 pt-2 border-top border-secondary border-opacity-25">
                  <div className="small fw-bold text-uppercase" style={{ letterSpacing: '0.12em', color: '#edd177' }}>SCHEDULED DATE &amp; TIME</div>
                  <div className="fw-semibold text-light mt-1">{successBooking.date}</div>
                  <div className="small fw-semibold" style={{ color: '#e5be4e' }}>{successBooking.time}</div>
                </div>

                {/* Reminder Assurance / Pending Approval Badge */}
                <div className="col-12 pt-2 border-top border-secondary border-opacity-25">
                  <div className="d-flex align-items-center gap-2 p-2 rounded" style={{ backgroundColor: 'rgba(212, 175, 55, 0.08)', border: '1px solid rgba(212, 175, 55, 0.25)' }}>
                    <span className="fs-5">{successBooking.isPendingApproval ? '⏳' : '🔔'}</span>
                    <div className="small text-light">
                      {successBooking.isPendingApproval ? (
                        <>
                          <strong className="text-gold">Director Approval Pending:</strong> Your bridal suite reservation is queued for review. You will receive an official confirmation notice upon approval.
                        </>
                      ) : (
                        <>
                          <strong className="text-gold">Automatic Reminder Active:</strong> An appointment reminder will be sent to your registered email &amp; phone 24 hours prior to your visit.
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="d-flex justify-content-center flex-wrap gap-3">
              <a
                href={getGoogleCalendarUrl({
                  appointment_date: bookingData.appointment_date,
                  start_time: bookingData.start_time,
                  service_name: successBooking.service?.name,
                  stylist_name: successBooking.stylist?.name,
                  duration_minutes: successBooking.service?.duration_minutes
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="btn px-4 py-2 d-inline-flex align-items-center gap-2"
                style={{
                  backgroundColor: 'rgba(212, 175, 55, 0.15)',
                  border: '1px solid #d4af37',
                  color: '#ecc86a',
                  fontWeight: '600'
                }}
              >
                <span>📅</span>
                <span>Add to Google Calendar</span>
              </a>

              <Link to="/customer/appointments" className="btn-confirm-gold">
                View My Bookings →
              </Link>
              <Link
                to="/"
                className="btn px-4 py-2 d-inline-flex align-items-center"
                style={{
                  backgroundColor: '#1b1b22',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  color: '#ededf4'
                }}
              >
                Return to Salon
              </Link>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* STICKY BOTTOM ACTION BAR (Steps 2 to 5)                      */}
        {/* ============================================================ */}
        {step >= 2 && step <= 5 && (
          <div className="atelier-sticky-bar">
            <div className="sticky-bar-inner">
              <div>
                <div className="investment-label">TOTAL INVESTMENT</div>
                <div className="investment-amount">
                  Rs. {Number(selectedService.price || 0).toLocaleString()}
                  <span className="investment-duration">
                    / {selectedService.duration_minutes ? `${selectedService.duration_minutes}m` : 'session'}
                  </span>
                </div>
              </div>

              <div>
                {step === 2 && (
                  <button
                    className="btn-confirm-gold"
                    disabled={!bookingData.service_id}
                    onClick={() => setStep(3)}
                  >
                    SELECT ARTISAN →
                  </button>
                )}

                {step === 3 && (
                  <button
                    className="btn-confirm-gold"
                    disabled={!bookingData.stylist_id}
                    onClick={() => setStep(4)}
                  >
                    SELECT SCHEDULE →
                  </button>
                )}

                {step === 4 && (
                  <button
                    className="btn-confirm-gold"
                    disabled={!bookingData.appointment_date || !bookingData.start_time}
                    onClick={() => setStep(5)}
                  >
                    CONFIRM BOOKING →
                  </button>
                )}

                {step === 5 && (
                  <button
                    className="btn-confirm-gold"
                    disabled={submitting}
                    onClick={handleConfirmReservation}
                  >
                    {submitting ? (
                      <>
                        <Spinner animation="border" size="sm" className="me-2" />
                        RESERVING SESSION...
                      </>
                    ) : (
                      'FINALIZE RESERVATION →'
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default BookAppointment;
