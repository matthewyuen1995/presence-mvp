/* Presence — 100% On-Device Acoustic & Posture/Stillness DSP + Local Audio Vault */
(() => {
  'use strict';

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const pct = (arr, p) => {
    if (!arr || !arr.length) return 0;
    const a = Array.from(arr).sort((x, y) => x - y);
    return a[Math.min(a.length - 1, Math.floor(p * a.length))];
  };

  /* ---------- Local-Only IndexedDB Audio Vault (for Before vs. After Ear Proof) ---------- */
  const DB_NAME = 'presence-local-vault-v1';
  const STORE = 'clips';

  function openVault() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('no-idb')); return; }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  const ClipVault = {
    async save(slot, blob, meta = {}) {
      if (!blob) return false;
      try {
        const db = await openVault();
        return await new Promise(res => {
          const tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).put({ blob, meta, at: Date.now() }, slot);
          tx.oncomplete = () => { db.close(); res(true); };
          tx.onerror = () => { db.close(); res(false); };
        });
      } catch (e) { return false; }
    },
    async get(slot) {
      try {
        const db = await openVault();
        return await new Promise(res => {
          const tx = db.transaction(STORE, 'readonly');
          const r = tx.objectStore(STORE).get(slot);
          r.onsuccess = () => { db.close(); res(r.result || null); };
          r.onerror = () => { db.close(); res(null); };
        });
      } catch (e) { return null; }
    },
    async clearAll() {
      try {
        const db = await openVault();
        return await new Promise(res => {
          const tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).clear();
          tx.oncomplete = () => { db.close(); res(true); };
          tx.onerror = () => { db.close(); res(false); };
        });
      } catch (e) { return false; }
    }
  };

  /* ---------- Core Acoustic DSP (Pitch F0, Jitter, Spectral Tilt/Chest Warmth, Pace, Pauses, Landings) ---------- */
  function bandPower(samples, offset, len, sr, fLo, fHi, stepHz = 65) {
    // Fast Goertzel multi-bin band energy estimator for chest warmth vs. upper strain/breathiness
    let total = 0;
    let count = 0;
    for (let freq = fLo; freq <= fHi; freq += stepHz) {
      const k = Math.round((len * freq) / sr);
      const w = (2 * Math.PI * k) / len;
      const cos = Math.cos(w);
      const coeff = 2 * cos;
      let s0 = 0, s1 = 0, s2 = 0;
      for (let i = 0; i < len; i++) {
        s0 = samples[offset + i] + coeff * s1 - s2;
        s2 = s1;
        s1 = s0;
      }
      const power = (s1 * s1 + s2 * s2 - coeff * s1 * s2) / (len * len);
      total += Math.max(0, power);
      count++;
    }
    return count ? total / count : 0;
  }

  function analysePCM(rawSamples, sampleRate) {
    if (!rawSamples || rawSamples.length < sampleRate * 2.5) return null;

    // Downsample to ~16kHz if higher for fast, consistent pitch & spectral extraction
    let sr = sampleRate;
    let x = rawSamples;
    if (sampleRate > 20000) {
      const ratio = Math.round(sampleRate / 16000);
      sr = sampleRate / ratio;
      const n = Math.floor(rawSamples.length / ratio);
      x = new Float32Array(n);
      for (let i = 0; i < n; i++) x[i] = rawSamples[i * ratio];
    }

    const hop = Math.round(sr * 0.01); // 10ms hop
    const win = Math.round(sr * 0.04); // 40ms window
    const nF = Math.max(0, Math.floor((x.length - win) / hop));
    if (nF < 120) return null;

    const db = new Float32Array(nF);
    const rmsArr = new Float32Array(nF);
    for (let f = 0; f < nF; f++) {
      let s = 0;
      const o = f * hop;
      for (let i = 0; i < win; i++) {
        const v = x[o + i];
        s += v * v;
      }
      const ms = s / win;
      rmsArr[f] = Math.sqrt(ms);
      db[f] = 10 * Math.log10(ms + 1e-10);
    }

    const floorDb = pct(db, 0.12);
    const peakDb = pct(db, 0.96);
    if (peakDb - floorDb < 7) return null; // Too quiet / no discernible speech

    const thr = Math.max(floorDb + 8.5, peakDb - 28);
    const active = Array.from(db, v => v > thr);
    const first = active.indexOf(true);
    const last = active.lastIndexOf(true);
    if (first < 0 || last - first < 80) return null;

    // Pitch F0 via normalized autocorrelation (75 Hz - 380 Hz) + spectral band sampling
    const minLag = Math.floor(sr / 380);
    const maxLag = Math.ceil(sr / 75);
    const f0 = new Float32Array(nF);
    let chestSum = 0, coreSum = 0, upperSum = 0, specFrames = 0;

    for (let f = first; f <= last; f += 2) {
      if (!active[f]) continue;
      const o = f * hop;
      let e0 = 0;
      for (let i = 0; i < win; i++) e0 += x[o + i] * x[o + i];
      if (e0 < 1e-7) continue;

      let best = 0, bestLag = 0;
      for (let lag = minLag; lag <= maxLag; lag++) {
        let s = 0, e1 = 0;
        const limit = win - lag;
        for (let i = 0; i < limit; i++) {
          s += x[o + i] * x[o + i + lag];
          e1 += x[o + i + lag] * x[o + i + lag];
        }
        const r = s / Math.sqrt(e0 * e1 + 1e-12);
        if (r > best) {
          best = r;
          bestLag = lag;
        }
      }
      if (best > 0.58 && bestLag > 0) {
        const hz = sr / bestLag;
        f0[f] = hz;
        if (f + 1 < nF) f0[f + 1] = hz;
      }

      // Spectral balance every 6th active frame (~60ms)
      if (f % 6 === 0) {
        chestSum += bandPower(x, o, win, sr, 95, 420, 65);
        coreSum += bandPower(x, o, win, sr, 450, 1800, 135);
        upperSum += bandPower(x, o, win, sr, 2100, 4800, 270);
        specFrames++;
      }
    }

    const voiced = [];
    for (let f = first; f <= last; f++) {
      if (f0[f] > 0) voiced.push(f0[f]);
    }
    if (voiced.length < 35) return null;

    const f0Median = pct(voiced, 0.5);

    // Semitone expressiveness SD (filtering octave slips)
    const st = voiced
      .map(p => {
        let s = 12 * Math.log2(p / f0Median);
        while (s > 9) s -= 12;
        while (s < -9) s += 12;
        return s;
      })
      .filter(s => Math.abs(s) < 8.5);

    const stMean = st.reduce((a, b) => a + b, 0) / Math.max(1, st.length);
    const stSD = Math.sqrt(st.reduce((a, b) => a + (b - stMean) ** 2, 0) / Math.max(1, st.length));

    // Jitter / laryngeal stability proxy: frame-to-frame pitch perturbation on contiguous voiced pairs
    const diffs = [];
    for (let f = first; f < last - 2; f += 2) {
      if (f0[f] > 0 && f0[f + 2] > 0) {
        const rel = Math.abs(f0[f + 2] - f0[f]) / ((f0[f + 2] + f0[f]) * 0.5);
        if (rel < 0.18) diffs.push(rel);
      }
    }
    const jitterPct = diffs.length ? pct(diffs, 0.5) * 100 : 1.4;

    // Pauses & phrase segmentation (>= 280ms silent gap = phrase boundary; >= 1500ms = deep composure pause)
    let pauseFrames = 0;
    let longPauses = 0;
    let run = 0;
    const phrases = [];
    let phStart = -1;

    for (let f = first; f <= last; f++) {
      if (!active[f]) {
        run++;
        if (phStart >= 0 && run === 28) {
          phrases.push([phStart, f - 28]);
          phStart = -1;
        }
      } else {
        if (run >= 28) {
          pauseFrames += run;
          if (run >= 140) longPauses++;
        }
        if (phStart < 0) phStart = f;
        run = 0;
      }
    }
    if (phStart >= 0 && last - phStart >= 30) phrases.push([phStart, last]);

    const spanS = Math.max(1, (last - first + 1) * 0.01);
    const pauseRatio = clamp((pauseFrames * 0.01) / spanS, 0, 0.75);
    const speakS = Math.max(1, spanS - pauseFrames * 0.01);

    // Downward phrase-end pitch landings
    let downwardLandings = 0;
    let checkedPhrases = 0;
    for (const [ps, pe] of phrases) {
      if (pe - ps < 55) continue;
      const midNotes = [];
      const endNotes = [];
      const tailStart = Math.max(ps + 20, pe - 35);
      for (let f = ps; f < tailStart; f++) if (f0[f] > 0) midNotes.push(f0[f]);
      for (let f = tailStart; f <= pe; f++) if (f0[f] > 0) endNotes.push(f0[f]);
      if (midNotes.length >= 8 && endNotes.length >= 5) {
        checkedPhrases++;
        const midHz = pct(midNotes, 0.5);
        const endHz = pct(endNotes, 0.5);
        const deltaSt = 12 * Math.log2(endHz / midHz);
        if (deltaSt <= -0.55) downwardLandings++;
      }
    }
    const landingRatio = checkedPhrases > 0 ? downwardLandings / checkedPhrases : 0.5;

    // Syllable envelope peak rate
    const sm = new Float32Array(nF);
    for (let f = 0; f < nF; f++) {
      let s = 0, c = 0;
      for (let k = -3; k <= 3; k++) {
        const j = f + k;
        if (j >= 0 && j < nF) { s += db[j]; c++; }
      }
      sm[f] = s / c;
    }
    let syllables = 0, lastPeak = -100;
    for (let f = first + 1; f < last; f++) {
      if (!active[f] || sm[f] < sm[f - 1] || sm[f] < sm[f + 1] || f - lastPeak < 11) continue;
      let lo = Infinity;
      for (let k = -12; k <= 12; k++) {
        const j = f + k;
        if (j >= 0 && j < nF && k !== 0) lo = Math.min(lo, sm[j]);
      }
      if (sm[f] - lo < 2.8) continue;
      syllables++;
      lastPeak = f;
    }
    const syllableRate = syllables / speakS;

    // Subglottic energy & chest warmth ratios
    const activeRms = [];
    for (let f = first; f <= last; f++) if (active[f]) activeRms.push(rmsArr[f]);
    const medianRms = pct(activeRms, 0.6);
    const dynamicHeadroomDb = peakDb - floorDb;

    const totalSpec = chestSum + coreSum + upperSum + 1e-12;
    const chestWarmth = specFrames ? (chestSum + 0.55 * coreSum) / totalSpec : 0.58;
    const upperStrainRatio = specFrames ? upperSum / totalSpec : 0.14;

    // Derived normalized quality scores (0..1)
    const bandScore = (v, lo, hi, fall) =>
      v >= lo && v <= hi ? 0.88 : clamp(0.88 - ((v < lo ? lo - v : v - hi) / fall) * 0.42, 0.22, 0.92);

    const paceScore = bandScore(syllableRate, 3.0, 4.7, 1.5);
    const pauseScore = bandScore(pauseRatio, 0.11, 0.30, 0.12);
    const rangeScore = bandScore(stSD, 2.0, 5.4, 1.5);
    const warmthScore = clamp(0.35 + chestWarmth * 0.72 - upperStrainRatio * 0.5, 0.22, 0.94);
    const projectionScore = clamp((dynamicHeadroomDb - 12) / 24, 0.22, 0.94);
    const stabilityScore = clamp(0.95 - (jitterPct - 0.8) * 0.22, 0.25, 0.94);

    // Detect acoustic tension vs. acoustic under-activation (low heat)
    const isRushing = syllableRate > 4.85;
    const isScarcePauses = pauseRatio < 0.095;
    const isStrained = jitterPct > 2.25 || upperStrainRatio > 0.24;
    const isLowEnergy = dynamicHeadroomDb < 18.5 || medianRms < 0.022;
    const isMonotone = stSD < 1.85;
    const isSluggish = syllableRate < 2.65;

    const tensionSignal =
      (isRushing ? 0.38 : 0) +
      (isScarcePauses ? 0.26 : 0) +
      (isStrained ? 0.36 : 0);

    const lowHeatSignal =
      (isLowEnergy ? 0.44 : 0) +
      (isMonotone ? 0.32 : 0) +
      (isSluggish ? 0.24 : 0);

    const voiceComposite = clamp(
      rangeScore * 0.26 + warmthScore * 0.26 + projectionScore * 0.24 + stabilityScore * 0.14 + (0.4 + 0.5 * landingRatio) * 0.10,
      0.24,
      0.94
    );
    const breathComposite = clamp(
      pauseScore * 0.52 + paceScore * 0.30 + stabilityScore * 0.18,
      0.24,
      0.94
    );

    return {
      f0Median: Math.round(f0Median),
      stSD: Number(stSD.toFixed(2)),
      jitterPct: Number(jitterPct.toFixed(2)),
      syllableRate: Number(syllableRate.toFixed(2)),
      pauseRatio: Number(pauseRatio.toFixed(2)),
      longPauses,
      landingRatio: Number(landingRatio.toFixed(2)),
      chestWarmth: Number(chestWarmth.toFixed(2)),
      dynamicHeadroomDb: Number(dynamicHeadroomDb.toFixed(1)),
      warmthScore: Number(warmthScore.toFixed(2)),
      projectionScore: Number(projectionScore.toFixed(2)),
      stabilityScore: Number(stabilityScore.toFixed(2)),
      voiceScore: Number(voiceComposite.toFixed(2)),
      breathScore: Number(breathComposite.toFixed(2)),
      flags: { isRushing, isScarcePauses, isStrained, isLowEnergy, isMonotone, isSluggish },
      tensionSignal: Number(tensionSignal.toFixed(2)),
      lowHeatSignal: Number(lowHeatSignal.toFixed(2))
    };
  }

  async function analyseMediaFile(file) {
    const buf = await file.arrayBuffer();
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = new AC();
    let decoded;
    try {
      decoded = await ac.decodeAudioData(buf);
    } finally {
      try { await ac.close(); } catch (e) {}
    }
    const pcm = decoded.getChannelData(0);
    const voice = analysePCM(pcm, decoded.sampleRate);

    // Also inspect video frames if it's a video file
    let pose = null;
    if (file.type && file.type.startsWith('video/')) {
      pose = await analyseVideoFileFrames(file).catch(() => null);
    }
    return { voice, pose };
  }

  async function analyseVideoFileFrames(file) {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = url;
    const waitEvent = (el, ev, ms) =>
      new Promise((res, rej) => {
        const t = setTimeout(() => { el.removeEventListener(ev, h); rej(new Error('timeout')); }, ms);
        const h = () => { clearTimeout(t); el.removeEventListener(ev, h); res(); };
        el.addEventListener(ev, h);
      });
    try {
      await waitEvent(v, 'loadeddata', 10000);
      let dur = v.duration;
      if (!isFinite(dur) || !dur) {
        v.currentTime = 1e5;
        await waitEvent(v, 'seeked', 3000).catch(() => {});
        dur = v.duration || 10;
      }
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 80;
      const cx = c.getContext('2d', { willReadFrequently: true });
      let prev = null;
      const diffs = [];
      for (let p = 0.08; p <= 0.88; p += 0.08) {
        v.currentTime = p * dur;
        await waitEvent(v, 'seeked', 3000);
        cx.drawImage(v, 0, 0, 64, 80);
        const px = cx.getImageData(0, 0, 64, 80).data;
        const g = new Float32Array(64 * 80);
        for (let i = 0; i < g.length; i++) g[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
        if (prev) {
          let s = 0;
          for (let i = 0; i < g.length; i++) s += Math.abs(g[i] - prev[i]);
          diffs.push(s / g.length);
        }
        prev = g;
      }
      const motion = diffs.length ? pct(diffs, 0.5) : 3.2;
      const stillnessScore = clamp(0.92 - (motion - 1.4) * 0.075, 0.26, 0.92);
      return {
        motion: Number(motion.toFixed(2)),
        stillnessScore: Number(stillnessScore.toFixed(2)),
        shoulderHike: motion > 5.8,
        fidgeting: motion > 4.6
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // ---------- Live 20s / 15s Camera + Microphone Read Session ----------
  async function startLiveRead({ useCamera = true, durationSec = 18, videoEl = null, onTick = null }) {
    let stream = null;
    let cameraActive = false;
    const rawAudioPref = {
      echoCancellation: { ideal: false },
      noiseSuppression: { ideal: false },
      autoGainControl: { ideal: false }
    };
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: rawAudioPref,
        video: useCamera ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false
      });
      cameraActive = stream.getVideoTracks().length > 0;
    } catch (err) {
      if (useCamera) {
        // Retry audio-only if camera denied/missing
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: rawAudioPref, video: false });
        } catch (e2) {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        }
        cameraActive = false;
      } else {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        cameraActive = false;
      }
    }

    if (cameraActive && videoEl) {
      videoEl.srcObject = stream;
      videoEl.muted = true;
      videoEl.playsInline = true;
      await videoEl.play().catch(() => {});
    }

    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = new AC();
    if (ac.state === 'suspended') await ac.resume();
    const src = ac.createMediaStreamSource(stream);
    const analyser = ac.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser);

    // Capture raw PCM across all browsers for reliable DSP
    const proc = ac.createScriptProcessor(4096, 1, 1);
    const quietGain = ac.createGain();
    quietGain.gain.value = 0;
    const pcmChunks = [];
    proc.onaudioprocess = e => {
      const ch = e.inputBuffer.getChannelData(0);
      pcmChunks.push(new Float32Array(ch));
    };
    src.connect(proc);
    proc.connect(quietGain);
    quietGain.connect(ac.destination);

    // Optional MediaRecorder for local playback ear-proof blob (Android & desktop MIME negotiation)
    let recorder = null;
    const recChunks = [];
    try {
      const audioOnlyStream = new MediaStream(stream.getAudioTracks());
      const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosenMime = (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported)
        ? mimeCandidates.find(m => MediaRecorder.isTypeSupported(m))
        : '';
      recorder = chosenMime ? new MediaRecorder(audioOnlyStream, { mimeType: chosenMime }) : new MediaRecorder(audioOnlyStream);
      recorder.ondataavailable = e => { if (e.data && e.data.size > 0) recChunks.push(e.data); };
      recorder.start(250);
    } catch (e) {
      recorder = null;
    }

    // Frame optical motion & shoulder-zone hike tracker (10 fps, zero saved frames)
    const poseCanvas = document.createElement('canvas');
    poseCanvas.width = 72;
    poseCanvas.height = 96;
    const pctx = poseCanvas.getContext('2d', { willReadFrequently: true });
    let prevGray = null;
    const calmMotion = [];
    const speakMotion = [];
    let calmUpperY = [];
    let speakUpperY = [];

    const startTime = performance.now();
    const timeBuf = new Uint8Array(analyser.fftSize);
    let stopped = false;
    let tickTimer = null;

    function sampleFrame(elapsedSec) {
      analyser.getByteTimeDomainData(timeBuf);
      let sq = 0;
      for (let i = 0; i < timeBuf.length; i++) {
        const v = (timeBuf[i] - 128) / 128;
        sq += v * v;
      }
      const liveLevel = clamp(Math.sqrt(sq / timeBuf.length) * 4.2, 0, 1);

      let liveMotion = 0;
      if (cameraActive && videoEl && videoEl.readyState >= 2) {
        pctx.drawImage(videoEl, 0, 0, 72, 96);
        const px = pctx.getImageData(0, 0, 72, 96).data;
        const gray = new Float32Array(72 * 96);
        let upperWeightedY = 0, upperMass = 0;
        for (let y = 0; y < 96; y++) {
          for (let x = 12; x < 60; x++) {
            const idx = y * 72 + x;
            const lum = px[idx * 4] * 0.3 + px[idx * 4 + 1] * 0.59 + px[idx * 4 + 2] * 0.11;
            gray[idx] = lum;
            if (y >= 16 && y <= 62) {
              // Edge contrast proxy for head/shoulder silhouette height
              if (x > 12) {
                const edge = Math.abs(lum - gray[idx - 1]);
                upperWeightedY += y * edge;
                upperMass += edge;
              }
            }
          }
        }
        if (prevGray) {
          let diff = 0, count = 0;
          for (let y = 8; y < 88; y++) {
            for (let x = 12; x < 60; x++) {
              const idx = y * 72 + x;
              diff += Math.abs(gray[idx] - prevGray[idx]);
              count++;
            }
          }
          liveMotion = diff / Math.max(1, count);
          if (elapsedSec < 5.5) calmMotion.push(liveMotion);
          else speakMotion.push(liveMotion);
        }
        if (upperMass > 50) {
          const cy = upperWeightedY / upperMass;
          if (elapsedSec < 5.5) calmUpperY.push(cy);
          else speakUpperY.push(cy);
        }
        prevGray = gray;
      }

      const left = Math.max(0, durationSec - elapsedSec);
      const phase = elapsedSec < 5 ? 'still' : 'speak';
      if (onTick) onTick({ elapsedSec, left, phase, liveLevel, liveMotion, cameraActive });
    }

    async function finishCapture() {
      if (stopped) return null;
      stopped = true;
      clearInterval(tickTimer);

      let audioBlob = null;
      if (recorder && recorder.state !== 'inactive') {
        await new Promise(res => {
          recorder.onstop = res;
          try { recorder.stop(); } catch (e) { res(); }
        });
        if (recChunks.length) {
          audioBlob = new Blob(recChunks, { type: recorder.mimeType || 'audio/webm' });
        }
      }

      try { proc.disconnect(); src.disconnect(); quietGain.disconnect(); } catch (e) {}
      const sr = ac.sampleRate;
      try { await ac.close(); } catch (e) {}
      if (videoEl) videoEl.srcObject = null;
      for (const tr of stream.getTracks()) tr.stop();

      const totalLen = pcmChunks.reduce((a, c) => a + c.length, 0);
      const fullPcm = new Float32Array(totalLen);
      let off = 0;
      for (const c of pcmChunks) {
        fullPcm.set(c, off);
        off += c.length;
      }

      // Trim first 4.6 seconds if duration >= 16s (since first 5s are silent standing stillness)
      const speechStart = durationSec >= 16 ? Math.min(fullPcm.length, Math.floor(sr * 4.4)) : 0;
      const speechPcm = fullPcm.subarray(speechStart);
      const voice = analysePCM(speechPcm, sr) || analysePCM(fullPcm, sr);

      let pose = null;
      if (cameraActive && (calmMotion.length || speakMotion.length)) {
        const allM = calmMotion.concat(speakMotion);
        const medMotion = pct(allM, 0.5);
        const stillnessScore = clamp(0.92 - (medMotion - 1.3) * 0.08, 0.25, 0.93);
        const calmY = calmUpperY.length ? pct(calmUpperY, 0.5) : 0;
        const spkY = speakUpperY.length ? pct(speakUpperY, 0.5) : calmY;
        // Smaller Y in canvas means shoulders/head hiked upward when starting to speak
        const shoulderHike = calmUpperY.length >= 6 && speakUpperY.length >= 6 && (calmY - spkY > 1.35);
        pose = {
          motion: Number(medMotion.toFixed(2)),
          stillnessScore: Number(stillnessScore.toFixed(2)),
          shoulderHike,
          fidgeting: medMotion > 4.4
        };
      }

      return { voice, pose, audioBlob, cameraActive };
    }

    return new Promise((resolve) => {
      tickTimer = setInterval(async () => {
        const elapsed = (performance.now() - startTime) / 1000;
        sampleFrame(elapsed);
        if (elapsed >= durationSec) {
          const result = await finishCapture();
          resolve(result);
        }
      }, 100);

      // Expose early stop / cancel hook on the returned promise if needed
      startLiveRead.activeCancel = async () => {
        if (!stopped) {
          stopped = true;
          clearInterval(tickTimer);
          try { if (recorder && recorder.state !== 'inactive') recorder.stop(); } catch (e) {}
          try { proc.disconnect(); src.disconnect(); await ac.close(); } catch (e) {}
          if (videoEl) videoEl.srcObject = null;
          for (const tr of stream.getTracks()) tr.stop();
          resolve(null);
        }
      };
    });
  }

  /* ---------- Real-Time Interactive Drill 1: Live 2s Pause & Downward Landing Voice Tuner ---------- */
  async function createVoiceTuner(onUpdate) {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: { ideal: false },
          noiseSuppression: { ideal: false },
          autoGainControl: { ideal: false }
        },
        video: false
      });
    } catch (e) {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = new AC();
    if (ac.state === 'suspended') await ac.resume();
    const src = ac.createMediaStreamSource(stream);
    const analyser = ac.createAnalyser();
    analyser.fftSize = 2048;
    src.connect(analyser);

    const buf = new Float32Array(analyser.fftSize);
    const sr = ac.sampleRate;
    let active = true;
    let speaking = false;
    let silenceStart = performance.now();
    let ownedPauses = 0;
    let phraseCountedPause = true;
    let phrasePitches = [];
    let lastLanding = 'Speak a clear line, then hold two full seconds of silence.';

    function detectPitch(samples) {
      let e0 = 0;
      const len = Math.min(1024, samples.length);
      for (let i = 0; i < len; i++) e0 += samples[i] * samples[i];
      if (e0 < 0.0004) return 0;
      const minL = Math.floor(sr / 360);
      const maxL = Math.min(len - 32, Math.ceil(sr / 75));
      let best = 0, bestLag = 0;
      for (let lag = minL; lag <= maxL; lag += 2) {
        let s = 0, e1 = 0;
        for (let i = 0; i < len - lag; i += 2) {
          s += samples[i] * samples[i + lag];
          e1 += samples[i + lag] * samples[i + lag];
        }
        const r = s / Math.sqrt((e0 * 0.5) * e1 + 1e-10);
        if (r > best) { best = r; bestLag = lag; }
      }
      return best > 0.56 && bestLag ? Math.round(sr / bestLag) : 0;
    }

    const timer = setInterval(() => {
      if (!active) return;
      analyser.getFloatTimeDomainData(buf);
      let sq = 0;
      for (let i = 0; i < buf.length; i++) sq += buf[i] * buf[i];
      const rms = Math.sqrt(sq / buf.length);
      const isVoicedNow = rms > 0.016;
      const hz = isVoicedNow ? detectPitch(buf) : 0;

      const now = performance.now();
      if (isVoicedNow) {
        speaking = true;
        phraseCountedPause = false;
        silenceStart = now;
        if (hz > 0) phrasePitches.push(hz);
      } else {
        if (speaking && phrasePitches.length >= 6) {
          const mid = pct(phrasePitches.slice(0, Math.max(2, phrasePitches.length - 3)), 0.5);
          const tail = pct(phrasePitches.slice(-3), 0.5);
          const deltaSt = 12 * Math.log2(tail / mid);
          if (deltaSt <= -0.6) {
            lastLanding = 'Clean downward landing — sounded decisive and grounded.';
          } else if (deltaSt >= 0.8) {
            lastLanding = 'Pitch rose at the end — drop the final word downward.';
          } else {
            lastLanding = 'Level ending — let the final word drop slightly into your chest.';
          }
          phrasePitches = [];
        }
        speaking = false;
      }

      const silenceSec = !isVoicedNow ? (now - silenceStart) / 1000 : 0;
      if (!phraseCountedPause && silenceSec >= 2.0) {
        ownedPauses++;
        phraseCountedPause = true;
      }

      onUpdate({
        level: clamp(rms * 6.5, 0, 1),
        hz,
        silenceSec: clamp(silenceSec, 0, 3),
        ownedPauses,
        lastLanding
      });
    }, 90);

    return {
      async stop() {
        active = false;
        clearInterval(timer);
        try { src.disconnect(); await ac.close(); } catch (e) {}
        for (const tr of stream.getTracks()) tr.stop();
      }
    };
  }

  /* ---------- Real-Time Interactive Drill 2: Live Camera Stillness Mirror ---------- */
  async function createStillnessMirror(videoEl, onUpdate) {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false
    });
    if (videoEl) {
      videoEl.srcObject = stream;
      videoEl.muted = true;
      videoEl.playsInline = true;
      await videoEl.play().catch(() => {});
    }
    const c = document.createElement('canvas');
    c.width = 72;
    c.height = 96;
    const cx = c.getContext('2d', { willReadFrequently: true });
    let prev = null;
    let active = true;
    let calmSeconds = 0;

    const timer = setInterval(() => {
      if (!active || !videoEl || videoEl.readyState < 2) return;
      cx.drawImage(videoEl, 0, 0, 72, 96);
      const px = cx.getImageData(0, 0, 72, 96).data;
      const g = new Float32Array(72 * 96);
      for (let i = 0; i < g.length; i++) g[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
      let motion = 0;
      if (prev) {
        let s = 0;
        for (let i = 0; i < g.length; i++) s += Math.abs(g[i] - prev[i]);
        motion = s / g.length;
      }
      prev = g;
      const stillnessPct = Math.round(clamp(100 - Math.max(0, motion - 1.1) * 14, 15, 100));
      if (stillnessPct >= 78) calmSeconds += 0.15;
      onUpdate({
        stillnessPct,
        calmSeconds: Math.floor(calmSeconds),
        cue: stillnessPct >= 82
          ? 'Grounded stillness — keep breathing easily while holding the lens.'
          : 'Notice the small sway or shift — let your heels take the weight.'
      });
    }, 150);

    return {
      async stop() {
        active = false;
        clearInterval(timer);
        if (videoEl) videoEl.srcObject = null;
        for (const tr of stream.getTracks()) tr.stop();
      }
    };
  }

  window.PresenceSensors = {
    ClipVault,
    analysePCM,
    analyseMediaFile,
    startLiveRead,
    createVoiceTuner,
    createStillnessMirror
  };
})();
