import * as SQLite from 'expo-sqlite';
import { DEFAULT_SAVED_COLORS } from '@/theme/colors';
import {
  ActiveTimerState,
  AppSettings,
  BackupPayload,
  DailyGoal,
  StudySession,
  Subject,
} from '@/types';
import { generateId, getLocalDateKey } from '@/utils/date';

const DB_NAME = 'focusflow.db';

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'dark',
  accentColor: '#5B5BD6',
  chartType: 'bar',
  focusDurationMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  completionSound: true,
  vibration: true,
  timerNotifications: true,
  dailyGoalSeconds: 4 * 3600, // 4 hours default
  defaultSubjectId: null,
  weekStartDay: 'monday',
};

const DEFAULT_SUBJECTS: Array<{ name: string; color: string }> = [
  { name: 'GS1', color: '#4EE1B5' },
  { name: 'Chemistry', color: '#4CB0C4' },
  { name: 'Environmental Science', color: '#2F9E7D' },
  { name: 'Geography', color: '#67B8E3' },
  { name: 'Polity', color: '#E5A96C' },
  { name: 'Sociology', color: '#B594F9' },
  { name: 'Mathematics', color: '#E0829D' },
];

let dbInstance: SQLite.SQLiteDatabase | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await initializeSchema(db);
  dbInstance = db;
  return db;
}

export function normalizeTagName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

async function initializeSchema(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS Subjects (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS Sessions (
      id TEXT PRIMARY KEY NOT NULL,
      subject_id TEXT,
      subject_name_snapshot TEXT,
      subject_color_snapshot TEXT,
      title TEXT,
      start_time INTEGER NOT NULL,
      end_time INTEGER NOT NULL,
      duration_seconds INTEGER NOT NULL,
      session_type TEXT NOT NULL,
      status TEXT NOT NULL,
      FOREIGN KEY (subject_id) REFERENCES Subjects(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_start_time ON Sessions(start_time DESC);
    CREATE INDEX IF NOT EXISTS idx_sessions_subject_id ON Sessions(subject_id);

    CREATE TABLE IF NOT EXISTS Settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE NOT NULL,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS DailyGoals (
      id TEXT PRIMARY KEY NOT NULL,
      date TEXT UNIQUE NOT NULL,
      target_seconds INTEGER NOT NULL
    );
  `);

  try {
    await db.execAsync('ALTER TABLE Sessions ADD COLUMN title TEXT;');
  } catch {
    // Column already exists
  }

  const seededRow = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM Settings WHERE key = ?',
    ['__initialized_v1']
  );

  if (!seededRow) {
    const now = Date.now();
    for (let i = 0; i < DEFAULT_SUBJECTS.length; i++) {
      const subj = DEFAULT_SUBJECTS[i];
      await db.runAsync(
        'INSERT INTO Subjects (id, name, color, created_at) VALUES (?, ?, ?, ?)',
        [generateId('subj'), subj.name, subj.color, now + i]
      );
    }
    await db.runAsync(
      'INSERT OR REPLACE INTO Settings (key, value) VALUES (?, ?)',
      ['__initialized_v1', 'true']
    );
  }

  // Safely merge any existing duplicate tags (case- and whitespace-insensitive) without losing sessions
  await mergeDuplicateSubjects(db);
}

async function mergeDuplicateSubjects(db: SQLite.SQLiteDatabase): Promise<void> {
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    color: string;
    created_at: number;
  }>('SELECT id, name, color, created_at FROM Subjects ORDER BY created_at ASC');

  const canonicalByKey = new Map<string, { id: string; name: string; color: string }>();
  const duplicates: Array<{ dupId: string; canonical: { id: string; name: string; color: string } }> = [];

  for (const row of rows) {
    const key = normalizeTagName(row.name);
    if (!key) continue;
    const existing = canonicalByKey.get(key);
    if (!existing) {
      canonicalByKey.set(key, { id: row.id, name: row.name.trim(), color: row.color });
    } else {
      duplicates.push({ dupId: row.id, canonical: existing });
    }
  }

  if (duplicates.length === 0) return;

  await db.withTransactionAsync(async () => {
    for (const { dupId, canonical } of duplicates) {
      await db.runAsync(
        'UPDATE Sessions SET subject_id = ?, subject_name_snapshot = ?, subject_color_snapshot = ? WHERE subject_id = ?',
        [canonical.id, canonical.name, canonical.color, dupId]
      );
      await db.runAsync('DELETE FROM Subjects WHERE id = ?', [dupId]);
    }
  });
}

// --- Subjects ---

export async function getAllSubjects(): Promise<Subject[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    color: string;
    created_at: number;
  }>('SELECT id, name, color, created_at FROM Subjects ORDER BY created_at ASC');
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    createdAt: r.created_at,
  }));
}

export async function createSubject(name: string, color: string): Promise<Subject> {
  const db = await getDb();
  const trimmed = name.trim().replace(/\s+/g, ' ');
  const norm = normalizeTagName(trimmed);
  if (!norm) {
    throw new Error('Tag name cannot be empty.');
  }

  const existing = await getAllSubjects();
  if (existing.some((s) => normalizeTagName(s.name) === norm)) {
    throw new Error('A tag with this name already exists.');
  }

  const subject: Subject = {
    id: generateId('subj'),
    name: trimmed,
    color,
    createdAt: Date.now(),
  };
  await db.runAsync(
    'INSERT INTO Subjects (id, name, color, created_at) VALUES (?, ?, ?, ?)',
    [subject.id, subject.name, subject.color, subject.createdAt]
  );
  return subject;
}

export async function updateSubject(id: string, name: string, color: string): Promise<void> {
  const db = await getDb();
  const trimmed = name.trim().replace(/\s+/g, ' ');
  const norm = normalizeTagName(trimmed);
  if (!norm) {
    throw new Error('Tag name cannot be empty.');
  }

  const existing = await getAllSubjects();
  if (existing.some((s) => s.id !== id && normalizeTagName(s.name) === norm)) {
    throw new Error('A tag with this name already exists.');
  }

  await db.runAsync('UPDATE Subjects SET name = ?, color = ? WHERE id = ?', [
    trimmed,
    color,
    id,
  ]);
  await db.runAsync(
    'UPDATE Sessions SET subject_name_snapshot = ?, subject_color_snapshot = ? WHERE subject_id = ?',
    [trimmed, color, id]
  );
}

export async function deleteSubject(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM Subjects WHERE id = ?', [id]);
}

// --- Sessions ---

export async function getAllSessions(): Promise<StudySession[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    subject_id: string | null;
    subject_name_snapshot: string | null;
    subject_color_snapshot: string | null;
    title: string | null;
    start_time: number;
    end_time: number;
    duration_seconds: number;
    session_type: StudySession['sessionType'];
    status: StudySession['status'];
  }>(
    `SELECT id, subject_id, subject_name_snapshot, subject_color_snapshot, title,
            start_time, end_time, duration_seconds, session_type, status
     FROM Sessions
     ORDER BY start_time DESC`
  );
  return rows.map((r) => ({
    id: r.id,
    subjectId: r.subject_id,
    subjectNameSnapshot: r.subject_name_snapshot,
    subjectColorSnapshot: r.subject_color_snapshot,
    title: r.title ?? null,
    startTime: r.start_time,
    endTime: r.end_time,
    durationSeconds: r.duration_seconds,
    sessionType: r.session_type,
    status: r.status,
  }));
}

export async function insertSessionIfNotExists(session: StudySession): Promise<boolean> {
  const db = await getDb();
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM Sessions WHERE id = ?',
    [session.id]
  );
  if (existing) {
    return false;
  }
  await db.runAsync(
    `INSERT INTO Sessions (
      id, subject_id, subject_name_snapshot, subject_color_snapshot, title,
      start_time, end_time, duration_seconds, session_type, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      session.id,
      session.subjectId,
      session.subjectNameSnapshot,
      session.subjectColorSnapshot,
      session.title ?? null,
      session.startTime,
      session.endTime,
      session.durationSeconds,
      session.sessionType,
      session.status,
    ]
  );
  return true;
}

export async function deleteSessionById(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM Sessions WHERE id = ?', [id]);
}

// --- Settings ---

export async function getSettings(): Promise<AppSettings> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM Settings'
  );
  const map = new Map<string, string>();
  for (const r of rows) {
    map.set(r.key, r.value);
  }
  const raw = map.get('app_settings');
  if (!raw) {
    return { ...DEFAULT_SETTINGS };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO Settings (key, value) VALUES (?, ?)',
    ['app_settings', JSON.stringify(settings)]
  );
}

// --- Saved Colors ---

export async function getSavedColors(): Promise<string[]> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM Settings WHERE key = ?',
    ['saved_colors']
  );
  if (!row) return [...DEFAULT_SAVED_COLORS];
  try {
    const parsed = JSON.parse(row.value);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((c): c is string => typeof c === 'string');
    }
    return [...DEFAULT_SAVED_COLORS];
  } catch {
    return [...DEFAULT_SAVED_COLORS];
  }
}

export async function saveSavedColors(colors: string[]): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO Settings (key, value) VALUES (?, ?)',
    ['saved_colors', JSON.stringify(colors)]
  );
}

// --- Active Timer State (for background & kill recovery) ---

export async function getActiveTimerState(): Promise<ActiveTimerState | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM Settings WHERE key = ?',
    ['active_timer_state']
  );
  if (!row) return null;
  try {
    return JSON.parse(row.value) as ActiveTimerState;
  } catch {
    return null;
  }
}

export async function saveActiveTimerState(state: ActiveTimerState | null): Promise<void> {
  const db = await getDb();
  if (!state) {
    await db.runAsync('DELETE FROM Settings WHERE key = ?', ['active_timer_state']);
    return;
  }
  await db.runAsync(
    'INSERT OR REPLACE INTO Settings (key, value) VALUES (?, ?)',
    ['active_timer_state', JSON.stringify(state)]
  );
}

// --- Daily Goals ---

export async function getDailyGoalForDate(
  dateKey: string,
  fallbackTargetSeconds: number
): Promise<DailyGoal> {
  const db = await getDb();
  const row = await db.getFirstAsync<{
    id: string;
    date: string;
    target_seconds: number;
  }>('SELECT id, date, target_seconds FROM DailyGoals WHERE date = ?', [dateKey]);
  if (row) {
    return {
      id: row.id,
      date: row.date,
      targetSeconds: row.target_seconds,
    };
  }
  return {
    id: `goal_${dateKey}`,
    date: dateKey,
    targetSeconds: fallbackTargetSeconds,
  };
}

export async function upsertDailyGoal(dateKey: string, targetSeconds: number): Promise<DailyGoal> {
  const db = await getDb();
  const goal: DailyGoal = {
    id: `goal_${dateKey}`,
    date: dateKey,
    targetSeconds,
  };
  await db.runAsync(
    'INSERT OR REPLACE INTO DailyGoals (id, date, target_seconds) VALUES (?, ?, ?)',
    [goal.id, goal.date, goal.targetSeconds]
  );
  return goal;
}

// --- Backup, Restore & Clear ---

export async function exportDatabaseBackup(): Promise<BackupPayload> {
  const db = await getDb();
  const subjects = await getAllSubjects();
  const sessions = await getAllSessions();
  const settings = await getSettings();
  const goalRows = await db.getAllAsync<{
    id: string;
    date: string;
    target_seconds: number;
  }>('SELECT id, date, target_seconds FROM DailyGoals');

  return {
    version: 1,
    exportedAt: Date.now(),
    subjects,
    sessions,
    settings,
    dailyGoals: goalRows.map((g) => ({
      id: g.id,
      date: g.date,
      targetSeconds: g.target_seconds,
    })),
  };
}

export async function restoreDatabaseBackup(payload: BackupPayload): Promise<void> {
  if (!payload || payload.version !== 1 || !Array.isArray(payload.subjects) || !Array.isArray(payload.sessions)) {
    throw new Error('Invalid backup file format.');
  }
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM Sessions');
    await db.runAsync('DELETE FROM Subjects');
    await db.runAsync('DELETE FROM DailyGoals');

    for (const s of payload.subjects) {
      await db.runAsync(
        'INSERT INTO Subjects (id, name, color, created_at) VALUES (?, ?, ?, ?)',
        [s.id, s.name, s.color, s.createdAt]
      );
    }

    for (const sess of payload.sessions) {
      await db.runAsync(
        `INSERT INTO Sessions (
          id, subject_id, subject_name_snapshot, subject_color_snapshot,
          start_time, end_time, duration_seconds, session_type, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          sess.id,
          sess.subjectId,
          sess.subjectNameSnapshot,
          sess.subjectColorSnapshot,
          sess.startTime,
          sess.endTime,
          sess.durationSeconds,
          sess.sessionType,
          sess.status,
        ]
      );
    }

    if (Array.isArray(payload.dailyGoals)) {
      for (const g of payload.dailyGoals) {
        await db.runAsync(
          'INSERT INTO DailyGoals (id, date, target_seconds) VALUES (?, ?, ?)',
          [g.id, g.date, g.targetSeconds]
        );
      }
    }

    if (payload.settings) {
      const merged = { ...DEFAULT_SETTINGS, ...payload.settings };
      await db.runAsync(
        'INSERT OR REPLACE INTO Settings (key, value) VALUES (?, ?)',
        ['app_settings', JSON.stringify(merged)]
      );
    }
  });
}

export async function clearAllData(): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM Sessions');
    await db.runAsync('DELETE FROM DailyGoals');
    await db.runAsync('DELETE FROM Settings WHERE key = ?', ['active_timer_state']);
  });
  await upsertDailyGoal(getLocalDateKey(Date.now()), DEFAULT_SETTINGS.dailyGoalSeconds);
}

export function buildSessionsCsv(sessions: StudySession[]): string {
  const header = ['ID', 'Date', 'Start Time', 'End Time', 'Subject', 'Type', 'Duration (seconds)', 'Status'];
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const rows = sessions.map((s) => [
    escape(s.id),
    escape(getLocalDateKey(s.startTime)),
    escape(new Date(s.startTime).toISOString()),
    escape(new Date(s.endTime).toISOString()),
    escape(s.subjectNameSnapshot ?? 'Untagged'),
    escape(s.sessionType),
    String(s.durationSeconds),
    escape(s.status),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
