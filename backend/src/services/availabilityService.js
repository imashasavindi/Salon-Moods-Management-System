const db = require('../config/db');

/**
 * Calculates available time slots for a given stylist, date, and service.
 * @param {number} stylistId 
 * @param {string} date (YYYY-MM-DD)
 * @param {number} serviceId 
 * @returns {Array<string>} Array of available start times (HH:mm)
 */
const getAvailableSlots = async (stylistId, date, serviceId) => {
  // 1. Get service duration
  const [services] = await db.execute('SELECT duration_minutes FROM services WHERE id = ?', [serviceId]);
  if (services.length === 0) throw new Error('Service not found');
  const duration = services[0].duration_minutes;

  // 2. Get day of week for the date (e.g., 'Monday')
  const [y, m, d] = date.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayOfWeek = days[dateObj.getDay()];

  // 3. Get working hours for that day
  const [workingHours] = await db.execute(
    'SELECT * FROM staff_working_hours WHERE staff_id = ? AND day_of_week = ?',
    [stylistId, dayOfWeek]
  );

  let shiftStart = '09:00:00';
  let shiftEnd = '18:00:00';

  if (workingHours.length > 0) {
    if (workingHours[0].is_day_off) {
      return []; // Explicitly configured as day off
    }
    shiftStart = workingHours[0].start_time || '09:00:00';
    shiftEnd = workingHours[0].end_time || '18:00:00';
  }

  // 4. Get temporary unavailabilities for that date (Leaves, etc.)
  // For simplicity in this logic, we will assume exceptions that span the whole day or partial day.
  // In a full production system, we'd calculate overlapping exact ranges. Let's fetch them.
  const [exceptions] = await db.execute(
    `SELECT start_datetime, end_datetime FROM staff_availability 
     WHERE staff_id = ? AND is_available = FALSE 
     AND DATE(start_datetime) <= ? AND DATE(end_datetime) >= ?`,
    [stylistId, date, date]
  );

  // 5. Get existing appointments for that date
  const [appointments] = await db.execute(
    `SELECT start_time, end_time FROM appointments 
     WHERE stylist_id = ? AND appointment_date = ? 
     AND status NOT IN ('cancelled')`,
    [stylistId, date]
  );

  // 6. Generate possible slots (every 30 mins)
  const availableSlots = [];
  
  // Convert times to minutes from midnight for easy math
  const parseTime = (timeStr) => {
    const [h, m] = timeStr.split(':');
    return parseInt(h) * 60 + parseInt(m);
  };

  const formatTime = (totalMins) => {
    const h = Math.floor(totalMins / 60).toString().padStart(2, '0');
    const m = (totalMins % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
  };

  const shiftStartMins = parseTime(shiftStart);
  const shiftEndMins = parseTime(shiftEnd);

  // Convert appointments and exceptions to minute ranges
  const bookedRanges = appointments.map(app => ({
    start: parseTime(app.start_time),
    end: parseTime(app.end_time)
  }));

  // Add exceptions to booked ranges if they fall on this day
  exceptions.forEach(exc => {
    const excStartObj = new Date(exc.start_datetime);
    const excEndObj = new Date(exc.end_datetime);
    
    // Very basic day mapping (in real life, handle timezones carefully)
    let eStart = 0; // Midnight
    let eEnd = 24 * 60; // Next Midnight

    // If exception starts on the exact date, use its time
    if (excStartObj.toISOString().split('T')[0] === date) {
      eStart = excStartObj.getHours() * 60 + excStartObj.getMinutes();
    }
    // If exception ends on the exact date, use its time
    if (excEndObj.toISOString().split('T')[0] === date) {
      eEnd = excEndObj.getHours() * 60 + excEndObj.getMinutes();
    }

    bookedRanges.push({ start: eStart, end: eEnd });
  });

  // Generate slots
  let currentMins = shiftStartMins;
  
  while (currentMins + duration <= shiftEndMins) {
    const slotStart = currentMins;
    const slotEnd = currentMins + duration;

    // Check if [slotStart, slotEnd] overlaps with any booked range
    let isOverlapping = false;
    for (const range of bookedRanges) {
      // Overlap logic: newStart < existingEnd AND newEnd > existingStart
      if (slotStart < range.end && slotEnd > range.start) {
        isOverlapping = true;
        break;
      }
    }

    if (!isOverlapping) {
      // Avoid scheduling in the past if it's today
      const today = new Date();
      if (date === today.toISOString().split('T')[0]) {
        const nowMins = today.getHours() * 60 + today.getMinutes();
        if (slotStart > nowMins) {
          availableSlots.push(formatTime(slotStart));
        }
      } else {
        availableSlots.push(formatTime(slotStart));
      }
    }

    // Increment by 30 mins for the next possible slot
    currentMins += 30;
  }

  return availableSlots;
};

module.exports = {
  getAvailableSlots
};
