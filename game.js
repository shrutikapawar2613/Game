/* ==========================================================================
   PIP'S ACORN QUEST
   A tiny original 2D platformer. Everything is drawn with Canvas 2D and all
   sounds are synthesized with the Web Audio API. No external assets needed.
   ========================================================================== */
(() => {
  'use strict';

  // ------------------------------------------------------------------ constants
  const W = 960;
  const H = 544;
  const T = 32;
  const ROWS = 17;

  const GRAVITY = 1900;
  const MAX_FALL = 900;
  const JUMP_V = 650;
  const SPRING_V = 930;
  const COYOTE_TIME = 0.1;
  const JUMP_BUFFER_TIME = 0.13;
  const WALK_SPEED = 235;
  const RUN_SPEED = 360;
  const GROUND_ACCEL = 2800;
  const AIR_ACCEL = 1900;
  const GROUND_FRICTION = 3000;
  const AIR_FRICTION = 160;

  const SOLID = new Set([1, 2, 3, 4, 5, 6, 7, 8, 12]);
  const ENEMY_GROUND = new Set([1, 2, 3, 4, 5, 6, 7, 8, 10, 12]);

  // ------------------------------------------------------------------ helpers
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mod = (v, m) => ((v % m) + m) % m;

  function hash2(a, b) {
    let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + 1013904223;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0);
  }
  function rnd(a, b) {
    return hash2(a, b) / 4294967295;
  }
  function rr(c, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }
  function fillRR(c, x, y, w, h, r, color) {
    c.fillStyle = color;
    rr(c, x, y, w, h, r);
    c.fill();
  }
  function aabb(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  function easeOutCubic(t) {
    return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  }
  function easeOutBack(t) {
    t = clamp(t, 0, 1);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
  function drawText(c, text, x, y, size, color, opts = {}) {
    c.save();
    c.font = `${opts.weight || 800} ${size}px ${opts.family || '"Trebuchet MS", "Segoe UI", sans-serif'}`;
    c.textAlign = opts.align || 'center';
    c.textBaseline = opts.baseline || 'middle';
    if (opts.stroke) {
      c.lineJoin = 'round';
      c.lineWidth = opts.strokeWidth || 4;
      c.strokeStyle = opts.stroke;
      c.strokeText(text, x, y);
    }
    if (opts.shadow) {
      c.fillStyle = opts.shadow;
      c.fillText(text, x + (opts.sx ?? 2), y + (opts.sy ?? 3));
    }
    c.fillStyle = color;
    c.fillText(text, x, y);
    c.restore();
  }
  function drawStar(c, x, y, outer, inner, points, color, rotation = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(rotation);
    c.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / points - Math.PI / 2;
      if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
    c.restore();
  }

  // ------------------------------------------------------------------ themes
  const THEMES = {
    meadow: {
      label: 'Sunny Meadow',
      sky: ['#2f8fe8', '#6cc8ff', '#d6f4ff'],
      sun: '#fff3ad', sunGlow: 'rgba(255, 236, 145, 0.55)', sunX: 0.8, sunY: 96, sunR: 46,
      cloud: 'rgba(255, 255, 255, 0.95)', cloudShade: 'rgba(183, 221, 246, 0.85)',
      far: '#86d6a2', mid: '#58b780', near: '#3f9c69',
      ground: { base: '#96552f', dark: '#753f25', light: '#b66e43', top: '#58c556', topLight: '#9cec70', tuft: '#2f9a51' },
      brick: { base: '#c56c3d', dark: '#864024', light: '#e99a63', mortar: '#6b301b' },
      q: { base: '#ffc531', light: '#ffe37c', dark: '#b87810', edge: '#6d4208' },
      used: { base: '#9e6d47', dark: '#6f482d', light: '#c29168' },
      hard: { base: '#8993ad', dark: '#5c6480', light: '#bcc6df' },
      pipe: { base: '#35b95b', dark: '#156b34', light: '#84e895', edge: '#0d4422' },
      spike: { base: '#cbd5e8', dark: '#7e8aa7', light: '#f5f9ff' },
      platform: { base: '#f8fbff', shade: '#b8d7ef', edge: '#82afd4', accent: '#ffffff' },
      particles: ['#ffd447', '#ff8a3d', '#6ee7a0', '#6cc8ff', '#ff6b9d']
    },
    cliffs: {
      label: 'Breezy Cliffs',
      sky: ['#34256b', '#c94f70', '#ffb55e'],
      sun: '#ffedb0', sunGlow: 'rgba(255, 190, 110, 0.55)', sunX: 0.68, sunY: 300, sunR: 62,
      cloud: 'rgba(255, 224, 205, 0.82)', cloudShade: 'rgba(255, 156, 130, 0.55)',
      far: '#a85275', mid: '#7c3d69', near: '#5a2c58',
      ground: { base: '#8f4a3f', dark: '#6c332f', light: '#b96a4f', top: '#e8a05b', topLight: '#ffd085', tuft: '#c4753d' },
      brick: { base: '#b85e43', dark: '#78322b', light: '#e5906b', mortar: '#5d2522' },
      q: { base: '#ffc531', light: '#ffe37c', dark: '#b87810', edge: '#6d4208' },
      used: { base: '#80574e', dark: '#5e3935', light: '#a5786d' },
      hard: { base: '#7d6882', dark: '#54425e', light: '#b29bc0' },
      pipe: { base: '#2ca79c', dark: '#145d5e', light: '#79e3d2', edge: '#0b3a3d' },
      spike: { base: '#e3d2d6', dark: '#9b7f8d', light: '#fff5f6' },
      platform: { base: '#b86d3e', shade: '#7b3f23', edge: '#4d2415', accent: '#eda96a' },
      particles: ['#ffd447', '#ff8a3d', '#ff6b9d', '#ffb55e', '#fff1c9']
    },
    ruins: {
      label: 'Starlight Ruins',
      sky: ['#080c28', '#1b174d', '#3d286e'],
      sun: '#e7ecff', sunGlow: 'rgba(170, 190, 255, 0.32)', sunX: 0.78, sunY: 104, sunR: 44,
      cloud: 'rgba(180, 190, 255, 0.10)', cloudShade: 'rgba(120, 130, 230, 0.08)',
      far: '#231f58', mid: '#191743', near: '#121033',
      ground: { base: '#3b3767', dark: '#292650', light: '#565087', top: '#45b8aa', topLight: '#8cf0dd', tuft: '#2c8c86' },
      brick: { base: '#5d5595', dark: '#373163', light: '#8379c4', mortar: '#26214a' },
      q: { base: '#ffc531', light: '#ffe37c', dark: '#b87810', edge: '#6d4208' },
      used: { base: '#514b7c', dark: '#35305a', light: '#746ca3' },
      hard: { base: '#57538b', dark: '#353260', light: '#8b85c4' },
      pipe: { base: '#2f9f9f', dark: '#12505c', light: '#7be3dd', edge: '#092f3a' },
      spike: { base: '#c8c5ee', dark: '#7772ab', light: '#f4f2ff' },
      platform: { base: '#59518f', shade: '#373163', edge: '#1f1b42', accent: '#69e6dc' },
      particles: ['#69e6dc', '#ffd447', '#ff6b9d', '#a896ff', '#fff1c9']
    }
  };

  // ------------------------------------------------------------------ sound
  const MUSIC = {
    meadow: { notes: [523, 659, 784, 659, 523, 587, 659, 0, 698, 784, 880, 784, 659, 587, 523, 0, 587, 698, 784, 659, 523, 440, 392, 0, 440, 523, 659, 587, 523, 0, 0, 0], bass: [131, 0, 165, 0, 196, 0, 165, 0, 175, 0, 220, 0, 196, 0, 165, 0, 147, 0, 196, 0, 131, 0, 110, 0, 131, 0, 165, 0, 131, 0, 0, 0] },
    cliffs: { notes: [659, 784, 880, 784, 659, 587, 659, 0, 784, 880, 1047, 880, 784, 659, 587, 0, 587, 659, 784, 659, 523, 587, 659, 0, 440, 523, 587, 659, 587, 0, 0, 0], bass: [165, 0, 220, 0, 247, 0, 220, 0, 196, 0, 247, 0, 220, 0, 196, 0, 147, 0, 196, 0, 165, 0, 196, 0, 131, 0, 196, 0, 165, 0, 0, 0] },
    ruins: { notes: [440, 523, 659, 523, 440, 415, 440, 0, 523, 587, 659, 784, 659, 587, 523, 0, 392, 440, 523, 440, 392, 349, 392, 0, 440, 523, 587, 523, 440, 0, 0, 0], bass: [110, 0, 131, 0, 165, 0, 131, 0, 110, 0, 165, 0, 196, 0, 165, 0, 98, 0, 131, 0, 147, 0, 131, 0, 110, 0, 165, 0, 110, 0, 0, 0] }
  };

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.timer = null;
      this.theme = null;
      this.step = 0;
    }
    ensure() {
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return false;
          this.ctx = new AC();
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return true;
      } catch (err) {
        return false;
      }
    }
    tone(freq, dur, type = 'square', vol = 0.07, slideTo = null, delay = 0) {
      if (!this.ctx || this.muted) return;
      try {
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(30, freq), now);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      } catch (err) { /* audio is optional */ }
    }
    play(name) {
      if (!this.ensure() || this.muted) return;
      switch (name) {
        case 'jump': this.tone(330, 0.13, 'square', 0.055, 620); break;
        case 'coin': this.tone(988, 0.07, 'square', 0.055); this.tone(1319, 0.14, 'square', 0.055, null, 0.065); break;
        case 'stomp': this.tone(190, 0.12, 'triangle', 0.11, 75); break;
        case 'bump': this.tone(145, 0.07, 'square', 0.07, 100); break;
        case 'brick': this.tone(170, 0.13, 'sawtooth', 0.07, 55); this.tone(100, 0.09, 'square', 0.045, 50, 0.02); break;
        case 'powerup': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.1, 'square', 0.055, null, i * 0.065)); break;
        case 'shrink': [520, 430, 330, 250].forEach((f, i) => this.tone(f, 0.09, 'square', 0.06, null, i * 0.055)); break;
        case 'hurt': this.tone(420, 0.3, 'sawtooth', 0.08, 110); break;
        case 'die': [523, 392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.16, 'square', 0.065, null, i * 0.11)); break;
        case 'spring': this.tone(220, 0.18, 'triangle', 0.1, 760); break;
        case 'checkpoint': [659, 784, 1047].forEach((f, i) => this.tone(f, 0.11, 'square', 0.05, null, i * 0.07)); break;
        case 'win': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.16, 'square', 0.055, null, i * 0.1)); this.tone(131, 0.6, 'triangle', 0.08, null, 0.1); break;
        case 'fanfare': [523, 659, 784, 1047, 784, 1047, 1319, 1568, 2093].forEach((f, i) => this.tone(f, 0.2, 'square', 0.055, null, i * 0.13)); break;
        case 'gameover': [392, 330, 262, 196, 147].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.08, null, i * 0.18)); break;
        case 'oneup': [659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => this.tone(f, 0.09, 'square', 0.05, null, i * 0.055)); break;
        case 'pause': this.tone(523, 0.07, 'square', 0.04); break;
        case 'select': this.tone(660, 0.07, 'square', 0.05); this.tone(880, 0.1, 'square', 0.05, null, 0.06); break;
        default: break;
      }
    }
    startMusic(theme) {
      this.stopMusic();
      if (!this.ensure() || this.muted) return;
      this.theme = MUSIC[theme] ? theme : 'meadow';
      this.step = 0;
      this.timer = setInterval(() => this.musicTick(), 158);
    }
    stopMusic() {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
    }
    musicTick() {
      if (!this.ctx || this.muted || !this.theme) return;
      const seq = MUSIC[this.theme];
      const i = this.step % seq.notes.length;
      const n = seq.notes[i];
      if (n) this.tone(n, 0.14, 'square', 0.022);
      const b = seq.bass[i];
      if (b) this.tone(b, 0.18, 'triangle', 0.04);
      this.step++;
    }
  }
  const sound = new SoundEngine();

  // ------------------------------------------------------------------ level builder
  class LevelBuilder {
    constructor(opts) {
      this.theme = opts.theme;
      this.name = opts.name;
      this.subtitle = opts.subtitle;
      this.width = opts.width;
      this.time = opts.time ?? 300;
      this.grid = Array.from({ length: ROWS }, () => new Uint8Array(this.width));
      this.qitems = new Map();
      this.coins = [];
      this.enemySpawns = [];
      this.platforms = [];
      this.hints = [];
      this.checkpoints = [];
      this.goal = null;
      this.start = { x: 4.5 * T, y: 14 * T };
    }
    set(c, r, v) {
      if (c >= 0 && c < this.width && r >= 0 && r < ROWS) this.grid[r][c] = v;
      return this;
    }
    fill(c1, c2, r1, r2, v) {
      for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) this.set(c, r, v);
      return this;
    }
    ground(c1, c2, top = 14) {
      return this.fill(c1, c2, top, ROWS - 1, 1);
    }
    brick(c, r) { return this.set(c, r, 2); }
    hard(c1, c2, top, bottom) { return this.fill(c1, c2, top, bottom, 12); }
    q(c, r, item = 'coin') {
      this.set(c, r, 3);
      this.qitems.set(`${c},${r}`, item);
      return this;
    }
    pipe(c, height, base = 14) {
      const top = base - height;
      this.set(c, top, 5).set(c + 1, top, 6);
      for (let r = top + 1; r < base; r++) this.set(c, r, 7).set(c + 1, r, 8);
      return this;
    }
    platform(c1, c2, row) {
      for (let c = c1; c <= c2; c++) this.set(c, row, 10);
      return this;
    }
    spike(c, base = 14) { return this.set(c, base - 1, 11); }
    spikes(c1, c2, base = 14) {
      for (let c = c1; c <= c2; c++) this.spike(c, base);
      return this;
    }
    spring(c, base = 14) { return this.set(c, base - 1, 9); }
    coin(c, r) {
      this.coins.push({ x: (c + 0.5) * T, y: (r + 0.5) * T, phase: (c * 1.37 + r * 0.91) % 6.28, taken: false });
      return this;
    }
    coinRow(c1, c2, row, step = 1) {
      for (let c = c1; c <= c2; c += step) this.coin(c, row);
      return this;
    }
    coinColumn(c, rows) {
      for (const r of rows) this.coin(c, r);
      return this;
    }
    coinPath(startC, stepC, rows) {
      rows.forEach((r, i) => this.coin(startC + i * stepC, r));
      return this;
    }
    enemy(type, c, row, opts = {}) {
      this.enemySpawns.push({
        type, col: c, row, dir: opts.dir ?? -1,
        rangeX: (opts.rangeX ?? 0) * T, rangeY: (opts.rangeY ?? 0) * T
      });
      return this;
    }
    moving(xTiles, yTiles, widthTiles, axis, distTiles, speed = 1.5, phase = 0) {
      this.platforms.push({
        ox: xTiles * T, oy: yTiles * T, w: widthTiles * T, h: 14,
        ampX: axis === 'x' ? distTiles * T : 0,
        ampY: axis === 'y' ? distTiles * T : 0,
        speed, phase
      });
      return this;
    }
    checkpointAt(c, row = 14) {
      this.checkpoints.push({ x: (c + 0.5) * T, baseY: row * T, activated: false });
      return this;
    }
    goalAt(c, row = 14) {
      this.goal = { x: (c + 0.5) * T, baseY: row * T };
      return this;
    }
    sign(c, row, text) {
      this.hints.push({ x: (c + 0.5) * T, baseY: row * T, text });
      return this;
    }
    startAt(c, row = 14) {
      this.start = { x: (c + 0.5) * T, y: row * T };
      return this;
    }
    build() {
      return {
        theme: this.theme, name: this.name, subtitle: this.subtitle, width: this.width,
        pxW: this.width * T, grid: this.grid, time: this.time, qitems: this.qitems,
        coins: this.coins, enemySpawns: this.enemySpawns, platforms: this.platforms,
        hints: this.hints, checkpoints: this.checkpoints, goal: this.goal, start: this.start
      };
    }
  }

  // ------------------------------------------------------------------ levels
  function meadowLevel() {
    const b = new LevelBuilder({ theme: 'meadow', name: 'Sunny Meadow', subtitle: 'World 1-1', width: 224, time: 300 });
    b.startAt(3, 14);
    b.ground(0, 24, 14); b.ground(28, 53, 14); b.ground(58, 93, 14);
    b.ground(98, 138, 14); b.ground(143, 181, 14); b.ground(186, 223, 14);

    b.sign(4, 14, '\u2190 \u2192 MOVE  \u00b7  SPACE JUMP');
    b.coinRow(8, 11, 12);
    b.brick(12, 10); b.q(13, 10, 'acorn'); b.brick(14, 10); b.q(15, 10, 'coin'); b.brick(16, 10);
    b.enemy('gloomp', 19, 14);
    b.pipe(21, 2, 14);
    b.coinPath(25, 1, [11, 10, 9]);

    b.platform(31, 35, 11); b.coinRow(32, 34, 10);
    b.enemy('gloomp', 38, 14);
    b.brick(41, 9); b.q(42, 9, 'coin'); b.brick(43, 9); b.brick(44, 9);
    b.enemy('gloomp', 46, 14, { dir: 1 });
    b.pipe(50, 2, 14);
    b.coinPath(54, 1, [11, 10, 9, 10]);

    b.checkpointAt(61, 14);
    b.enemy('gloomp', 65, 14); b.enemy('gloomp', 68, 14);
    b.pipe(72, 2, 14);
    b.brick(76, 10); b.q(77, 10, 'coin'); b.brick(78, 10); b.brick(79, 10); b.q(80, 10, 'acorn');
    b.coinPath(94, 1, [11, 10, 9, 10]);
    b.moving(95, 12, 2, 'x', 1.3, 1.6, 0.2);

    b.platform(100, 104, 11); b.coinRow(101, 103, 10);
    b.enemy('gloomp', 107, 14); b.enemy('gloomp', 110, 14, { dir: 1 });
    b.pipe(112, 2, 14);
    b.brick(115, 10); b.q(116, 10, 'coin'); b.brick(117, 10); b.q(118, 10, 'coin'); b.brick(119, 10);
    b.spring(123, 14); b.coinColumn(123, [11, 10, 9, 8]);
    for (let i = 0; i < 5; i++) b.hard(128 + i, 128 + i, 13 - i, 13);
    for (let i = 0; i < 4; i++) b.hard(133 + i, 133 + i, 10 + i, 13);
    b.coinRow(129, 132, 8);
    b.coinPath(139, 1, [11, 10, 9, 10]);
    b.moving(140.5, 12, 2, 'y', 0.8, 2.0, 0.5);

    b.checkpointAt(146, 14);
    b.enemy('gloomp', 149, 14); b.enemy('spiky', 153, 14);
    b.enemy('flapper', 158, 9, { rangeY: 1.1, rangeX: 1.2, dir: 1 });
    b.platform(160, 164, 11); b.coinRow(161, 163, 10);
    b.pipe(167, 2, 14);
    b.brick(170, 9); b.brick(171, 9); b.q(172, 9, 'coin'); b.brick(173, 9); b.brick(174, 9);
    b.enemy('gloomp', 176, 14, { dir: -1 });
    b.coinPath(182, 1, [11, 10, 9, 10]);
    b.moving(183.5, 12, 2, 'x', 1.2, 1.7, 0.0);

    b.enemy('gloomp', 190, 14); b.enemy('gloomp', 193, 14, { dir: 1 });
    b.brick(195, 10); b.q(196, 10, 'acorn'); b.brick(197, 10); b.q(198, 10, 'coin'); b.brick(199, 10);
    for (let i = 0; i < 5; i++) b.hard(202 + i, 202 + i, 13 - i, 13);
    for (let i = 0; i < 4; i++) b.hard(207 + i, 207 + i, 10 + i, 13);
    b.coinRow(203, 206, 8);
    b.goalAt(216, 14);
    return b.build();
  }

  function cliffsLevel() {
    const b = new LevelBuilder({ theme: 'cliffs', name: 'Breezy Cliffs', subtitle: 'World 1-2', width: 240, time: 320 });
    b.startAt(3, 14);
    b.ground(0, 21, 14); b.ground(26, 43, 13); b.ground(48, 66, 14);
    b.ground(72, 92, 13); b.ground(98, 118, 14); b.ground(126, 148, 13);
    b.ground(154, 176, 12); b.ground(181, 205, 14); b.ground(211, 239, 13);

    b.sign(4, 14, 'HOLD SHIFT TO RUN');
    b.coinRow(7, 10, 12);
    b.brick(12, 10); b.q(13, 10, 'acorn'); b.brick(14, 10); b.brick(15, 10);
    b.enemy('gloomp', 17, 14);
    b.pipe(19, 2, 14);
    b.coinPath(22, 1, [11, 10, 9, 10]);

    b.platform(28, 32, 11); b.coinRow(29, 31, 10);
    b.enemy('gloomp', 35, 13);
    b.brick(36, 9); b.q(37, 9, 'coin'); b.brick(38, 9); b.brick(39, 9);
    b.enemy('gloomp', 41, 13, { dir: 1 });
    b.coinPath(44, 1, [11, 10, 9, 10]);

    b.checkpointAt(51, 14);
    b.brick(53, 10); b.q(54, 10, 'coin'); b.q(55, 10, 'acorn'); b.brick(56, 10);
    b.enemy('gloomp', 59, 14); b.enemy('spiky', 62, 14);
    b.pipe(64, 2, 14);
    b.coinRow(68, 70, 10);
    b.moving(69, 12, 2, 'x', 1.5, 1.6, 0.7);

    b.brick(75, 9); b.q(76, 9, 'coin'); b.brick(77, 9);
    b.spring(79, 13); b.coinColumn(79, [10, 9, 8, 7, 6]);
    b.enemy('gloomp', 83, 13);
    b.platform(85, 89, 11); b.coinRow(86, 88, 10); b.enemy('gloomp', 87, 11);
    b.coinPath(93, 1, [11, 10, 9, 10, 11]);
    b.moving(95, 12, 2, 'x', 1.3, 1.5, 0.2);

    b.checkpointAt(102, 14);
    b.pipe(104, 2, 14);
    b.brick(107, 10); b.q(108, 10, 'acorn'); b.brick(109, 10); b.q(110, 10, 'coin'); b.brick(111, 10);
    b.enemy('spiky', 113, 14); b.enemy('gloomp', 116, 14, { dir: 1 });

    b.platform(120, 121, 12); b.coinRow(120, 121, 11);
    b.platform(123, 124, 11); b.coinRow(123, 124, 10);

    b.checkpointAt(129, 13);
    b.enemy('spiky', 135, 13);
    b.enemy('flapper', 139, 8, { rangeY: 1.1, rangeX: 1.3, dir: 1 });
    b.platform(141, 145, 11); b.coinRow(142, 144, 10);
    b.enemy('gloomp', 147, 13);
    b.platform(150, 152, 12); b.coinRow(150, 152, 11);

    b.enemy('gloomp', 158, 12); b.enemy('gloomp', 161, 12, { dir: 1 });
    b.brick(164, 9); b.q(165, 9, 'coin'); b.brick(166, 9); b.q(167, 9, 'acorn'); b.brick(168, 9);
    b.spring(171, 12); b.coinColumn(171, [9, 8, 7, 6]);
    b.checkpointAt(173, 12);
    b.coinPath(177, 1, [11, 10, 9, 10]);

    b.checkpointAt(185, 14);
    b.enemy('flapper', 189, 9, { rangeY: 1.1, rangeX: 1.25, dir: -1 });
    b.brick(192, 10); b.q(193, 10, 'coin'); b.brick(194, 10); b.q(195, 10, 'acorn'); b.brick(196, 10);
    b.enemy('spiky', 199, 14); b.enemy('gloomp', 202, 14, { dir: 1 });
    b.platform(207, 209, 12); b.coinRow(207, 209, 11);

    b.enemy('gloomp', 214, 13); b.enemy('spiky', 217, 13);
    b.coinRow(219, 222, 11);
    for (let i = 0; i < 5; i++) b.hard(223 + i, 223 + i, 12 - i, 12);
    for (let i = 0; i < 4; i++) b.hard(228 + i, 228 + i, 9 + i, 12);
    b.goalAt(234, 13);
    return b.build();
  }

  function ruinsLevel() {
    const b = new LevelBuilder({ theme: 'ruins', name: 'Starlight Ruins', subtitle: 'World 1-3', width: 260, time: 340 });
    b.startAt(3, 14);
    b.ground(0, 22, 14); b.ground(28, 48, 14); b.ground(53, 78, 14); b.ground(84, 112, 13);
    b.ground(118, 146, 14); b.ground(152, 180, 13); b.ground(187, 218, 14); b.ground(223, 259, 13);

    b.sign(4, 14, 'THE RUINS AHEAD');
    b.coinRow(7, 10, 12);
    b.q(12, 10, 'acorn'); b.brick(13, 10); b.q(14, 10, 'coin');
    b.enemy('gloomp', 16, 14);
    b.spikes(18, 19, 14);
    b.platform(24, 26, 12); b.coinRow(24, 26, 11);

    b.checkpointAt(31, 14);
    b.enemy('gloomp', 35, 14);
    b.brick(37, 10); b.q(38, 10, 'coin'); b.brick(39, 10); b.q(40, 10, 'acorn'); b.brick(41, 10);
    b.platform(43, 46, 11); b.coinRow(43, 45, 10); b.enemy('spiky', 45, 14);
    b.coinPath(49, 1, [11, 10, 9, 10]);

    b.pipe(55, 2, 14);
    b.enemy('gloomp', 58, 14);
    b.spring(61, 14); b.coinColumn(61, [11, 10, 9, 8, 7]);
    b.enemy('gloomp', 65, 14);
    b.brick(67, 9); b.brick(68, 9); b.q(69, 9, 'coin'); b.brick(70, 9);
    b.enemy('spiky', 73, 14);
    b.enemy('flapper', 75, 8, { rangeY: 1.0, rangeX: 1.0, dir: -1 });
    b.coinRow(79, 81, 10);
    b.moving(81, 12, 2, 'x', 1.4, 1.6, 0.3);

    b.checkpointAt(88, 13);
    b.enemy('flapper', 92, 8, { rangeY: 1.1, rangeX: 1.15, dir: 1 });
    b.spikes(96, 98, 13);
    b.brick(101, 9); b.q(102, 9, 'acorn'); b.brick(103, 9); b.q(104, 9, 'coin');
    b.enemy('gloomp', 106, 13); b.enemy('spiky', 109, 13);
    b.platform(107, 111, 11); b.coinRow(108, 110, 10);
    b.coinPath(113, 1, [10, 9, 8, 9, 10]);
    b.moving(115, 11, 2, 'y', 1.2, 2.0, 0.0);

    b.checkpointAt(121, 14);
    b.enemy('spiky', 125, 14); b.enemy('gloomp', 128, 14);
    b.platform(130, 134, 11); b.coinRow(131, 133, 10);
    b.enemy('flapper', 136, 8, { rangeY: 1.2, rangeX: 1.35, dir: -1 });
    b.spring(139, 14); b.coinColumn(139, [11, 10, 9, 8]);
    b.pipe(143, 2, 14);
    b.coinPath(147, 1, [11, 10, 9, 10, 11]);

    b.checkpointAt(155, 13);
    b.enemy('spiky', 159, 13);
    b.brick(162, 9); b.q(163, 9, 'acorn'); b.brick(164, 9); b.q(165, 9, 'coin'); b.brick(166, 9);
    b.enemy('gloomp', 168, 13);
    b.platform(170, 175, 11); b.coinRow(171, 174, 10); b.enemy('gloomp', 173, 11);
    b.spikes(177, 178, 13);
    b.platform(182, 184, 12); b.coinRow(182, 184, 11);

    b.checkpointAt(190, 14);
    b.enemy('gloomp', 194, 14); b.enemy('spiky', 197, 14);
    b.brick(199, 10); b.q(200, 10, 'acorn'); b.brick(201, 10); b.q(202, 10, 'coin'); b.brick(203, 10);
    b.enemy('gloomp', 205, 14, { dir: 1 });
    b.platform(206, 211, 11); b.coinRow(207, 210, 10);
    b.spikes(213, 214, 14);
    b.enemy('spiky', 216, 14);
    b.coinPath(219, 1, [11, 10, 9, 10]);

    b.enemy('gloomp', 227, 13); b.enemy('spiky', 231, 13);
    b.coinRow(233, 236, 11);
    for (let i = 0; i < 5; i++) b.hard(238 + i, 238 + i, 12 - i, 12);
    for (let i = 0; i < 4; i++) b.hard(243 + i, 243 + i, 9 + i, 12);
    b.goalAt(251, 13);
    return b.build();
  }

  const LEVELS = [meadowLevel, cliffsLevel, ruinsLevel];

  // ------------------------------------------------------------------ game state
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const pauseBtn = document.getElementById('pauseBtn');
  const muteBtn = document.getElementById('muteBtn');
  const restartBtn = document.getElementById('restartBtn');
  const touchControls = document.getElementById('touchControls');

  let state = 'title';
  let level = null;
  let levelIndex = 0;
  let player = null;
  let camera = { x: 0, shake: 0 };
  let run = { score: 0, coins: 0, lives: 3 };
  let timeLeft = 0;
  let clock = 0;
  let levelTime = 0;
  let introT = 0;
  let overlayT = 0;
  let completionInfo = null;
  let screenFx = [];
  let confettiTimer = 0;
  let jumpBuffer = 0;
  let debugFreeze = false;
  let best = 0;
  try { best = parseInt(localStorage.getItem('pipAcornBest') || '0', 10) || 0; } catch (err) { best = 0; }

  const keys = Object.create(null);
  const touch = { left: false, right: false, jump: false, run: false };
  const input = { left: false, right: false, jump: false, run: false };

  function tileAt(c, r) {
    if (!level || c < 0 || c >= level.width || r < 0 || r >= ROWS) return 0;
    return level.grid[r][c];
  }
  function setTile(c, r, v) {
    if (level && c >= 0 && c < level.width && r >= 0 && r < ROWS) level.grid[r][c] = v;
  }
  function isSolid(t) { return SOLID.has(t); }
  function solidAt(c, r) {
    if (c < 0 || c >= level.width) return true;
    if (r < 0 || r >= ROWS) return false;
    return SOLID.has(level.grid[r][c]);
  }
  function solidInCol(col, y, h) {
    const r1 = Math.floor((y + 2) / T);
    const r2 = Math.floor((y + h - 1) / T);
    for (let r = r1; r <= r2; r++) if (solidAt(col, r)) return true;
    return false;
  }
  function readInput() {
    const left = !!(keys.ArrowLeft || keys.KeyA || touch.left);
    const right = !!(keys.ArrowRight || keys.KeyD || touch.right);
    const jump = !!(keys.Space || keys.ArrowUp || keys.KeyW || touch.jump);
    input.left = left;
    input.right = right;
    input.jump = jump;
    input.run = !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyX || touch.run);
  }

  function createPlayer(cx, bottomY, big = false) {
    const w = big ? 26 : 22;
    const h = big ? 44 : 28;
    return {
      x: cx - w / 2, y: bottomY - h, w, h, vx: 0, vy: 0, face: 1,
      onGround: false, coyote: 0, invuln: 0.7, big, dead: false, deadT: 0,
      riding: null, anim: 0, prevBottom: bottomY, safeX: cx, safeY: bottomY
    };
  }

  function createEnemy(spawn, index) {
    const base = {
      type: spawn.type, dir: spawn.dir, dead: false, deadT: 0,
      phase: index * 1.73 + 0.4, t: 0, remove: false, vy: 0, onGround: false
    };
    if (spawn.type === 'flapper') {
      const w = 28, h = 22;
      return Object.assign(base, {
        w, h, baseX: (spawn.col + 0.5) * T - w / 2, baseY: spawn.row * T,
        rangeX: spawn.rangeX, rangeY: spawn.rangeY || 32,
        x: (spawn.col + 0.5) * T - w / 2, y: spawn.row * T, vx: 0
      });
    }
    const w = spawn.type === 'spiky' ? 28 : 26;
    const h = 24;
    const speed = spawn.type === 'spiky' ? 44 : 52;
    return Object.assign(base, {
      w, h, x: (spawn.col + 0.5) * T - w / 2, y: spawn.row * T - h,
      vx: spawn.dir * speed, speed
    });
  }

  function clearFx() {
    screenFx = [];
    confettiTimer = 0;
  }

  function loadLevel(index) {
    levelIndex = index;
    level = LEVELS[index]();
    level.qitems = new Map(level.qitems);
    level.platforms.forEach((p) => {
      p.t = 0;
      p.x = p.ox + p.ampX * Math.sin(p.phase);
      p.y = p.oy + p.ampY * Math.sin(p.phase);
      p.dx = 0; p.dy = 0;
    });
    level.enemies = level.enemySpawns.map(createEnemy);
    level.powerups = [];
    level.particles = [];
    level.popCoins = [];
    level.texts = [];
    level.bumps = [];
    level.springFx = new Map();
    level.checkpoints.forEach((cp) => { cp.activated = false; });
    timeLeft = level.time;
    levelTime = 0;
    introT = 2.5;
    jumpBuffer = 0;
    player = createPlayer(level.start.x, level.start.y, false);
    player.invuln = 0.8;
    camera.x = clamp(player.x - W * 0.34, 0, level.pxW - W);
    camera.shake = 0;
    debugFreeze = false;
    clearFx();
    state = 'playing';
    pauseBtn.textContent = 'Pause';
    sound.startMusic(level.theme);
  }

  function newGame() {
    sound.ensure();
    run = { score: 0, coins: 0, lives: 3, totalCoins: 0 };
    loadLevel(0);
  }

  function nextLevel() {
    if (levelIndex + 1 < LEVELS.length) {
      loadLevel(levelIndex + 1);
    } else {
      state = 'victory';
      overlayT = 0;
      clearFx();
      spawnScreenConfetti(150);
      if (run.score > best) {
        best = run.score;
        try { localStorage.setItem('pipAcornBest', String(best)); } catch (err) { /* ignore */ }
      }
      sound.stopMusic();
      sound.play('fanfare');
    }
  }

  function handleConfirm() {
    if (state === 'title') {
      sound.play('select');
      newGame();
    } else if (state === 'levelComplete') {
      sound.play('select');
      nextLevel();
    } else if (state === 'gameover') {
      sound.play('select');
      newGame();
    } else if (state === 'victory') {
      sound.play('select');
      state = 'title';
      clearFx();
      loadTitleLevel();
    }
  }

  function loadTitleLevel() {
    level = null;
    player = null;
    state = 'title';
    sound.stopMusic();
    pauseBtn.textContent = 'Pause';
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      sound.stopMusic();
      sound.play('pause');
      pauseBtn.textContent = 'Resume';
    } else if (state === 'paused') {
      state = 'playing';
      pauseBtn.textContent = 'Pause';
      sound.play('select');
      sound.startMusic(level.theme);
    }
  }

  function toggleMute() {
    sound.muted = !sound.muted;
    muteBtn.textContent = sound.muted ? 'Sound: Off' : 'Sound: On';
    if (sound.muted) sound.stopMusic();
    else if (state === 'playing') { sound.ensure(); sound.startMusic(level.theme); }
  }

  // ------------------------------------------------------------------ effects helpers
  function addParticle(p) {
    if (!level) return;
    level.particles.push(Object.assign({
      x: 0, y: 0, vx: 0, vy: 0, gravity: 900, life: 0.5, maxLife: 0.5,
      color: '#fff', size: 5, shape: 'rect', rot: 0, vr: 0, drag: 0
    }, p, { maxLife: p.life ?? 0.5 }));
  }
  function addFloatText(x, y, text, color = '#fff6cf', size = 17) {
    if (!level) return;
    level.texts.push({ x, y, text, color, size, life: 1.05, maxLife: 1.05 });
  }
  function emitPuff(x, y, colors = ['#ffffff', '#dcefff'], count = 7, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.PI + (i / Math.max(1, count - 1)) * Math.PI;
      const sp = (45 + Math.random() * 95) * power;
      addParticle({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, gravity: 180,
        life: 0.32 + Math.random() * 0.18, color: colors[i % colors.length],
        size: 5 + Math.random() * 4, shape: 'circle', drag: 2
      });
    }
  }
  function emitSparkle(x, y, color = '#ffe06a', count = 10, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (50 + Math.random() * 140) * power;
      addParticle({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, gravity: 240,
        life: 0.35 + Math.random() * 0.35, color: i % 3 === 0 ? '#ffffff' : color,
        size: 3 + Math.random() * 3, shape: i % 2 ? 'circle' : 'rect', drag: 1.4
      });
    }
  }
  function emitBrick(x, y, pal) {
    const cols = [pal.brick.base, pal.brick.light, pal.brick.dark, pal.brick.mortar];
    for (let i = 0; i < 9; i++) {
      addParticle({
        x: x + (Math.random() - 0.5) * 24, y: y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 260, vy: -120 - Math.random() * 260,
        gravity: 1100, life: 0.6 + Math.random() * 0.3, color: cols[i % cols.length],
        size: 5 + Math.random() * 5, shape: 'rect', rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 14
      });
    }
  }
  function emitConfettiWorld(x, y, count, colors) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
      const sp = 120 + Math.random() * 420;
      addParticle({
        x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 20,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, gravity: 620,
        life: 1.4 + Math.random() * 1.3, color: colors[i % colors.length],
        size: 5 + Math.random() * 5, shape: 'rect', rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 12, drag: 0.25
      });
    }
  }
  function spawnScreenConfetti(count) {
    const colors = ['#ffd447', '#ff8a3d', '#6ee7a0', '#6cc8ff', '#ff6b9d', '#a896ff', '#ffffff'];
    for (let i = 0; i < count; i++) {
      screenFx.push({
        x: Math.random() * W, y: -20 - Math.random() * H * 0.9,
        vx: (Math.random() - 0.5) * 90, vy: 120 + Math.random() * 190,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10,
        sway: 18 + Math.random() * 34, phase: Math.random() * 6.28,
        size: 5 + Math.random() * 6, color: colors[i % colors.length],
        life: 4 + Math.random() * 3, maxLife: 7
      });
    }
  }

  // ------------------------------------------------------------------ block / player actions
  function addBump(c, r, dur = 0.24) {
    const existing = level.bumps.find((b) => b.c === c && b.r === r);
    if (existing) { existing.t = 0; return; }
    level.bumps.push({ c, r, t: 0, dur });
  }

  function spawnPopCoin(c, r) {
    level.popCoins.push({ x: (c + 0.5) * T, y: r * T, vy: -330, life: 0.55, maxLife: 0.55, phase: r + c });
  }

  function spawnPowerup(c, r) {
    const w = 24, h = 28;
    const cx = (c + 0.5) * T;
    level.powerups.push({
      x: cx - w / 2, y: r * T, w, h, startY: r * T, targetY: r * T - h,
      state: 'emerge', t: 0, vx: 0, vy: 0,
      dir: player.x + player.w / 2 < cx ? 1 : -1, phase: c * 1.3 + r
    });
    sound.play('powerup');
  }

  function hitBlock(c, r) {
    const t = tileAt(c, r);
    const pal = THEMES[level.theme];
    if (t === 3) {
      const item = level.qitems.get(`${c},${r}`) || 'coin';
      setTile(c, r, 4);
      addBump(c, r);
      if (item === 'acorn') {
        spawnPowerup(c, r);
        emitSparkle((c + 0.5) * T, r * T + 6, '#ffe06a', 12, 0.8);
      } else {
        collectCoin(1);
        spawnPopCoin(c, r);
      }
    } else if (t === 2) {
      addBump(c, r);
      if (player.big) {
        setTile(c, r, 0);
        emitBrick((c + 0.5) * T, (r + 0.5) * T, pal);
        run.score += 50;
        camera.shake = Math.max(camera.shake, 5);
        sound.play('brick');
      } else {
        sound.play('bump');
      }
    } else {
      sound.play('bump');
    }
  }

  function collectCoin(silentValue = 0) {
    run.score += 100 * (silentValue || 1);
    run.coins++;
    run.totalCoins = (run.totalCoins || 0) + 1;
    sound.play('coin');
    if (run.coins >= 100) {
      run.coins -= 100;
      run.lives++;
      sound.play('oneup');
      addFloatText(player.x + player.w / 2, player.y - 14, '1-UP!', '#8ff0b4', 19);
    }
  }

  function growPlayer() {
    if (player.big) return;
    const bottom = player.y + player.h;
    player.big = true;
    player.w = 26;
    player.h = 44;
    player.y = bottom - player.h;
    player.invuln = Math.max(player.invuln, 0.7);
    camera.shake = Math.max(camera.shake, 4);
  }

  function shrinkPlayer() {
    const bottom = player.y + player.h;
    player.big = false;
    player.w = 22;
    player.h = 28;
    player.y = bottom - player.h;
    player.invuln = 2.1;
  }

  function damagePlayer() {
    if (!player || player.dead || player.invuln > 0) return;
    if (player.big) {
      shrinkPlayer();
      camera.shake = Math.max(camera.shake, 8);
      sound.play('shrink');
      emitPuff(player.x + player.w / 2, player.y + player.h / 2, ['#ffd447', '#ffffff', '#f28b2d'], 10, 1.2);
      addFloatText(player.x + player.w / 2, player.y - 10, 'OUCH!', '#ffd9c2', 16);
    } else {
      killPlayer();
    }
  }

  function killPlayer() {
    if (!player || player.dead) return;
    player.dead = true;
    player.deadT = 1.55;
    player.vy = -560;
    player.vx = 0;
    player.riding = null;
    run.lives = Math.max(0, run.lives - 1);
    camera.shake = Math.max(camera.shake, 10);
    sound.stopMusic();
    sound.play('die');
  }

  function respawnPlayer() {
    let cx = level.start.x, baseY = level.start.y;
    for (let i = level.checkpoints.length - 1; i >= 0; i--) {
      if (level.checkpoints[i].activated) {
        cx = level.checkpoints[i].x;
        baseY = level.checkpoints[i].baseY;
        break;
      }
    }
    player = createPlayer(cx, baseY, false);
    player.invuln = 2.2;
    camera.x = clamp(player.x - W * 0.34, 0, level.pxW - W);
    jumpBuffer = 0;
    state = 'playing';
    sound.startMusic(level.theme);
  }

  // ------------------------------------------------------------------ world updates
  function updatePlatforms(dt) {
    for (const p of level.platforms) {
      p.t += dt;
      const nx = p.ox + p.ampX * Math.sin(p.t * p.speed + p.phase);
      const ny = p.oy + p.ampY * Math.sin(p.t * p.speed + p.phase);
      p.dx = nx - p.x;
      p.dy = ny - p.y;
      p.x = nx;
      p.y = ny;
    }
  }

  function trySpring(p, oldBottom) {
    if (p.vy < 0) return false;
    const newBottom = p.y + p.h;
    const c1 = Math.floor((p.x + 2) / T);
    const c2 = Math.floor((p.x + p.w - 3) / T);
    const r1 = Math.max(0, Math.floor((oldBottom - 8) / T));
    const r2 = Math.min(ROWS - 1, Math.floor(newBottom / T));
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        if (tileAt(c, r) !== 9) continue;
        const top = r * T + 7;
        if (newBottom >= top && oldBottom <= top + 12) {
          p.y = top - p.h;
          p.vy = -SPRING_V;
          p.onGround = false;
          p.riding = null;
          p.coyote = 0;
          level.springFx.set(`${c},${r}`, 0.28);
          sound.play('spring');
          emitPuff((c + 0.5) * T, top, ['#ffffff', '#ffe27a'], 4, 0.6);
          return true;
        }
      }
    }
    return false;
  }

  function updatePlayer(dt) {
    const p = player;
    p.anim += dt;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.riding) {
      p.x += p.riding.dx;
      p.y += p.riding.dy;
    }
    p.prevBottom = p.y + p.h;

    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const maxSpeed = input.run ? RUN_SPEED : WALK_SPEED;
    if (dir !== 0) {
      p.face = dir;
      let accel = (p.onGround ? GROUND_ACCEL : AIR_ACCEL) * dt;
      if (p.vx * dir < 0) accel *= 1.65;
      p.vx += dir * accel;
      const overDecel = (p.onGround ? GROUND_FRICTION : AIR_FRICTION * 1.5) * dt;
      if (p.vx > maxSpeed) p.vx = Math.max(maxSpeed, p.vx - overDecel);
      if (p.vx < -maxSpeed) p.vx = Math.min(-maxSpeed, p.vx + overDecel);
    } else {
      const decel = (p.onGround ? GROUND_FRICTION : AIR_FRICTION) * dt;
      if (Math.abs(p.vx) <= decel) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * decel;
    }

    if (p.onGround) p.coyote = COYOTE_TIME;
    else p.coyote = Math.max(0, p.coyote - dt);
    if (jumpBuffer > 0) jumpBuffer = Math.max(0, jumpBuffer - dt);
    if (jumpBuffer > 0 && p.coyote > 0) {
      p.vy = -JUMP_V;
      p.onGround = false;
      p.coyote = 0;
      p.riding = null;
      jumpBuffer = 0;
      sound.play('jump');
      emitPuff(p.x + p.w / 2, p.y + p.h, ['#ffffff', '#e8f5ff'], 4, 0.55);
    }
    if (p.vy < 0 && !input.jump && p.vy < -235) p.vy = -235;
    p.vy = Math.min(MAX_FALL, p.vy + GRAVITY * dt);

    const wasOnGround = p.onGround;
    p.onGround = false;

    // Horizontal movement and solid tile resolution.
    p.x += p.vx * dt;
    const maxX = level.pxW - p.w;
    if (p.x < 0) { p.x = 0; if (p.vx < 0) p.vx = 0; }
    if (p.x > maxX) { p.x = maxX; if (p.vx > 0) p.vx = 0; }
    if (p.vx > 0) {
      const col = Math.floor((p.x + p.w - 0.001) / T);
      if (solidInCol(col, p.y, p.h)) { p.x = col * T - p.w; p.vx = 0; }
    } else if (p.vx < 0) {
      const col = Math.floor(p.x / T);
      if (solidInCol(col, p.y, p.h)) { p.x = (col + 1) * T; p.vx = 0; }
    }

    // Vertical movement, one-way platforms and moving platforms.
    const oldBottom = p.y + p.h;
    p.y += p.vy * dt;
    if (p.y < 0) { p.y = 0; if (p.vy < 0) p.vy = 0; }
    const newBottom = p.y + p.h;
    let landed = false;
    if (p.vy >= 0) {
      if (trySpring(p, oldBottom)) {
        landed = false;
      } else {
        let landY = Infinity;
        let ridePlat = null;
        const row = Math.floor(newBottom / T);
        if (row >= 0 && row < ROWS) {
          const c1 = Math.floor((p.x + 1) / T);
          const c2 = Math.floor((p.x + p.w - 1) / T);
          for (let c = c1; c <= c2; c++) {
            if (c < 0 || c >= level.width) continue;
            const t = level.grid[row][c];
            if (SOLID.has(t)) {
              landY = Math.min(landY, row * T - p.h);
            } else if (t === 10 && oldBottom <= row * T + 1.6) {
              landY = Math.min(landY, row * T - p.h);
            }
          }
        }
        for (const plat of level.platforms) {
          if (p.x + p.w > plat.x + 3 && p.x < plat.x + plat.w - 3 &&
              oldBottom <= plat.y + 8 && newBottom >= plat.y) {
            const py = plat.y - p.h;
            if (py < landY) { landY = py; ridePlat = plat; }
          }
        }
        if (landY < Infinity) {
          p.y = landY;
          landed = true;
          if (p.vy > 380 && !wasOnGround) emitPuff(p.x + p.w / 2, p.y + p.h, ['#ffffff', '#dbeeff'], 5, 0.7);
          p.vy = 0;
          p.onGround = true;
          p.coyote = COYOTE_TIME;
          p.riding = ridePlat;
        }
      }
    } else {
      // Head bump against blocks.
      const row = Math.floor(p.y / T);
      if (row >= 0 && row < ROWS) {
        const c1 = Math.floor((p.x + 2) / T);
        const c2 = Math.floor((p.x + p.w - 2) / T);
        const hits = [];
        for (let c = c1; c <= c2; c++) {
          if (c >= 0 && c < level.width && isSolid(level.grid[row][c])) hits.push(c);
        }
        if (hits.length) {
          p.y = (row + 1) * T;
          p.vy = 0;
          const mid = clamp(Math.floor((p.x + p.w / 2) / T), 0, level.width - 1);
          const hc = hits.includes(mid) ? mid : hits[0];
          hitBlock(hc, row);
        }
      }
    }
    if (!landed && p.vy >= 0) {
      p.onGround = false;
      p.riding = null;
    }
  }

  function checkHazards() {
    const p = player;
    if (p.dead || p.invuln > 0) return;
    const c1 = Math.floor(p.x / T);
    const c2 = Math.floor((p.x + p.w - 1) / T);
    const r1 = Math.floor(p.y / T);
    const r2 = Math.floor((p.y + p.h - 1) / T);
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        if (tileAt(c, r) !== 11) continue;
        const hx = c * T + 5, hy = r * T + 13, hw = 22, hh = 19;
        if (p.x < hx + hw && p.x + p.w > hx && p.y < hy + hh && p.y + p.h > hy) {
          damagePlayer();
          return;
        }
      }
    }
  }

  function updateGroundEnemy(e, dt) {
    e.vy = Math.min(MAX_FALL, e.vy + GRAVITY * dt);
    e.x += e.vx * dt;
    if (e.vx > 0) {
      const col = Math.floor((e.x + e.w - 0.001) / T);
      if (solidInCol(col, e.y + 2, e.h - 4)) { e.x = col * T - e.w; e.vx = -e.vx; e.dir = -e.dir; }
    } else if (e.vx < 0) {
      const col = Math.floor(e.x / T);
      if (solidInCol(col, e.y + 2, e.h - 4)) { e.x = (col + 1) * T; e.vx = -e.vx; e.dir = -e.dir; }
    }
    const oldBottom = e.y + e.h;
    e.y += e.vy * dt;
    const newBottom = e.y + e.h;
    let landY = Infinity;
    if (e.vy >= 0) {
      const row = Math.floor(newBottom / T);
      if (row >= 0 && row < ROWS) {
        const c1 = Math.floor((e.x + 1) / T);
        const c2 = Math.floor((e.x + e.w - 1) / T);
        for (let c = c1; c <= c2; c++) {
          if (c < 0 || c >= level.width) continue;
          const t = level.grid[row][c];
          if (SOLID.has(t) || (t === 10 && oldBottom <= row * T + 1.6)) {
            landY = Math.min(landY, row * T - e.h);
          }
        }
      }
    }
    if (landY < Infinity) {
      e.y = landY;
      e.vy = 0;
      e.onGround = true;
    } else {
      e.onGround = false;
    }
    if (e.onGround) {
      const frontX = e.vx > 0 ? e.x + e.w + 2 : e.x - 2;
      const fc = Math.floor(frontX / T);
      const fr = Math.floor((e.y + e.h + 5) / T);
      if (!ENEMY_GROUND.has(tileAt(fc, fr))) {
        e.vx = -e.vx;
        e.dir = -e.dir;
      }
    }
    if (e.y > H + 260 || e.x < -140 || e.x > level.pxW + 140) e.remove = true;
  }

  function updateEnemies(dt) {
    const p = player;
    for (const e of level.enemies) {
      if (e.dead) {
        e.deadT -= dt;
        if (e.type === 'flapper') e.y += 110 * dt;
        continue;
      }
      if (e.type === 'flapper') {
        e.t += dt;
        e.x = e.baseX + Math.sin(e.t * 0.8 + e.phase) * e.rangeX;
        e.y = e.baseY + Math.sin(e.t * 2.2 + e.phase) * e.rangeY;
        if (e.rangeX > 0) e.dir = Math.cos(e.t * 0.8 + e.phase) >= 0 ? 1 : -1;
      } else {
        updateGroundEnemy(e, dt);
      }
      if (e.dead || e.remove || p.dead) continue;
      if (!aabb(p, e)) continue;

      const stompable = e.type !== 'spiky';
      const fromAbove = p.vy > 0 && p.prevBottom <= e.y + 12;
      if (stompable && fromAbove) {
        e.dead = true;
        e.deadT = 0.35;
        e.vx = 0;
        p.y = e.y - p.h - 1;
        p.vy = input.jump ? -585 : -440;
        p.onGround = false;
        p.riding = null;
        p.coyote = 0;
        run.score += 200;
        addFloatText(e.x + e.w / 2, e.y - 8, '+200', '#fff3b8', 16);
        emitPuff(e.x + e.w / 2, e.y + e.h * 0.5, ['#ffffff', '#ffe6f2', '#d9c7ff'], 7, 0.9);
        camera.shake = Math.max(camera.shake, 3.5);
        sound.play('stomp');
      } else {
        damagePlayer();
        if (p.dead) break;
      }
    }
    level.enemies = level.enemies.filter((e) => {
      if (e.remove) return false;
      if (e.dead) return e.deadT > 0;
      return e.y < H + 320 && e.x > -180 && e.x < level.pxW + 180;
    });
  }

  function updatePowerups(dt) {
    if (!level) return;
    for (const pw of level.powerups) {
      if (pw.state === 'emerge') {
        pw.t += dt;
        const k = clamp(pw.t / 0.5, 0, 1);
        pw.y = pw.startY - (pw.startY - pw.targetY) * easeOutCubic(k);
        if (k >= 1) {
          pw.state = 'active';
          pw.y = pw.targetY;
          pw.vx = pw.dir * 72;
          pw.vy = 0;
        }
        continue;
      }
      pw.vy = Math.min(760, pw.vy + GRAVITY * 0.85 * dt);
      pw.x += pw.vx * dt;
      if (pw.vx > 0) {
        const col = Math.floor((pw.x + pw.w - 0.001) / T);
        if (solidInCol(col, pw.y, pw.h)) { pw.x = col * T - pw.w; pw.vx = -pw.vx; }
      } else if (pw.vx < 0) {
        const col = Math.floor(pw.x / T);
        if (solidInCol(col, pw.y, pw.h)) { pw.x = (col + 1) * T; pw.vx = -pw.vx; }
      }
      const oldBottom = pw.y + pw.h;
      pw.y += pw.vy * dt;
      const newBottom = pw.y + pw.h;
      if (pw.vy >= 0) {
        const row = Math.floor(newBottom / T);
        let landY = Infinity;
        if (row >= 0 && row < ROWS) {
          const c1 = Math.floor((pw.x + 1) / T);
          const c2 = Math.floor((pw.x + pw.w - 1) / T);
          for (let c = c1; c <= c2; c++) {
            if (c < 0 || c >= level.width) continue;
            const t = level.grid[row][c];
            if (SOLID.has(t) || (t === 10 && oldBottom <= row * T + 1.6)) {
              landY = Math.min(landY, row * T - pw.h);
            }
          }
        }
        if (landY < Infinity) { pw.y = landY; pw.vy = 0; }
      }
      if (!player.dead && aabb(player, pw)) {
        pw.remove = true;
        run.score += 1000;
        if (!player.big) {
          growPlayer();
          addFloatText(pw.x + pw.w / 2, pw.y - 10, 'SUPER PIP!', '#fff3b8', 19);
        } else {
          addFloatText(pw.x + pw.w / 2, pw.y - 10, '+1000', '#fff3b8', 18);
        }
        emitSparkle(pw.x + pw.w / 2, pw.y + pw.h / 2, '#ffe06a', 16, 1.2);
        camera.shake = Math.max(camera.shake, 4);
        sound.play('powerup');
      }
    }
    level.powerups = level.powerups.filter((pw) => !pw.remove && pw.y < H + 320 && pw.x > -120 && pw.x < level.pxW + 120);
  }

  function checkCoins() {
    const p = player;
    for (const coin of level.coins) {
      if (coin.taken) continue;
      const nx = clamp(coin.x, p.x, p.x + p.w);
      const ny = clamp(coin.y, p.y, p.y + p.h);
      const dx = coin.x - nx, dy = coin.y - ny;
      if (dx * dx + dy * dy <= 144) {
        coin.taken = true;
        collectCoin(1);
        emitSparkle(coin.x, coin.y, '#ffe06a', 7, 0.65);
      }
    }
  }

  function checkCheckpoints() {
    const p = player;
    for (const cp of level.checkpoints) {
      if (cp.activated) continue;
      const cx = p.x + p.w / 2;
      if (Math.abs(cx - cp.x) < 20 && p.y + p.h >= cp.baseY - 150 && p.y + p.h <= cp.baseY + 6) {
        cp.activated = true;
        run.score += 250;
        addFloatText(cp.x, cp.baseY - 104, 'CHECKPOINT!', '#b8f6e4', 18);
        emitSparkle(cp.x, cp.baseY - 82, '#7ef5dc', 14, 0.95);
        sound.play('checkpoint');
      }
    }
  }

  function completeLevel() {
    if (state !== 'playing' || player.dead) return;
    const clearBonus = 1000;
    const timeBonus = Math.max(0, Math.floor(timeLeft)) * 10;
    const total = clearBonus + timeBonus;
    run.score += total;
    completionInfo = { clearBonus, timeBonus, total, timeLeft: Math.max(0, Math.floor(timeLeft)) };
    overlayT = 0;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    state = 'levelComplete';
    const pal = THEMES[level.theme];
    emitConfettiWorld(level.goal.x, level.goal.baseY - 150, 95, pal.particles);
    emitSparkle(level.goal.x, level.goal.baseY - 150, '#ffe06a', 22, 1.4);
    camera.shake = Math.max(camera.shake, 7);
    sound.stopMusic();
    sound.play('win');
  }

  function checkGoal() {
    const g = level.goal;
    const p = player;
    if (p.x + p.w > g.x - 8 && p.x < g.x + 34 && p.y + p.h > g.baseY - 210 && p.y < g.baseY) {
      completeLevel();
    }
  }

  function updateParticles(dt) {
    if (!level) return;
    for (const p of level.particles) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      if (p.drag) {
        const d = Math.max(0, 1 - p.drag * dt);
        p.vx *= d;
        p.vy *= 1 - Math.min(0.5, p.drag * 0.35 * dt);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    level.particles = level.particles.filter((p) => p.life > 0);
    for (const pc of level.popCoins) {
      pc.life -= dt;
      pc.vy += 760 * dt;
      pc.y += pc.vy * dt;
    }
    level.popCoins = level.popCoins.filter((pc) => pc.life > 0);
    for (const tx of level.texts) {
      tx.life -= dt;
      tx.y -= 38 * dt;
    }
    level.texts = level.texts.filter((tx) => tx.life > 0);
    for (const b of level.bumps) b.t += dt;
    level.bumps = level.bumps.filter((b) => b.t < b.dur);
    for (const [k, v] of level.springFx) {
      const nv = v - dt;
      if (nv <= 0) level.springFx.delete(k);
      else level.springFx.set(k, nv);
    }
  }

  function updateScreenFx(dt) {
    for (const p of screenFx) {
      p.life -= dt;
      p.vy = Math.min(330, p.vy + 220 * dt);
      p.x += p.vx * dt + Math.sin(p.phase + (p.maxLife - p.life) * 2.4) * p.sway * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    screenFx = screenFx.filter((p) => p.life > 0 && p.y < H + 50);
    if (state === 'victory' && screenFx.length < 75) {
      confettiTimer -= dt;
      if (confettiTimer <= 0) {
        confettiTimer = 0.12;
        spawnScreenConfetti(2);
      }
    }
  }

  function updateCamera(dt) {
    const p = player;
    const target = clamp(p.x + p.w / 2 - W * 0.4 + p.face * 56, 0, level.pxW - W);
    camera.x += (target - camera.x) * Math.min(1, dt * 7);
    camera.shake = Math.max(0, camera.shake - dt * 28);
  }

  function updatePlaying(dt) {
    if (debugFreeze) return;
    levelTime += dt;
    introT = Math.max(0, introT - dt);
    readInput();
    updatePlatforms(dt);
    camera.shake = Math.max(0, camera.shake - dt * 28);

    if (player.dead) {
      player.deadT -= dt;
      player.vy = Math.min(MAX_FALL, player.vy + GRAVITY * dt);
      player.y += player.vy * dt;
      updateEnemies(dt);
      updateParticles(dt);
      if (player.deadT <= 0) {
        if (run.lives > 0) {
          respawnPlayer();
        } else {
          state = 'gameover';
          overlayT = 0;
          if (run.score > best) {
            best = run.score;
            try { localStorage.setItem('pipAcornBest', String(best)); } catch (err) { /* ignore */ }
          }
          sound.stopMusic();
          sound.play('gameover');
        }
      }
      return;
    }

    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      killPlayer();
      return;
    }

    updatePlayer(dt);
    checkHazards();
    updateEnemies(dt);
    updatePowerups(dt);
    if (!player.dead) {
      checkCoins();
      checkCheckpoints();
      checkGoal();
    }
    if (state !== 'playing') return;
    updateParticles(dt);
    updateCamera(dt);
    if (player.y > H + 130) killPlayer();
  }

  // ------------------------------------------------------------------ backgrounds
  function drawCloud(c, x, y, s, color, shade) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.fillStyle = shade;
    c.beginPath();
    c.ellipse(2, 16, 66, 15, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = color;
    c.beginPath();
    c.arc(-34, 7, 21, 0, Math.PI * 2);
    c.arc(-4, -6, 29, 0, Math.PI * 2);
    c.arc(28, 5, 23, 0, Math.PI * 2);
    c.arc(54, 13, 15, 0, Math.PI * 2);
    c.fill();
    rr(c, -48, 2, 108, 22, 11);
    c.fill();
    c.restore();
  }

  function drawWaveLayer(c, camX, parallax, baseY, amp, wavelength, phase, color) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) {
      const wx = x + camX * parallax;
      const y = baseY - (Math.sin(wx / wavelength + phase) * amp +
        Math.sin(wx / (wavelength * 0.43) + phase * 1.7) * amp * 0.35 + amp);
      c.lineTo(x, y);
    }
    c.lineTo(W, H);
    c.closePath();
    c.fill();
  }

  function drawRuinsTowers(c, camX, parallax, pal) {
    const span = 1500;
    for (let i = 0; i < 9; i++) {
      const w = 32 + (i % 3) * 11;
      const h = 86 + (hash2(i, 17) % 72);
      const x = mod(i * 191 + 30 - camX * parallax, span) - 170;
      const top = H - 64 - h;
      c.fillStyle = pal.mid;
      c.fillRect(x, top, w, h + 90);
      c.fillRect(x + 8, top - 30, w - 16, 32);
      c.fillStyle = pal.far;
      for (let k = 0; k < w; k += 12) c.fillRect(x + k, top - 8, 7, 8);
      c.fillStyle = 'rgba(105, 230, 220, 0.32)';
      for (let k = 0; k < 3; k++) {
        const wy = top + 18 + k * 24;
        c.beginPath();
        c.arc(x + w / 2, wy + 4, 3.2, Math.PI, 0);
        c.lineTo(x + w / 2 + 3.2, wy + 12);
        c.lineTo(x + w / 2 - 3.2, wy + 12);
        c.closePath();
        c.fill();
      }
    }
  }

  function drawBackground(theme, camX, t) {
    const pal = THEMES[theme];
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, pal.sky[0]);
    grad.addColorStop(0.56, pal.sky[1]);
    grad.addColorStop(1, pal.sky[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    if (theme === 'ruins') {
      for (let i = 0; i < 90; i++) {
        const sx = mod(i * 137.5 + 21 - camX * 0.025, W + 40) - 20;
        const sy = 10 + (hash2(i, 5) % 330);
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + i * 1.7));
        const size = i % 7 === 0 ? 2.6 : 1.5;
        ctx.fillStyle = `rgba(215, 225, 255, ${(0.25 + 0.6 * tw).toFixed(3)})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), size, size);
        if (i % 13 === 0) {
          ctx.fillStyle = `rgba(215, 225, 255, ${(0.25 * tw).toFixed(3)})`;
          ctx.fillRect(Math.round(sx) - 4, Math.round(sy) + 1, 10, 1);
          ctx.fillRect(Math.round(sx) + 2, Math.round(sy) - 3, 1, 8);
        }
      }
    } else if (theme === 'cliffs') {
      for (let i = 0; i < 26; i++) {
        const sx = mod(i * 211 + 40 - camX * 0.02, W + 20) - 10;
        const sy = 16 + (hash2(i, 3) % 190);
        ctx.fillStyle = `rgba(255, 240, 220, ${(0.2 + 0.35 * Math.abs(Math.sin(t + i))).toFixed(2)})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
      }
    }

    const sx = pal.sunX * W;
    const sy = pal.sunY;
    const sr = pal.sunR;
    const glow = ctx.createRadialGradient(sx, sy, sr * 0.4, sx, sy, sr * 3.6);
    glow.addColorStop(0, pal.sunGlow);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - sr * 3.6, sy - sr * 3.6, sr * 7.2, sr * 7.2);
    ctx.fillStyle = pal.sun;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    if (theme === 'ruins') {
      ctx.fillStyle = 'rgba(140, 150, 200, 0.3)';
      ctx.beginPath(); ctx.arc(sx - 16, sy - 10, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + 13, sy + 8, 11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + 2, sy - 22, 5, 0, Math.PI * 2); ctx.fill();
    } else if (theme === 'meadow') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.beginPath(); ctx.arc(sx - 14, sy - 14, sr * 0.42, 0, Math.PI * 2); ctx.fill();
    }

    if (theme !== 'ruins') {
      for (let i = 0; i < 7; i++) {
        const span = W + 380;
        const cx = mod(i * 263 + 90 - camX * 0.12 - t * (5 + (i % 3) * 2), span) - 190;
        const cy = 52 + ((i * 67) % 130);
        const sc = 0.58 + (i % 4) * 0.15;
        drawCloud(ctx, cx, cy, sc, pal.cloud, pal.cloudShade);
      }
    } else {
      // Low drifting mist in the night sky.
      for (let i = 0; i < 4; i++) {
        const cx = mod(i * 320 + 120 - camX * 0.08 - t * 6, W + 320) - 160;
        ctx.fillStyle = 'rgba(120, 130, 230, 0.07)';
        ctx.beginPath();
        ctx.ellipse(cx, 330 + i * 18, 180, 18, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (theme === 'meadow') {
      drawWaveLayer(ctx, camX, 0.16, H - 48, 34, 185, 0.3, pal.far);
      drawWaveLayer(ctx, camX, 0.34, H - 14, 22, 128, 1.8, pal.mid);
      // Tiny trees dotted along the nearer ridge.
      for (let i = 0; i < 10; i++) {
        const span = 1400;
        const tx = mod(i * 157 + 46 - camX * 0.34, span) - 120;
        const ty = H - 74 + Math.sin((tx + camX * 0.34) / 128 + 1.8) * 15;
        ctx.fillStyle = pal.near;
        ctx.beginPath(); ctx.arc(tx, ty, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#783f28';
        ctx.fillRect(tx - 2, ty + 8, 4, 13);
      }
      drawWaveLayer(ctx, camX, 0.5, H + 12, 18, 92, 0.2, pal.near);
    } else if (theme === 'cliffs') {
      drawWaveLayer(ctx, camX, 0.14, H - 34, 62, 156, 0.5, pal.far);
      drawWaveLayer(ctx, camX, 0.28, H - 8, 36, 108, 2.2, pal.mid);
      drawWaveLayer(ctx, camX, 0.48, H + 12, 20, 72, 0.8, pal.near);
    } else {
      drawWaveLayer(ctx, camX, 0.11, H - 18, 74, 106, 0.2, pal.far);
      drawRuinsTowers(ctx, camX, 0.27, pal);
      drawWaveLayer(ctx, camX, 0.46, H + 14, 20, 82, 2.6, pal.near);
    }

    const haze = ctx.createLinearGradient(0, H - 190, 0, H);
    haze.addColorStop(0, 'rgba(0, 0, 0, 0)');
    haze.addColorStop(1, theme === 'ruins' ? 'rgba(8, 10, 34, 0.5)' : 'rgba(255, 255, 255, 0.16)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, H - 190, W, 190);
  }

  // ------------------------------------------------------------------ tiles
  function drawGroundTile(c, x, y, col, row, pal, theme) {
    const g = pal.ground;
    c.fillStyle = g.base;
    c.fillRect(x, y, T, T);
    for (let i = 0; i < 3; i++) {
      const h = hash2(col * 9 + i, row * 13 + 3);
      const px = x + 4 + (h % 19);
      const py = y + 14 + ((h >>> 5) % 14);
      c.globalAlpha = 0.5;
      c.fillStyle = i === 0 ? g.light : g.dark;
      c.fillRect(px, py, 3 + (h % 4), 2);
      c.globalAlpha = 1;
    }
    c.fillStyle = 'rgba(0, 0, 0, 0.1)';
    c.fillRect(x, y + T - 2, T, 2);
    if (tileAt(col, row - 1) !== 1) {
      c.fillStyle = g.top;
      c.fillRect(x, y, T, 10);
      c.fillStyle = g.topLight;
      c.fillRect(x, y, T, 3);
      c.fillStyle = g.top;
      for (let i = 0; i < 4; i++) {
        c.fillRect(x + i * 8 + 1, y + 10, 6, 2);
        c.fillRect(x + i * 8 + 3, y + 12, 2, 2);
      }
      const h = hash2(col, 17);
      if (theme === 'meadow' && h % 9 === 0) {
        const fx = x + 7 + (h % 16);
        c.fillStyle = g.tuft; c.fillRect(fx, y - 5, 2, 6);
        c.fillStyle = h % 2 ? '#ffe36c' : '#ff9dc0'; c.fillRect(fx - 2, y - 8, 6, 4);
        c.fillStyle = '#fff6c9'; c.fillRect(fx, y - 7, 2, 2);
      } else if (theme === 'meadow' && h % 7 === 0) {
        const fx = x + 5 + (h % 19);
        c.fillStyle = g.tuft; c.fillRect(fx, y - 5, 2, 5);
        c.fillRect(fx + 3, y - 3, 2, 3); c.fillRect(fx - 3, y - 3, 2, 3);
      } else if (theme === 'cliffs' && h % 10 === 0) {
        const fx = x + 8 + (h % 13);
        c.fillStyle = g.tuft; c.fillRect(fx, y - 4, 2, 5);
        c.fillRect(fx - 3, y - 2, 3, 2); c.fillRect(fx + 1, y - 5, 2, 2);
      } else if (theme === 'ruins' && h % 8 === 0) {
        const fx = x + 9 + (h % 13);
        c.fillStyle = 'rgba(105, 230, 220, 0.24)';
        c.beginPath(); c.arc(fx, y - 5, 8, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#8cf0dd';
        c.beginPath(); c.moveTo(fx, y - 11); c.lineTo(fx + 4, y - 2); c.lineTo(fx, y + 1); c.lineTo(fx - 4, y - 2); c.closePath(); c.fill();
      }
    }
  }

  function drawBrickTile(c, x, y, pal) {
    const b = pal.brick;
    c.fillStyle = b.base; c.fillRect(x, y, T, T);
    c.fillStyle = b.light; c.fillRect(x, y, T, 2);
    c.fillRect(x + 2, y + 2, 10, 2);
    c.fillStyle = b.dark; c.fillRect(x, y + T - 2, T, 2);
    c.fillStyle = b.mortar;
    c.fillRect(x, y + 10, T, 2);
    c.fillRect(x, y + 21, T, 2);
    c.fillRect(x + 15, y, 2, 10);
    c.fillRect(x + 6, y + 12, 2, 9);
    c.fillRect(x + 25, y + 12, 2, 9);
    c.fillRect(x + 15, y + 23, 2, 9);
    c.fillStyle = 'rgba(255, 255, 255, 0.1)';
    c.fillRect(x + 18, y + 1, 8, 1);
    c.fillRect(x + 9, y + 13, 9, 1);
  }

  function drawQuestionTile(c, x, y, t, pal, seed) {
    const q = pal.q;
    const pulse = 0.5 + 0.5 * Math.sin(t * 5 + seed);
    c.fillStyle = q.base; c.fillRect(x, y, T, T);
    c.fillStyle = q.light; c.fillRect(x + 2, y + 2, T - 4, 4);
    c.fillStyle = `rgba(255, 255, 255, ${(0.08 + pulse * 0.18).toFixed(3)})`;
    c.fillRect(x + 2, y + 2, T - 4, T - 4);
    c.strokeStyle = q.edge; c.lineWidth = 2;
    c.strokeRect(x + 1, y + 1, T - 2, T - 2);
    c.strokeStyle = 'rgba(109, 66, 8, 0.35)'; c.lineWidth = 1.5;
    c.strokeRect(x + 5, y + 5, T - 10, T - 10);
    c.fillStyle = q.dark;
    c.fillRect(x + 4, y + 4, 3, 3); c.fillRect(x + T - 7, y + 4, 3, 3);
    c.fillRect(x + 4, y + T - 7, 3, 3); c.fillRect(x + T - 7, y + T - 7, 3, 3);
    drawText(c, '?', x + T / 2, y + T / 2 + 1, 22, q.edge, { weight: 900, family: '"Arial Black", Impact, sans-serif' });
    drawText(c, '?', x + T / 2, y + T / 2, 22, '#fff8dc', { weight: 900, family: '"Arial Black", Impact, sans-serif' });
  }

  function drawUsedTile(c, x, y, pal) {
    const u = pal.used;
    c.fillStyle = u.base; c.fillRect(x, y, T, T);
    c.fillStyle = u.light; c.fillRect(x + 2, y + 2, T - 4, 3);
    c.fillStyle = u.dark; c.fillRect(x + 2, y + T - 5, T - 4, 3);
    c.strokeStyle = u.dark; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, T - 2, T - 2);
    c.fillStyle = u.dark;
    c.fillRect(x + 5, y + 5, 3, 3); c.fillRect(x + T - 8, y + 5, 3, 3);
    c.fillRect(x + 5, y + T - 8, 3, 3); c.fillRect(x + T - 8, y + T - 8, 3, 3);
  }

  function drawHardTile(c, x, y, pal) {
    const s = pal.hard;
    c.fillStyle = s.base; c.fillRect(x, y, T, T);
    c.fillStyle = s.light; c.fillRect(x, y, T, 3); c.fillRect(x, y, 3, T);
    c.fillStyle = s.dark; c.fillRect(x, y + T - 3, T, 3); c.fillRect(x + T - 3, y, 3, T);
    c.strokeStyle = s.dark; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, T - 2, T - 2);
    c.fillStyle = 'rgba(255, 255, 255, 0.07)'; c.fillRect(x + 6, y + 6, T - 12, 3);
    c.fillStyle = s.dark;
    c.fillRect(x + 6, y + 6, 2, 2); c.fillRect(x + T - 8, y + 6, 2, 2);
    c.fillRect(x + 6, y + T - 8, 2, 2); c.fillRect(x + T - 8, y + T - 8, 2, 2);
  }

  function drawPipeTile(c, x, y, type, pal) {
    const p = pal.pipe;
    const isTop = type === 5 || type === 6;
    const isLeft = type === 5 || type === 7;
    const bx = isLeft ? x + 4 : x;
    const bw = 28;
    c.fillStyle = p.base; c.fillRect(bx, y, bw, T);
    if (isLeft) {
      c.fillStyle = p.dark; c.fillRect(x + 4, y, 4, T);
      c.fillStyle = p.light; c.fillRect(x + 11, y, 6, T);
    } else {
      c.fillStyle = p.light; c.globalAlpha = 0.3; c.fillRect(x + 2, y, 4, T); c.globalAlpha = 1;
      c.fillStyle = p.dark; c.fillRect(x + 22, y, 6, T);
    }
    if (isTop) {
      const lx = isLeft ? x - 3 : x;
      const lw = 35;
      c.fillStyle = p.edge; c.fillRect(lx, y, lw, 15);
      c.fillStyle = p.base; c.fillRect(lx + 2, y + 2, lw - 4, 11);
      if (isLeft) {
        c.fillStyle = p.light; c.fillRect(lx + 7, y + 3, 8, 4);
      } else {
        c.fillStyle = p.light; c.globalAlpha = 0.4; c.fillRect(lx + 3, y + 3, 4, 4); c.globalAlpha = 1;
        c.fillStyle = p.dark; c.fillRect(lx + lw - 12, y + 2, 10, 11);
      }
      c.fillStyle = p.dark; c.fillRect(lx + 2, y + 10, lw - 4, 3);
      c.fillStyle = 'rgba(255, 255, 255, 0.16)'; c.fillRect(lx + 4, y + 2, lw - 8, 1);
    } else {
      c.fillStyle = 'rgba(0, 0, 0, 0.12)'; c.fillRect(bx, y, bw, 2);
    }
  }

  function drawPlatformTile(c, x, y, pal, theme) {
    const p = pal.platform;
    if (theme === 'meadow') {
      c.fillStyle = p.shade; rr(c, x, y + 5, T + 1, 12, 6); c.fill();
      c.fillStyle = p.base;
      c.beginPath();
      c.arc(x + 8, y + 7, 7, 0, Math.PI * 2);
      c.arc(x + 17, y + 4, 8, 0, Math.PI * 2);
      c.arc(x + 26, y + 7, 7, 0, Math.PI * 2);
      c.fill();
      rr(c, x, y + 5, T + 1, 10, 5); c.fill();
      c.fillStyle = p.accent; c.fillRect(x + 5, y + 3, 4, 2);
    } else if (theme === 'cliffs') {
      c.fillStyle = p.edge; rr(c, x, y + 2, T + 1, 13, 4); c.fill();
      c.fillStyle = p.base; rr(c, x + 1, y + 3, T - 1, 10, 3); c.fill();
      c.fillStyle = p.accent; c.fillRect(x, y + 3, T, 3);
      c.fillStyle = p.shade; c.fillRect(x + 5, y + 10, 2, 2); c.fillRect(x + T - 7, y + 10, 2, 2);
      c.fillStyle = p.edge; c.fillRect(x + 14, y + 11, 4, 4);
    } else {
      c.fillStyle = p.edge; rr(c, x, y + 2, T + 1, 13, 3); c.fill();
      c.fillStyle = p.base; c.fillRect(x + 1, y + 3, T - 1, 10);
      c.fillStyle = p.accent; c.globalAlpha = 0.85; c.fillRect(x + 2, y + 3, T - 3, 2); c.globalAlpha = 1;
      c.fillStyle = p.shade; c.fillRect(x + 6, y + 8, 2, 2); c.fillRect(x + 20, y + 8, 2, 2); c.fillRect(x + 11, y + 11, 9, 2);
    }
  }

  function drawSpikeTile(c, x, y, pal) {
    const s = pal.spike;
    c.fillStyle = 'rgba(0, 0, 0, 0.22)'; c.fillRect(x, y + T - 4, T, 4);
    for (let i = 0; i < 4; i++) {
      const sx = x + i * 8;
      c.fillStyle = s.dark;
      c.beginPath(); c.moveTo(sx, y + T); c.lineTo(sx + 4, y + 7); c.lineTo(sx + 8, y + T); c.closePath(); c.fill();
      c.fillStyle = s.base;
      c.beginPath(); c.moveTo(sx + 1.5, y + T - 1); c.lineTo(sx + 4, y + 9); c.lineTo(sx + 6.5, y + T - 1); c.closePath(); c.fill();
      c.fillStyle = s.light;
      c.beginPath(); c.moveTo(sx + 3.2, y + T - 2); c.lineTo(sx + 4, y + 11); c.lineTo(sx + 4.8, y + T - 2); c.closePath(); c.fill();
    }
    c.fillStyle = pal.ground.dark; c.fillRect(x, y + T - 5, T, 5);
  }

  function drawSpringTile(c, x, y, col, row, pal) {
    const fx = level ? (level.springFx.get(`${col},${row}`) || 0) : 0;
    const squash = fx > 0 ? Math.sin((fx / 0.28) * Math.PI) * 0.65 : 0;
    const topY = y + 8 + squash * 12;
    c.fillStyle = '#3f4a63'; c.fillRect(x + 3, y + 27, 26, 5);
    c.fillStyle = '#8796b5'; c.fillRect(x + 5, y + 27, 22, 2);
    c.strokeStyle = '#e7edf9'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath();
    const left = x + 7, right = x + 25;
    c.moveTo(left, y + 27);
    c.lineTo(right, y + 23);
    c.lineTo(left, y + 19);
    c.lineTo(right, y + 15);
    c.lineTo(left, Math.max(y + 11, topY + 3));
    c.stroke();
    c.lineCap = 'butt';
    c.fillStyle = '#ffcf4a'; rr(c, x + 3, topY - 4, 26, 6, 3); c.fill();
    c.fillStyle = '#fff1a8'; c.fillRect(x + 8, topY - 3, 11, 2);
  }

  function drawTile(c, type, x, y, col, row, t, pal, theme) {
    switch (type) {
      case 1: drawGroundTile(c, x, y, col, row, pal, theme); break;
      case 2: drawBrickTile(c, x, y, pal); break;
      case 3: drawQuestionTile(c, x, y, t, pal, col * 1.3 + row * 2.1); break;
      case 4: drawUsedTile(c, x, y, pal); break;
      case 5: case 6: case 7: case 8: drawPipeTile(c, x, y, type, pal); break;
      case 9: drawSpringTile(c, x, y, col, row, pal); break;
      case 10: drawPlatformTile(c, x, y, pal, theme); break;
      case 11: drawSpikeTile(c, x, y, pal); break;
      case 12: drawHardTile(c, x, y, pal); break;
      default: break;
    }
  }

  // ------------------------------------------------------------------ world drawing helpers
  function drawCoin(c, x, y, r, phase, t) {
    const spin = Math.cos(t * 5.5 + phase);
    const rx = Math.max(2.2, Math.abs(spin) * r * 0.78);
    c.fillStyle = '#b97910';
    c.beginPath(); c.ellipse(x, y + 0.8, rx + 2.2, r + 2, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffd447';
    c.beginPath(); c.ellipse(x, y, rx + 0.4, r, 0, 0, Math.PI * 2); c.fill();
    if (rx > 3.2) {
      c.fillStyle = '#fff3a8';
      c.beginPath(); c.ellipse(x - rx * 0.25, y - r * 0.28, rx * 0.3, r * 0.42, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#c58a17'; c.lineWidth = 1.4;
      c.beginPath(); c.ellipse(x, y, rx - 1.2, r - 2.4, 0, 0, Math.PI * 2); c.stroke();
    }
    if (Math.abs(spin) > 0.88) {
      c.fillStyle = '#fffbe0';
      c.fillRect(x - 1, y - r - 4, 2, 5);
      c.fillRect(x - r * 0.5, y - r * 0.5 - 1, 2, 2);
    }
  }

  function drawHint(c, h, pal, theme) {
    const x = h.x, base = h.baseY;
    c.font = '700 12px "Trebuchet MS", "Segoe UI", sans-serif';
    const tw = c.measureText(h.text).width;
    const bw = Math.round(tw + 22);
    const bh = 28;
    const bx = Math.round(x - bw / 2);
    const by = base - 62;
    c.fillStyle = '#5c3b24'; c.fillRect(Math.round(x) - 3, by + bh - 2, 6, 62 - bh + 2);
    c.fillStyle = '#9a6a3f'; c.fillRect(Math.round(x) - 3, by + bh - 2, 2, 62 - bh + 2);
    c.fillStyle = '#4c2f1b'; rr(c, bx - 2, by - 2, bw + 4, bh + 4, 6); c.fill();
    c.fillStyle = '#f4dfae'; rr(c, bx, by, bw, bh, 4); c.fill();
    c.fillStyle = '#fff3d3'; c.fillRect(bx + 4, by + 3, bw - 8, 2);
    c.fillStyle = '#6b4423';
    c.fillRect(bx + 6, by + 6, 3, 3); c.fillRect(bx + bw - 9, by + 6, 3, 3);
    drawText(c, h.text, x, by + bh / 2 + 1, 12, '#4a2d17', { weight: 800 });
  }

  function drawCheckpoint(c, cp, t) {
    const x = cp.x, base = cp.baseY;
    const on = cp.activated;
    if (on) {
      const gl = c.createRadialGradient(x, base - 82, 4, x, base - 82, 70);
      gl.addColorStop(0, 'rgba(105, 230, 220, 0.28)');
      gl.addColorStop(1, 'rgba(105, 230, 220, 0)');
      c.fillStyle = gl; c.fillRect(x - 72, base - 156, 144, 150);
    }
    c.fillStyle = '#432f4f'; c.fillRect(x - 12, base - 8, 24, 8);
    c.fillStyle = '#2b2040'; c.fillRect(x - 3, base - 94, 6, 88);
    c.fillStyle = on ? '#b9fff2' : '#aab4cf'; c.fillRect(x - 3, base - 94, 2, 88);
    c.fillStyle = '#2b2040'; c.beginPath(); c.arc(x, base - 97, 5, 0, Math.PI * 2); c.fill();
    c.fillStyle = on ? '#ffd447' : '#8b95b2'; c.beginPath(); c.arc(x, base - 97, 3.4, 0, Math.PI * 2); c.fill();
    const wave = Math.sin(t * 6 + x * 0.02) * 3;
    c.fillStyle = on ? '#39cdb8' : '#8791ad';
    c.beginPath();
    c.moveTo(x + 3, base - 90);
    c.quadraticCurveTo(x + 22, base - 88 + wave, x + 42, base - 82 + wave);
    c.lineTo(x + 24, base - 71 + wave * 0.4);
    c.lineTo(x + 3, base - 63);
    c.closePath();
    c.fill();
    c.fillStyle = on ? '#e8fff9' : '#b7bfd6';
    c.beginPath();
    c.moveTo(x + 4, base - 88);
    c.quadraticCurveTo(x + 19, base - 86 + wave, x + 34, base - 82 + wave);
    c.lineTo(x + 22, base - 76 + wave * 0.4);
    c.lineTo(x + 4, base - 69);
    c.closePath();
    c.fill();
    if (on) {
      for (let i = 0; i < 3; i++) {
        const ph = mod(t * 1.4 + i * 0.33, 1);
        const px = x + 12 + i * 13 + Math.sin(t * 2 + i) * 5;
        const py = base - 84 - ph * 48;
        c.globalAlpha = 1 - ph;
        c.fillStyle = '#c8fff5';
        c.fillRect(px, py, 3, 3);
        c.fillRect(px - 3, py + 1, 9, 1);
        c.globalAlpha = 1;
      }
    }
  }

  function drawGoal(c, g, t, pal) {
    const x = g.x, base = g.baseY;
    const glow = c.createRadialGradient(x, base - 104, 10, x, base - 104, 150);
    glow.addColorStop(0, 'rgba(255, 224, 130, 0.28)');
    glow.addColorStop(1, 'rgba(255, 224, 130, 0)');
    c.fillStyle = glow; c.fillRect(x - 154, base - 258, 308, 300);

    // pedestal
    c.fillStyle = '#3e3155'; rr(c, x - 32, base - 18, 64, 18, 5); c.fill();
    c.fillStyle = '#6e5b91'; c.fillRect(x - 28, base - 17, 56, 4);
    c.fillStyle = '#2c2142'; c.fillRect(x - 26, base - 6, 52, 4);
    drawStar(c, x, base - 10, 5, 2.2, 5, '#ffd447', 0);

    // pole
    c.fillStyle = '#3a2a4f'; c.fillRect(x - 4, base - 190, 8, 173);
    c.fillStyle = '#ffd447'; c.fillRect(x - 3, base - 190, 3, 173);
    c.fillStyle = 'rgba(255, 255, 255, 0.45)'; c.fillRect(x - 3, base - 190, 1, 173);

    // checkered waving flag
    const top = base - 186;
    const cols = 4, rows = 2, cw = 17, ch = 23;
    c.save();
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const wave = Math.sin(t * 5 + col * 0.85 + r * 0.4) * 3.2;
        c.fillStyle = (col + r) % 2 === 0 ? '#ffd447' : '#5b3488';
        c.fillRect(x + 4 + col * cw, top + r * ch + wave, cw + 0.5, ch + 0.5);
      }
    }
    c.strokeStyle = '#34214a'; c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + 4, top);
    for (let col = 0; col <= cols; col++) {
      c.lineTo(x + 4 + col * cw, top + Math.sin(t * 5 + col * 0.85) * 3.2);
    }
    c.lineTo(x + 4 + cols * cw, top + rows * ch + Math.sin(t * 5 + cols * 0.85) * 3.2);
    for (let col = cols; col >= 0; col--) {
      c.lineTo(x + 4 + col * cw, top + rows * ch + Math.sin(t * 5 + col * 0.85) * 3.2);
    }
    c.closePath(); c.stroke();
    c.restore();

    // glowing top finial
    c.fillStyle = 'rgba(255, 224, 110, 0.24)';
    c.beginPath(); c.arc(x, base - 201, 24 + Math.sin(t * 4) * 2, 0, Math.PI * 2); c.fill();
    drawStar(c, x, base - 201, 16, 6.8, 5, '#ffe37c', t * 0.8);
    c.fillStyle = '#fff8d8'; c.beginPath(); c.arc(x - 3, base - 204, 3.5, 0, Math.PI * 2); c.fill();

    // tiny goal pennant
    c.fillStyle = '#2a1f3d'; rr(c, x - 70, base - 52, 48, 24, 5); c.fill();
    c.fillStyle = '#ffd447'; rr(c, x - 68, base - 50, 44, 20, 3); c.fill();
    drawText(c, 'GOAL', x - 46, base - 39, 12, '#3a2a1f', { weight: 900 });
  }

  function drawMovingPlatform(c, p, pal, theme, t) {
    const x = Math.round(p.x), y = Math.round(p.y), w = p.w;
    const pl = pal.platform;
    c.fillStyle = 'rgba(0, 0, 0, 0.16)';
    c.beginPath(); c.ellipse(x + w / 2, y + 18, w / 2 - 4, 4, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = pl.edge; rr(c, x, y, w, 15, 7); c.fill();
    c.fillStyle = pl.base; rr(c, x + 1, y + 1, w - 2, 11, 6); c.fill();
    c.fillStyle = pl.accent; c.fillRect(x + 6, y + 2, w - 12, 3);
    c.fillStyle = pl.shade;
    for (let bx = x + 8; bx < x + w - 6; bx += 17) c.fillRect(bx, y + 7, 3, 3);
    if (theme === 'meadow') {
      c.fillStyle = 'rgba(255, 255, 255, 0.55)';
      for (let i = 0; i < 3; i++) c.fillRect(x + 10 + i * (w - 24) / 2, y + 15, 4, 3);
    } else if (theme === 'ruins') {
      c.fillStyle = `rgba(105, 230, 220, ${0.3 + 0.15 * Math.sin(t * 5)})`;
      c.fillRect(x + 6, y + 14, w - 12, 2);
    } else {
      c.fillStyle = 'rgba(0, 0, 0, 0.25)';
      c.fillRect(x + 5, y + 14, 4, 3); c.fillRect(x + w - 9, y + 14, 4, 3);
    }
  }

  function drawAcorn(c, cx, cy, t, scale = 1) {
    c.save();
    c.translate(cx, cy);
    const pulse = 1 + Math.sin(t * 6) * 0.04;
    c.scale(scale * pulse, scale * pulse);
    const gl = c.createRadialGradient(0, 0, 4, 0, 0, 28);
    gl.addColorStop(0, 'rgba(255, 223, 110, 0.5)');
    gl.addColorStop(1, 'rgba(255, 223, 110, 0)');
    c.fillStyle = gl;
    c.beginPath(); c.arc(0, 0, 28, 0, Math.PI * 2); c.fill();
    // nut
    c.fillStyle = '#c97e26';
    c.beginPath(); c.ellipse(0, 4, 10, 12, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f0ad45';
    c.beginPath(); c.ellipse(-1, 3, 8, 10.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffd98a';
    c.beginPath(); c.ellipse(-4, 1, 2.6, 5, -0.25, 0, Math.PI * 2); c.fill();
    // cap
    c.fillStyle = '#6f4320';
    c.beginPath(); c.ellipse(0, -5, 12.5, 7.2, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#96602f';
    c.beginPath(); c.ellipse(-1, -6, 10.8, 5.4, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#6f4320';
    for (let i = -2; i <= 2; i++) c.fillRect(i * 4 - 1, -8 + (Math.abs(i) % 2) * 2, 2, 2);
    c.fillStyle = '#4e2d15';
    c.fillRect(-1.5, -15, 3, 5);
    c.fillRect(0, -15, 5, 2.5);
    // sparkle
    const sp = 0.5 + 0.5 * Math.sin(t * 7);
    c.globalAlpha = 0.5 + sp * 0.5;
    c.fillStyle = '#fff8d6';
    c.fillRect(10, -14, 2, 6); c.fillRect(8, -12, 6, 2);
    c.globalAlpha = 1;
    c.restore();
  }

  function drawPowerup(c, pw, t) {
    drawAcorn(c, pw.x + pw.w / 2, pw.y + pw.h / 2, t, 1.05);
  }

  // ------------------------------------------------------------------ characters
  function drawGloomp(c, e, t) {
    c.save();
    c.translate(e.x + e.w / 2, e.y + e.h);
    if (e.dead) {
      const k = clamp(e.deadT / 0.35, 0, 1);
      c.scale(1 + (1 - k) * 0.32, Math.max(0.22, k * 0.82 + 0.1));
      c.globalAlpha = 0.5 + 0.5 * k;
    }
    const breathe = e.dead ? 0 : Math.sin(t * 5 + e.phase) * 0.025;
    c.scale(1, 1 + breathe);
    // feet
    c.fillStyle = '#4d2a8c';
    c.beginPath(); c.ellipse(-7.5, -1.5, 6, 3.2, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(7.5, -1.5, 6, 3.2, 0, 0, Math.PI * 2); c.fill();
    // blob body
    c.fillStyle = '#7a48d8';
    c.beginPath();
    c.moveTo(-13, -1);
    c.bezierCurveTo(-15, -11, -13.5, -24, 0, -24);
    c.bezierCurveTo(13.5, -24, 15, -11, 13, -1);
    c.closePath(); c.fill();
    c.fillStyle = '#9a73ee';
    c.beginPath(); c.ellipse(-4.5, -15.5, 7, 4.8, -0.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#bfa6ff';
    c.beginPath(); c.ellipse(0.5, -7, 7.5, 5, 0, 0, Math.PI * 2); c.fill();
    // eyes
    const look = e.dir > 0 ? 1.2 : -1.2;
    c.fillStyle = '#ffffff';
    c.beginPath(); c.ellipse(-4.6, -12.5, 3.7, 4.4, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(4.6, -12.5, 3.7, 4.4, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#281643';
    c.beginPath(); c.arc(-4.2 + look, -12.2, 2, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(5 + look, -12.2, 2, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(-4.8 + look, -13.1, 0.7, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(4.4 + look, -13.1, 0.7, 0, Math.PI * 2); c.fill();
    // little grumpy mouth
    c.strokeStyle = '#3a1f68'; c.lineWidth = 1.5; c.lineCap = 'round';
    c.beginPath(); c.arc(0, -6.5, 2.8, 0.18 * Math.PI, 0.82 * Math.PI); c.stroke();
    c.lineCap = 'butt';
    c.restore();
  }

  function drawSpiky(c, e, t) {
    c.save();
    c.translate(e.x + e.w / 2, e.y + e.h);
    if (e.dead) {
      const k = clamp(e.deadT / 0.35, 0, 1);
      c.scale(1 + (1 - k) * 0.25, Math.max(0.3, k));
      c.globalAlpha = 0.5 + 0.5 * k;
    }
    const dir = e.dir >= 0 ? 1 : -1;
    // legs
    c.fillStyle = '#6e241f';
    for (let i = -1; i <= 1; i++) {
      const step = e.dead ? 0 : Math.sin(t * 12 + e.phase + i * 1.4) * 1.5;
      c.fillRect(-9 + i * 8 + step, -5, 3.5, 5);
    }
    // spikes
    c.fillStyle = '#a8322a';
    c.beginPath();
    c.moveTo(-14, -13); c.lineTo(-11, -25); c.lineTo(-6.5, -17);
    c.lineTo(-3, -27); c.lineTo(1, -17); c.lineTo(5, -26); c.lineTo(9, -17);
    c.lineTo(12.5, -23); c.lineTo(14, -13);
    c.closePath(); c.fill();
    c.fillStyle = '#ffad5c';
    c.beginPath(); c.moveTo(-3, -24); c.lineTo(-2, -18); c.lineTo(-4.5, -18); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(5, -23); c.lineTo(6, -18); c.lineTo(3.5, -18); c.closePath(); c.fill();
    // shell
    c.fillStyle = '#ef5b3f';
    rr(c, -14, -17, 28, 16, 7); c.fill();
    c.fillStyle = '#ff8a54';
    c.beginPath(); c.ellipse(-3, -13, 9, 3.3, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#b63b2c';
    c.fillRect(-11, -4, 22, 2.5);
    c.fillStyle = '#ffd08a';
    c.beginPath(); c.arc(-8, -10, 2, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(0, -12, 1.6, 0, Math.PI * 2); c.fill();
    // eyes
    const ex = dir * 6;
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(ex - 3.5, -9.5, 2.9, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(ex + 3.5, -9.5, 2.9, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2b1514';
    c.beginPath(); c.arc(ex - 3.5 + dir * 0.8, -9.3, 1.45, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(ex + 3.5 + dir * 0.8, -9.3, 1.45, 0, Math.PI * 2); c.fill();
    // cross little brow
    c.strokeStyle = '#7d241f'; c.lineWidth = 1.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(ex - 6.5, -13.8); c.lineTo(ex - 1.5, -12); c.stroke();
    c.beginPath(); c.moveTo(ex + 6.5, -13.8); c.lineTo(ex + 1.5, -12); c.stroke();
    c.lineCap = 'butt';
    c.restore();
  }

  function drawFlapper(c, e, t) {
    c.save();
    c.translate(e.x + e.w / 2, e.y + e.h / 2);
    if (e.dead) {
      const k = clamp(e.deadT / 0.35, 0, 1);
      c.scale(1 + (1 - k) * 0.3, Math.max(0.25, k * 0.75 + 0.15));
      c.globalAlpha = 0.5 + 0.5 * k;
    }
    const flap = e.dead ? 0 : Math.sin(t * 15 + e.phase) * 5.5;
    // wings
    c.fillStyle = '#4a2b82';
    c.beginPath();
    c.moveTo(-5, -2);
    c.quadraticCurveTo(-17, -13 - flap, -26, -8 - flap);
    c.quadraticCurveTo(-21, -2 - flap * 0.4, -24, 6);
    c.quadraticCurveTo(-13, 5, -5, 2);
    c.closePath(); c.fill();
    c.beginPath();
    c.moveTo(5, -2);
    c.quadraticCurveTo(17, -13 - flap, 26, -8 - flap);
    c.quadraticCurveTo(21, -2 - flap * 0.4, 24, 6);
    c.quadraticCurveTo(13, 5, 5, 2);
    c.closePath(); c.fill();
    c.fillStyle = '#6b45ae';
    c.beginPath(); c.moveTo(-8, -3); c.quadraticCurveTo(-17, -9 - flap, -22, -6 - flap); c.quadraticCurveTo(-17, -2 - flap * 0.4, -18, 2); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(8, -3); c.quadraticCurveTo(17, -9 - flap, 22, -6 - flap); c.quadraticCurveTo(17, -2 - flap * 0.4, 18, 2); c.closePath(); c.fill();
    // ears
    c.fillStyle = '#6f45bd';
    c.beginPath(); c.moveTo(-6, -6); c.lineTo(-7, -15); c.lineTo(-1, -8); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(6, -6); c.lineTo(7, -15); c.lineTo(1, -8); c.closePath(); c.fill();
    // body
    c.fillStyle = '#8254d6';
    c.beginPath(); c.ellipse(0, 1, 7.4, 9.2, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#bda2ff';
    c.beginPath(); c.ellipse(0, 4, 4.3, 5.2, 0, 0, Math.PI * 2); c.fill();
    // eyes
    c.fillStyle = '#ffe26a';
    c.beginPath(); c.arc(-2.8, -2.6, 2.2, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(2.8, -2.6, 2.2, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2a1738';
    c.beginPath(); c.arc(-2.8 + (e.dir > 0 ? 0.6 : -0.6), -2.6, 1.1, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(2.8 + (e.dir > 0 ? 0.6 : -0.6), -2.6, 1.1, 0, Math.PI * 2); c.fill();
    // fangs
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(-2, 2.6); c.lineTo(-1, 5.2); c.lineTo(0, 2.6); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(1, 2.6); c.lineTo(2, 5.2); c.lineTo(3, 2.6); c.closePath(); c.fill();
    c.restore();
  }

  function drawPip(c, p, t) {
    c.save();
    const cx = p.x + p.w / 2;
    const foot = p.y + p.h;
    c.translate(cx, foot);
    if (p.dead) {
      const k = clamp((1.55 - p.deadT) * 4.2, 0, 2.1);
      c.rotate(k * (p.face < 0 ? -1 : 1));
    }
    if (p.invuln > 0 && !p.dead && Math.floor(t * 24) % 2 === 0) c.globalAlpha = 0.42;
    if (p.face < 0) c.scale(-1, 1);
    const s = p.big ? 0.8 : 0.52;
    c.scale(s, s);

    if (p.big && !p.dead) {
      c.save();
      c.globalAlpha = 0.27 + 0.08 * Math.sin(t * 5);
      c.strokeStyle = '#ffd447'; c.lineWidth = 4;
      c.beginPath(); c.ellipse(0, -27, 34, 39, 0, 0, Math.PI * 2); c.stroke();
      c.restore();
    }

    const onGround = p.onGround && !p.dead;
    const moving = onGround && Math.abs(p.vx) > 28;
    const phase = p.anim * (input.run ? 18 : 13);
    const bob = moving ? Math.abs(Math.sin(phase)) * 2.4 : Math.sin(t * 3) * 0.9;
    const jumping = !onGround && !p.dead;
    c.translate(0, -bob);

    const scarfMain = p.big ? '#ef4e43' : '#2f7df6';
    const scarfDark = p.big ? '#a92b28' : '#1c4eb4';
    const orange = '#f28b2d';
    const orangeDark = '#cf631a';
    const orangeLight = '#ffb75a';
    const cream = '#ffe8c2';
    const ink = '#2e1a14';

    // Bushy tail
    c.save();
    c.translate(-8, -18);
    c.rotate((jumping ? 0.38 : 0.04) + Math.sin(t * 6 + p.anim * 6) * 0.09);
    c.fillStyle = orangeDark;
    c.beginPath(); c.ellipse(-13, -7, 14, 7.6, -0.56, 0, Math.PI * 2); c.fill();
    c.fillStyle = cream;
    c.beginPath(); c.ellipse(-23, -14, 6.4, 5.1, -0.56, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.16)';
    c.beginPath(); c.ellipse(-10, -10.5, 5, 2.2, -0.56, 0, Math.PI * 2); c.fill();
    c.restore();

    // Legs and boots
    const swing = moving ? Math.sin(phase) * 3.8 : 0;
    const liftB = jumping ? 3.5 : Math.max(0, -Math.sin(phase)) * 2.5;
    const liftF = jumping ? 2.5 : Math.max(0, Math.sin(phase)) * 2.5;
    c.fillStyle = orangeDark;
    rr(c, -9 - swing, -13, 7.5, 10, 3); c.fill();
    rr(c, 2 + swing, -13, 7.5, 10, 3); c.fill();
    c.fillStyle = '#5a2b1a';
    rr(c, -11 - swing, -5.5 - liftB, 10.5, 5.5, 2.5); c.fill();
    rr(c, 1 + swing, -5.5 - liftF, 11.5, 5.5, 2.5); c.fill();
    c.fillStyle = 'rgba(255,255,255,.13)';
    c.fillRect(-9 - swing, -5 - liftB, 5, 1.5);
    c.fillRect(3 + swing, -5 - liftF, 5, 1.5);

    // Body
    c.fillStyle = orange;
    rr(c, -12, -34, 24, 24, 9); c.fill();
    c.fillStyle = orangeLight;
    rr(c, -9, -32, 9, 6, 4); c.fill();
    c.fillStyle = cream;
    c.beginPath(); c.ellipse(3.5, -21, 6.8, 8.6, 0, 0, Math.PI * 2); c.fill();

    // Scarf tail
    c.fillStyle = scarfDark;
    const wave = Math.sin(t * 11 + p.anim * 9) * 2.2 + (moving ? -1.5 : 0) + (jumping ? -2.5 : 0);
    c.beginPath();
    c.moveTo(-10, -30);
    c.quadraticCurveTo(-21, -27 + wave, -27, -19 + wave);
    c.lineTo(-22.5, -15.5 + wave);
    c.quadraticCurveTo(-16, -22 + wave * 0.4, -8, -23);
    c.closePath(); c.fill();
    c.fillStyle = scarfMain;
    rr(c, -11.5, -31.5, 23.5, 7.5, 3.6); c.fill();
    c.fillStyle = 'rgba(255,255,255,.22)';
    c.fillRect(-8, -30.5, 10, 2);
    c.fillStyle = p.big ? '#ffd447' : '#9bd0ff';
    c.beginPath(); c.arc(-9.5, -27.6, 2.4, 0, Math.PI * 2); c.fill();
    if (p.big) {
      c.fillStyle = '#ffe37c';
      c.beginPath(); c.arc(2, -27.6, 2.2, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#a86a12';
      c.fillRect(0.4, -28.8, 3.4, 1.4);
    }

    // Ears
    c.fillStyle = orange;
    c.beginPath(); c.moveTo(-8.5, -42); c.lineTo(-8.5, -55.5); c.lineTo(0.5, -47.5); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(4, -47.5); c.lineTo(10.5, -56.5); c.lineTo(14, -43.5); c.closePath(); c.fill();
    c.fillStyle = '#ffb69a';
    c.beginPath(); c.moveTo(-6, -44.5); c.lineTo(-6, -51.5); c.lineTo(-1.2, -46.8); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(6.4, -46.8); c.lineTo(9.7, -52.2); c.lineTo(11.3, -44.8); c.closePath(); c.fill();

    // Head
    c.fillStyle = orange;
    c.beginPath(); c.ellipse(2, -38, 12.2, 11.2, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = orangeLight;
    c.beginPath(); c.ellipse(-3, -44, 6, 3.6, -0.25, 0, Math.PI * 2); c.fill();
    c.fillStyle = orangeLight;
    c.beginPath(); c.moveTo(-7, -35); c.lineTo(-14, -32); c.lineTo(-7, -29); c.closePath(); c.fill();
    c.fillStyle = cream;
    c.beginPath(); c.ellipse(12, -34.5, 10.2, 6.8, 0.04, 0, Math.PI * 2); c.fill();
    // Nose
    c.fillStyle = ink;
    c.beginPath(); c.ellipse(21.5, -36, 3.3, 2.7, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)';
    c.beginPath(); c.arc(20.6, -36.9, 0.9, 0, Math.PI * 2); c.fill();
    // Mouth
    c.strokeStyle = '#7b3c22'; c.lineWidth = 1.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(19.2, -31.3); c.quadraticCurveTo(16.5, -29.6, 13.5, -31.2); c.stroke();
    c.lineCap = 'butt';
    // Eye and brow
    c.fillStyle = ink;
    c.beginPath(); c.ellipse(8.2, -40.2, 2.8, 3.6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(9, -41.5, 1.05, 0, Math.PI * 2); c.fill();
    c.fillStyle = orangeDark;
    c.beginPath(); c.ellipse(7.2, -45.2, 3.2, 1, -0.22, 0, Math.PI * 2); c.fill();

    if (jumping) {
      c.globalAlpha = 0.55;
      c.fillStyle = '#ffffff';
      c.fillRect(-24, -22, 3, 3);
      c.fillRect(-30, -15, 2, 2);
      c.globalAlpha = 1;
    }
    c.restore();
  }

  // ------------------------------------------------------------------ world rendering
  function drawEnemy(c, e, t) {
    if (e.type === 'gloomp') drawGloomp(c, e, t);
    else if (e.type === 'spiky') drawSpiky(c, e, t);
    else drawFlapper(c, e, t);
  }

  function drawParticle(c, p) {
    const alpha = clamp(p.life / Math.min(0.28, p.maxLife * 0.55), 0, 1);
    if (alpha <= 0) return;
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = p.color;
    if (p.shape === 'circle') {
      c.beginPath();
      c.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
      c.fill();
    } else {
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.72);
    }
    c.restore();
  }

  function drawWorld(t) {
    const pal = THEMES[level.theme];
    const theme = level.theme;
    const c = ctx;
    const camL = camera.x - 80, camR = camera.x + W + 80;
    const c0 = Math.max(0, Math.floor(camL / T));
    const c1 = Math.min(level.width - 1, Math.floor(camR / T));

    for (let r = 0; r < ROWS; r++) {
      for (let col = c0; col <= c1; col++) {
        const type = level.grid[r][col];
        if (!type) continue;
        let off = 0;
        for (const b of level.bumps) {
          if (b.c === col && b.r === r) {
            off = -Math.sin(clamp(b.t / b.dur, 0, 1) * Math.PI) * 9;
            break;
          }
        }
        drawTile(c, type, col * T, Math.round(r * T + off), col, r, t, pal, theme);
      }
    }

    for (const h of level.hints) {
      if (h.x > camL - 140 && h.x < camR + 140) drawHint(c, h, pal, theme);
    }
    for (const cp of level.checkpoints) {
      if (cp.x > camL - 80 && cp.x < camR + 80) drawCheckpoint(c, cp, t);
    }
    if (level.goal && level.goal.x > camL - 120 && level.goal.x < camR + 160) {
      drawGoal(c, level.goal, t, pal);
    }

    for (const coin of level.coins) {
      if (coin.taken || coin.x < camL - 20 || coin.x > camR + 20) continue;
      const bob = Math.sin(t * 3 + coin.phase) * 2.8;
      drawCoin(c, coin.x, coin.y + bob, 9, coin.phase, t);
    }

    for (const plat of level.platforms) {
      if (plat.x + plat.w > camL && plat.x < camR) drawMovingPlatform(c, plat, pal, theme, t);
    }

    for (const pw of level.powerups) {
      if (pw.x + pw.w > camL && pw.x < camR) drawPowerup(c, pw, t);
    }

    for (const e of level.enemies) {
      if (e.x + e.w > camL - 20 && e.x < camR + 20) drawEnemy(c, e, t);
    }

    if (player) drawPip(c, player, t);

    for (const pc of level.popCoins) {
      drawCoin(c, pc.x, pc.y, 8, pc.phase, t);
    }

    for (const p of level.particles) drawParticle(c, p);

    for (const tx of level.texts) {
      const alpha = clamp(tx.life / 0.35, 0, 1);
      c.save();
      c.globalAlpha = alpha;
      drawText(c, tx.text, tx.x, tx.y, tx.size || 17, tx.color || '#fff6cf', {
        stroke: '#251733', strokeWidth: 5, weight: 900
      });
      c.restore();
    }
  }

  // ------------------------------------------------------------------ HUD
  function drawHudPanel(x, y, w, h) {
    ctx.fillStyle = 'rgba(8, 13, 32, 0.8)';
    rr(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.17)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    rr(ctx, x + 2, y + 2, w - 4, 3, 2);
    ctx.fill();
  }

  function drawMiniPip(x, y) {
    const c = ctx;
    c.fillStyle = '#f28b2d';
    c.beginPath(); c.moveTo(x - 8, y - 3); c.lineTo(x - 7, y - 11); c.lineTo(x - 2, y - 6); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x + 2, y - 6); c.lineTo(x + 7, y - 11); c.lineTo(x + 8, y - 3); c.closePath(); c.fill();
    c.beginPath(); c.ellipse(x, y, 8, 7.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffe8c2';
    c.beginPath(); c.ellipse(x + 2, y + 3, 5.5, 4, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2e1a14';
    c.beginPath(); c.arc(x + 4.5, y + 2.5, 1.7, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(x - 1.5, y - 1.5, 1.6, 0, Math.PI * 2); c.fill();
  }

  function drawHUD(t) {
    drawHudPanel(16, 12, 274, 54);
    drawText(ctx, 'SCORE', 30, 27, 10, 'rgba(255,255,255,0.62)', { align: 'left', weight: 800 });
    drawText(ctx, String(run.score).padStart(6, '0'), 30, 45, 21, '#fff8e6', {
      align: 'left', weight: 900, family: 'Consolas, "Courier New", monospace'
    });
    drawCoin(ctx, 178, 39, 9, 0.5, t);
    drawText(ctx, '\u00d7 ' + String(run.coins).padStart(2, '0'), 194, 41, 19, '#ffe37c', {
      align: 'left', weight: 900, family: 'Consolas, "Courier New", monospace'
    });

    drawHudPanel(372, 12, 216, 54);
    drawText(ctx, level.subtitle.toUpperCase(), 480, 28, 11, '#ffd86e', { weight: 900 });
    drawText(ctx, level.name, 480, 47, 15, '#ffffff', { weight: 800 });

    drawHudPanel(678, 12, 266, 54);
    const tl = Math.max(0, Math.ceil(timeLeft));
    const urgent = tl <= 30;
    drawText(ctx, 'TIME', 696, 27, 10, 'rgba(255,255,255,0.62)', { align: 'left', weight: 800 });
    drawText(ctx, String(tl).padStart(3, '0'), 696, 45, 21, urgent ? (Math.floor(t * 4) % 2 ? '#ff8a80' : '#ffd0c8') : '#fff8e6', {
      align: 'left', weight: 900, family: 'Consolas, "Courier New", monospace'
    });
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(788, 22, 1.5, 34);
    drawText(ctx, 'LIVES', 808, 27, 10, 'rgba(255,255,255,0.62)', { align: 'left', weight: 800 });
    drawMiniPip(822, 44);
    drawText(ctx, '\u00d7 ' + run.lives, 838, 45, 20, run.lives <= 1 ? '#ffb3a6' : '#fff8e6', {
      align: 'left', weight: 900, family: 'Consolas, "Courier New", monospace'
    });
    const powerLabel = player && player.big ? 'SUPER' : 'SMALL';
    drawText(ctx, powerLabel, 920, 28, 10, player && player.big ? '#ffe37c' : 'rgba(255,255,255,0.58)', { align: 'right', weight: 900 });
    ctx.fillStyle = player && player.big ? '#ffd447' : 'rgba(255,255,255,0.26)';
    rr(ctx, 862, 40, 58, 7, 3.5); ctx.fill();
  }

  function drawIntroBanner() {
    if (introT <= 0) return;
    const elapsed = 2.5 - introT;
    let alpha = 1;
    if (elapsed < 0.4) alpha = elapsed / 0.4;
    if (introT < 0.5) alpha = introT / 0.5;
    alpha = clamp(alpha, 0, 1);
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const bw = 346, bh = 68, bx = W / 2 - bw / 2, by = 86 + (1 - alpha) * -8;
    ctx.fillStyle = 'rgba(9, 14, 36, 0.84)';
    rr(ctx, bx, by, bw, bh, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 211, 90, 0.62)'; ctx.lineWidth = 2; ctx.stroke();
    drawText(ctx, level.subtitle.toUpperCase(), W / 2, by + 22, 11, '#ffd86e', { weight: 900 });
    drawText(ctx, level.name, W / 2, by + 45, 24, '#fffaf0', { weight: 900, stroke: 'rgba(40,25,60,.55)', strokeWidth: 4 });
    ctx.restore();
  }

  // ------------------------------------------------------------------ overlays
  const fmt = (n) => Math.floor(n).toLocaleString('en-US');
  const mono = 'Consolas, "Courier New", monospace';

  function drawPanelFrame(x, y, w, h, accent = 'rgba(255, 211, 90, 0.68)') {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = 'rgba(13, 19, 44, 0.96)';
    rr(ctx, x, y, w, h, 24);
    ctx.fill();
    ctx.restore();
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.11)');
    g.addColorStop(0.45, 'rgba(255, 255, 255, 0.025)');
    g.addColorStop(1, 'rgba(255, 211, 90, 0.08)');
    ctx.fillStyle = g;
    rr(ctx, x + 2, y + 2, w - 4, h - 4, 22);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    rr(ctx, x, y, w, h, 24);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    rr(ctx, x + 8, y + 8, w - 16, h - 16, 17);
    ctx.stroke();
  }

  function drawPauseOverlay() {
    ctx.fillStyle = 'rgba(4, 8, 22, 0.64)';
    ctx.fillRect(0, 0, W, H);
    const w = 500, h = 272, x = W / 2 - w / 2, y = H / 2 - h / 2;
    drawPanelFrame(x, y, w, h, 'rgba(155, 208, 255, 0.62)');
    drawText(ctx, 'PAUSED', W / 2, y + 56, 44, '#fff3c4', {
      stroke: '#2d2148', strokeWidth: 8, weight: 900, family: '"Arial Black", Impact, sans-serif'
    });
    drawText(ctx, 'Take a breather. The acorns will wait.', W / 2, y + 96, 15, 'rgba(255,255,255,0.75)', { weight: 600 });
    ctx.fillStyle = 'rgba(255,255,255,0.11)';
    ctx.fillRect(x + 54, y + 116, w - 108, 1.5);
    drawText(ctx, 'P / ESC', x + 70, y + 148, 16, '#ffd86e', { align: 'left', weight: 900 });
    drawText(ctx, 'Resume adventure', x + 168, y + 148, 16, '#fff8e6', { align: 'left', weight: 700 });
    drawText(ctx, 'M', x + 70, y + 182, 16, '#ffd86e', { align: 'left', weight: 900 });
    drawText(ctx, 'Toggle sound', x + 168, y + 182, 16, '#fff8e6', { align: 'left', weight: 700 });
    drawText(ctx, 'Music and sound effects pause with the game.', W / 2, y + 224, 12.5, 'rgba(190,200,230,0.72)', { weight: 600 });
    drawText(ctx, 'Press P or ESC to keep going', W / 2, y + 246, 13, 'rgba(255,255,255,0.85)', { weight: 800 });
  }

  function drawLevelComplete() {
    ctx.fillStyle = `rgba(4, 8, 20, ${Math.min(0.62, overlayT * 3).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    const k = clamp(overlayT * 2.5, 0, 1);
    const s = 0.86 + 0.14 * easeOutBack(k);
    const a = clamp(overlayT * 5, 0, 1);
    const w = 620, h = 360;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(W / 2, H / 2 + 8);
    ctx.scale(s, s);
    ctx.translate(-W / 2, -H / 2);
    const x = W / 2 - w / 2, y = H / 2 - h / 2;
    drawPanelFrame(x, y, w, h, 'rgba(255, 211, 90, 0.72)');
    drawText(ctx, 'STAGE CLEAR!', W / 2, y + 48, 42, '#ffd447', {
      stroke: '#3b2350', strokeWidth: 8, weight: 900, family: '"Arial Black", Impact, sans-serif'
    });
    drawStar(ctx, x + 76, y + 48, 11, 4.6, 5, '#ffe37c', Math.sin(clock * 2) * 0.3);
    drawStar(ctx, x + w - 76, y + 48, 11, 4.6, 5, '#ffe37c', -Math.sin(clock * 2) * 0.3);
    drawText(ctx, `${level.subtitle.toUpperCase()}  \u00b7  ${level.name.toUpperCase()}`, W / 2, y + 84, 11.5, 'rgba(255,255,255,0.72)', { weight: 800 });
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 56, y + 102, w - 112, 1);
    const info = completionInfo || { clearBonus: 0, timeBonus: 0, total: 0, timeLeft: 0 };
    const rowY = y + 128, rowH = 30, lx = x + 68, rx = x + w - 68;
    drawText(ctx, 'Clear bonus', lx, rowY, 16, 'rgba(255,255,255,0.82)', { align: 'left', weight: 700 });
    drawText(ctx, '+' + fmt(info.clearBonus), rx, rowY, 17, '#fff8e6', { align: 'right', weight: 800, family: mono });
    drawText(ctx, `Time bonus (${info.timeLeft}s \u00d7 10)`, lx, rowY + rowH, 16, 'rgba(255,255,255,0.82)', { align: 'left', weight: 700 });
    drawText(ctx, '+' + fmt(info.timeBonus), rx, rowY + rowH, 17, '#fff8e6', { align: 'right', weight: 800, family: mono });
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 56, rowY + 52, w - 112, 1.5);
    drawText(ctx, 'STAGE BONUS', lx, rowY + 74, 14, '#ffd86e', { align: 'left', weight: 900 });
    drawText(ctx, '+' + fmt(info.total), rx, rowY + 74, 22, '#ffd86e', { align: 'right', weight: 900, family: mono });
    ctx.fillStyle = 'rgba(255,255,255,0.065)';
    rr(ctx, x + 50, rowY + 96, w - 100, 48, 12); ctx.fill();
    drawText(ctx, 'TOTAL SCORE', lx, rowY + 120, 14, 'rgba(255,255,255,0.82)', { align: 'left', weight: 900 });
    drawText(ctx, fmt(run.score), rx, rowY + 120, 26, '#ffffff', { align: 'right', weight: 900, family: mono });
    ctx.globalAlpha = a * (0.68 + 0.32 * Math.sin(clock * 5));
    drawText(ctx, 'PRESS ENTER OR SPACE TO CONTINUE', W / 2, y + h - 24, 13.5, '#fff8e6', { weight: 900 });
    ctx.restore();
  }

  function drawGameOver() {
    ctx.fillStyle = `rgba(6, 8, 22, ${Math.min(0.74, overlayT * 3).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    const k = clamp(overlayT * 2.5, 0, 1);
    const s = 0.88 + 0.12 * easeOutBack(k);
    const a = clamp(overlayT * 5, 0, 1);
    const w = 570, h = 326;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(W / 2, H / 2 + 6);
    ctx.scale(s, s);
    ctx.translate(-W / 2, -H / 2);
    const x = W / 2 - w / 2, y = H / 2 - h / 2;
    drawPanelFrame(x, y, w, h, 'rgba(255, 122, 122, 0.62)');
    drawText(ctx, 'GAME OVER', W / 2, y + 64, 46, '#ff8a80', {
      stroke: '#3a1b32', strokeWidth: 8, weight: 900, family: '"Arial Black", Impact, sans-serif'
    });
    drawText(ctx, 'The adventure does not end here, Pip.', W / 2, y + 106, 15, 'rgba(255,255,255,0.76)', { weight: 600 });
    ctx.fillStyle = 'rgba(255,255,255,0.11)';
    ctx.fillRect(x + 54, y + 128, w - 108, 1.5);
    const lx = x + 66, rx = x + w - 66;
    drawText(ctx, 'Score', lx, y + 162, 16, 'rgba(255,255,255,0.8)', { align: 'left', weight: 700 });
    drawText(ctx, fmt(run.score), rx, y + 162, 20, '#fff8e6', { align: 'right', weight: 900, family: mono });
    drawText(ctx, 'Reached', lx, y + 198, 16, 'rgba(255,255,255,0.8)', { align: 'left', weight: 700 });
    drawText(ctx, `${level ? level.subtitle + ' \u00b7 ' + level.name : ''}`, rx, y + 198, 16, '#fff8e6', { align: 'right', weight: 800 });
    ctx.fillStyle = 'rgba(255,255,255,0.11)';
    ctx.fillRect(x + 54, y + 222, w - 108, 1.5);
    drawText(ctx, 'BEST SCORE', lx, y + 248, 13, '#ffd86e', { align: 'left', weight: 900 });
    drawText(ctx, fmt(best), rx, y + 248, 18, '#ffd86e', { align: 'right', weight: 900, family: mono });
    ctx.globalAlpha = a * (0.68 + 0.32 * Math.sin(clock * 5));
    drawText(ctx, 'PRESS ENTER OR SPACE TO TRY AGAIN', W / 2, y + h - 26, 13.5, '#fff8e6', { weight: 900 });
    ctx.restore();
  }

  function drawScreenConfetti() {
    for (const p of screenFx) {
      const a = clamp(p.life / 0.7, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size * 0.36, p.size, p.size * 0.72);
      ctx.restore();
    }
  }

  function drawVictoryOverlay() {
    ctx.fillStyle = 'rgba(4, 8, 22, 0.64)';
    ctx.fillRect(0, 0, W, H);
    drawScreenConfetti();
    const k = clamp(overlayT * 2.2, 0, 1);
    const s = 0.86 + 0.14 * easeOutBack(k);
    const a = clamp(overlayT * 4, 0, 1);
    const w = 720, h = 420;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(W / 2, H / 2 + 8);
    ctx.scale(s, s);
    ctx.translate(-W / 2, -H / 2);
    const x = W / 2 - w / 2, y = H / 2 - h / 2;
    drawPanelFrame(x, y, w, h, 'rgba(255, 211, 90, 0.78)');
    drawText(ctx, 'QUEST COMPLETE!', W / 2, y + 58, 42, '#ffd447', {
      stroke: '#3b2350', strokeWidth: 8, weight: 900, family: '"Arial Black", Impact, sans-serif'
    });
    drawStar(ctx, x + 48, y + 58, 12, 5, 5, '#ffe37c', Math.sin(clock * 2) * 0.4);
    drawStar(ctx, x + w - 48, y + 58, 12, 5, 5, '#ffe37c', -Math.sin(clock * 2) * 0.4);
    drawAcorn(ctx, x + 96, y + 58, clock, 0.82);
    drawAcorn(ctx, x + w - 96, y + 58, clock + 1, 0.82);
    drawText(ctx, 'The Golden Grove is safe. What a run, Pip!', W / 2, y + 100, 15, 'rgba(255,255,255,0.82)', { weight: 600 });

    const cards = [
      { label: 'FINAL SCORE', value: fmt(run.score), color: '#fff8e6' },
      { label: 'COINS COLLECTED', value: fmt(run.totalCoins || 0), color: '#ffe37c' },
      { label: 'BEST SCORE', value: fmt(best), color: '#9ff0d0' }
    ];
    const cw = 178, ch = 90, gap = 15;
    const startX = W / 2 - (cw * 3 + gap * 2) / 2;
    cards.forEach((card, i) => {
      const cx = startX + i * (cw + gap);
      const cy = y + 128;
      ctx.fillStyle = 'rgba(255,255,255,0.065)';
      rr(ctx, cx, cy, cw, ch, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.4;
      rr(ctx, cx, cy, cw, ch, 14); ctx.stroke();
      drawText(ctx, card.label, cx + cw / 2, cy + 25, 10.5, 'rgba(255,255,255,0.64)', { weight: 900 });
      drawText(ctx, card.value, cx + cw / 2, cy + 59, i === 0 ? 27 : 24, card.color, { weight: 900, family: mono });
    });

    ctx.fillStyle = 'rgba(255,255,255,0.11)';
    ctx.fillRect(x + 60, y + 242, w - 120, 1.5);
    drawText(ctx, 'ALL 3 STAGES CLEARED', W / 2, y + 270, 14, '#ffd86e', { weight: 900 });
    drawText(ctx, `Lives remaining: ${run.lives}   \u00b7   Three stages, one very brave fox`, W / 2, y + 298, 14, 'rgba(255,255,255,0.78)', { weight: 700 });
    drawText(ctx, 'Pip is already dreaming of the next adventure.', W / 2, y + 330, 13, 'rgba(190,200,230,0.75)', { weight: 600 });
    ctx.globalAlpha = a * (0.68 + 0.32 * Math.sin(clock * 5));
    drawText(ctx, 'PRESS ENTER OR SPACE TO RETURN TO TITLE', W / 2, y + h - 30, 13.5, '#fff8e6', { weight: 900 });
    ctx.restore();
  }

  // ------------------------------------------------------------------ title scene
  function drawTitleScene(t) {
    const pal = THEMES.meadow;
    drawBackground('meadow', t * 20, t);
    const tint = ctx.createLinearGradient(0, 0, 0, H);
    tint.addColorStop(0, 'rgba(7, 14, 40, 0.34)');
    tint.addColorStop(0.5, 'rgba(7, 14, 40, 0.06)');
    tint.addColorStop(1, 'rgba(7, 14, 40, 0.38)');
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, W, H);

    // Ground strip.
    const g = pal.ground;
    const gy = H - 62;
    ctx.fillStyle = g.base;
    ctx.fillRect(0, gy, W, H - gy);
    for (let gx = 0; gx < W; gx += T) {
      const col = gx / T;
      for (let j = 0; j < 5; j++) {
        const h = hash2(col * 11 + j, 23 + j);
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = j % 3 === 0 ? g.light : g.dark;
        ctx.fillRect(gx + 3 + (h % 22), gy + 15 + ((h >>> 5) % 38), 3 + (h % 5), 2);
        ctx.globalAlpha = 1;
      }
    }
    ctx.fillStyle = g.top;
    ctx.fillRect(0, gy, W, 12);
    ctx.fillStyle = g.topLight;
    ctx.fillRect(0, gy, W, 4);
    for (let x = 0; x < W; x += 8) {
      const h = hash2(x, 11);
      ctx.fillStyle = g.top;
      ctx.fillRect(x + (h % 3), gy + 12, 5, 2);
      ctx.fillRect(x + 2 + (h % 4), gy + 14, 2, 2);
    }
    for (let x = 26; x < W; x += 73) {
      const h = hash2(x, 37);
      const fx = x + (h % 12);
      ctx.fillStyle = g.tuft;
      ctx.fillRect(fx, gy - 6, 2, 7);
      ctx.fillStyle = h % 2 ? '#ffe36c' : '#ff9dc0';
      ctx.fillRect(fx - 3, gy - 9, 8, 4);
      ctx.fillStyle = '#fff6c9';
      ctx.fillRect(fx, gy - 8, 2, 2);
    }

    // A little parade of coins.
    drawCoin(ctx, 330, gy - 86 + Math.sin(t * 3) * 4, 10, 0.4, t);
    drawCoin(ctx, 368, gy - 114 + Math.sin(t * 3 + 1.1) * 4, 10, 1.5, t);
    drawCoin(ctx, 406, gy - 86 + Math.sin(t * 3 + 2.2) * 4, 10, 2.6, t);

    // Title logo.
    drawText(ctx, "PIP'S", W / 2, 66, 28, '#fff8e6', { stroke: '#3a2a4f', strokeWidth: 8, weight: 900 });
    const logoGrad = ctx.createLinearGradient(0, 102, 0, 190);
    logoGrad.addColorStop(0, '#fff5ad');
    logoGrad.addColorStop(0.5, '#ffd447');
    logoGrad.addColorStop(1, '#ff9a33');
    ctx.save();
    ctx.font = '900 86px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 17;
    ctx.strokeStyle = '#2b1c42';
    ctx.strokeText('ACORN QUEST', W / 2, 148);
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#7a3d1a';
    ctx.strokeText('ACORN QUEST', W / 2, 148);
    ctx.fillStyle = logoGrad;
    ctx.fillText('ACORN QUEST', W / 2, 148);
    ctx.restore();

    // trophy acorns flanking the logo
    drawAcorn(ctx, 82, 138, t, 1.55);
    drawAcorn(ctx, 878, 138, t + 1.2, 1.55);

    drawText(ctx, 'A TINY PLATFORM ADVENTURE', W / 2, 207, 13, '#fff3d1', {
      stroke: 'rgba(28,18,48,0.8)', strokeWidth: 5, weight: 900
    });

    // Start button prompt.
    const bw = 392, bh = 58, bx = W / 2 - bw / 2, by = 244;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    ctx.save();
    ctx.globalAlpha = 0.2 + pulse * 0.16;
    ctx.fillStyle = '#ffd447';
    rr(ctx, bx - 8, by - 8, bw + 16, bh + 16, 25); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(15, 21, 50, 0.9)';
    rr(ctx, bx, by, bw, bh, 18); ctx.fill();
    ctx.strokeStyle = '#ffd447'; ctx.lineWidth = 2.5;
    rr(ctx, bx, by, bw, bh, 18); ctx.stroke();
    drawText(ctx, 'PRESS ENTER OR SPACE', W / 2, by + bh / 2 - 1, 20, '#fff8e6', { weight: 900 });
    drawText(ctx, 'or click / tap the screen to begin', W / 2, by + bh + 22, 13, 'rgba(255,255,255,0.82)', { weight: 600 });
    if (best > 0) {
      drawText(ctx, 'BEST  ' + fmt(best), W / 2, by + bh + 48, 13, '#ffe37c', { weight: 900 });
    }

    // Cast on the grass.
    drawPip(ctx, {
      x: 168, y: gy - 44, w: 26, h: 44, big: true, face: 1, onGround: true,
      vx: 0, vy: 0, anim: t * 0.6, invuln: 0, dead: false, deadT: 0
    }, t);
    drawGloomp(ctx, { x: 716, y: gy - 24, w: 26, h: 24, dir: -1, phase: 1.2, dead: false, deadT: 0 }, t);
    drawSpiky(ctx, { x: 766, y: gy - 24, w: 28, h: 24, dir: -1, phase: 2.1, dead: false, deadT: 0 }, t);
    drawAcorn(ctx, 836, gy - 22 + Math.sin(t * 4) * 3, t, 1.05);

    drawText(ctx, 'ARROWS / WASD MOVE   \u00b7   SPACE JUMP   \u00b7   SHIFT RUN', W / 2, H - 29, 12, 'rgba(255,248,230,0.92)', {
      stroke: 'rgba(35,22,25,0.72)', strokeWidth: 4, weight: 800
    });
  }

  // ------------------------------------------------------------------ main draw
  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (state === 'title' || !level) {
      drawTitleScene(clock);
      return;
    }
    const sh = camera.shake;
    const shakeX = sh > 0.05 ? (Math.random() * 2 - 1) * sh : 0;
    const shakeY = sh > 0.05 ? (Math.random() * 2 - 1) * sh * 0.65 : 0;
    drawBackground(level.theme, camera.x, clock);
    ctx.save();
    ctx.translate(-Math.round(camera.x) + shakeX, Math.round(shakeY));
    drawWorld(clock);
    ctx.restore();

    if (state === 'playing' || state === 'paused' || state === 'levelComplete') {
      drawHUD(clock);
      if (state === 'playing') drawIntroBanner();
    }
    if (state === 'paused') drawPauseOverlay();
    else if (state === 'levelComplete') drawLevelComplete();
    else if (state === 'gameover') drawGameOver();
    else if (state === 'victory') drawVictoryOverlay();
  }

  // ------------------------------------------------------------------ main loop
  let lastTime = 0;
  function frame(now) {
    if (!lastTime) lastTime = now;
    let dt = (now - lastTime) / 1000;
    lastTime = now;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 1 / 30);
    clock += dt;

    if (state === 'playing') {
      updatePlaying(dt);
    } else if (state === 'levelComplete') {
      overlayT += dt;
      updateParticles(dt);
      updateScreenFx(dt);
      if (level && level.goal) {
        const target = clamp(level.goal.x + 20 - W * 0.5, 0, level.pxW - W);
        camera.x += (target - camera.x) * Math.min(1, dt * 3);
      }
      camera.shake = Math.max(0, camera.shake - dt * 28);
    } else if (state === 'gameover') {
      overlayT += dt;
      if (level) updateParticles(dt);
      camera.shake = Math.max(0, camera.shake - dt * 28);
    } else if (state === 'victory') {
      overlayT += dt;
      updateScreenFx(dt);
    } else if (state === 'title') {
      updateScreenFx(dt);
    }
    draw();
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------------ input
  const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
  const GAME_KEYS = new Set([
    'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'KeyX',
    'KeyP', 'KeyM', 'KeyR', 'Escape', 'Enter'
  ]);

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (!GAME_KEYS.has(code)) return;
    e.preventDefault();
    if (e.repeat) { keys[code] = true; return; }
    if (code === 'KeyM') { toggleMute(); return; }
    if (code === 'KeyP' || code === 'Escape') { togglePause(); return; }
    if (code === 'Enter') { keys[code] = true; handleConfirm(); return; }
    if (code === 'Space') {
      keys[code] = true;
      if (state === 'playing') {
        if (player && !player.dead) jumpBuffer = JUMP_BUFFER_TIME;
      } else {
        handleConfirm();
      }
      return;
    }
    if (JUMP_KEYS.has(code)) {
      keys[code] = true;
      if (state === 'playing' && player && !player.dead) jumpBuffer = JUMP_BUFFER_TIME;
      return;
    }
    keys[code] = true;
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  function releaseAllInputs() {
    for (const k in keys) keys[k] = false;
    for (const k in touch) touch[k] = false;
    if (touchControls) touchControls.querySelectorAll('button').forEach((b) => b.classList.remove('is-down'));
  }
  window.addEventListener('blur', releaseAllInputs);

  pauseBtn.addEventListener('click', () => {
    if (state === 'playing' || state === 'paused') togglePause();
  });
  muteBtn.addEventListener('click', () => {
    sound.ensure();
    toggleMute();
  });
  restartBtn.addEventListener('click', () => {
    sound.ensure();
    sound.play('select');
    newGame();
  });

  canvas.addEventListener('pointerdown', () => {
    canvas.focus();
    sound.ensure();
    if (state === 'title' || state === 'gameover' || state === 'victory' || state === 'levelComplete') {
      handleConfirm();
    }
  });

  if (touchControls) {
    touchControls.querySelectorAll('button').forEach((btn) => {
      const action = btn.dataset.action;
      const down = (e) => {
        e.preventDefault();
        sound.ensure();
        touch[action] = true;
        btn.classList.add('is-down');
        try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        if (action === 'jump') {
          if (state === 'playing') {
            if (player && !player.dead) jumpBuffer = JUMP_BUFFER_TIME;
          } else {
            handleConfirm();
          }
        }
      };
      const up = (e) => {
        e.preventDefault();
        touch[action] = false;
        btn.classList.remove('is-down');
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') togglePause();
  });

  // Debug / testing hooks. Harmless during normal play.
  window.PipQuest = {
    get state() { return state; },
    get run() { return run; },
    get player() { return player; },
    get level() { return level; },
    start: () => { sound.ensure(); newGame(); },
    goTo: (i) => {
      sound.ensure();
      run = { score: 0, coins: 0, lives: 3, totalCoins: 0 };
      loadLevel(clamp(i | 0, 0, LEVELS.length - 1));
    },
    warp: (col, row = 14) => {
      if (!player || !level) return;
      player.x = col * T + T / 2 - player.w / 2;
      player.y = row * T - player.h;
      player.vx = 0; player.vy = 0; player.onGround = false; player.riding = null;
      camera.x = clamp(player.x - W * 0.34, 0, level.pxW - W);
    },
    skip: () => { if (state === 'playing') completeLevel(); },
    confirm: () => handleConfirm(),
    togglePause: () => togglePause(),
    freeze: (on) => { debugFreeze = !!on; },
    viewAt: (col, row = 14) => {
      if (!player || !level) return;
      player.x = col * T + T / 2 - player.w / 2;
      player.y = row * T - player.h;
      player.vx = 0; player.vy = 0; player.onGround = true; player.riding = null; player.invuln = 0;
      camera.x = clamp(player.x - W * 0.34, 0, level.pxW - W);
      introT = 0;
    }
  };

  requestAnimationFrame(frame);
})();
