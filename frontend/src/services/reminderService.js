import api from './api';

export const getReminders = async () => {
  const response = await api.get('/reminders');
  return response.data;
};

export const getUpcomingBanner = async () => {
  const response = await api.get('/reminders/upcoming-banner');
  return response.data;
};

export const sendReminder = async (appointmentId, channel = 'email') => {
  const response = await api.post(`/reminders/${appointmentId}/send`, { channel });
  return response.data;
};

export const markAsRead = async (id) => {
  const response = await api.patch(`/reminders/${id}/read`);
  return response.data;
};

export const markAllRead = async () => {
  const response = await api.patch('/reminders/read-all');
  return response.data;
};

export const deleteReminder = async (id) => {
  const response = await api.delete(`/reminders/${id}`);
  return response.data;
};

// Admin: Send reminder to any appointment (bypasses customer ownership check)
export const adminSendReminder = async (appointmentId, channel = 'email') => {
  const response = await api.post(`/reminders/admin/${appointmentId}/send`, { channel });
  return response.data;
};

// Admin: Get overview of all upcoming appointments with reminder status
export const getAdminReminderOverview = async () => {
  const response = await api.get('/reminders/admin/overview');
  return response.data;
};

export const getGoogleCalendarUrl = (app) => {
  if (!app) return 'https://calendar.google.com';
  const dateStr = typeof app.appointment_date === 'string'
    ? app.appointment_date.split('T')[0]
    : new Date(app.appointment_date).toISOString().split('T')[0];
  const [startH, startM] = (app.start_time || '10:00:00').split(':');
  const dur = app.duration_minutes || 60;
  const startMins = parseInt(startH, 10) * 60 + parseInt(startM, 10);
  const endMins = startMins + dur;
  const endH = Math.floor(endMins / 60);
  const endM = (endMins % 60).toString().padStart(2, '0');

  const cleanDate = dateStr.replace(/-/g, '');
  const startIso = `${cleanDate}T${startH.padStart(2, '0')}${startM.padStart(2, '0')}00`;
  const endIso = `${cleanDate}T${endH.toString().padStart(2, '0')}${endM}00`;

  const title = encodeURIComponent(`Salon Moods: ${app.service_name} with ${app.stylist_name}`);
  const details = encodeURIComponent(
    `Salon Moods Appointment Reminder\nService: ${app.service_name}\nStylist: ${app.stylist_name}\nDuration: ${dur} mins\nAtelier: Manhattan Flagship (Suite 4)`
  );
  const location = encodeURIComponent('Salon Moods Atelier, Manhattan Flagship (Suite 4)');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startIso}/${endIso}&details=${details}&location=${location}`;
};
