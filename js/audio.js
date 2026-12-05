/* ============================================================
   摸鱼勇者 · 8-bit 音频
   原创芯片音乐 + WebAudio 音效，无外部音频文件
   ============================================================ */

(function () {
  "use strict";

  const AudioSys = {
    ctx: null,
    master: null,
    musicGain: null,
    sfxGain: null,
    muted: false,
    track: null,
    step: 0,
    nextTime: 0,
    timer: null,
    started: false,
    noiseBuf: null,
    lastSfx: Object.create(null)
  };

  const NOTE = {
    C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54, B2: 123.47,
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, Bb5: 932.33, B5: 987.77,
    C6: 1046.5
  };

  const TRACKS = {
    menu: {
      bpm: 94,
      bass: ["A2", null, null, "A2", "F2", null, null, "F2", "C3", null, null, "C3", "G2", null, null, "G2"],
      lead: ["E5", null, "C5", "A4", null, "G4", "A4", null, "C5", null, "A4", "F4", null, "E4", "F4", null, "G4", null, "E4", "C4", null, "D4", "E4", "G4", null, "E4", null, "C4", "A3", null, "G3", "A3", null],
      pad: ["A3", "F3", "C4", "G3"],
      hats: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1]
    },
    battle: {
      bpm: 128,
      bass: ["D2", "D2", null, "D2", "D2", null, "D2", null, "Bb2", "Bb2", null, "Bb2", "Bb2", null, "Bb2", null, "F2", "F2", null, "F2", "F2", null, "F2", null, "C3", "C3", null, "C3", "C3", null, "C3", "C3"],
      lead: ["D5", null, "F5", "E5", "D5", null, "A4", null, "Bb4", "D5", "F5", null, "E5", "D5", null, "C5", "A4", null, "C5", "F5", "E5", null, "D5", "C5", "D5", null, "F5", "G5", "A5", null, "G5", "F5"],
      pad: ["D3", "Bb2", "F3", "C3"],
      hats: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0]
    }
  };

  function initCtx() {
    if (AudioSys.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const ctx = new AC();
      AudioSys.ctx = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 10;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.25;
      comp.connect(ctx.destination);

      AudioSys.master = ctx.createGain();
      AudioSys.master.gain.value = AudioSys.muted ? 0 : 0.62;
      AudioSys.master.connect(comp);

      AudioSys.musicGain = ctx.createGain();
      AudioSys.musicGain.gain.value = 0.18;
      AudioSys.musicGain.connect(AudioSys.master);

      AudioSys.sfxGain = ctx.createGain();
      AudioSys.sfxGain.gain.value = 0.5;
      AudioSys.sfxGain.connect(AudioSys.master);

      // noise buffer
      const len = ctx.sampleRate * 0.5;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      AudioSys.noiseBuf = buf;
      return true;
    } catch (e) {
      return false;
    }
  }

  function startEngine() {
    if (!AudioSys.ctx || AudioSys.ctx.state !== "running" || AudioSys.started) return;
    AudioSys.started = true;
    AudioSys.nextTime = AudioSys.ctx.currentTime + 0.06;
    startScheduler();
    if (AudioSys.track) {
      AudioSys.step = 0;
      AudioSys.nextTime = AudioSys.ctx.currentTime + 0.05;
    }
  }

  function ensure() {
    if (!initCtx()) return false;
    if (AudioSys.ctx.state === "suspended") {
      AudioSys.ctx.resume().then(startEngine).catch(() => {});
      return true;
    }
    startEngine();
    return true;
  }

  function startScheduler() {
    if (AudioSys.timer) clearInterval(AudioSys.timer);
    AudioSys.timer = setInterval(scheduler, 25);
  }

  function scheduler() {
    const ctx = AudioSys.ctx;
    if (!ctx || !AudioSys.track || AudioSys.muted || document.hidden) return;
    if (ctx.state !== "running") return;
    const tr = TRACKS[AudioSys.track];
    if (!tr) return;
    const stepDur = 60 / tr.bpm / 4;
    if (AudioSys.nextTime < ctx.currentTime - 0.2) {
      AudioSys.nextTime = ctx.currentTime + 0.05;
    }
    while (AudioSys.nextTime < ctx.currentTime + 0.14) {
      scheduleStep(tr, AudioSys.step, AudioSys.nextTime, stepDur);
      AudioSys.nextTime += stepDur;
      AudioSys.step++;
      if (AudioSys.step >= 32) AudioSys.step = 0;
    }
  }

  function scheduleStep(tr, step, t, dur) {
    // bass every 2 steps (eighth notes)
    if (step % 2 === 0) {
      const b = tr.bass[(step / 2) % tr.bass.length];
      if (b) tone("triangle", NOTE[b], NOTE[b], dur * 1.8, 0.16, t, AudioSys.musicGain);
    }
    // lead
    const l = tr.lead[step % tr.lead.length];
    if (l) {
      tone("square", NOTE[l], NOTE[l], dur * 0.75, 0.055, t, AudioSys.musicGain);
      // echo
      tone("square", NOTE[l], NOTE[l], dur * 0.4, 0.018, t + dur * 2.5, AudioSys.musicGain);
    }
    // pad chord on bar
    if (step % 8 === 0) {
      const p = tr.pad[Math.floor(step / 8) % tr.pad.length];
      tone("triangle", NOTE[p], NOTE[p], dur * 7.4, 0.035, t, AudioSys.musicGain);
    }
    // hats
    if (tr.hats[step % tr.hats.length]) {
      noise(t, 0.032, 0.018, 6000, "highpass", AudioSys.musicGain);
    }
  }

  function tone(type, f1, f2, dur, gain, when, dest) {
    const ctx = AudioSys.ctx;
    if (!ctx) return;
    try {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(20, f1), when);
      if (f2 && f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), when + dur);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), when + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(g);
      g.connect(dest || AudioSys.sfxGain);
      o.start(when);
      o.stop(when + dur + 0.02);
    } catch (e) {
      /* ignore */
    }
  }

  function noise(when, dur, gain, freq, filterType, dest) {
    const ctx = AudioSys.ctx;
    if (!ctx || !AudioSys.noiseBuf) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = AudioSys.noiseBuf;
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      f.type = filterType || "highpass";
      f.frequency.value = freq || 2000;
      g.gain.setValueAtTime(gain, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      src.connect(f);
      f.connect(g);
      g.connect(dest || AudioSys.sfxGain);
      src.start(when);
      src.stop(when + dur + 0.02);
    } catch (e) {
      /* ignore */
    }
  }

  function setTrack(name, force) {
    if (AudioSys.track === name && !force) return;
    AudioSys.track = name;
    AudioSys.step = 0;
    if (AudioSys.ctx) AudioSys.nextTime = AudioSys.ctx.currentTime + 0.05;
  }

  function music(name) {
    setTrack(name || "menu");
    if (AudioSys.started) ensure();
  }

  function setMuted(m) {
    AudioSys.muted = !!m;
    if (AudioSys.master && AudioSys.ctx) {
      AudioSys.master.gain.setTargetAtTime(m ? 0 : 0.62, AudioSys.ctx.currentTime, 0.04);
    }
  }

  const SFX = {
    click(t) {
      tone("square", 700, 920, 0.045, 0.07, t);
    },
    hover(t) {
      tone("square", 430, 470, 0.025, 0.018, t);
    },
    select(t) {
      tone("square", 520, 780, 0.08, 0.07, t);
      tone("square", 780, 1040, 0.07, 0.05, t + 0.07);
    },
    paper(t) {
      noise(t, 0.08, 0.08, 1800, "bandpass");
      tone("square", 340, 180, 0.08, 0.035, t);
    },
    note(t) {
      tone("square", 880, 1320, 0.055, 0.035, t);
    },
    object(t) {
      tone("square", 460, 720, 0.055, 0.03, t);
      tone("square", 720, 520, 0.045, 0.02, t + 0.04);
    },
    arch(t) {
      tone("square", 520, 700, 0.05, 0.028, t);
      tone("square", 700, 980, 0.045, 0.02, t + 0.035);
    },
    highlight(t) {
      tone("square", 660, 880, 0.08, 0.04, t);
      tone("square", 990, 1320, 0.1, 0.03, t + 0.06);
      noise(t, 0.18, 0.025, 1600, "highpass");
    },
    car(t) {
      tone("sawtooth", 95, 180, 0.5, 0.12, t);
      tone("square", 620, 620, 0.12, 0.05, t + 0.05);
      tone("square", 620, 620, 0.12, 0.05, t + 0.22);
      noise(t + 0.1, 0.6, 0.05, 900, "bandpass");
    },
    strip(t) {
      noise(t, 0.05, 0.04, 2400, "bandpass");
      tone("square", 560, 320, 0.06, 0.03, t);
    },
    deliver(t) {
      tone("square", 340, 520, 0.06, 0.035, t);
      tone("square", 520, 760, 0.05, 0.025, t + 0.04);
      noise(t, 0.05, 0.04, 1800, "bandpass");
    },
    rec(t) {
      tone("square", 620, 880, 0.05, 0.028, t);
      tone("square", 880, 1180, 0.04, 0.02, t + 0.035);
    },
    wife(t) {
      tone("square", 880, 880, 0.08, 0.05, t);
      tone("square", 660, 660, 0.08, 0.05, t + 0.12);
      tone("square", 880, 880, 0.08, 0.05, t + 0.24);
      noise(t + 0.05, 0.18, 0.03, 1600, "bandpass");
    },
    skill(t) {
      noise(t, 0.06, 0.06, 2200, "bandpass");
      tone("square", 520, 260, 0.1, 0.04, t);
      tone("square", 780, 390, 0.06, 0.025, t + 0.04);
    },
    awake(t) {
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone("square", f, f, 0.3, 0.06, t + i * 0.09));
      noise(t + 0.1, 0.5, 0.04, 3200, "highpass");
    },
    wrench(t) {
      noise(t, 0.06, 0.07, 3000, "bandpass");
      tone("square", 210, 140, 0.09, 0.05, t);
    },
    bolt(t) {
      tone("square", 980, 460, 0.07, 0.032, t);
    },
    gem(t) {
      tone("sine", 1200, 1500, 0.06, 0.04, t);
    },
    kill(t) {
      noise(t, 0.055, 0.03, 1400, "bandpass");
    },
    hurt(t) {
      noise(t, 0.12, 0.12, 600, "lowpass");
      tone("sawtooth", 220, 90, 0.16, 0.08, t);
    },
    dash(t) {
      noise(t, 0.14, 0.1, 2400, "bandpass");
      tone("sine", 300, 700, 0.12, 0.05, t);
    },
    deploy(t) {
      tone("square", 200, 420, 0.08, 0.04, t);
      noise(t, 0.05, 0.04, 2000, "highpass");
    },
    level(t) {
      const seq = [523.25, 659.25, 783.99, 1046.5];
      seq.forEach((f, i) => tone("square", f, f, 0.14, 0.07, t + i * 0.075));
    },
    card(t) {
      tone("square", 660, 880, 0.06, 0.04, t);
    },
    pick(t) {
      [523, 659, 880, 1174].forEach((f, i) => tone("square", f, f, 0.12, 0.055, t + i * 0.05));
    },
    ult(t) {
      tone("sawtooth", 110, 880, 0.55, 0.1, t);
      noise(t, 0.6, 0.1, 900, "bandpass");
      [440, 554, 659, 880].forEach((f, i) => tone("square", f, f, 0.18, 0.04, t + 0.12 + i * 0.08));
    },
    ultEnd(t) {
      tone("sawtooth", 700, 80, 0.5, 0.12, t);
      noise(t, 0.35, 0.14, 700, "lowpass");
    },
    boom(t) {
      noise(t, 0.3, 0.16, 250, "lowpass");
      tone("sine", 90, 40, 0.3, 0.12, t);
    },
    death(t) {
      [392, 330, 262, 196, 131].forEach((f, i) => tone("square", f, f * 0.98, 0.22, 0.075, t + i * 0.13));
      noise(t + 0.25, 0.6, 0.08, 400, "lowpass");
    },
    clear(t) {
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone("square", f, f, 0.24, 0.075, t + i * 0.1));
      noise(t, 0.7, 0.035, 5000, "highpass");
    },
    revive(t) {
      [262, 392, 523, 784].forEach((f, i) => tone("sine", f, f * 1.5, 0.25, 0.08, t + i * 0.09));
    },
    boss(t) {
      tone("sawtooth", 65, 42, 0.8, 0.15, t);
      noise(t, 0.8, 0.1, 180, "lowpass");
      [110, 130, 110].forEach((f, i) => tone("square", f, f, 0.3, 0.05, t + i * 0.25));
    },
    bossDown(t) {
      [220, 330, 440, 660, 880].forEach((f, i) => tone("square", f, f, 0.2, 0.08, t + i * 0.09));
      noise(t + 0.3, 0.7, 0.12, 300, "lowpass");
    },
    coffee(t) {
      tone("sine", 660, 990, 0.12, 0.05, t);
      tone("sine", 990, 1320, 0.1, 0.04, t + 0.1);
    },
    pause(t) {
      tone("square", 500, 300, 0.08, 0.04, t);
    },
    resume(t) {
      tone("square", 300, 500, 0.08, 0.04, t);
    },
    start(t) {
      [392, 523, 659, 784].forEach((f, i) => tone("square", f, f, 0.18, 0.065, t + i * 0.1));
    },
    tick(t) {
      tone("square", 900, 900, 0.035, 0.025, t);
    },
    elite(t) {
      tone("sawtooth", 140, 220, 0.25, 0.08, t);
      noise(t, 0.22, 0.07, 1200, "bandpass");
    }
  };

  function sfx(name) {
    if (!name) return;
    if (!ensure()) return;
    if (AudioSys.muted || !AudioSys.ctx || AudioSys.ctx.state !== "running") return;
    const t = AudioSys.ctx.currentTime + 0.005;
    const fn = SFX[name];
    if (fn) {
      // throttle identical sfx a little
      const last = AudioSys.lastSfx[name] || 0;
      if (t - last < 0.018) return;
      AudioSys.lastSfx[name] = t;
      fn(t);
    }
  }

  window.MOYU_AUDIO = { ensure, music, sfx, setMuted, isMuted: () => AudioSys.muted, _sys: AudioSys };

  // start menu music on the first gesture
  const wake = () => {
    ensure();
    if (!AudioSys.track) music("menu");
  };
  document.addEventListener("pointerdown", wake, { once: true });
  document.addEventListener("keydown", wake, { once: true });
})();
