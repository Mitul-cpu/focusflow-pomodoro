import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDailyStreak,
  computeMonthlyAnalytics,
  computeSubjectStats,
  computeTodayOverview,
  computeWeeklyAnalytics,
  generateProductivityInsights,
} from '../analytics';
import { formatDuration, formatHoursDecimal, formatTimerClock, getLocalDateKey } from '../date';
import { StudySession, Subject } from '../../types';

const nowMs = new Date(2026, 11, 22, 14, 0, 0, 0).getTime(); // Dec 22, 2026 14:00 local
const dayMs = 24 * 3600 * 1000;

const subjects: Subject[] = [
  { id: 's1', name: 'Chemistry', color: '#8995FF', createdAt: nowMs - 10 * dayMs },
  { id: 's2', name: 'Mathematics', color: '#E0829D', createdAt: nowMs - 10 * dayMs },
];

const sessions: StudySession[] = [
  // Today: 2 completed focus (1500s each), 1 interrupted/stopped focus (600s), 1 completed short break (300s)
  {
    id: '1',
    subjectId: 's1',
    subjectNameSnapshot: 'Chemistry',
    subjectColorSnapshot: '#8995FF',
    startTime: nowMs - 3600 * 1000,
    endTime: nowMs - 2100 * 1000,
    durationSeconds: 1500,
    sessionType: 'focus',
    status: 'completed',
  },
  {
    id: '2',
    subjectId: 's2',
    subjectNameSnapshot: 'Mathematics',
    subjectColorSnapshot: '#E0829D',
    startTime: nowMs - 2000 * 1000,
    endTime: nowMs - 1700 * 1000,
    durationSeconds: 300,
    sessionType: 'short_break',
    status: 'completed',
  },
  {
    id: '3',
    subjectId: 's1',
    subjectNameSnapshot: 'Chemistry',
    subjectColorSnapshot: '#8995FF',
    startTime: nowMs - 1600 * 1000,
    endTime: nowMs - 100 * 1000,
    durationSeconds: 1500,
    sessionType: 'focus',
    status: 'completed',
  },
  {
    id: '4',
    subjectId: 's2',
    subjectNameSnapshot: 'Mathematics',
    subjectColorSnapshot: '#E0829D',
    startTime: nowMs - 7200 * 1000,
    endTime: nowMs - 6600 * 1000,
    durationSeconds: 600,
    sessionType: 'focus',
    status: 'interrupted',
  },
  // Yesterday: 1 completed focus
  {
    id: '5',
    subjectId: 's2',
    subjectNameSnapshot: 'Mathematics',
    subjectColorSnapshot: '#E0829D',
    startTime: nowMs - dayMs,
    endTime: nowMs - dayMs + 1500 * 1000,
    durationSeconds: 1500,
    sessionType: 'focus',
    status: 'completed',
  },
];

test('formatTimerClock, formatDuration, and formatHoursDecimal format accurately', () => {
  assert.equal(formatTimerClock(1500), '25:00');
  assert.equal(formatTimerClock(65), '01:05');
  assert.equal(formatTimerClock(0), '00:00');
  assert.equal(formatDuration(3600), '1h');
  assert.equal(formatDuration(5400), '1h 30m');
  assert.equal(formatDuration(1500), '25m');
  assert.equal(formatHoursDecimal(1500), '25m');
  assert.equal(formatHoursDecimal(5400), '1.5h');
});

test('computeTodayOverview includes stopped focus sessions in total focus time', () => {
  const today = computeTodayOverview(sessions, nowMs);
  assert.equal(today.completedFocusSessions, 2);
  assert.equal(today.totalFocusSeconds, 3600);
  assert.equal(today.averageSessionSeconds, 1200);
  assert.equal(today.totalBreakSeconds, 300);
});

test('computeDailyStreak counts consecutive local days with focused sessions', () => {
  assert.equal(computeDailyStreak(sessions, nowMs), 2);
  assert.equal(computeDailyStreak([], nowMs), 0);
});

test('computeWeeklyAnalytics aggregates 7 daily buckets', () => {
  const weekly = computeWeeklyAnalytics(sessions, 'monday', nowMs);
  assert.equal(weekly.buckets.length, 7);
  assert.equal(weekly.totalFocusSeconds, 5100);
  assert.equal(weekly.mostProductiveDayLabel, 'Tuesday');
});

test('computeMonthlyAnalytics computes consistency and totals', () => {
  const monthly = computeMonthlyAnalytics(sessions, nowMs);
  assert.equal(monthly.completedSessions, 4);
  assert.equal(monthly.totalFocusSeconds, 5100);
  assert.equal(monthly.activeDays, 2);
});

test('computeSubjectStats ranks subjects, includes stopped sessions, and uses Untagged', () => {
  const stats = computeSubjectStats(sessions, subjects);
  assert.equal(stats[0].name, 'Chemistry');
  assert.equal(stats[0].totalSeconds, 3000);
  assert.equal(stats[0].percentage, 59);
  assert.equal(stats[1].name, 'Mathematics');
  assert.equal(stats[1].totalSeconds, 2100);
  assert.equal(stats[1].percentage, 41);

  const untagged = computeSubjectStats(
    [
      {
        id: 'u1',
        subjectId: null,
        subjectNameSnapshot: null,
        subjectColorSnapshot: null,
        startTime: nowMs - 1000,
        endTime: nowMs,
        durationSeconds: 900,
        sessionType: 'focus',
        status: 'interrupted',
      },
    ],
    subjects
  );
  assert.ok(untagged.some((s) => s.name === 'Untagged' && s.totalSeconds === 900));
});

test('generateProductivityInsights does not fabricate insights on insufficient data', () => {
  assert.deepEqual(generateProductivityInsights([], subjects, 'monday', nowMs), []);
  assert.deepEqual(
    generateProductivityInsights([sessions[0]], subjects, 'monday', nowMs),
    []
  );
  const insights = generateProductivityInsights(sessions, subjects, 'monday', nowMs);
  assert.ok(insights.length >= 2);
  assert.ok(getLocalDateKey(nowMs).startsWith('2026-12-22'));
});
