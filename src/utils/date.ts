import { WeekStartDay } from '@/types';

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function getLocalDateKey(timestampMs: number): string {
  const d = new Date(timestampMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getStartOfLocalDay(timestampMs: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
}

export function getEndOfLocalDay(timestampMs: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
}

export function getStartOfLocalWeek(timestampMs: number, weekStartDay: WeekStartDay): number {
  const d = new Date(timestampMs);
  const dayOfWeek = d.getDay(); // 0 = Sun, 1 = Mon, ...
  const targetStart = weekStartDay === 'monday' ? 1 : 0;
  const diff = (dayOfWeek - targetStart + 7) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - diff, 0, 0, 0, 0).getTime();
}

export function getStartOfLocalMonth(timestampMs: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0).getTime();
}

export function getStartOfLocalYear(timestampMs: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), 0, 1, 0, 0, 0, 0).getTime();
}

export function addDays(timestampMs: number, days: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds()).getTime();
}

export function formatTimerClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatCountdownParts(totalSeconds: number): { hhmm: string; seconds: string } {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  return {
    hhmm: `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`,
    seconds: String(secs).padStart(2, '0'),
  };
}

export function formatStopwatchClock(totalMs: number): string {
  const clamped = Math.max(0, totalMs);
  const totalSeconds = Math.floor(clamped / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const tenths = Math.floor((clamped % 1000) / 100);
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatStopwatchParts(totalMs: number): { hhmm: string; ssd: string } {
  const clamped = Math.max(0, totalMs);
  const totalSeconds = Math.floor(clamped / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const tenths = Math.floor((clamped % 1000) / 100);
  return {
    hhmm: `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`,
    ssd: `${String(secs).padStart(2, '0')}.${tenths}`,
  };
}

export function formatMinutesHHMM(minutes: number): string {
  const clamped = Math.max(0, Math.round(minutes));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function formatDuration(totalSeconds: number): string {
  const secs = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(secs / 3600);
  const minutes = Math.floor((secs % 3600) / 60);
  if (hours > 0 && minutes > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  if (minutes > 0) {
    return `${minutes}m`;
  }
  return `${secs}s`;
}

export function formatHoursDecimal(totalSeconds: number): string {
  if (totalSeconds < 3600) {
    return formatDuration(totalSeconds);
  }
  const hours = totalSeconds / 3600;
  return `${hours.toFixed(1)}h`;
}

export function formatTimeOfDay(timestampMs: number): string {
  const d = new Date(timestampMs);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDateLabel(timestampMs: number): string {
  const now = Date.now();
  const key = getLocalDateKey(timestampMs);
  const todayKey = getLocalDateKey(now);
  const yesterdayKey = getLocalDateKey(addDays(now, -1));
  if (key === todayKey) return 'Today';
  if (key === yesterdayKey) return 'Yesterday';
  const d = new Date(timestampMs);
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getWeekdayName(timestampMs: number, short = false): string {
  const d = new Date(timestampMs);
  return d.toLocaleDateString([], { weekday: short ? 'short' : 'long' });
}

export function getMonthName(monthIndex: number, short = true): string {
  const d = new Date(2026, monthIndex, 1);
  return d.toLocaleDateString([], { month: short ? 'short' : 'long' });
}
