import type { WeekDay } from '../types';

export const START_HOUR = 8;
export const END_HOUR = 23;

export const HOURS: number[] = Array.from(
  { length: END_HOUR - START_HOUR + 1 },
  (_, index) => START_HOUR + index,
);

const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_FULL = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function getMondayOfWeek(referenceDate: Date = new Date()): Date {
  const date = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const jsDay = date.getDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  date.setDate(date.getDate() + diffToMonday);
  return date;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getWeekDays(weekStart: Date): WeekDay[] {
  const todayKey = toDateKey(new Date());
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart, index);
    const dateKey = toDateKey(date);
    return {
      dateKey,
      dayShort: DAY_SHORT[index],
      dayFull: DAY_FULL[index],
      dayNum: date.getDate(),
      monthShort: MONTH_SHORT[date.getMonth()],
      isToday: dateKey === todayKey,
    };
  });
}

export function isSameWeek(a: Date, b: Date): boolean {
  return toDateKey(getMondayOfWeek(a)) === toDateKey(getMondayOfWeek(b));
}

export function formatWeekRange(weekStart: Date): string {
  const weekEnd = addDays(weekStart, 6);
  const startMonth = MONTH_SHORT[weekStart.getMonth()];
  const endMonth = MONTH_SHORT[weekEnd.getMonth()];
  const startYear = weekStart.getFullYear();
  const endYear = weekEnd.getFullYear();

  if (startYear !== endYear) {
    return `${startMonth} ${weekStart.getDate()}, ${startYear} – ${endMonth} ${weekEnd.getDate()}, ${endYear}`;
  }
  if (weekStart.getMonth() !== weekEnd.getMonth()) {
    return `${startMonth} ${weekStart.getDate()} – ${endMonth} ${weekEnd.getDate()}, ${endYear}`;
  }
  return `${startMonth} ${weekStart.getDate()} – ${weekEnd.getDate()}, ${endYear}`;
}

export function formatHour(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return '12 PM';
  return `${hour - 12} PM`;
}

export function formatHourRange(hour: number): string {
  const formatDetailed = (h: number) => {
    const normalized = h % 24;
    if (normalized === 0) return '12:00 AM';
    if (normalized < 12) return `${normalized}:00 AM`;
    if (normalized === 12) return '12:00 PM';
    return `${normalized - 12}:00 PM`;
  };
  return `${formatDetailed(hour)} – ${formatDetailed(hour + 1)}`;
}

export function formatCompactRange(startHour: number, endHourExclusive: number): string {
  const to12 = (h: number) => {
    const normalized = h % 24;
    const period = normalized < 12 ? 'AM' : 'PM';
    const display = normalized % 12 === 0 ? 12 : normalized % 12;
    return { display, period };
  };

  const start = to12(startHour);
  const end = to12(endHourExclusive);

  if (start.period === end.period) {
    return `${start.display}–${end.display} ${end.period}`;
  }
  return `${start.display}${start.period.toLowerCase()}–${end.display}${end.period.toLowerCase()}`;
}
