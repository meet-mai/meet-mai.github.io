'use strict';
// The same robot as on the phone, with the same shapes. Sizes are parts of its height; (0, 0) is the
// floor under it.

const Color = {
  parse: (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)),
  mix(a, b, part) {
    const x = Color.parse(a), y = Color.parse(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * part).toString(16).padStart(2, '0')).join('');
  },
  fade: (hex, alpha) => `rgba(${Color.parse(hex).join(',')},${alpha})`,
  /** The same hue, darker and stronger. */
  deep(hex) {
    const [r, g, b] = Color.parse(hex).map((v) => v / 255);
    const top = Math.max(r, g, b), low = Math.min(r, g, b), d = top - low;
    let h = d === 0 ? 0 : top === r ? ((g - b) / d) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 - 6 + 720) % 360;
    const s = Math.min(1, (top ? d / top : 0) * 1.35), v = top * 0.72;
    const part = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return '#' + [part(5), part(3), part(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
  },
  light(hex) {
    const [r, g, b] = Color.parse(hex).map((v) => (v / 255) ** 2.2);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.42;
  },
};

class RobotFace {
  constructor() {
    this.accent = '#9b66ff'; this.state = 'IDLE'; this.calm = 'NEUTRAL';
    this.shown = 'NEUTRAL'; this.stateAt = 0; this.changeAt = 0; this.reactUntil = 0;
    this.blinkAt = 0; this.glanceAt = 0; this.glanceEnd = 0;
    this.glance = [0, 0]; this.look = [0, 0]; this.open = 1; this.now = 0;
  }

  setState(state) {
    if (state !== this.state) this.stateAt = performance.now();
    this.state = state;
  }

  react(face, ms = 2600) { this.reaction = face; this.reactUntil = performance.now() + ms; }

  step(now) {
    const seconds = Math.min(100, Math.max(0, now - this.now)) / 1000, half = 85;
    this.now = now;
    if (!this.blinkAt) { this.blinkAt = now + 1500; this.glanceAt = now + 4000; }
    const wanted = now < this.reactUntil ? this.reaction
      : this.state === 'LISTENING' ? 'NEUTRAL'
      : this.state === 'THINKING' ? (now - this.stateAt < 1500 ? 'THINKING' : 'TYPING')
      : this.state === 'SPEAKING' ? 'HAPPY' : this.calm;
    if (wanted !== this.shown && !this.changeAt) this.changeAt = now;
    let changing = 1, blinking = 1;
    if (this.changeAt) {
      const t = now - this.changeAt;
      if (t >= half) this.shown = wanted;
      changing = Math.min(1, Math.abs(t - half) / half);
      if (t >= 2 * half) this.changeAt = 0;
    }
    if (now >= this.blinkAt) {
      const t = now - this.blinkAt;
      blinking = Math.min(1, Math.abs(t - half) / half);
      if (t >= 2 * half) this.blinkAt = now + 2500 + Math.random() * 4000;
    }
    this.open = Math.max(0.06, Math.min(changing, blinking));
    if (now >= this.glanceAt) {
      this.glance = [Math.random() * 2 - 1, Math.random() * 0.8 - 0.4];
      this.glanceEnd = now + 700 + Math.random() * 900;
      this.glanceAt = this.glanceEnd + 3000 + Math.random() * 6000;
    }
    const to = this.shown === 'THINKING' ? [0.6, -0.7]
      : this.state === 'IDLE' && this.shown !== 'SLEEPY' && now < this.glanceEnd ? this.glance : [0, 0];
    const ease = 1 - Math.exp(-seconds * 12);
    this.look = this.look.map((v, i) => v + (to[i] - v) * ease);
  }

  draw(c, x, y, width) {
    c.save();
    c.translate(x + this.look[0] * width * 0.07, y + this.look[1] * width * 0.05);
    c.scale(width, width);
    this.c = c;
    c.lineCap = c.lineJoin = 'round';
    if (this.shown === 'TYPING') {
      for (let i = -1; i <= 1; i++) this.dot(i * 0.13, -Math.max(0, Math.sin(this.now / 160 + i * 0.9)) * 0.05, 0.03);
    } else {
      this.eye(-1); this.eye(1); this.mouth();
    }
    if (this.shown === 'THINKING') {
      this.glow(0.024, () => { c.moveTo(0.13, -0.145); c.quadraticCurveTo(0.19, -0.2, 0.26, -0.165); });
    }
    if (this.shown === 'SLEEPY') {
      const count = Math.floor(this.now / 1000) % 4;
      for (let i = 0; i < count; i++) {
        c.save();
        c.translate(0.28 + 0.045 * i, -0.1 - 0.07 * i);
        c.scale(0.001, 0.001);
        c.font = `bold ${58 + 18 * i}px sans-serif`;
        c.fillStyle = Color.fade(this.ink(), (220 - i * 50) / 255);
        c.fillText('z', 0, 0);
        c.restore();
      }
    }
    c.restore();
  }

  ink() { return Color.mix(this.accent, '#ffffff', 0.72); }

  /** A lamp: a soft halo first, then the bright shape. Without a stroke it is filled. */
  glow(stroke, path) {
    const c = this.c;
    c.beginPath(); path();
    c.strokeStyle = Color.fade(this.accent, 0.078);
    for (let ring = 5; ring >= 1; ring--) { c.lineWidth = stroke + ring * 0.018; c.stroke(); }
    if (stroke) { c.lineWidth = stroke; c.strokeStyle = this.ink(); c.stroke(); } else { c.fillStyle = this.ink(); c.fill(); }
  }

  /** Part of an oval in the box, in degrees, clockwise from the right. */
  arc(l, t, r, b, from, sweep) {
    const rad = Math.PI / 180;
    this.c.ellipse((l + r) / 2, (t + b) / 2, (r - l) / 2, (b - t) / 2, 0, from * rad, (from + sweep) * rad);
  }

  dot(x, y, radius) { this.glow(0, () => this.c.arc(x, y, radius, 0, 7)); }

  eye(side) {
    const c = this.c;
    c.save();
    c.translate(side * 0.19, -0.01);
    c.scale(1, this.shown === 'SLEEPY' || this.shown === 'LOVE' ? 1 : this.open);
    const kind = this.shown === 'WINK' ? (side < 0 ? 'NEUTRAL' : 'HAPPY') : this.shown;
    if (kind === 'HAPPY') this.glow(0.036, () => this.arc(-0.082, -0.055, 0.082, 0.115, 200, 140));
    else if (kind === 'SAD') this.glow(0.032, () => this.arc(-0.075, -0.09, 0.075, 0.045, side < 0 ? 35 : 5, 140));
    else if (kind === 'EXCITED') this.glow(0.036, () => { c.moveTo(side * 0.055, -0.06); c.lineTo(side * -0.05, 0); c.lineTo(side * 0.055, 0.06); });
    else if (kind === 'SURPRISED') this.glow(0.032, () => this.arc(-0.045, -0.065, 0.045, 0.065, 0, 360));
    else if (kind === 'LOVE') {
      const beat = 1 + 0.12 * Math.abs(Math.sin(this.now / 210));
      c.scale(beat, beat);
      this.glow(0, () => {
        c.moveTo(0, 0.075);
        c.bezierCurveTo(-0.13, -0.01, -0.085, -0.1, 0, -0.04);
        c.bezierCurveTo(0.085, -0.1, 0.13, -0.01, 0, 0.075);
      });
    } else if (kind === 'SLEEPY') this.glow(0.03, () => { c.moveTo(-0.07, 0.02); c.quadraticCurveTo(0, 0.045, 0.07, 0.02); });
    else {
      const g = this.state === 'LISTENING' ? 1.25 : 1;
      this.glow(0, () => roundBox(c, -0.036 * g, -0.085 * g, 0.036 * g, 0.085 * g, 0.036 * g, 0.036 * g));
    }
    c.restore();
  }

  mouth() {
    const c = this.c, shown = this.shown;
    if (this.state === 'SPEAKING' && shown !== 'SAD') {
      const wide = Math.abs(Math.sin(this.now / 95) * 0.7 + Math.sin(this.now / 61) * 0.3);
      this.glow(0, () => roundBox(c, -0.045, 0.12 - 0.028 * wide, 0.045, 0.14 + 0.034 * wide, 0.03, Math.min(0.03, 0.01 + 0.03 * wide)));
    } else if (['HAPPY', 'WINK', 'LOVE'].includes(shown)) this.glow(0.022, () => this.arc(-0.045, 0.075, 0.045, 0.145, 20, 140));
    else if (shown === 'EXCITED') this.glow(0, () => { this.arc(-0.05, 0.06, 0.05, 0.165, 0, 180); c.closePath(); });
    else if (shown === 'SURPRISED') this.dot(0, 0.13, 0.026);
    else if (shown === 'SAD') this.glow(0.022, () => this.arc(-0.04, 0.115, 0.04, 0.175, 200, 140));
  }
}

function roundBox(c, l, t, r, b, rx, ry) {
  const q = Math.PI / 2;
  c.moveTo(l + rx, t);
  c.lineTo(r - rx, t); c.ellipse(r - rx, t + ry, rx, ry, 0, -q, 0);
  c.lineTo(r, b - ry); c.ellipse(r - rx, b - ry, rx, ry, 0, 0, q);
  c.lineTo(l + rx, b); c.ellipse(l + rx, b - ry, rx, ry, 0, q, 2 * q);
  c.lineTo(l, t + ry); c.ellipse(l + rx, t + ry, rx, ry, 0, 2 * q, 3 * q);
  c.closePath();
}

class Robot {
  constructor() {
    this.face = new RobotFace();
    this.headTilt = this.headDrop = this.leftArm = this.rightArm = this.squash = this.hanging = this.legSwing = 0;
    this.setAccent('#9b66ff');
  }

  setAccent(accent) {
    this.accent = this.face.accent = accent;
    this.shade = Color.mix(Color.deep(accent), '#1e1638', 0.45);
    this.fills = null;
  }

  prepare(c) {
    if (this.fills) return;
    const mix = (part) => Color.mix(this.accent, '#ffffff', part);
    const line = (x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
    const shell = c.createRadialGradient(-0.14, -0.92, 0, -0.14, -0.92, 0.62);
    [[0, '#ffffff'], [0.38, '#f1ecff'], [0.78, mix(0.62)], [1, mix(0.3)]].forEach(([at, color]) => shell.addColorStop(at, color));
    const glass = c.createRadialGradient(0, -0.62, 0, 0, -0.62, 0.42);
    glass.addColorStop(0, '#1a1530'); glass.addColorStop(1, '#07060c');
    this.fills = {
      shell, glass,
      body: line(-0.12, -0.46, 0.12, 0.02, ['#ffffff', '#ede6ff', mix(0.45)]),
      neck: line(0, -0.45, 0, -0.33, [Color.fade(this.shade, 0.47), Color.fade(this.shade, 0)]),
      ear: line(0, -0.85, 0, -0.55, [mix(0.35), Color.deep(this.accent)]),
    };
  }

  draw(c, x, floor, size) {
    this.prepare(c);
    c.save();
    c.translate(x, floor);
    c.scale(size * (1 + this.squash * 0.5), size * (1 - this.squash));
    c.lineCap = c.lineJoin = 'round';
    this.legs(c);
    if (this.leftArm <= 0.4) this.arm(c, -1, this.leftArm);
    if (this.rightArm <= 0.4) this.arm(c, 1, this.rightArm);
    this.torso(c);
    this.head(c);
    if (this.leftArm > 0.4) this.arm(c, -1, this.leftArm);
    if (this.rightArm > 0.4) this.arm(c, 1, this.rightArm);
    c.restore();
  }

  outline(c) { c.lineWidth = 0.007; c.strokeStyle = Color.fade(this.shade, 0.67); c.stroke(); }

  oval(c, x, y, rx, ry, fill, edge = true) {
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fillStyle = fill; c.fill();
    if (edge) this.outline(c);
  }

  legs(c) {
    const h = this.hanging;
    for (const side of [-1, 1]) {
      c.save();
      c.translate(side * (0.135 - 0.045 * h), -0.1 + 0.05 * h);
      c.translate(0, -0.12); c.rotate((this.legSwing * 22 * h - side * 10 * (1 - h)) * Math.PI / 180); c.translate(0, 0.12);
      this.oval(c, 0, 0, 0.115 - 0.025 * h, 0.1 + 0.015 * h, this.fills.body);
      if (h < 0.5) this.oval(c, 0, 0.0075, 0.06, 0.0525, Color.fade(this.shade, 0.15), false);
      c.restore();
    }
  }

  torso(c) {
    c.beginPath();
    c.moveTo(-0.115, -0.45);
    c.bezierCurveTo(-0.2, -0.4, -0.215, -0.17, -0.13, -0.1);
    c.quadraticCurveTo(0, -0.05, 0.13, -0.1);
    c.bezierCurveTo(0.215, -0.17, 0.2, -0.4, 0.115, -0.45);
    c.closePath();
    c.fillStyle = this.fills.body; c.fill();
    this.outline(c);
    c.fillStyle = this.fills.neck; c.fill();
    c.beginPath();
    c.moveTo(-0.068, -0.215); c.lineTo(-0.036, -0.285); c.lineTo(0.002, -0.222); c.lineTo(0.04, -0.285); c.lineTo(0.068, -0.215);
    c.lineWidth = 0.032; c.strokeStyle = Color.deep(this.accent); c.stroke();
  }

  arm(c, side, lift) {
    const angle = (24 + 96 * lift) * Math.PI / 180, length = 0.2 + 0.13 * lift;
    const sx = side * 0.15, sy = -0.375, hx = sx + side * length * Math.sin(angle), hy = sy + length * Math.cos(angle);
    for (const edge of [0.006, 0]) {
      const fill = edge ? this.shade : this.fills.body;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(hx, hy);
      c.lineWidth = 0.108 + edge * 2; c.strokeStyle = fill; c.stroke();
      this.oval(c, hx, hy, 0.073 + edge, 0.073 + edge, fill, false);
    }
  }

  head(c) {
    c.save();
    c.translate(0, this.headDrop - 0.42); c.rotate(this.headTilt * Math.PI / 180); c.translate(0, 0.42);
    this.oval(c, 0, -0.435, 0.09, 0.035, this.shade, false);
    for (const side of [-1, 1]) {
      this.oval(c, side * 0.405, -0.7, 0.062, 0.155, this.fills.shell);
      this.oval(c, side * 0.43, -0.7, 0.034, 0.11, this.fills.ear, false);
    }
    c.beginPath(); roundBox(c, -0.405, -0.99, 0.405, -0.415, 0.34, 0.285);
    c.fillStyle = this.fills.shell; c.fill(); this.outline(c);
    c.beginPath(); roundBox(c, -0.325, -0.915, 0.325, -0.475, 0.24, 0.205);
    c.fillStyle = this.fills.glass; c.fill();
    c.lineWidth = 0.013; c.strokeStyle = Color.mix(this.accent, '#ffffff', 0.2); c.stroke();
    c.beginPath(); c.ellipse(0, -0.695, 0.29, 0.19, 0, 292 * Math.PI / 180, 326 * Math.PI / 180);
    c.lineWidth = 0.02; c.strokeStyle = 'rgba(255,255,255,.27)'; c.stroke();
    this.face.draw(c, 0, -0.7, 0.64);
    c.restore();
  }
}

/** The robot living on the line above the text box: it can be picked up, thrown and tapped. */
class Pet {
  constructor(canvas, floorOf) {
    Object.assign(this, { canvas, floorOf, robot: new Robot(), size: 86, x: 0, y: 0, vx: 0, vy: 0, resting: true, held: false, dragged: false,
      walkTo: null, stepAt: 0, squashSpeed: 0, waveUntil: 0, nextIdea: 0, awakeAt: performance.now(), taps: 0, tapAt: 0, last: 0, asked: 0, state: 'IDLE' });
    this.c = canvas.getContext('2d');
    canvas.addEventListener('touchstart', (e) => this.down(e), { passive: false });
    canvas.addEventListener('touchmove', (e) => this.move(e), { passive: false });
    canvas.addEventListener('touchend', () => this.up());
    canvas.addEventListener('touchcancel', () => this.up());
    canvas.addEventListener('mousedown', (e) => this.down(e));
    addEventListener('mousemove', (e) => this.move(e));
    addEventListener('mouseup', () => this.up());
    document.addEventListener('visibilitychange', () => this.wake());
  }

  setState(state) {
    if (state !== 'IDLE') this.wake();
    this.state = state;
    this.robot.face.setState(state);
  }

  react(face, ms = 2600) {
    this.wake();
    this.robot.face.react(face, ms);
    if (face === 'LOVE' || face === 'EXCITED') this.jump(0.9);
  }

  wave(ms = 1500) { this.wake(); this.waveUntil = performance.now() + ms; }
  wake() { this.awakeAt = performance.now(); this.robot.face.calm = 'NEUTRAL'; }

  jump(power) {
    if (!this.resting || this.held) return;
    this.vy = -this.size * 5.2 * power;
    this.resting = false;
  }

  start() {
    this.canvas.hidden = false;
    cancelAnimationFrame(this.asked);
    const frame = (now) => { this.asked = requestAnimationFrame(frame); this.frame(now); };
    this.asked = requestAnimationFrame(frame);
  }

  stop() { this.canvas.hidden = true; cancelAnimationFrame(this.asked); }

  frame(now) {
    // While nothing much happens, 20 pictures a second are enough and save the battery.
    const lively = this.held || !this.resting || this.walkTo !== null || now < this.waveUntil || this.state !== 'IDLE' || Math.abs(this.robot.squash) > 0.01 || now < this.robot.face.reactUntil;
    if (!lively && now - this.last < 50) return;
    const w = this.canvas.parentElement.clientWidth, h = this.canvas.parentElement.clientHeight, scale = Math.min(3, devicePixelRatio || 1);
    if (this.w !== w || this.h !== h) {
      this.x = this.w ? this.x * w / this.w : w / 2;
      this.w = w; this.h = h;
      this.canvas.width = w * scale; this.canvas.height = h * scale;
      this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    }
    const floor = this.floorOf(), seconds = Math.min(50, Math.max(0, now - this.last)) / 1000;
    this.last = now;
    if (this.floor === undefined || (this.resting && !this.held)) this.y = floor;
    this.floor = floor;
    this.physics(now, seconds);
    this.robot.face.step(now);
    const c = this.c, height = Math.min(1, Math.max(0, (floor - this.y) / (this.size * 3)));
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(this.x, floor); c.scale(this.size * (0.5 - 0.2 * height), this.size * 0.1);
    const shadow = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, Color.fade('#1c0a4a', 0.6 * (1 - height * 0.8))); shadow.addColorStop(1, Color.fade('#1c0a4a', 0));
    c.fillStyle = shadow; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill();
    c.restore();
    this.robot.draw(c, this.x, this.y, this.size);
  }

  physics(now, s) {
    const size = this.size, half = size * 0.45, bot = this.robot, idle = this.state === 'IDLE';
    if (!this.held && !this.resting) {
      this.vy += 2600 * s; this.x += this.vx * s; this.y += this.vy * s;
      if (this.x < half || this.x > this.w - half) { this.x = Math.min(this.w - half, Math.max(half, this.x)); this.vx *= -0.55; }
      if (this.y < size) { this.y = size; this.vy = Math.abs(this.vy) * 0.3; }
      if (this.y >= this.floor) this.land(now);
    }
    if (this.resting && !this.held) { this.y = this.floor; this.ideas(now); }
    let lift = 0;
    if (this.walkTo !== null) {
      if (!idle || this.held || !this.resting) this.walkTo = null;
      else {
        const way = this.walkTo - this.x, pace = size * 1.1 * s;
        this.stepAt += s * 9;
        lift = Math.abs(Math.sin(this.stepAt)) * size * 0.07;
        if (Math.abs(way) <= pace) { this.x = this.walkTo; this.walkTo = null; } else this.x += Math.sign(way) * pace;
      }
    }
    if (this.resting && !this.held) this.y = this.floor - lift;
    this.squashSpeed += (-bot.squash * 420 - this.squashSpeed * 16) * s;
    bot.squash = Math.min(0.3, Math.max(-0.12, bot.squash + this.squashSpeed * s));
    const ease = 1 - Math.exp(-s * 9), sleepy = bot.face.calm === 'SLEEPY' && idle, clamp = (v) => Math.min(1, Math.max(-1, v));
    const tilt = this.held ? clamp(this.vx / (size * 14)) * 24 : !this.resting ? clamp(this.vx / (size * 9)) * 18
      : this.walkTo !== null ? Math.sin(this.stepAt) * 5 : this.state === 'LISTENING' ? 7
      : this.state === 'THINKING' ? -7 + 2 * Math.sin(now / 400) : this.state === 'SPEAKING' ? 4 * Math.sin(now / 260) : sleepy ? 8 : 0;
    bot.headTilt += (tilt - bot.headTilt) * ease;
    bot.headDrop = Math.sin(now / (sleepy ? 900 : 620)) * 0.006 + (sleepy ? 0.02 : 0);
    bot.hanging += (((this.held && this.dragged) || !this.resting ? 1 : 0) - bot.hanging) * ease;
    bot.legSwing = Math.sin(now / 130) * 0.6 - bot.headTilt / 24;
    if (this.held) this.vx *= Math.exp(-s * 6);
    const right = now < this.waveUntil ? 0.78 + 0.2 * Math.sin(now / 75) : bot.hanging > 0.3 ? 0.85 + 0.08 * Math.sin(now / 90)
      : this.state === 'THINKING' ? 0.55 : this.state === 'SPEAKING' ? 0.18 + 0.14 * Math.sin(now / 210) : 0;
    const left = bot.hanging > 0.3 ? 0.85 - 0.08 * Math.sin(now / 90) : this.state === 'SPEAKING' ? 0.18 - 0.14 * Math.sin(now / 210) : 0;
    bot.rightArm += (right - bot.rightArm) * ease;
    bot.leftArm += (left - bot.leftArm) * ease;
  }

  land(now) {
    this.y = this.floor;
    if (this.vy > this.size * 4) {
      this.squashSpeed = Math.min(6, this.vy / this.size * 0.55); this.vy *= -0.3; this.vx *= 0.6;
    } else {
      this.squashSpeed += 1.6; this.vx = this.vy = 0; this.resting = true; this.nextIdea = now + 3000;
    }
  }

  ideas(now) {
    if (this.state !== 'IDLE') { this.nextIdea = now + 3000; return; }
    const hour = new Date().getHours();
    if (now - this.awakeAt > (hour >= 23 || hour < 7 ? 25000 : 100000)) { this.robot.face.calm = 'SLEEPY'; return; }
    if (!this.nextIdea) this.nextIdea = now + 4000;
    if (now < this.nextIdea) return;
    this.nextIdea = now + 5000 + Math.random() * 7000;
    const idea = Math.floor(Math.random() * 6), margin = this.size * 0.6;
    if (idea < 3) this.walkTo = margin + Math.random() * (this.w - 2 * margin);
    else if (idea === 3) this.robot.face.react('HAPPY', 1800);
    else if (idea === 4) this.robot.face.react('WINK', 900);
    else this.waveUntil = now + 1300;
  }

  /** Where the finger is inside the stage. */
  point(e) {
    const p = e.touches ? e.touches[0] : e, box = this.canvas.getBoundingClientRect();
    return { clientX: p.clientX - box.left, clientY: p.clientY - box.top };
  }

  down(e) {
    if (this.canvas.hidden || e.target.closest?.('#panel, button, textarea')) return;
    const p = this.point(e);
    if ((e.touches && e.touches.length > 1) || Math.hypot(p.clientX - this.x, p.clientY - (this.y - this.size / 2)) > this.size * 0.62) return;
    e.preventDefault();
    Object.assign(this, { held: true, dragged: false, walkTo: null, from: [p.clientX, p.clientY], grab: [this.x - p.clientX, this.y - p.clientY], trail: [[performance.now(), p.clientX, p.clientY]] });
    this.wake();
  }

  move(e) {
    if (!this.held) return;
    e.preventDefault();
    const p = this.point(e), now = performance.now();
    this.trail.push([now, p.clientX, p.clientY]);
    this.trail = this.trail.filter((t) => now - t[0] < 90);
    if (!this.dragged && Math.hypot(p.clientX - this.from[0], p.clientY - this.from[1]) > 8) {
      this.dragged = true; this.resting = false; this.robot.face.react('SURPRISED', 700);
    }
    if (!this.dragged) return;
    const before = this.x;
    this.x = Math.min(this.w - this.size * 0.45, Math.max(this.size * 0.45, p.clientX + this.grab[0]));
    this.y = Math.min(this.floor, Math.max(this.size, p.clientY + this.grab[1]));
    this.vx = this.vx * 0.7 + (this.x - before) * 18;
  }

  up() {
    if (!this.held) return;
    this.held = false;
    const now = performance.now();
    if (this.dragged) {
      const first = this.trail[0], last = this.trail[this.trail.length - 1], t = Math.max(8, last[0] - first[0]) / 1000, fresh = now - last[0] < 90;
      const speed = (a, b) => (fresh ? Math.min(3500, Math.max(-3500, (b - a) / t)) : 0);
      this.vx = speed(first[1], last[1]); this.vy = speed(first[2], last[2]); this.resting = false;
      this.robot.face.react(Math.hypot(this.vx, this.vy) > 1200 ? 'EXCITED' : 'HAPPY', 1800);
      return;
    }
    this.taps = now - this.tapAt < 900 ? this.taps + 1 : 1;
    this.tapAt = now;
    if (this.taps >= 3) this.react('LOVE', 3000);
    else if (this.taps === 2) this.react('EXCITED', 1600);
    else { this.robot.face.react(Math.random() < 0.5 ? 'WINK' : 'HAPPY', 1500); this.jump(0.55); this.wave(900); }
  }
}