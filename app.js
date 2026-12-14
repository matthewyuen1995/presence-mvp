/* Presence — Personal MVP Application Controller */
(() => {
  'use strict';

  const { DIMENSIONS, Aura, drawCompass } = window.PresenceVisuals;
  const Sound = window.PresenceSound;
  const Sensors = window.PresenceSensors;
  const {
    POLARITIES,
    PRACTICES,
    ROOMS,
    LISTENING_LINES,
    READ_PROMPTS,
    evaluateBaseline,
    recommendToday
  } = window.PresenceActivities;

  const $ = sel => document.querySelector(sel);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dayKey = (d = new Date()) =>
    d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parseDay = k => {
    const [y, m, d] = k.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const fmtTime = s => {
    const sec = Math.max(0, Math.ceil(s));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  };

  /* ---------- Persistent Personal State ---------- */
  const STORAGE_KEY = 'presence-personal-mvp-v1';
  const defaultState = () => ({
    v: 1,
    baselineRead: null,
    latestRead: null,
    readHistory: [],
    arrival: 'auto', // 'auto' | 'tight' | 'flat' | 'steady'
    sessions: [],
    roomLogs: [],
    notes: [],
    prefs: {
      look: 'auto', // 'auto' | 'day' | 'dawn' | 'dusk' | 'night'
      voiceGuide: true,
      shortMode: false,
      goalDim: 'auto'
    }
  });

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (raw && raw.v === 1) {
        const def = defaultState();
        return Object.assign(def, raw, { prefs: Object.assign(def.prefs, raw.prefs || {}) });
      }
    } catch (e) {}
    return defaultState();
  }

  let S = loadState();
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(S));
    } catch (e) {}
  }

  /* ---------- Time-of-Day Theme ---------- */
  let lightsOverride = '';
  function sunPhase() {
    const h = new Date().getHours();
    return h >= 5 && h < 9 ? 'dawn' : h >= 9 && h < 17 ? 'day' : h >= 17 && h < 21 ? 'dusk' : 'night';
  }
  function applyLook() {
    const p = S.prefs.look === 'auto' ? sunPhase() : S.prefs.look;
    const root = document.documentElement;
    root.dataset.phase = p;
    if (lightsOverride) root.dataset.lights = lightsOverride;
    else delete root.dataset.lights;
    const isDark = Boolean(lightsOverride) || p === 'dusk' || p === 'night';
    Aura.set({ dark: isDark ? 1 : 0 });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim() || '#F4F1EA';
  }
  setInterval(applyLook, 60000);

  function dayNumber() {
    const first = S.baselineRead ? new Date(S.baselineRead.at) : new Date();
    return Math.max(1, Math.round((parseDay(dayKey()) - parseDay(dayKey(first))) / 86400000) + 1);
  }
  function auraSaturation() {
    return clamp(0.46 + S.sessions.length * 0.06, 0.46, 0.98);
  }
  function currentScores() {
    const r = S.latestRead || S.baselineRead;
    if (!r) return { body: 0.5, breath: 0.5, voice: 0.5, attention: 0.5 };
    // Nudge dimensions gently upward with completed sessions so practice visibly lets colour through
    const counts = { body: 0, breath: 0, voice: 0, attention: 0 };
    for (const sess of S.sessions) {
      if (counts[sess.dim] !== undefined) counts[sess.dim]++;
    }
    return {
      body: clamp(r.scores.body + Math.min(0.16, counts.body * 0.025), 0.22, 0.96),
      breath: clamp(r.scores.breath + Math.min(0.16, counts.breath * 0.025), 0.22, 0.96),
      voice: clamp(r.scores.voice + Math.min(0.16, counts.voice * 0.025), 0.22, 0.96),
      attention: clamp(r.scores.attention + Math.min(0.16, counts.attention * 0.025), 0.22, 0.96)
    };
  }

  /* ---------- Icons ---------- */
  const ICON_GEAR = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  const ICON_BACK = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const auraSlot = (size = 200, ring = true, inner = '') =>
    `<div class="aura" data-aura data-ring="${ring ? '1' : '0'}" style="width:${size}px;height:${size}px;max-width:100%">${inner ? `<div class="mid">${inner}</div>` : ''}</div>`;

  /* ---------- Transient UI State ---------- */
  const view = $('#view');
  const tabs = $('#tabs');
  const sheetRoot = $('#sheetRoot');

  let route = S.baselineRead ? 'today' : 'welcome';
  let routeArg = {};
  let activeCleanup = null; // Cleanup live camera/mic/timers on navigation

  // Calibration & Read flow state
  let cal = {
    tendency: 'tight', // 'tight' | 'flat' | 'balanced'
    breath: 'high',    // 'low' | 'high' | 'held' | 'shallow'
    attention: 'self', // 'stay' | 'self' | 'flat'
    voice: 'rush',     // 'steady' | 'rush' | 'quiet'
    useCamera: true,
    isReRead: false,
    promptIdx: 0,
    capturing: false,
    error: ''
  };

  // Rooms & Practice filter state
  let selectedRoomId = ROOMS[0].id;
  let practiceDimFilter = 'all'; // 'all' | 'body' | 'breath' | 'voice' | 'attention'
  let practicePolFilter = 'all'; // 'all' | 'release' | 'heat' | 'tonus'

  // Active guided session state
  let sessionState = null;

  // Listening lab state
  let listenLab = { phase: 'idle', idx: 0, beat: 3, reps: 0 };

  // Notice reflection state
  let noticeDraft = { chips: [], text: '', dim: 'body', fromTitle: '' };

  // Audio playback & Android PWA install prompt state
  let activeAudioEl = null;
  let deferredInstallPrompt = null;
  let installDismissed = false;

  function isStandaloneApp() {
    return (
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true
    );
  }

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstallPrompt = e;
    render();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    installDismissed = true;
    render();
  });

  function installBannerHtml() {
    if (isStandaloneApp() || installDismissed) return '';
    if (!deferredInstallPrompt && !/Android/i.test(navigator.userAgent || '')) return '';
    return `
      <div class="install-card">
        <div class="stack-sm" style="flex:1">
          <p style="font-weight:600;font-size:14.5px">Install Presence as an Android app</p>
          <p class="tiny muted">${deferredInstallPrompt
            ? 'Adds Presence to your app drawer and caches everything for offline morning use.'
            : 'In Chrome on Android, tap ⋮ (top right) → “Install app” for full-screen offline access.'}</p>
        </div>
        <div class="row" style="gap:6px;flex:none">
          ${deferredInstallPrompt ? `<button class="btn sm" type="button" data-act="triggerInstall">Install</button>` : ''}
          <button class="btn quiet sm" style="padding:0 6px;min-height:32px" type="button" data-act="dismissInstall" aria-label="Dismiss">✕</button>
        </div>
      </div>
    `;
  }

  async function runCleanup() {
    if (Sensors.startLiveRead.activeCancel) {
      await Sensors.startLiveRead.activeCancel().catch(() => {});
      Sensors.startLiveRead.activeCancel = null;
    }
    if (activeCleanup) {
      const fn = activeCleanup;
      activeCleanup = null;
      await Promise.resolve(fn()).catch(() => {});
    }
    if (activeAudioEl) {
      try { activeAudioEl.pause(); } catch (e) {}
      activeAudioEl = null;
    }
    Sound.hush();
    Sound.keepAwake(false);
    lightsOverride = '';
  }

  async function navigate(nextRoute, arg = {}, fromPop = false) {
    await runCleanup();
    const prevRoute = route;
    route = nextRoute;
    routeArg = arg;
    if (!fromPop && prevRoute !== nextRoute) {
      try { history.pushState({ route: nextRoute, arg }, ''); } catch (e) {}
    }
    render();
    window.scrollTo(0, 0);
  }

  function render() {
    const fn = SCREENS[route] || SCREENS.today;
    view.innerHTML = fn();
    const mainTabs = ['today', 'rooms', 'practice', 'proof'];
    const showTabs = Boolean(S.baselineRead) && mainTabs.includes(route);
    tabs.hidden = !showTabs;
    view.classList.toggle('has-tabs', showTabs);
    for (const btn of tabs.querySelectorAll('button[data-nav]')) {
      btn.setAttribute('aria-current', btn.dataset.nav === route ? 'page' : 'false');
    }

    const slot = view.querySelector('[data-aura]');
    if (slot) {
      Aura.set({ ring: slot.dataset.ring === '0' ? 0 : 1 });
      Aura.mount(slot);
    }
    applyLook();
    if (AFTER[route]) AFTER[route]();
  }

  const SCREENS = {};
  const AFTER = {};
  const ACTIONS = {};

  /* =========================================================================
     1. ONBOARDING & LIVE 20-SECOND SENSOR READ (OR 15s RE-READ)
     ========================================================================= */
  SCREENS.welcome = () => {
    Aura.set({ w: [0.25, 0.25, 0.25, 0.25], sat: 0.35, spread: 1, dim: 1 });
    return `
      ${installBannerHtml()}
      ${auraSlot(250)}
      <div class="stack">
        <p style="font-size:17px;line-height:1.45">A room reads your body, breath, voice, and attention long before any scripted line lands.</p>
        <h1 class="big">How you show up can be trained.</h1>
        <p class="muted">Presence spots whether you are carrying excess tension or running low on postural and vocal heat — then guides short phone-down practices and pre-room resets.</p>
      </div>
      <div class="spacer"></div>
      <div class="stack">
        <button class="btn" type="button" data-act="startOnboarding">Take your 20-second baseline read</button>
        <button class="btn quiet" type="button" data-act="quickStartNoSensors">Skip camera &amp; mic — start from a 30-second self-check</button>
      </div>
      <p class="tiny muted" style="text-align:center">100% on-device processing. No raw video is stored or uploaded.</p>
    `;
  };

  ACTIONS.startOnboarding = () => {
    cal.isReRead = false;
    cal.useCamera = true;
    cal.error = '';
    navigate('calibrate');
  };

  ACTIONS.quickStartNoSensors = () => {
    cal.isReRead = false;
    cal.useCamera = false;
    navigate('calibrate', { selfOnly: true });
  };

  SCREENS.calibrate = () => {
    Aura.set({ w: [0.26, 0.24, 0.26, 0.24], sat: 0.45, spread: 1, dim: 1 });
    const selfOnly = Boolean(routeArg.selfOnly);
    const optBtn = (field, val, label) =>
      `<button type="button" class="pill" data-act="setCal" data-field="${field}" data-val="${val}" aria-pressed="${cal[field] === val}">${label}</button>`;

    return `
      <div class="top">
        <button class="icon-btn" type="button" data-act="backFromCal" aria-label="Back">${ICON_BACK}</button>
        <span class="top-meta">Step 1 of 2 · Internal state</span>
      </div>
      <h1>Three things only you can feel from inside.</h1>
      <p class="muted small">Presence fails on two sides: over-bracing with tension, or under-activating with low energy. Answer for how you usually arrive.</p>

      <div class="card">
        <p style="font-weight:600">1. Under pressure or late in a workday, how do you tend to drift?</p>
        <div class="pills">
          ${optBtn('tendency', 'tight', 'Tight & braced (jaw, neck, rushed)')}
          ${optBtn('tendency', 'flat', 'Flat & low-heat (slumped, quiet)')}
          ${optBtn('tendency', 'balanced', 'Depends on the room')}
        </div>
      </div>

      <div class="card">
        <p style="font-weight:600">2. When eyes turn to you, your breath usually…</p>
        <div class="pills">
          ${optBtn('breath', 'high', 'Climbs into my chest')}
          ${optBtn('breath', 'held', 'Holds or locks')}
          ${optBtn('breath', 'shallow', 'Feels shallow & tired')}
          ${optBtn('breath', 'low', 'Stays low & easy')}
        </div>
      </div>

      <div class="card">
        <p style="font-weight:600">3. In conversation or speaking to a group, your attention…</p>
        <div class="pills">
          ${optBtn('attention', 'self', 'Watches myself from inside')}
          ${optBtn('attention', 'flat', 'Feels muted after screen hours')}
          ${optBtn('attention', 'stay', 'Stays outward with people')}
        </div>
      </div>

      ${selfOnly ? `
        <div class="card">
          <p style="font-weight:600">4. Without microphone read, how does your voice behave under pressure?</p>
          <div class="pills">
            ${optBtn('voice', 'rush', 'Speeds up or tightens')}
            ${optBtn('voice', 'quiet', 'Goes quiet or loses power')}
            ${optBtn('voice', 'steady', 'Holds fairly steady')}
          </div>
        </div>
      ` : ''}

      <div class="spacer"></div>
      ${selfOnly
        ? `<button class="btn" type="button" data-act="finishSelfOnly">Build my presence shape</button>`
        : `<button class="btn" type="button" data-act="goCapture">Continue to 20-second voice &amp; posture read</button>
           <button class="btn quiet" type="button" data-act="finishSelfOnly">Skip sensors — build from these answers</button>`
      }
    `;
  };

  ACTIONS.backFromCal = () => navigate(S.baselineRead ? 'today' : 'welcome');
  ACTIONS.setCal = el => {
    cal[el.dataset.field] = el.dataset.val;
    render();
  };
  ACTIONS.finishSelfOnly = () => {
    completeRead({ voice: null, pose: null, audioBlob: null });
  };
  ACTIONS.goCapture = () => {
    cal.error = '';
    cal.capturing = false;
    navigate('capture');
  };

  SCREENS.capture = () => {
    const dur = cal.isReRead ? 15 : 18;
    const prompt = READ_PROMPTS[cal.promptIdx % READ_PROMPTS.length];
    Aura.set({ w: [0.28, 0.24, 0.24, 0.24], sat: 0.55, spread: 1, dim: 1 });

    return `
      <div class="top">
        <button class="icon-btn" type="button" data-act="cancelCapture" aria-label="Back">${ICON_BACK}</button>
        <span class="top-meta">${cal.isReRead ? '15-second re-read · Test your shift' : 'Step 2 of 2 · Live sensor read'}</span>
      </div>

      <div class="stack-sm">
        <h1>${cal.isReRead ? 'Test your shift.' : 'Twenty seconds, natural voice.'}</h1>
        <p class="muted small">${cal.useCamera
          ? 'Set your laptop or phone at chest/eye level so your head and shoulders are visible, or switch to voice-only below.'
          : 'Hand-held voice read: hold your device comfortably and speak naturally.'}</p>
      </div>

      <div class="pills">
        <button type="button" class="pill" data-act="toggleCamMode" data-cam="1" aria-pressed="${cal.useCamera}">Camera + microphone</button>
        <button type="button" class="pill" data-act="toggleCamMode" data-cam="0" aria-pressed="${!cal.useCamera}">Voice-only (hand-held)</button>
      </div>

      ${cal.useCamera ? `
        <div class="camera-box">
          <video id="readVideo" playsinline muted></video>
          <div class="camera-guide">
            <div class="row">
              <span id="capturePhaseBadge">Ready · Head &amp; shoulders in frame</span>
              <span id="captureTimer" style="font-variant-numeric:tabular-nums;font-weight:600">${dur}s</span>
            </div>
            <div class="tiny" id="captureMotionHint">First 5s: stand or sit tall and breathe once. Then speak naturally.</div>
          </div>
        </div>
      ` : `
        <div class="card tint" style="align-items:center;text-align:center;padding:24px 18px">
          ${auraSlot(120)}
          <p style="font-weight:600" id="capturePhaseBadge">Microphone ready · ${dur} seconds</p>
          <p class="small muted" id="captureTimer">${dur}s</p>
        </div>
      `}

      <div class="stack-sm">
        <div class="row tiny muted">
          <span>Live voice level</span>
          <button type="button" class="btn quiet sm" style="min-height:26px;padding:0 6px" data-act="nextPrompt">Different prompt ↻</button>
        </div>
        <div class="meter"><i id="liveMicBar"></i></div>
      </div>

      <div class="card">
        <span class="tiny muted">Prompt to speak aloud</span>
        <p style="font-weight:500">${esc(prompt)}</p>
      </div>

      ${cal.error ? `<div class="card" style="border-color:var(--fire)"><p class="small" style="color:var(--fire)">${esc(cal.error)}</p></div>` : ''}

      <div class="spacer"></div>
      <div class="stack">
        <button class="btn" id="startCaptureBtn" type="button" data-act="beginLiveCapture" ${cal.capturing ? 'disabled' : ''}>
          ${cal.capturing ? 'Listening & reading…' : `Start ${dur}-second read`}
        </button>
        <label class="btn ghost" for="uploadClipInput" tabindex="0" style="${cal.capturing ? 'pointer-events:none;opacity:0.4' : ''}">
          Or upload an existing audio / video clip
        </label>
        <input id="uploadClipInput" class="vh" type="file" accept="audio/*,video/*" />
      </div>
    `;
  };

  AFTER.capture = () => {
    const inp = $('#uploadClipInput');
    if (inp) {
      inp.addEventListener('change', async () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        cal.error = '';
        const btn = $('#startCaptureBtn');
        if (btn) { btn.disabled = true; btn.textContent = 'Analysing uploaded clip…'; }
        try {
          const res = await Sensors.analyseMediaFile(f);
          if (!res.voice) {
            cal.error = 'Could not detect at least 3 seconds of clear speech in that file. Try speaking slightly closer to the mic.';
            render();
            return;
          }
          completeRead({ voice: res.voice, pose: res.pose, audioBlob: f });
        } catch (err) {
          cal.error = 'Could not decode that media file. Try live microphone capture or another clip.';
          render();
        }
      });
    }
  };

  ACTIONS.cancelCapture = () => navigate(S.baselineRead ? (cal.isReRead ? 'proof' : 'today') : 'calibrate');
  ACTIONS.toggleCamMode = el => {
    if (cal.capturing) return;
    cal.useCamera = el.dataset.cam === '1';
    render();
  };
  ACTIONS.nextPrompt = () => {
    if (cal.capturing) return;
    cal.promptIdx++;
    render();
  };

  ACTIONS.beginLiveCapture = async () => {
    if (cal.capturing) return;
    Sound.unlockAudio();
    cal.capturing = true;
    cal.error = '';
    const dur = cal.isReRead ? 15 : 18;
    const btn = $('#startCaptureBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Reading… stay natural'; }

    try {
      const videoEl = $('#readVideo');
      const res = await Sensors.startLiveRead({
        useCamera: cal.useCamera,
        durationSec: dur,
        videoEl,
        onTick({ left, phase, liveLevel, cameraActive }) {
          const bar = $('#liveMicBar');
          if (bar) bar.style.width = Math.round(liveLevel * 100) + '%';
          const tm = $('#captureTimer');
          if (tm) tm.textContent = Math.ceil(left) + 's';
          const badge = $('#capturePhaseBadge');
          if (badge) {
            if (dur >= 16 && phase === 'still') {
              badge.textContent = cameraActive ? 'Hold calm stillness — take one easy breath…' : 'Take one easy breath before speaking…';
            } else {
              badge.textContent = 'Speak naturally to the prompt now…';
            }
          }
        }
      });

      cal.capturing = false;
      if (!res) return; // Cancelled
      if (!res.voice) {
        cal.error = 'We didn’t catch enough clear speech to measure your voice. Speak at normal conversational volume for at least 6 seconds, or use self-check.';
        render();
        return;
      }
      await completeRead(res);
    } catch (err) {
      cal.capturing = false;
      cal.error = 'Microphone or camera permission was blocked. Allow mic access in your browser address bar, or switch to self-check.';
      render();
    }
  };

  async function completeRead({ voice, pose, audioBlob }) {
    const prevAnswers = S.baselineRead?.answers || {};
    const answers = {
      tendency: cal.tendency || prevAnswers.tendency || 'balanced',
      breath: cal.breath || prevAnswers.breath || 'high',
      attention: cal.attention || prevAnswers.attention || 'self',
      voice: cal.voice || prevAnswers.voice || 'rush'
    };

    const evaluated = evaluateBaseline({ voice, pose, answers });
    const record = {
      at: Date.now(),
      day: dayKey(),
      scores: evaluated.scores,
      notes: evaluated.notes,
      polarity: evaluated.polarity,
      voiceMetrics: voice || null,
      poseMetrics: pose || null,
      answers
    };

    if (!S.baselineRead) {
      S.baselineRead = record;
      S.latestRead = record;
      if (audioBlob) await Sensors.ClipVault.save('baseline', audioBlob, { at: record.at });
    } else {
      S.latestRead = record;
    }
    if (audioBlob) {
      await Sensors.ClipVault.save('latest', audioBlob, { at: record.at });
      if (!S.baselineRead?.voiceMetrics) {
        await Sensors.ClipVault.save('baseline', audioBlob, { at: record.at });
      }
    }

    S.readHistory.push(record);
    if (S.readHistory.length > 25) S.readHistory = S.readHistory.slice(-25);
    saveState();
    Sound.chime();
    navigate('readResult', { justReRead: cal.isReRead });
  }

  SCREENS.readResult = () => {
    const r = S.latestRead || S.baselineRead;
    if (!r) return SCREENS.welcome();
    const pol = POLARITIES[r.polarity] || POLARITIES.release;
    const isReRead = Boolean(routeArg.justReRead);
    const rec = recommendToday(S);

    Aura.set({ w: Aura.weightsFromScores(r.scores), sat: auraSaturation(), spread: 1, dim: 1 });

    const vm = r.voiceMetrics;
    const pm = r.poseMetrics;

    return `
      <div class="top">
        <span class="top-meta">${isReRead ? 'Updated sensor read' : 'Your baseline read · Kept on this device'}</span>
        ${isReRead ? `<button class="btn quiet sm" type="button" data-nav="proof">Compare in Proof →</button>` : ''}
      </div>

      <div class="row">
        <div class="stack-sm">
          <span class="badge">${esc(pol.badge)}</span>
          <h1 class="big">${esc(pol.title)}.</h1>
        </div>
        ${auraSlot(112)}
      </div>

      <p class="muted">${esc(pol.summary)} ${esc(pol.principle)}</p>

      <div class="card">
        <div class="row">
          <span class="small" style="font-weight:600">Your 4-dimension presence shape</span>
          ${isReRead && S.baselineRead !== r ? `<span class="tiny muted">Dashed = Day 1 baseline</span>` : `<span class="tiny muted">Starting footprint</span>`}
        </div>
        <canvas id="resultCompass" style="width:100%;max-width:320px;margin:0 auto;display:block"></canvas>
      </div>

      ${(vm || pm) ? `
        <div class="metric-grid">
          ${vm ? `
            <div class="metric-box">
              <span class="tiny muted">Pitch &amp; melody</span>
              <strong>${vm.f0Median} Hz · ${vm.stSD} st</strong>
              <span class="tiny muted">${vm.stSD < 1.85 ? 'Narrow band' : 'Expressive range'}</span>
            </div>
            <div class="metric-box">
              <span class="tiny muted">Pace &amp; pauses</span>
              <strong>${vm.syllableRate} syl/s · ${Math.round(vm.pauseRatio * 100)}%</strong>
              <span class="tiny muted">${vm.pauseRatio >= 0.11 ? 'Clean pause space' : 'Few pauses'}</span>
            </div>
            <div class="metric-box">
              <span class="tiny muted">Chest warmth &amp; drive</span>
              <strong>${Math.round(vm.warmthScore * 100)}% · ${vm.dynamicHeadroomDb} dB</strong>
              <span class="tiny muted">${vm.flags.isLowEnergy ? 'Needs air heat' : 'Solid air cushion'}</span>
            </div>
            <div class="metric-box">
              <span class="tiny muted">Vocal stability &amp; landings</span>
              <strong>${vm.jitterPct}% jitter · ${Math.round(vm.landingRatio * 100)}% ↓</strong>
              <span class="tiny muted">${vm.flags.isStrained ? 'Mild throat grip' : 'Unstrained folds'}</span>
            </div>
          ` : ''}
          ${pm ? `
            <div class="metric-box" style="grid-column:span 2">
              <span class="tiny muted">Camera carriage &amp; stillness</span>
              <strong>${Math.round(pm.stillnessScore * 100)}% stillness${pm.shoulderHike ? ' · Subtle shoulder lift detected on speech onset' : ' · Steady shoulder line'}</strong>
            </div>
          ` : ''}
        </div>
      ` : ''}

      <div class="list">
        <div class="obs-row">
          <span class="obs-key"><span class="dot" style="background:var(--earth)"></span>Body</span>
          <span>${esc(r.notes.body)}</span>
        </div>
        <div class="obs-row">
          <span class="obs-key"><span class="dot" style="background:var(--air)"></span>Breath</span>
          <span>${esc(r.notes.breath)}</span>
        </div>
        <div class="obs-row">
          <span class="obs-key"><span class="dot" style="background:var(--fire)"></span>Voice</span>
          <span>${esc(r.notes.voice)}</span>
        </div>
        <div class="obs-row">
          <span class="obs-key"><span class="dot" style="background:var(--water)"></span>Connection</span>
          <span>${esc(r.notes.attention)}</span>
        </div>
      </div>

      <div class="card tint">
        <span class="tiny muted">Recommended first shift (${esc(rec.primary.tag)})</span>
        <p style="font-weight:600">${esc(rec.primary.title)} · 90-second quick feel</p>
        <p class="small muted">${esc(rec.primary.subtitle)}</p>
      </div>

      <div class="stack">
        <button class="btn" type="button" data-act="tryFirstShift" data-id="${esc(rec.primary.id)}">Try 90-second shift right now</button>
        <button class="btn ghost" type="button" data-nav="${isReRead ? 'proof' : 'today'}">${isReRead ? 'See Before vs. After comparison' : 'Go to Today dashboard'}</button>
      </div>
    `;
  };

  AFTER.readResult = () => {
    const r = S.latestRead || S.baselineRead;
    const compare = routeArg.justReRead && S.baselineRead && S.baselineRead !== r ? S.baselineRead.scores : null;
    drawCompass($('#resultCompass'), r.scores, compare);
  };

  ACTIONS.tryFirstShift = el => {
    const prac = PRACTICES.find(p => p.id === el.dataset.id) || PRACTICES[0];
    startPracticeSession(prac, { forceQuick: true });
  };

  /* =========================================================================
     2. TAB 1 — TODAY (ARRIVAL CHECK + BI-DIRECTIONAL PRESCRIPTION)
     ========================================================================= */
  SCREENS.today = () => {
    if (!S.baselineRead) return SCREENS.welcome();
    const rec = recommendToday(S);
    const scores = currentScores();
    Aura.set({ w: Aura.focusElement(rec.primary.el), sat: auraSaturation(), spread: 1, dim: 1 });

    const arrivalBtn = (val, label) =>
      `<button type="button" class="pill" data-act="setArrival" data-val="${val}" aria-pressed="${S.arrival === val}">${label}</button>`;

    const dimMeta = Object.values(DIMENSIONS).find(d => d.key === rec.primary.dim) || DIMENSIONS.earth;
    const durMin = S.prefs.shortMode ? '90 sec' : `${rec.primary.minutes} min`;
    const todaySessions = S.sessions.filter(s => s.day === dayKey()).length;

    return `
      <div class="top">
        <span class="top-meta">Day ${dayNumber()} · ${esc(rec.polInfo.shortTitle)}${todaySessions ? ` · ${todaySessions} done today` : ''}</span>
        <button class="icon-btn" type="button" data-act="openSettings" aria-label="Settings">${ICON_GEAR}</button>
      </div>

      ${installBannerHtml()}

      ${auraSlot(190)}

      <div class="stack-sm">
        <h1>Come back into your body.</h1>
        <p class="muted small">How is your system arriving right now?</p>
      </div>

      <div class="pills scroll" role="group" aria-label="Current arrival state">
        ${arrivalBtn('auto', 'From my sensor read')}
        ${arrivalBtn('tight', 'Tight or wired')}
        ${arrivalBtn('flat', 'Flat or low-heat')}
        ${arrivalBtn('steady', 'Steady & ready')}
      </div>

      <div class="card highlight">
        <div class="row">
          <span class="badge"><span class="dot" style="background:${dimMeta.hex}"></span>${esc(rec.primary.tag)} · ${esc(dimMeta.short)}</span>
          <span class="tiny muted">${durMin} · Phone down</span>
        </div>
        <h2>${esc(rec.primary.title)}</h2>
        <p class="small muted">${esc(rec.why)}</p>
        <div class="row" style="margin-top:6px">
          <button class="btn" type="button" data-act="openPractice" data-id="${esc(rec.primary.id)}">Start — set phone down</button>
        </div>
      </div>

      <div class="card">
        <div class="row">
          <div class="stack-sm">
            <span class="tiny muted">Alternative today (${esc(rec.secondary.tag)})</span>
            <p style="font-weight:600">${esc(rec.secondary.title)} · ${rec.secondary.minutes} min</p>
          </div>
          <button class="btn soft sm" type="button" data-act="openPractice" data-id="${esc(rec.secondary.id)}">Open</button>
        </div>
      </div>

      <div class="row" style="gap:8px">
        <button class="btn ghost sm" style="flex:1" type="button" data-act="launchReRead">Take 15s re-read</button>
        <button class="btn ghost sm" style="flex:1" type="button" data-nav="rooms">Prep for a room →</button>
      </div>
    `;
  };

  ACTIONS.setArrival = el => {
    S.arrival = el.dataset.val;
    saveState();
    render();
  };

  ACTIONS.openPractice = el => {
    const p = PRACTICES.find(x => x.id === el.dataset.id);
    if (p) startPracticeSession(p);
  };

  ACTIONS.launchReRead = () => {
    cal.isReRead = true;
    cal.error = '';
    cal.capturing = false;
    navigate('capture');
  };

  /* =========================================================================
     3. TAB 2 — BEFORE A ROOM (ONE-OFF RESETS + WALK-IN CUE + CARRYOVER LOG)
     ========================================================================= */
  SCREENS.rooms = () => {
    const room = ROOMS.find(r => r.id === selectedRoomId) || ROOMS[0];
    const scores = currentScores();
    Aura.set({ w: Aura.focusElement(room.el), sat: auraSaturation(), spread: 1, dim: 1 });

    return `
      <div class="top">
        <span class="top-meta">One-off situational resets</span>
        <button class="icon-btn" type="button" data-act="openSettings" aria-label="Settings">${ICON_GEAR}</button>
      </div>

      <div class="stack-sm">
        <h1>Before you walk in.</h1>
        <p class="muted small">Match your physical and vocal energy to the room you are about to enter.</p>
      </div>

      <div class="pills scroll" role="group" aria-label="Select room situation">
        ${ROOMS.map(r => `
          <button type="button" class="pill" data-act="pickRoom" data-id="${r.id}" aria-pressed="${r.id === room.id}">
            ${esc(r.label)}
          </button>
        `).join('')}
      </div>

      <div class="card">
        <div class="row">
          <span class="badge">${esc(room.energy)}</span>
          <span class="tiny muted">${room.minutes} min reset</span>
        </div>
        <canvas id="roomCompass" style="width:100%;max-width:310px;margin:2px auto;display:block"></canvas>
        <p class="tiny muted" style="text-align:center">Solid shape = your current read · Dashed contour = what this room asks for</p>
        <p class="small">${esc(room.why)}</p>
      </div>

      <div class="card tint">
        <span class="tiny muted">Your walk-in cue through the door</span>
        <p class="cue-line">“${esc(room.walkInCue)}”</p>
      </div>

      <div class="stack">
        <button class="btn" type="button" data-act="startRoomReset" data-id="${room.id}">Start ${room.minutes}-minute room reset</button>
        <button class="btn ghost" type="button" data-act="openRoomLogModal" data-id="${room.id}">I just left this room — log how it held up</button>
      </div>
    `;
  };

  AFTER.rooms = () => {
    const room = ROOMS.find(r => r.id === selectedRoomId) || ROOMS[0];
    drawCompass($('#roomCompass'), currentScores(), room.target);
  };

  ACTIONS.pickRoom = el => {
    selectedRoomId = el.dataset.id;
    render();
  };

  ACTIONS.startRoomReset = el => {
    const room = ROOMS.find(r => r.id === el.dataset.id) || ROOMS[0];
    startPracticeSession({
      id: room.id,
      dim: room.el === 'fire' ? 'voice' : room.el === 'air' ? 'breath' : room.el === 'water' ? 'attention' : 'body',
      el: room.el,
      polarity: room.id === 'room-slump' || room.id === 'room-speech' ? 'heat' : 'release',
      tag: 'Room reset',
      title: room.label,
      subtitle: room.energy,
      minutes: room.minutes,
      brief: room.why,
      mechanism: `Walk-in cue: “${room.walkInCue}”`,
      after: ['Ready.', room.walkInCue],
      steps: room.steps,
      isRoom: true
    });
  };

  /* =========================================================================
     4. TAB 3 — PRACTICE MENU BY DIMENSION + LIVE SENSOR LABS
     ========================================================================= */
  SCREENS.practice = () => {
    Aura.set({
      w: practiceDimFilter === 'all' ? Aura.weightsFromScores(currentScores()) : Aura.focusElement(practiceDimFilter),
      sat: auraSaturation(),
      spread: 1,
      dim: 1
    });

    const filtered = PRACTICES.filter(p => {
      if (practiceDimFilter !== 'all' && p.dim !== practiceDimFilter) return false;
      if (practicePolFilter !== 'all' && p.polarity !== practicePolFilter) return false;
      return true;
    });

    const dimChip = (val, label, hex = '') => `
      <button type="button" class="pill" data-act="filterDim" data-val="${val}" aria-pressed="${practiceDimFilter === val}">
        ${hex ? `<span class="dot" style="background:${hex}"></span>` : ''}${label}
      </button>
    `;

    const polChip = (val, label) => `
      <button type="button" class="pill" data-act="filterPol" data-val="${val}" aria-pressed="${practicePolFilter === val}">
        ${label}
      </button>
    `;

    return `
      <div class="top">
        <span class="top-meta">Tailored menu &amp; live labs</span>
        <button class="icon-btn" type="button" data-act="openSettings" aria-label="Settings">${ICON_GEAR}</button>
      </div>

      <div class="stack-sm">
        <h1>Practice by dimension.</h1>
        <p class="muted small">Every dimension includes tension release, no-gym heat &amp; postural tone, and live carryover drills.</p>
      </div>

      <div class="pills scroll" role="group" aria-label="Filter by dimension">
        ${dimChip('all', 'All dimensions')}
        ${dimChip('body', 'Body & weight', DIMENSIONS.earth.hex)}
        ${dimChip('breath', 'Breath & composure', DIMENSIONS.air.hex)}
        ${dimChip('voice', 'Voice & resonance', DIMENSIONS.fire.hex)}
        ${dimChip('attention', 'Connection', DIMENSIONS.water.hex)}
      </div>

      <div class="pills scroll" role="group" aria-label="Filter by regulation direction">
        ${polChip('all', 'All types')}
        ${polChip('release', 'Release ↓ (for tight)')}
        ${polChip('heat', 'Heat & tone ↑ (no-gym)')}
        ${polChip('tonus', 'Range & poise')}
      </div>

      <div class="stack">
        <span class="tiny muted">Interactive live drills (real-time mic, camera &amp; listening)</span>
        ${(practiceDimFilter === 'all' || practiceDimFilter === 'voice' || practiceDimFilter === 'breath') ? `
          <button type="button" class="practice-item" data-nav="voiceLab">
            <div>
              <span class="tiny" style="color:var(--fire);font-weight:600">Live microphone tuner · Voice &amp; breath</span>
              <b>Own the 2-second pause &amp; downward landing</b>
              <span class="small muted">Real-time silence timer and sentence-end pitch landing feedback.</span>
            </div>
            <span class="tiny muted practice-tag-right">Live →</span>
          </button>
        ` : ''}

        ${(practiceDimFilter === 'all' || practiceDimFilter === 'body') ? `
          <button type="button" class="practice-item" data-nav="stillnessLab">
            <div>
              <span class="tiny" style="color:var(--earth);font-weight:600">Live camera mirror · Body &amp; gaze</span>
              <b>Stillness under eyes</b>
              <span class="small muted">Answer an unscripted prompt while tracking micro-sway and shoulder calm.</span>
            </div>
            <span class="tiny muted practice-tag-right">Live →</span>
          </button>
        ` : ''}

        ${(practiceDimFilter === 'all' || practiceDimFilter === 'attention') ? `
          <button type="button" class="practice-item" data-nav="listenLab">
            <div>
              <span class="tiny" style="color:var(--water);font-weight:600">Interactive partner simulation · Connection</span>
              <b>Three-beat listening reps</b>
              <span class="small muted">Receive an emotionally loaded line, hold three beats, reply to what’s underneath.</span>
            </div>
            <span class="tiny muted practice-tag-right">Live →</span>
          </button>
        ` : ''}
      </div>

      <div class="stack">
        <span class="tiny muted">Guided phone-down practices (${filtered.length})</span>
        ${filtered.map(p => {
          const d = Object.values(DIMENSIONS).find(x => x.key === p.dim) || DIMENSIONS.earth;
          return `
            <button type="button" class="practice-item" data-act="openPractice" data-id="${p.id}">
              <div>
                <span class="tiny muted"><span class="dot" style="background:${d.hex};margin-right:6px"></span>${esc(p.tag)} · ${esc(d.short)}</span>
                <b>${esc(p.title)}</b>
                <span class="small muted">${esc(p.subtitle)}</span>
              </div>
              <span class="tiny muted" style="white-space:nowrap">${S.prefs.shortMode ? '90s' : p.minutes + 'm'}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
  };

  ACTIONS.filterDim = el => { practiceDimFilter = el.dataset.val; render(); };
  ACTIONS.filterPol = el => { practicePolFilter = el.dataset.val; render(); };

  /* =========================================================================
     5. INTERACTIVE LABS: VOICE TUNER, STILLNESS MIRROR, 3-BEAT LISTENING
     ========================================================================= */
  SCREENS.voiceLab = () => {
    Aura.set({ w: Aura.focusElement('fire'), sat: 0.72, spread: 1, dim: 1 });
    return `
      <div class="top">
        <button class="icon-btn" type="button" data-nav="practice" aria-label="Back">${ICON_BACK}</button>
        <span class="top-meta">Live microphone tuner</span>
      </div>

      <div class="stack-sm">
        <h1>2-second pause &amp; downward landing.</h1>
        <p class="muted small">Speak a clear sentence at natural brisk pace, drop your pitch on the final word, then hold two full seconds of clean silence.</p>
      </div>

      <div class="card">
        <div class="row">
          <span class="small" style="font-weight:600">Owned 2-second pauses</span>
          <strong style="font-size:24px;font-family:'Cormorant',serif" id="tunerPauseCount">0</strong>
        </div>
        <div class="stack-sm">
          <div class="row tiny muted">
            <span>Silence hold progress (target: 2.0s)</span>
            <span id="tunerSilenceSec">0.0s</span>
          </div>
          <div class="meter"><i id="tunerSilenceBar" style="background:var(--air)"></i></div>
        </div>
        <div class="stack-sm" style="margin-top:4px">
          <div class="row tiny muted">
            <span>Voice level</span>
            <span id="tunerPitchHz">Listening…</span>
          </div>
          <div class="meter"><i id="tunerLevelBar" style="background:var(--fire)"></i></div>
        </div>
      </div>

      <div class="card tint">
        <span class="tiny muted">Phrase-ending contour</span>
        <p style="font-weight:600" id="tunerLandingFeedback">Tap “Start microphone tuner” below and deliver one decisive sentence.</p>
      </div>

      <div class="card">
        <span class="tiny muted">Lines to test out loud</span>
        <p class="small">1. “Here is what I recommend we prioritise first.” <em>(hold 2s silence)</em></p>
        <p class="small">2. “The fee for the full engagement is twelve thousand.” <em>(close mouth, 2s silence)</em></p>
        <p class="small">3. Or speak two unscripted sentences from your next meeting.</p>
      </div>

      <div class="spacer"></div>
      <div class="stack">
        <button class="btn" id="tunerToggleBtn" type="button" data-act="toggleVoiceTuner">Start microphone tuner</button>
        <button class="btn ghost" type="button" data-act="completeLab" data-dim="voice" data-title="2-second pause & landing lab">Save rep &amp; finish</button>
      </div>
    `;
  };

  ACTIONS.toggleVoiceTuner = async () => {
    const btn = $('#tunerToggleBtn');
    if (activeCleanup) {
      await runCleanup();
      if (btn) btn.textContent = 'Start microphone tuner';
      return;
    }
    Sound.unlockAudio();
    if (btn) { btn.disabled = true; btn.textContent = 'Starting mic…'; }
    try {
      let lastOwned = 0;
      const tuner = await Sensors.createVoiceTuner(st => {
        const lvl = $('#tunerLevelBar');
        if (lvl) lvl.style.width = Math.round(st.level * 100) + '%';
        const hz = $('#tunerPitchHz');
        if (hz) hz.textContent = st.hz ? `${st.hz} Hz` : 'Silent';
        const sb = $('#tunerSilenceBar');
        if (sb) sb.style.width = Math.min(100, Math.round((st.silenceSec / 2.0) * 100)) + '%';
        const ss = $('#tunerSilenceSec');
        if (ss) ss.textContent = st.silenceSec.toFixed(1) + 's';
        const pc = $('#tunerPauseCount');
        if (pc) pc.textContent = String(st.ownedPauses);
        if (st.ownedPauses > lastOwned) {
          lastOwned = st.ownedPauses;
          Sound.tone(528, 528, 0.7, 0.03);
        }
        const lf = $('#tunerLandingFeedback');
        if (lf) lf.textContent = st.lastLanding;
      });
      activeCleanup = () => tuner.stop();
      if (btn) { btn.disabled = false; btn.textContent = 'Stop microphone'; }
    } catch (e) {
      if (btn) { btn.disabled = false; btn.textContent = 'Mic blocked — check browser permissions'; }
    }
  };

  SCREENS.stillnessLab = () => {
    Aura.set({ w: Aura.focusElement('earth'), sat: 0.72, spread: 1, dim: 1 });
    return `
      <div class="top">
        <button class="icon-btn" type="button" data-nav="practice" aria-label="Back">${ICON_BACK}</button>
        <span class="top-meta">Live camera mirror</span>
      </div>

      <div class="stack-sm">
        <h1>Stillness under eyes.</h1>
        <p class="muted small">Answer an unscripted question out loud to the lens without swaying, hiking shoulders, or touching your face.</p>
      </div>

      <div class="camera-box">
        <video id="mirrorVideo" playsinline muted></video>
        <div class="camera-guide">
          <div class="row">
            <span id="mirrorCue">Tap Start camera mirror below</span>
            <span id="mirrorCalmSec" style="font-weight:600">0s grounded</span>
          </div>
          <div>
            <div class="meter"><i id="mirrorStillBar" style="background:var(--earth)"></i></div>
          </div>
        </div>
      </div>

      <div class="card">
        <span class="tiny muted">Unscripted prompt</span>
        <p style="font-weight:500">“What is the hardest call you’ve had to make recently, and why was it the right one?”</p>
      </div>

      <div class="spacer"></div>
      <div class="stack">
        <button class="btn" id="mirrorToggleBtn" type="button" data-act="toggleStillnessMirror">Start camera mirror</button>
        <button class="btn ghost" type="button" data-act="completeLab" data-dim="body" data-title="Stillness under eyes lab">Save rep &amp; finish</button>
      </div>
    `;
  };

  ACTIONS.toggleStillnessMirror = async () => {
    const btn = $('#mirrorToggleBtn');
    if (activeCleanup) {
      await runCleanup();
      if (btn) btn.textContent = 'Start camera mirror';
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = 'Opening camera…'; }
    try {
      const mirror = await Sensors.createStillnessMirror($('#mirrorVideo'), st => {
        const bar = $('#mirrorStillBar');
        if (bar) bar.style.width = st.stillnessPct + '%';
        const sec = $('#mirrorCalmSec');
        if (sec) sec.textContent = `${st.stillnessPct}% · ${st.calmSeconds}s grounded`;
        const cue = $('#mirrorCue');
        if (cue) cue.textContent = st.cue;
      });
      activeCleanup = () => mirror.stop();
      if (btn) { btn.disabled = false; btn.textContent = 'Stop camera'; }
    } catch (e) {
      if (btn) { btn.disabled = false; btn.textContent = 'Camera unavailable — check permissions'; }
    }
  };

  ACTIONS.completeLab = el => {
    const dim = el.dataset.dim || 'voice';
    const title = el.dataset.title || 'Live drill';
    S.sessions.push({ at: Date.now(), day: dayKey(), dim, id: 'lab-' + dim, title });
    saveState();
    Sound.chime();
    noticeDraft = { chips: [], text: '', dim, fromTitle: title };
    navigate('notice');
  };

  SCREENS.listenLab = () => {
    Aura.set({ w: Aura.focusElement('water'), sat: 0.72, spread: 1, dim: 1 });
    const line = LISTENING_LINES[listenLab.idx % LISTENING_LINES.length];

    let bodyHtml = '';
    if (listenLab.phase === 'idle') {
      bodyHtml = `
        <p class="muted small">Eyes up, off your own thoughts. You’ll hear a line once, hold three full beats of quiet breathing, then respond aloud to the feeling underneath.</p>
        <div class="spacer"></div>
        <button class="btn" type="button" data-act="hearListenLine">Hear the line</button>
      `;
    } else if (listenLab.phase === 'playing') {
      bodyHtml = `<p class="muted">Receive how they say it, not just the words…</p><div class="spacer"></div>`;
    } else if (listenLab.phase === 'beat') {
      bodyHtml = `
        <p class="count-giant">${listenLab.beat}</p>
        <p style="text-align:center" class="muted">Let it land. One quiet inhale before answering.</p>
        <div class="spacer"></div>
      `;
    } else if (listenLab.phase === 'respond') {
      bodyHtml = `
        <div class="card tint">
          <p style="font-weight:600">Respond out loud now in one warm, unhurried sentence.</p>
          <p class="small muted">Speak to what they actually meant underneath the line — don’t rush to fix or defend.</p>
        </div>
        <div class="spacer"></div>
        <button class="btn" type="button" data-act="doneListenRep">I’ve answered</button>
      `;
    } else {
      bodyHtml = `
        <p class="cue-line">Notice how different a conversation feels when you don’t jump into the gap.</p>
        <div class="spacer"></div>
        <div class="stack">
          <button class="btn" type="button" data-act="nextListenRep">Try another line</button>
          <button class="btn ghost" type="button" data-act="completeLab" data-dim="attention" data-title="Three-beat listening reps">Save rep &amp; finish</button>
        </div>
      `;
    }

    return `
      <div class="top">
        <button class="icon-btn" type="button" data-nav="practice" aria-label="Back">${ICON_BACK}</button>
        <span class="top-meta">${listenLab.reps ? `${listenLab.reps} rep${listenLab.reps > 1 ? 's' : ''} completed` : 'Outward connection'}</span>
      </div>

      <div class="row">
        <h1>Stay with what they mean.</h1>
        ${auraSlot(88)}
      </div>

      <div class="card">
        <span class="tiny muted">Someone across from you says</span>
        <p class="cue-line">${listenLab.phase === 'idle' ? '…' : `“${esc(line)}”`}</p>
      </div>

      ${bodyHtml}
    `;
  };

  ACTIONS.hearListenLine = async () => {
    Sound.unlockAudio();
    listenLab.phase = 'playing';
    render();
    const line = LISTENING_LINES[listenLab.idx % LISTENING_LINES.length];
    await Sound.say(line, true, { rate: 0.91, pitch: 0.96 });
    listenLab.phase = 'beat';
    listenLab.beat = 3;
    render();
    const t = setInterval(() => {
      listenLab.beat--;
      if (listenLab.beat > 0) {
        const el = view.querySelector('.count-giant');
        if (el) el.textContent = String(listenLab.beat);
        Sound.buzz(15);
      } else {
        clearInterval(t);
        listenLab.phase = 'respond';
        Sound.tone(440, 440, 0.7, 0.03);
        render();
      }
    }, 1050);
    activeCleanup = () => clearInterval(t);
  };
  ACTIONS.doneListenRep = () => {
    listenLab.reps++;
    listenLab.phase = 'done';
    render();
  };
  ACTIONS.nextListenRep = () => {
    listenLab.idx++;
    listenLab.phase = 'idle';
    render();
  };

  /* =========================================================================
     6. GUIDED PHONE-DOWN POCKET SESSION ENGINE (RELEASE & HEAT PACING)
     ========================================================================= */
  function startPracticeSession(practice, opts = {}) {
    const mult = (opts.forceQuick || S.prefs.shortMode) ? 0.45 : 1;
    sessionState = {
      practice,
      mult,
      phase: 'brief', // 'brief' | 'countdown' | 'pocket' | 'after'
      showWhy: false,
      count: 4,
      stepIdx: 0,
      stepElapsed: 0,
      left: 0,
      paused: false,
      cue: ''
    };
    navigate('session');
  }

  SCREENS.session = () => {
    if (!sessionState) return SCREENS.today();
    const p = sessionState.practice;
    const stepsScaled = p.steps.map(s => ({
      secs: Math.max(10, Math.round(s[0] * sessionState.mult)),
      cue: s[1],
      mode: s[2] || ''
    }));
    const totalSecs = stepsScaled.reduce((a, s) => a + s.secs, 0);

    if (sessionState.phase === 'brief') {
      Aura.set({ w: Aura.focusElement(p.el), sat: 0.78, spread: 1, dim: 1 });
      return `
        <div class="top">
          <button class="icon-btn" type="button" data-act="exitSession" aria-label="Back">${ICON_BACK}</button>
          <span class="top-meta">${esc(p.tag)} · ${fmtTime(totalSecs)}</span>
        </div>

        <div class="row">
          <div class="stack-sm">
            <h1>${esc(p.title)}.</h1>
            <p class="muted small">${esc(p.brief)}</p>
          </div>
          ${auraSlot(92)}
        </div>

        <ol class="steps list">
          ${stepsScaled.map((s, idx) => `
            <li>
              <span class="num">${idx + 1}</span>
              <span>${esc(s.cue)}</span>
            </li>
          `).join('')}
        </ol>

        <button class="btn quiet sm" style="align-self:flex-start;padding:0" type="button" data-act="toggleSessionWhy">
          ${sessionState.showWhy ? 'Hide physiology note' : 'Why this works physiologically'}
        </button>
        ${sessionState.showWhy ? `<div class="card tint"><p class="small">${esc(p.mechanism)}</p></div>` : ''}

        <div class="spacer"></div>
        <button class="btn" type="button" data-act="beginPocketCountdown">Start — set phone down</button>
        <p class="tiny muted" style="text-align:center">
          ${S.prefs.voiceGuide ? 'Spoken voice + harmonic breath tones are on.' : 'Voice guide is off — soft chimes mark each step.'}
        </p>
      `;
    }

    if (sessionState.phase === 'countdown') {
      return `
        <div class="spacer"></div>
        <p class="count-giant" aria-live="assertive">${sessionState.count}</p>
        <h1 style="text-align:center">Set your phone down.<br>Stay in the room.</h1>
        <div class="spacer"></div>
      `;
    }

    if (sessionState.phase === 'pocket') {
      return `
        <div class="pocket-screen">
          ${auraSlot(230)}
          <p class="pocket-cue" id="pocketCue">${esc(sessionState.cue)}</p>
          <p class="small muted" id="pocketLeft" style="font-variant-numeric:tabular-nums">${fmtTime(sessionState.left)}</p>
        </div>
        <div class="pocket-controls">
          <button class="btn ghost" type="button" data-act="pausePocket">${sessionState.paused ? 'Resume' : 'Pause'}</button>
          <button class="btn ghost" type="button" data-act="finishPocketEarly">Finish now</button>
        </div>
      `;
    }

    // After phase
    return `
      <div class="spacer"></div>
      ${auraSlot(240)}
      <div class="stack-sm">
        <span class="badge">${esc(p.tag)} complete</span>
        <h1 class="big">${esc(p.after[0])}</h1>
        <p class="cue-line muted">${esc(p.after[1])}</p>
      </div>
      <div class="spacer"></div>
      <div class="stack">
        <button class="btn" type="button" data-act="testProofAfterSession">Take 15s re-read to measure shift</button>
        <button class="btn ghost" type="button" data-act="noteAfterSession">Jot what shifted in your body</button>
        <button class="btn quiet" type="button" data-act="exitSession">Back to Today</button>
      </div>
    `;
  };

  ACTIONS.toggleSessionWhy = () => {
    if (!sessionState) return;
    sessionState.showWhy = !sessionState.showWhy;
    render();
  };

  ACTIONS.exitSession = () => {
    sessionState = null;
    navigate('today');
  };

  ACTIONS.beginPocketCountdown = () => {
    if (!sessionState) return;
    Sound.unlockAudio();
    Sound.keepAwake(true);
    lightsOverride = 'down';
    sessionState.phase = 'countdown';
    sessionState.count = 4;
    render();
    Sound.say('Set your phone down, and stay in the room.', S.prefs.voiceGuide);

    const cd = setInterval(() => {
      if (!sessionState) { clearInterval(cd); return; }
      sessionState.count--;
      if (sessionState.count > 0) {
        const c = view.querySelector('.count-giant');
        if (c) c.textContent = String(sessionState.count);
        return;
      }
      clearInterval(cd);
      runPocketLoop();
    }, 1000);
    activeCleanup = () => clearInterval(cd);
  };

  function runPocketLoop() {
    if (!sessionState) return;
    const p = sessionState.practice;
    const plan = p.steps.map(s => ({
      secs: Math.max(10, Math.round(s[0] * sessionState.mult)),
      cue: s[1],
      mode: s[2] || ''
    }));
    sessionState.plan = plan;
    sessionState.stepIdx = 0;
    sessionState.stepElapsed = 0;
    sessionState.left = plan.reduce((a, s) => a + s.secs, 0);
    sessionState.paused = false;
    sessionState.cue = plan[0].cue;
    sessionState.phase = 'pocket';

    lightsOverride = 'pocket';
    Aura.set({ dim: 0.55, rate: p.polarity === 'heat' ? 8.5 : 6 });
    Sound.chime();
    Sound.buzz(25);
    render();
    Sound.say(plan[0].cue, S.prefs.voiceGuide);

    let lastBreathPhase = null;
    const loop = setInterval(() => {
      if (!sessionState || sessionState.paused) return;
      sessionState.stepElapsed += 0.25;
      sessionState.left = Math.max(0, sessionState.left - 0.25);

      const cur = sessionState.plan[sessionState.stepIdx];
      if (cur && (cur.mode === 'pace' || cur.mode === 'heatpace')) {
        const cycle = cur.mode === 'heatpace' ? 5 : 10;
        const bp = Aura.breathPhase(cycle);
        if (bp !== lastBreathPhase) {
          lastBreathPhase = bp;
          Sound.breathTone(bp, cur.mode === 'heatpace' ? 'heat' : 'release');
          Sound.buzz(12);
        }
      }

      if (cur && sessionState.stepElapsed >= cur.secs) {
        if (sessionState.stepIdx >= sessionState.plan.length - 1) {
          clearInterval(loop);
          completePocketSession();
          return;
        }
        sessionState.stepIdx++;
        sessionState.stepElapsed = 0;
        const nxt = sessionState.plan[sessionState.stepIdx];
        sessionState.cue = nxt.cue;
        const cueEl = $('#pocketCue');
        if (cueEl) cueEl.textContent = nxt.cue;
        Sound.tone(440, 440, 1.0, 0.028);
        Sound.say(nxt.cue, S.prefs.voiceGuide);
      }

      const leftEl = $('#pocketLeft');
      if (leftEl) leftEl.textContent = fmtTime(sessionState.left);
    }, 250);

    activeCleanup = () => clearInterval(loop);
  }

  ACTIONS.pausePocket = el => {
    if (!sessionState) return;
    sessionState.paused = !sessionState.paused;
    el.textContent = sessionState.paused ? 'Resume' : 'Pause';
    if (sessionState.paused) Sound.hush();
  };

  ACTIONS.finishPocketEarly = () => {
    if (!sessionState) return;
    if (activeCleanup) { activeCleanup(); activeCleanup = null; }
    completePocketSession();
  };

  function completePocketSession() {
    if (!sessionState) return;
    const p = sessionState.practice;
    Sound.chime();
    Sound.buzz([20, 70, 20]);
    Sound.say('That is it. Take this state into the room.', S.prefs.voiceGuide);
    Sound.keepAwake(false);
    lightsOverride = '';
    Aura.set({ dim: 1, rate: 6, w: Aura.weightsFromScores(currentScores()), sat: auraSaturation() });

    S.sessions.push({
      at: Date.now(),
      day: dayKey(),
      id: p.id,
      dim: p.dim,
      polarity: p.polarity,
      title: p.title
    });
    saveState();
    sessionState.phase = 'after';
    render();
  }

  ACTIONS.testProofAfterSession = () => {
    sessionState = null;
    cal.isReRead = true;
    cal.error = '';
    cal.capturing = false;
    navigate('capture');
  };

  ACTIONS.noteAfterSession = () => {
    const p = sessionState ? sessionState.practice : PRACTICES[0];
    sessionState = null;
    noticeDraft = { chips: [], text: '', dim: p.dim, fromTitle: p.title };
    navigate('notice');
  };

  /* ---------- Post-Practice Body Reflection ---------- */
  const NOTICE_CHIPS = [
    'Shoulders & jaw dropped',
    'Voice vibrated lower in my chest',
    'Felt warmer & taller (more heat)',
    'Owned my pauses without rushing',
    'Eyes stayed outward on the room',
    'Still felt a bit tight'
  ];

  SCREENS.notice = () => {
    Aura.set({ w: Aura.focusElement(noticeDraft.dim), sat: auraSaturation(), spread: 1, dim: 1 });
    return `
      <div class="top">
        <span class="top-meta">10-second check-in · ${esc(noticeDraft.fromTitle)}</span>
        <button class="btn quiet sm" type="button" data-nav="proof">Skip</button>
      </div>

      <h1>What shifted in your body?</h1>
      <p class="muted small">Tracking what actually works for your nervous system builds your personal proof log.</p>

      <div class="pills" role="group" aria-label="Observed shifts">
        ${NOTICE_CHIPS.map(c => `
          <button type="button" class="pill" data-act="toggleNoticeChip" data-c="${esc(c)}" aria-pressed="${noticeDraft.chips.includes(c)}">
            ${esc(c)}
          </button>
        `).join('')}
      </div>

      <label class="field">
        <span>Optional note in your own words</span>
        <textarea id="noticeInput" maxlength="180" placeholder="e.g. Isometric chest press woke my voice up way more than sighing did.">${esc(noticeDraft.text)}</textarea>
      </label>

      <div class="spacer"></div>
      <button class="btn" type="button" data-act="saveNotice">Save to Proof log</button>
    `;
  };

  AFTER.notice = () => {
    const inp = $('#noticeInput');
    if (inp) inp.addEventListener('input', () => { noticeDraft.text = inp.value; });
  };

  ACTIONS.toggleNoticeChip = el => {
    const c = el.dataset.c;
    noticeDraft.chips = noticeDraft.chips.includes(c)
      ? noticeDraft.chips.filter(x => x !== c)
      : noticeDraft.chips.concat(c);
    render();
  };

  ACTIONS.saveNotice = () => {
    if (noticeDraft.chips.length || noticeDraft.text.trim()) {
      S.notes.push({
        at: Date.now(),
        day: dayKey(),
        dim: noticeDraft.dim,
        fromTitle: noticeDraft.fromTitle,
        chips: noticeDraft.chips,
        text: noticeDraft.text.trim().slice(0, 180)
      });
      saveState();
    }
    navigate('proof');
  };

  /* =========================================================================
     7. TAB 4 — PROOF & SHAPE (BEFORE/AFTER SENSOR DELTAS, EAR PROOF & ROOM LOG)
     ========================================================================= */
  SCREENS.proof = () => {
    if (!S.baselineRead) return SCREENS.welcome();
    const base = S.baselineRead;
    const latest = S.latestRead || base;
    const scores = currentScores();
    Aura.set({ w: Aura.weightsFromScores(scores), sat: auraSaturation(), spread: 1, dim: 1 });

    const bv = base.voiceMetrics;
    const lv = latest.voiceMetrics;
    const bp = base.poseMetrics;
    const lp = latest.poseMetrics;
    const hasComparison = base !== latest && (bv || bp) && (lv || lp);

    const fmtDelta = (v1, v2, unit = '', invertGood = false) => {
      if (v1 == null || v2 == null) return '';
      const diff = Number((v2 - v1).toFixed(2));
      if (Math.abs(diff) < 0.01) return '<span class="tiny muted">No change</span>';
      const good = invertGood ? diff < 0 : diff > 0;
      const sign = diff > 0 ? '+' : '';
      return `<span class="tiny ${good ? 'delta-pos' : 'muted'}">${sign}${diff}${unit}</span>`;
    };

    // 30-day tiles
    const startDay = parseDay(base.day);
    const activeDays = new Set(S.sessions.map(s => s.day));
    const tiles = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(startDay);
      d.setDate(startDay.getDate() + i);
      const k = dayKey(d);
      const done = activeDays.has(k);
      const daySess = S.sessions.filter(s => s.day === k);
      let bg = 'transparent';
      if (done && daySess.length) {
        const lastDim = daySess[daySess.length - 1].dim;
        const dm = Object.values(DIMENSIONS).find(x => x.key === lastDim) || DIMENSIONS.earth;
        bg = dm.hex;
      }
      tiles.push(`<div class="tile ${done ? '' : 'empty'}" style="${done ? `background:${bg};border-color:transparent` : ''}" title="${k}${done ? ': practised' : ''}"></div>`);
    }

    // Room carryover stats
    const avgRoom = S.roomLogs.length
      ? (S.roomLogs.reduce((a, r) => a + (r.grounded + r.voiceEase + r.connected) / 3, 0) / S.roomLogs.length).toFixed(1)
      : null;

    return `
      <div class="top">
        <span class="top-meta">${S.sessions.length} practice${S.sessions.length === 1 ? '' : 's'} · ${S.roomLogs.length} room${S.roomLogs.length === 1 ? '' : 's'} logged</span>
        <button class="icon-btn" type="button" data-act="openSettings" aria-label="Settings">${ICON_GEAR}</button>
      </div>

      <div class="row">
        <div class="stack-sm">
          <h1>Proof &amp; shape.</h1>
          <p class="muted small">Does releasing tension or building heat actually shift how you come across? Test and verify on yourself.</p>
        </div>
        ${auraSlot(96)}
      </div>

      <div class="card">
        <div class="row">
          <span class="small" style="font-weight:600">Your 4-dimension growth</span>
          <span class="tiny muted">Dashed = Day 1 baseline</span>
        </div>
        <canvas id="proofCompass" style="width:100%;max-width:310px;margin:0 auto;display:block"></canvas>
      </div>

      <!-- Personal Proof Lab: Before vs After Sensor Read + Audio Ear Test -->
      <div class="card highlight">
        <div class="row">
          <span class="badge">Personal proof lab · Before vs. After</span>
          <button class="btn soft sm" type="button" data-act="launchReRead">Take 15s re-read</button>
        </div>
        <p class="small muted">
          ${hasComparison
            ? 'Comparing your Day 1 baseline against your latest post-practice re-read:'
            : 'Do a 2–3 minute Release or Heat session, then tap “Take 15s re-read” to measure objective acoustic and stillness shifts.'}
        </p>

        ${(bv || lv) ? `
          <div class="metric-grid" style="margin-top:4px">
            <div class="metric-box">
              <span class="tiny muted">Chest warmth</span>
              <strong>${lv ? Math.round(lv.warmthScore * 100) + '%' : Math.round(bv.warmthScore * 100) + '%'}</strong>
              ${hasComparison && bv && lv ? fmtDelta(Math.round(bv.warmthScore * 100), Math.round(lv.warmthScore * 100), '%') : '<span class="tiny muted">Baseline</span>'}
            </div>
            <div class="metric-box">
              <span class="tiny muted">Pause composure</span>
              <strong>${lv ? Math.round(lv.pauseRatio * 100) + '%' : Math.round(bv.pauseRatio * 100) + '%'}</strong>
              ${hasComparison && bv && lv ? fmtDelta(Math.round(bv.pauseRatio * 100), Math.round(lv.pauseRatio * 100), '%') : '<span class="tiny muted">Baseline</span>'}
            </div>
            <div class="metric-box">
              <span class="tiny muted">Vocal jitter (strain)</span>
              <strong>${lv ? lv.jitterPct + '%' : bv.jitterPct + '%'}</strong>
              ${hasComparison && bv && lv ? fmtDelta(bv.jitterPct, lv.jitterPct, '%', true) : '<span class="tiny muted">Lower = freer throat</span>'}
            </div>
            <div class="metric-box">
              <span class="tiny muted">Pitch range &amp; landings</span>
              <strong>${lv ? lv.stSD + ' st' : bv.stSD + ' st'}</strong>
              ${hasComparison && bv && lv ? fmtDelta(bv.stSD, lv.stSD, ' st') : '<span class="tiny muted">Target 2.2–5.2 st</span>'}
            </div>
            ${(bp || lp) ? `
              <div class="metric-box" style="grid-column:span 2">
                <span class="tiny muted">Camera postural stillness</span>
                <strong>${lp ? Math.round(lp.stillnessScore * 100) + '%' : Math.round(bp.stillnessScore * 100) + '%'}</strong>
                ${hasComparison && bp && lp ? fmtDelta(Math.round(bp.stillnessScore * 100), Math.round(lp.stillnessScore * 100), '%') : '<span class="tiny muted">Baseline frame</span>'}
              </div>
            ` : ''}
          </div>
        ` : ''}

        <div class="row" style="gap:8px;margin-top:6px" id="earProofRow">
          <button class="btn ghost sm" style="flex:1" id="playBaselineBtn" type="button" data-act="playClip" data-slot="baseline">▶ Hear baseline voice</button>
          <button class="btn ghost sm" style="flex:1" id="playLatestBtn" type="button" data-act="playClip" data-slot="latest">▶ Hear latest voice</button>
        </div>
        <p class="tiny muted" id="clipStatusMsg" style="text-align:center">Audio snippets stay strictly in your browser’s local storage.</p>
      </div>

      <!-- Real-World Room Carryover Log -->
      <div class="card">
        <div class="row">
          <div>
            <p style="font-weight:600">Real-world room carryover</p>
            <p class="tiny muted">${avgRoom ? `Average room rating: ${avgRoom} / 5 across ${S.roomLogs.length} room${S.roomLogs.length === 1 ? '' : 's'}` : 'Log how your presence held up in actual meetings, talks, or dates.'}</p>
          </div>
          <button class="btn soft sm" type="button" data-act="openRoomLogModal">Log room</button>
        </div>
        ${S.roomLogs.slice(-4).reverse().map(lg => `
          <div style="border-top:1px solid var(--line);padding-top:8px;margin-top:4px">
            <div class="row tiny">
              <strong>${esc(lg.roomLabel)}</strong>
              <span class="muted">Grounded ${lg.grounded}/5 · Voice ${lg.voiceEase}/5 · Connected ${lg.connected}/5</span>
            </div>
            ${lg.note ? `<p class="tiny muted" style="margin-top:2px">“${esc(lg.note)}”</p>` : ''}
          </div>
        `).join('')}
      </div>

      <!-- 30-Day Practice Rhythm & Body Notes -->
      <div class="card">
        <span class="small" style="font-weight:600">30-day practice colour</span>
        <div class="tiles">${tiles.join('')}</div>
        <span class="tiny muted">No streak guilt — missed days simply stay quiet paper.</span>
      </div>

      ${S.notes.length ? `
        <div class="card">
          <span class="small" style="font-weight:600">Recent body observations</span>
          ${S.notes.slice(-4).reverse().map(n => `
            <div style="border-top:1px solid var(--line);padding-top:8px">
              <span class="tiny muted">${esc(n.day)} · ${esc(n.fromTitle || '')}</span>
              ${n.chips && n.chips.length ? `<p class="small">${esc(n.chips.join(' · '))}</p>` : ''}
              ${n.text ? `<p class="small muted">“${esc(n.text)}”</p>` : ''}
            </div>
          `).join('')}
        </div>
      ` : ''}
    `;
  };

  AFTER.proof = async () => {
    drawCompass($('#proofCompass'), currentScores(), S.baselineRead?.scores || null);
    const bClip = await Sensors.ClipVault.get('baseline');
    const lClip = await Sensors.ClipVault.get('latest');
    const bBtn = $('#playBaselineBtn');
    const lBtn = $('#playLatestBtn');
    if (bBtn && !bClip) bBtn.disabled = true;
    if (lBtn && !lClip) lBtn.disabled = true;
  };

  ACTIONS.playClip = async el => {
    const slotKey = el.dataset.slot;
    const msg = $('#clipStatusMsg');
    if (activeAudioEl) {
      activeAudioEl.pause();
      activeAudioEl = null;
    }
    const item = await Sensors.ClipVault.get(slotKey);
    if (!item || !item.blob) {
      if (msg) msg.textContent = `No ${slotKey} voice clip recorded yet — run a live mic read first.`;
      return;
    }
    const url = URL.createObjectURL(item.blob);
    const audio = new Audio(url);
    activeAudioEl = audio;
    if (msg) msg.textContent = `Playing ${slotKey === 'baseline' ? 'baseline' : 'latest'} voice read…`;
    audio.onended = () => {
      URL.revokeObjectURL(url);
      if (msg) msg.textContent = 'Finished playback.';
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      if (msg) msg.textContent = 'Could not play clip in this browser.';
    };
    audio.play().catch(() => {});
  };

  /* =========================================================================
     8. MODALS: POST-ROOM CARRYOVER LOG & SETTINGS / BACKUP / RESET
     ========================================================================= */
  function closeSheet() {
    sheetRoot.innerHTML = '';
  }

  ACTIONS.openRoomLogModal = el => {
    const preId = (el && el.dataset.id) || selectedRoomId || ROOMS[0].id;
    sheetRoot.innerHTML = `
      <div class="sheet-backdrop" data-act="backdropClose">
        <div class="sheet-panel" role="dialog" aria-modal="true" aria-label="Log real-world room carryover">
          <div class="row">
            <h2>How did it hold up in the room?</h2>
            <button class="btn quiet sm" type="button" data-act="closeSheet">Close</button>
          </div>
          <label class="field">
            <span>Which room were you just in?</span>
            <select id="logRoomSelect">
              ${ROOMS.map(r => `<option value="${r.id}" ${r.id === preId ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}
            </select>
          </label>
          <label class="field">
            <span>Physical groundedness &amp; ease (1 = braced/slumped, 5 = tall &amp; unbraced)</span>
            <input type="range" id="logGrounded" min="1" max="5" value="4" />
          </label>
          <label class="field">
            <span>Vocal resonance &amp; pauses (1 = rushed/quiet, 5 = warm &amp; unhurried)</span>
            <input type="range" id="logVoice" min="1" max="5" value="4" />
          </label>
          <label class="field">
            <span>Outward connection (1 = stuck in my head, 5 = fully with the room)</span>
            <input type="range" id="logConnected" min="1" max="5" value="4" />
          </label>
          <label class="field">
            <span>One line on what helped (optional)</span>
            <input type="text" id="logRoomNote" maxlength="140" placeholder="e.g. Pre-speech heat drill stopped my voice shaking in minute one." />
          </label>
          <button class="btn" type="button" data-act="saveRoomLog">Save room outcome</button>
        </div>
      </div>
    `;
  };

  ACTIONS.saveRoomLog = () => {
    const sel = $('#logRoomSelect');
    const rm = ROOMS.find(r => r.id === (sel ? sel.value : '')) || ROOMS[0];
    const grounded = Number(($('#logGrounded') || {}).value || 4);
    const voiceEase = Number(($('#logVoice') || {}).value || 4);
    const connected = Number(($('#logConnected') || {}).value || 4);
    const note = (($('#logRoomNote') || {}).value || '').trim().slice(0, 140);
    S.roomLogs.push({
      at: Date.now(),
      day: dayKey(),
      roomId: rm.id,
      roomLabel: rm.label,
      grounded,
      voiceEase,
      connected,
      note
    });
    saveState();
    closeSheet();
    Sound.chime();
    navigate('proof');
  };

  ACTIONS.openSettings = () => {
    const lookBtn = (val, label) =>
      `<button type="button" class="pill" data-act="setPrefLook" data-val="${val}" aria-pressed="${S.prefs.look === val}">${label}</button>`;
    const goalBtn = (val, label) =>
      `<button type="button" class="pill" data-act="setPrefGoal" data-val="${val}" aria-pressed="${S.prefs.goalDim === val}">${label}</button>`;

    sheetRoot.innerHTML = `
      <div class="sheet-backdrop" data-act="backdropClose">
        <div class="sheet-panel" role="dialog" aria-modal="true" aria-label="Settings">
          <div class="row">
            <h2>Settings &amp; personal data</h2>
            <button class="btn quiet sm" type="button" data-act="closeSheet">Done</button>
          </div>

          <div class="stack-sm">
            <span class="small" style="font-weight:600">Paper &amp; charcoal lighting</span>
            <div class="pills">
              ${lookBtn('auto', 'Follow the sun')}
              ${lookBtn('day', 'Paper (day)')}
              ${lookBtn('dawn', 'Dawn')}
              ${lookBtn('dusk', 'Dusk')}
              ${lookBtn('night', 'Charcoal (night)')}
            </div>
          </div>

          <div class="stack-sm">
            <span class="small" style="font-weight:600">Priority dimension bias</span>
            <div class="pills">
              ${goalBtn('auto', 'Auto from read')}
              ${goalBtn('body', 'Body & weight')}
              ${goalBtn('breath', 'Breath & composure')}
              ${goalBtn('voice', 'Voice & resonance')}
              ${goalBtn('attention', 'Connection')}
            </div>
          </div>

          <div class="row">
            <span>Spoken voice guidance during sessions</span>
            <button type="button" class="pill" data-act="toggleVoicePref" aria-pressed="${S.prefs.voiceGuide}">
              ${S.prefs.voiceGuide ? 'On' : 'Off'}
            </button>
          </div>

          <div class="row">
            <span>Quick 90-second session duration</span>
            <button type="button" class="pill" data-act="toggleShortPref" aria-pressed="${S.prefs.shortMode}">
              ${S.prefs.shortMode ? '90s quick' : 'Full 2–4 min'}
            </button>
          </div>

          <div class="stack" style="border-top:1px solid var(--line);padding-top:12px">
            ${!isStandaloneApp() ? `
              <button class="btn sm" style="width:100%" type="button" data-act="triggerInstall">
                ${deferredInstallPrompt ? 'Install Presence on Android home screen' : 'How to install on Android (Chrome ⋮ → Install app)'}
              </button>
            ` : `<p class="tiny muted" style="text-align:center">Installed as standalone app · Offline ready</p>`}
            <button class="btn ghost sm" style="width:100%" type="button" data-act="retakeFullBaseline">Retake calibration &amp; baseline read</button>
            <div class="row" style="gap:8px">
              <button class="btn ghost sm" style="flex:1" type="button" data-act="exportData">Export JSON backup</button>
              <label class="btn ghost sm" style="flex:1;cursor:pointer" for="importJsonInput">Import JSON</label>
              <input id="importJsonInput" class="vh" type="file" accept="application/json" />
            </div>
            <button class="btn quiet sm" style="width:100%;color:var(--fire)" type="button" data-act="resetAllData">Erase all local data &amp; audio clips</button>
          </div>
        </div>
      </div>
    `;

    const imp = $('#importJsonInput');
    if (imp) {
      imp.addEventListener('change', async () => {
        const f = imp.files && imp.files[0];
        if (!f) return;
        try {
          const txt = await f.text();
          const parsed = JSON.parse(txt);
          if (parsed && parsed.v === 1) {
            S = Object.assign(defaultState(), parsed);
            saveState();
            closeSheet();
            render();
          }
        } catch (e) {}
      });
    }
  };

  ACTIONS.closeSheet = () => closeSheet();
  ACTIONS.backdropClose = (el, e) => {
    if (e.target === el) closeSheet();
  };
  ACTIONS.setPrefLook = el => {
    S.prefs.look = el.dataset.val;
    saveState();
    applyLook();
    ACTIONS.openSettings();
  };
  ACTIONS.setPrefGoal = el => {
    S.prefs.goalDim = el.dataset.val;
    saveState();
    render();
    ACTIONS.openSettings();
  };
  ACTIONS.toggleVoicePref = () => {
    S.prefs.voiceGuide = !S.prefs.voiceGuide;
    saveState();
    ACTIONS.openSettings();
  };
  ACTIONS.toggleShortPref = () => {
    S.prefs.shortMode = !S.prefs.shortMode;
    saveState();
    render();
    ACTIONS.openSettings();
  };
  ACTIONS.retakeFullBaseline = () => {
    closeSheet();
    cal.isReRead = false;
    navigate('calibrate');
  };
  ACTIONS.exportData = () => {
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `presence-backup-${dayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };
  ACTIONS.resetAllData = async () => {
    localStorage.removeItem(STORAGE_KEY);
    await Sensors.ClipVault.clearAll();
    S = defaultState();
    closeSheet();
    navigate('welcome');
  };

  ACTIONS.triggerInstall = async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      try { await deferredInstallPrompt.userChoice; } catch (e) {}
      deferredInstallPrompt = null;
      closeSheet();
      render();
    } else {
      alert('On Android: open this link in Google Chrome, tap the ⋮ menu at top-right, and tap "Install app" (or "Add to Home screen"). Once installed, Presence works full-screen and 100% offline.');
    }
  };
  ACTIONS.dismissInstall = () => {
    installDismissed = true;
    render();
  };

  /* ---------- Android Hardware Back Gesture, URL Shortcuts & Service Worker ---------- */
  window.addEventListener('popstate', e => {
    if (sheetRoot.innerHTML.trim()) {
      closeSheet();
      try { history.pushState({ route }, ''); } catch (err) {}
      return;
    }
    const target = e.state && e.state.route;
    if (target && SCREENS[target]) {
      navigate(target, e.state.arg || {}, true);
      return;
    }
    if (!['today', 'welcome'].includes(route)) {
      navigate(S.baselineRead ? 'today' : 'welcome', {}, true);
    }
  });

  // Handle Android home-screen long-press app shortcuts (?tab=rooms, ?tab=voicelab, ?action=reread)
  try {
    const params = new URLSearchParams(window.location.search);
    const qTab = params.get('tab');
    const qAct = params.get('action');
    if (qAct === 'reread' && S.baselineRead) {
      cal.isReRead = true;
      route = 'capture';
    } else if (qTab === 'voicelab' && S.baselineRead) {
      route = 'voiceLab';
    } else if (qTab && ['today', 'rooms', 'practice', 'proof'].includes(qTab) && S.baselineRead) {
      route = qTab;
    }
    history.replaceState({ route }, '');
  } catch (e) {}

  /* ---------- Global Click Delegation & Service Worker ---------- */
  document.addEventListener('click', e => {
    const nav = e.target.closest('[data-nav]');
    if (nav) {
      e.preventDefault();
      navigate(nav.dataset.nav);
      return;
    }
    const act = e.target.closest('[data-act]');
    if (act && ACTIONS[act.dataset.act]) {
      e.preventDefault();
      ACTIONS[act.dataset.act](act, e);
    }
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  render();
})();
