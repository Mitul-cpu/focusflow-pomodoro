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
      completedFocusCount: 0,
      settings: {
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        autoStartBreaks: false,
        autoStartFocus: false,
        completionSound: true,
        vibration: true,
        timerNotifications: false,
      },
      timer: {
        status: 'idle', // 'idle' | 'running' | 'paused'
        mode: 'focus', // 'focus' | 'short_break' | 'long_break'
        durationSec: 25 * 60,
        startedAtMs: null,
        endTimeMs: null,
        pausedRemainingSec: null,
        tag: null,
      },
      sessions: createSeedSessions(),
    };
  }

  function playCompletionChime() {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [523.25, 659.25].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.16);
        gain.gain.setValueAtTime(0.001, now + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.16 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.16);
        osc.stop(now + i * 0.16 + 0.48);
      });
    } catch {
      // Ignore audio errors when autoplay is blocked
    }
  }

  function triggerCompletionAlerts(state, finishedMode, finishedTag) {
    const s = state.settings;
    if (s.completionSound) {
      playCompletionChime();
    }
    if (
      s.vibration &&
      global.navigator &&
      typeof global.navigator.vibrate === 'function' &&
      (!global.navigator.userActivation || global.navigator.userActivation.hasBeenActive)
    ) {
      try {
        global.navigator.vibrate([180, 100, 180]);
      } catch {
        // Ignore
      }
    }
    if (
      s.timerNotifications &&
      'Notification' in global &&
      global.Notification.permission === 'granted'
    ) {
      try {
        const title =
          finishedMode === 'focus'
            ? 'Focus session complete'
            : finishedMode === 'short_break'
            ? 'Short break finished'
            : 'Long break finished';
        const body =
          finishedMode === 'focus'
            ? finishedTag
              ? `Completed ${finishedTag}. Time for a break.`
              : 'Time for a break.'
            : 'Ready to focus again.';
        new global.Notification(title, { body });
      } catch {
        // Ignore
      }
    }
  }

  function getModeDurationSec(mode, settings) {
    if (mode === 'short_break') return settings.shortBreakMinutes * 60;
    if (mode === 'long_break') return settings.longBreakMinutes * 60;
    return settings.focusMinutes * 60;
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
        const finishedMode = state.timer.mode || 'focus';
        const finishedTag = state.timer.tag || state.selectedTag || 'Untagged';
        const completed = {
          id: 'sess_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          tag: finishedTag,
          type: finishedMode,
          status: 'completed',
          durationSec: state.timer.durationSec,
          startTime:
            state.timer.startedAtMs ||
            state.timer.endTimeMs - state.timer.durationSec * 1000,
          endTime: state.timer.endTimeMs,
        };
        state.sessions = [completed, ...state.sessions];

        let nextMode = 'focus';
        let autoStart = false;
        if (finishedMode === 'focus') {
          state.completedFocusCount = (state.completedFocusCount || 0) + 1;
          nextMode = state.completedFocusCount % 4 === 0 ? 'long_break' : 'short_break';
          autoStart = Boolean(state.settings.autoStartBreaks);
        } else {
          nextMode = 'focus';
          autoStart = Boolean(state.settings.autoStartFocus);
        }

        const nextDurationSec = getModeDurationSec(nextMode, state.settings);
        const now = Date.now();
        state.timer = autoStart
          ? {
              status: 'running',
              mode: nextMode,
              durationSec: nextDurationSec,
              startedAtMs: now,
              endTimeMs: now + nextDurationSec * 1000,
              pausedRemainingSec: null,
              tag: state.selectedTag,
            }
          : {
              status: 'idle',
              mode: nextMode,
              durationSec: nextDurationSec,
              startedAtMs: null,
              endTimeMs: null,
              pausedRemainingSec: null,
              tag: state.selectedTag,
            };

        saveState(state);
        triggerCompletionAlerts(state, finishedMode, finishedTag);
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
    return state.timer.durationSec || getModeDurationSec(state.timer.mode, state.settings);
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
    getModeDurationSec,
    formatClock,
    formatDuration,
  };
})(window);
