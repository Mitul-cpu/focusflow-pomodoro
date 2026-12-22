(function (global) {
  const STORAGE_KEY = 'focusflow_mockup_state_v2';

  function createSeedSessions() {
    const now = Date.now();
    const min = 60 * 1000;
    const hr = 60 * min;
    const day = 24 * hr;

    return [
      {
        id: 'seed_1',
        tag: 'GS1',
        type: 'focus',
        status: 'completed',
        durationSec: 25 * 60,
        startTime: now - 2 * hr,
        endTime: now - 2 * hr + 25 * min,
      },
      {
        id: 'seed_2',
        tag: 'Chemistry',
        type: 'focus',
        status: 'completed',
        durationSec: 30 * 60,
        startTime: now - 4 * hr,
        endTime: now - 4 * hr + 30 * min,
      },
      {
        id: 'seed_3',
        tag: 'Polity',
        type: 'focus',
        status: 'stopped',
        durationSec: 12 * 60,
        startTime: now - 1 * day - 3 * hr,
        endTime: now - 1 * day - 3 * hr + 12 * min,
      },
      {
        id: 'seed_4',
        tag: 'GS1',
        type: 'focus',
        status: 'completed',
        durationSec: 50 * 60,
        startTime: now - 1 * day - 5 * hr,
        endTime: now - 1 * day - 5 * hr + 50 * min,
      },
      {
        id: 'seed_5',
        tag: 'Mathematics',
        type: 'focus',
        status: 'completed',
        durationSec: 45 * 60,
        startTime: now - 2 * day - 2 * hr,
        endTime: now - 2 * day - 2 * hr + 45 * min,
      },
      {
        id: 'seed_6',
        tag: 'GS1',
        type: 'focus',
        status: 'completed',
        durationSec: 50 * 60,
        startTime: now - 3 * day - 4 * hr,
        endTime: now - 3 * day - 4 * hr + 50 * min,
      },
      {
        id: 'seed_7',
        tag: 'Chemistry',
        type: 'focus',
        status: 'completed',
        durationSec: 40 * 60,
        startTime: now - 10 * day,
        endTime: now - 10 * day + 40 * min,
      },
      {
        id: 'seed_8',
        tag: 'Polity',
        type: 'focus',
        status: 'completed',
        durationSec: 60 * 60,
        startTime: now - 40 * day,
        endTime: now - 40 * day + 60 * min,
      },
    ];
  }

  function defaultState() {
    return {
      selectedTag: null,
      tags: ['GS1', 'Chemistry', 'Polity', 'Mathematics'],
      settings: {
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        autoStartBreaks: false,
        autoStartFocus: false,
        completionSound: true,
        vibration: true,
        timerNotifications: true,
      },
      timer: {
        status: 'idle', // 'idle' | 'running' | 'paused'
        mode: 'focus',
        durationSec: 25 * 60,
        startedAtMs: null,
        endTimeMs: null,
        pausedRemainingSec: null,
        tag: null,
      },
      sessions: createSeedSessions(),
    };
  }

  function loadState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const init = defaultState();
        saveState(init);
        return init;
      }
      const parsed = JSON.parse(raw);
      const def = defaultState();
      const state = {
        ...def,
        ...parsed,
        settings: { ...def.settings, ...(parsed.settings || {}) },
        timer: { ...def.timer, ...(parsed.timer || {}) },
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : def.sessions,
      };
      return syncRunningTimer(state);
    } catch {
      const init = defaultState();
      saveState(init);
      return init;
    }
  }

  function saveState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function syncRunningTimer(state) {
    if (state.timer.status === 'running' && state.timer.endTimeMs) {
      const remaining = Math.ceil((state.timer.endTimeMs - Date.now()) / 1000);
      if (remaining <= 0) {
        const completed = {
          id: 'sess_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          tag: state.timer.tag || state.selectedTag || 'Untagged',
          type: state.timer.mode,
          status: 'completed',
          durationSec: state.timer.durationSec,
          startTime: state.timer.startedAtMs || state.timer.endTimeMs - state.timer.durationSec * 1000,
          endTime: state.timer.endTimeMs,
        };
        state.sessions = [completed, ...state.sessions];
        state.timer = {
          status: 'idle',
          mode: 'focus',
          durationSec: state.settings.focusMinutes * 60,
          startedAtMs: null,
          endTimeMs: null,
          pausedRemainingSec: null,
          tag: state.selectedTag,
        };
        saveState(state);
      }
    }
    return state;
  }

  function getRemainingSeconds(state) {
    if (state.timer.status === 'running' && state.timer.endTimeMs) {
      return Math.max(0, Math.ceil((state.timer.endTimeMs - Date.now()) / 1000));
    }
    if (state.timer.status === 'paused' && state.timer.pausedRemainingSec != null) {
      return Math.max(0, state.timer.pausedRemainingSec);
    }
    return state.timer.durationSec || state.settings.focusMinutes * 60;
  }

  function formatClock(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.round(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0 && m > 0) return h + 'h ' + m + 'm';
    if (h > 0) return h + 'h';
    if (m > 0) return m + 'm';
    return s + 's';
  }

  global.FocusStore = {
    loadState,
    saveState,
    syncRunningTimer,
    getRemainingSeconds,
    formatClock,
    formatDuration,
  };
})(window);
