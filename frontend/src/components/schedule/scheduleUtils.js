/**
 * Krishi Setu — Farming Schedule & Appointments Helpers
 * Pure bilingual formatters, category/type metadata, and filters tested via node --test.
 */

export const FARM_TASK_CATEGORIES = [
  { value: 'SOWING', en: 'Sowing', hi: 'बुवाई', icon: 'ri-seedling-line' },
  { value: 'IRRIGATION', en: 'Irrigation', hi: 'सिंचाई', icon: 'ri-drop-line' },
  { value: 'FERTILIZER', en: 'Fertilizer Application', hi: 'उर्वरक प्रयोग', icon: 'ri-flask-line' },
  { value: 'PEST_CONTROL', en: 'Pesticide Application', hi: 'कीटनाशक छिड़काव', icon: 'ri-bug-line' },
  { value: 'WEED_MANAGEMENT', en: 'Weed Management', hi: 'खरपतवार नियंत्रण', icon: 'ri-scissors-cut-line' },
  { value: 'HARVESTING', en: 'Harvesting', hi: 'कटाई', icon: 'ri-plant-line' },
  { value: 'SOIL_TESTING', en: 'Soil Testing', hi: 'मृदा परीक्षण', icon: 'ri-test-tube-line' },
  { value: 'CUSTOM', en: 'Custom Task', hi: 'अन्य कस्टम कार्य', icon: 'ri-edit-box-line' },
];

export const APPOINTMENT_TYPES_META = [
  { value: 'MANDI_VISIT', en: 'Mandi Visit', hi: 'मंडी यात्रा', icon: 'ri-store-2-line' },
  { value: 'EXPERT_CONSULTATION', en: 'Agri Expert Consultation', hi: 'कृषि विशेषज्ञ परामर्श', icon: 'ri-user-voice-line' },
  { value: 'OTHER', en: 'Other Appointment', hi: 'अन्य अपॉइंटमेंट', icon: 'ri-calendar-2-line' },
];

export function getTaskCategoryLabel(code, isHindi = false) {
  const found = FARM_TASK_CATEGORIES.find((c) => c.value === code);
  if (found) return isHindi ? found.hi : found.en;
  if (code === 'GENERAL') return isHindi ? 'सामान्य कार्य' : 'General';
  return code || (isHindi ? 'सामान्य' : 'General');
}

export function getAppointmentTypeLabel(type, isHindi = false) {
  const found = APPOINTMENT_TYPES_META.find((t) => t.value === type);
  if (found) return isHindi ? found.hi : found.en;
  return type || (isHindi ? 'अन्य' : 'Other');
}

export function computeTaskScheduleStatus(task, referenceDate = new Date()) {
  if (!task) return 'UPCOMING';
  if (task.completed) return 'COMPLETED';

  const istToday = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(referenceDate);

  const dueStr = task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : istToday;
  if (dueStr < istToday) return 'OVERDUE';
  return 'UPCOMING';
}

export function filterScheduleTasks(tasks = [], { status = 'ALL', category = 'ALL', date = '' } = {}, refDate = new Date()) {
  return tasks.filter((t) => {
    const st = t.scheduleStatus || computeTaskScheduleStatus(t, refDate);
    if (status === 'UPCOMING' && st !== 'UPCOMING') return false;
    if (status === 'OVERDUE' && st !== 'OVERDUE') return false;
    if (status === 'COMPLETED' && st !== 'COMPLETED') return false;
    if (status === 'PENDING' && Boolean(t.completed)) return false;

    if (category && category !== 'ALL' && t.category !== category) return false;

    if (date) {
      const taskDay = t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : '';
      if (taskDay !== date) return false;
    }

    return true;
  });
}

export function formatTimeWindow(startTime, endTime) {
  if (startTime && endTime) return `${startTime} – ${endTime}`;
  if (startTime) return startTime;
  if (endTime) return endTime;
  return '';
}

export function formatBookingHourWindow(startHour, endHour) {
  const fmt = (h) => `${String(Number(h || 0)).padStart(2, '0')}:00`;
  return `${fmt(startHour)} – ${fmt(endHour)} IST`;
}

export function getBookingStatusLabel(status, isHindi = false) {
  const map = {
    PENDING: isHindi ? 'प्रतीक्षारत' : 'Pending',
    ACCEPTED: isHindi ? 'स्वीकृत' : 'Accepted',
    IN_PROGRESS: isHindi ? 'प्रगति पर' : 'In Progress',
    COMPLETED: isHindi ? 'पूर्ण' : 'Completed',
    CANCELLED: isHindi ? 'रद्द' : 'Cancelled',
    REJECTED: isHindi ? 'अस्वीकृत' : 'Rejected',
    EXPIRED: isHindi ? 'समाप्त' : 'Expired',
  };
  return map[status] || status;
}
