import { Interview, ConflictInfo } from '../types';

export const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

export const THAI_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
];

export const THAI_DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
export const THAI_DAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

/**
 * Format YYYY-MM-DD to readable Thai string (e.g., "15 สิงหาคม 2569")
 */
export function formatThaiDate(dateStr: string, includeDayName = false): string {
  if (!dateStr) return '';
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const year = parseInt(yearStr, 10);
  const monthIdx = parseInt(monthStr, 10) - 1;
  const day = parseInt(dayStr, 10);
  const buddhistYear = year + 543;

  if (includeDayName) {
    const d = new Date(year, monthIdx, day);
    const dayName = THAI_DAYS[d.getDay()];
    return `วัน${dayName}ที่ ${day} ${THAI_MONTHS[monthIdx]} พ.ศ. ${buddhistYear}`;
  }

  return `${day} ${THAI_MONTHS[monthIdx]} ${buddhistYear}`;
}

/**
 * Format YYYY-MM-DD to short Thai string (e.g., "15 ส.ค. 69")
 */
export function formatThaiDateShort(dateStr: string): string {
  if (!dateStr) return '';
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const year = parseInt(yearStr, 10);
  const monthIdx = parseInt(monthStr, 10) - 1;
  const day = parseInt(dayStr, 10);
  const buddhistShortYear = (year + 543) % 100;
  return `${day} ${THAI_MONTHS_SHORT[monthIdx]} ${buddhistShortYear}`;
}

/**
 * Convert HH:mm to minutes from midnight
 */
export function timeToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const [hours, minutes] = timeStr.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

/**
 * Check if two time intervals overlap on the same date
 */
export function checkIntervalOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const startAMin = timeToMinutes(startA);
  const endAMin = timeToMinutes(endA);
  const startBMin = timeToMinutes(startB);
  const endBMin = timeToMinutes(endB);

  // Overlap condition for half-open intervals [start, end)
  return Math.max(startAMin, startBMin) < Math.min(endAMin, endBMin);
}

/**
 * Check if a proposed interview overlaps with any existing interview with the SAME interviewer on the same date.
 * Different interviewers are allowed to have overlapping times.
 */
export function checkTimeConflict(
  existingInterviews: Interview[],
  date: string,
  startTime: string,
  endTime: string,
  interviewerName?: string,
  excludeId?: string
): ConflictInfo {
  if (!date || !startTime || !endTime) {
    return { hasConflict: false, conflictingInterviews: [] };
  }

  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);

  if (startMin >= endMin) {
    return {
      hasConflict: true,
      conflictingInterviews: [],
      message: 'เวลาเริ่มต้นต้องน้อยกว่าเวลาสิ้นสุด'
    };
  }

  const targetInterviewer = (interviewerName || '').trim().toLowerCase();

  // Filter existing interviews on the same day for the SAME interviewer
  const sameDayInterviews = existingInterviews.filter((item) => {
    if (item.date !== date || item.id === excludeId || item.status === 'cancelled') {
      return false;
    }
    // Only check conflict if the interviewer is the same person
    if (targetInterviewer) {
      return (item.interviewerName || '').trim().toLowerCase() === targetInterviewer;
    }
    return true;
  });

  const conflicts = sameDayInterviews.filter((item) =>
    checkIntervalOverlap(startTime, endTime, item.startTime, item.endTime)
  );

  if (conflicts.length > 0) {
    const conflictNames = conflicts
      .map((c) => `${c.candidateName} (${c.startTime} - ${c.endTime} น.)`)
      .join(', ');
    const interviewerLabel = interviewerName ? ` (${interviewerName})` : '';
    return {
      hasConflict: true,
      conflictingInterviews: conflicts,
      message: `ผู้สัมภาษณ์${interviewerLabel} มีนัดสัมภาษณ์ช่วงเวลานี้แล้วกับ: ${conflictNames}`
    };
  }

  return { hasConflict: false, conflictingInterviews: [] };
}

/**
 * Generate calendar matrix for a given month & year
 */
export interface CalendarDay {
  date: string; // YYYY-MM-DD
  dayOfMonth: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  interviews: Interview[];
}

export function getMonthCalendarMatrix(
  year: number,
  month: number, // 0-11
  interviews: Interview[]
): CalendarDay[][] {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);

  const startingDayOfWeek = firstDayOfMonth.getDay(); // 0 = Sunday
  const daysInMonth = lastDayOfMonth.getDate();

  // Days in previous month
  const prevMonthLastDay = new Date(year, month, 0).getDate();

  const weeks: CalendarDay[][] = [];
  let currentWeek: CalendarDay[] = [];

  // Helper to get interviews on a given date
  const getInterviewsForDate = (dateStr: string) => {
    return interviews
      .filter((item) => item.date === dateStr)
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  };

  // 1. Fill leading days from previous month as blank/inactive cells
  for (let i = startingDayOfWeek - 1; i >= 0; i--) {
    const prevDay = prevMonthLastDay - i;
    const prevDate = new Date(year, month - 1, prevDay);
    const dateStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}-${String(prevDate.getDate()).padStart(2, '0')}`;
    
    currentWeek.push({
      date: dateStr,
      dayOfMonth: 0, // Inactive / not current month
      isCurrentMonth: false,
      isToday: false,
      interviews: [] // Do not show previous month's events in current month view
    });
  }

  // 2. Fill days of current month (show all events up to the end of this month)
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    
    currentWeek.push({
      date: dateStr,
      dayOfMonth: day,
      isCurrentMonth: true,
      isToday: dateStr === todayStr,
      interviews: getInterviewsForDate(dateStr)
    });

    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }

  // 3. Fill trailing days after end of month as blank/inactive cells
  if (currentWeek.length > 0) {
    let nextMonthDay = 1;
    while (currentWeek.length < 7) {
      const nextDate = new Date(year, month + 1, nextMonthDay);
      const dateStr = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(nextDate.getDate()).padStart(2, '0')}`;
      
      currentWeek.push({
        date: dateStr,
        dayOfMonth: 0, // Inactive / not current month
        isCurrentMonth: false,
        isToday: false,
        interviews: [] // Do not show next month's events until navigating to next month
      });
      nextMonthDay++;
    }
    weeks.push(currentWeek);
  }

  return weeks;
}

/**
 * Format and normalize online meeting URL (e.g. ensure https:// prefix)
 */
export function normalizeMeetingUrl(rawUrl?: string): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

/**
 * Determine if text is likely a meeting URL or link
 */
export function isLikelyUrl(text?: string): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  return (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.includes('meet.google.com') ||
    trimmed.includes('zoom.us') ||
    trimmed.includes('teams.microsoft.com') ||
    trimmed.includes('webex.com') ||
    trimmed.includes('.com/') ||
    trimmed.includes('.app/')
  );
}

/**
 * Check if a hex color is dark or light
 * Returns true if color is dark (requiring white text), false if light (requiring black text)
 */
export function isDarkColor(hexColor?: string): boolean {
  if (!hexColor) return true;
  let hex = hexColor.replace('#', '').trim();
  if (hex.length === 3) {
    hex = hex.split('').map((c) => c + c).join('');
  }
  if (hex.length !== 6) return true;
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  if (isNaN(r) || isNaN(g) || isNaN(b)) return true;
  // Perceived brightness formula (YIQ luminance)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b);
  return luminance < 165;
}

/**
 * Calculate how many days a position has been vacant from vacantSince until today or endDateStr
 */
export function calculateDaysVacant(vacantSinceStr: string, endDateStr?: string): number {
  if (!vacantSinceStr) return 0;
  const parts = vacantSinceStr.split('-').map(Number);
  if (parts.length < 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) return 0;
  const vacantDate = new Date(parts[0], parts[1] - 1, parts[2]);
  vacantDate.setHours(0, 0, 0, 0);

  let targetEnd = new Date();
  if (endDateStr) {
    const endParts = endDateStr.split('-').map(Number);
    if (endParts.length >= 3 && !isNaN(endParts[0]) && !isNaN(endParts[1]) && !isNaN(endParts[2])) {
      targetEnd = new Date(endParts[0], endParts[1] - 1, endParts[2]);
    }
  }
  targetEnd.setHours(0, 0, 0, 0);

  const diffTime = targetEnd.getTime() - vacantDate.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

/**
 * Week day structure for weekly schedule analytics
 */
export interface WeekDayItem {
  dateStr: string; // YYYY-MM-DD
  dayOfWeek: number; // 0=Sun, 1=Mon, ..., 6=Sat
  dayName: string; // 'วันจันทร์', 'วันอังคาร'
  shortName: string; // 'จันทร์', 'อังคาร'
  dateNumber: number; // 1, 2, 3...
  monthName: string; // 'ม.ค.', 'ส.ค.'
  formattedLabel: string; // 'จันทร์ 15 ก.ย.'
  color: string;
  isToday: boolean;
}

/**
 * Get the 7 days of a given week starting from Monday (day 1) to Sunday (day 0)
 */
export function getWeekDays(referenceDate: Date): WeekDayItem[] {
  const d = new Date(referenceDate);
  d.setHours(0, 0, 0, 0);
  const currentDayOfWeek = d.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  const distanceToMonday = currentDayOfWeek === 0 ? -6 : 1 - currentDayOfWeek;

  const monday = new Date(d);
  monday.setDate(d.getDate() + distanceToMonday);

  const dayColors: Record<number, string> = {
    1: '#eab308', // จันทร์
    2: '#ec4899', // อังคาร
    3: '#10b981', // พุธ
    4: '#f97316', // พฤหัสบดี
    5: '#0ea5e9', // ศุกร์
    6: '#8b5cf6', // เสาร์
    0: '#ef4444', // อาทิตย์
  };

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const result: WeekDayItem[] = [];

  for (let i = 0; i < 7; i++) {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    const y = day.getFullYear();
    const m = String(day.getMonth() + 1).padStart(2, '0');
    const dayNum = String(day.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${dayNum}`;
    const dayOfWeek = day.getDay();
    const thaiDayName = THAI_DAYS[dayOfWeek];
    const thaiMonthShort = THAI_MONTHS_SHORT[day.getMonth()];

    result.push({
      dateStr,
      dayOfWeek,
      dayName: `วัน${thaiDayName}`,
      shortName: thaiDayName,
      dateNumber: day.getDate(),
      monthName: thaiMonthShort,
      formattedLabel: `${thaiDayName} ${day.getDate()} ${thaiMonthShort}`,
      color: dayColors[dayOfWeek] || '#3b82f6',
      isToday: dateStr === todayStr,
    });
  }

  return result;
}

