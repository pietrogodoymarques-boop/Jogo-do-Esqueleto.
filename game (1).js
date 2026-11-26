(() => {
'use strict';
const cv = document.getElementById('game');
const c = cv.getContext('2d');
c.imageSmoothingEnabled = false;

const W = 480, H = 270, GY = 220, SPEED = 2.4, TOTAL = 5;
const FONT = 'bold 14px "Courier New", monospace';

const THEMES = [
  { sky: '#5c94fc', hill: '#3c8c3c', top: '#4cb04c', dirt: '#a0643c', name: 'Campo' },
  { sky: '#f8a060', hill: '#b05a3c', top: '#d0a040', dirt: '#8c5030', name: 'Entardecer' },
  { sky: '#2a1f4e', hill: '#3a2c66', top: '#5a4a8c', dirt: '#3c3060', name: 'Noite' },
  { sky: '#1c3a3a', hill: '#14504a', top: '#2c7c6c', dirt: '#284c48', name: 'Pântano' },
  { sky: '#3a0e0e', hill: '#6a1c1c', top: '#a03c2c', dirt: '#501c18', name: 'Inferno' },
];

// ---------- entrada ----------
const keys = {};
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['w','a','s','d','arrowup','arrowleft','arrowright','arrowdown',' '].includes(k)) e.preventDefault();
  if (!keys[k] && (k === 'enter' || k === ' ')) advance();
  if (!keys[k] && k === 'f') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }
  keys[k] = true;
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
cv.addEventListener('pointerdown', advance);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// ---------- estado ----------
let state = 'title', level = 1, deaths = 0, L = 0, cam = 0, obs = [], tick = 0, deadT = 0;
const p = { x: 40, y: 0, w: 12, h: 24, vx: 0, vy: 0, ground: true, face: 1, t: 0 };

function rng(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// tipos: largura, altura
const TYPES = {
  barrel: { w: 18, h: 20 },
  spikes: { w: 24, h: 12 },
  log:    { w: 40, h: 14 },
  trap:   { w: 22, h: 8 },
};

function buildLevel(n) {
  const r = rng(n * 7919);
  L = 1800 + n * 500;
  obs = [];
  const maxGroup = n <= 1 ? 1 : n <= 3 ? 2 : 3;
  const names = Object.keys(TYPES);
  let x = 420;
  while (x < L - 300) {
    const count = 1 + Math.floor(r() * maxGroup);
    let gx = x, width = 0;
    for (let i = 0; i < count; i++) {
      const name = names[Math.floor(r() * names.length)];
      const t = TYPES[name];
      let w = t.w;
      if (name === 'spikes') w = n >= 3 && r() < 0.4 ? 40 : 24;
      if (i > 0 && width + 6 + w > 58) break;
      const o = { type: name, x: gx, w, h: t.h, vs: 0, active: false };
      // barris rolantes a partir da fase 3
      if (name === 'barrel' && n >= 3 && i === 0 && count === 1 && r() < 0.5) o.vs = 0.8 + n * 0.2;
      obs.push(o);
      gx += w + 6; width += w + 6;
    }
    x = gx + Math.max(130, 250 - n * 24) + r() * 70;
  }
}

function startLevel(n) {
  level = n;
  buildLevel(n);
  Object.assign(p, { x: 40, y: GY - p.h, vx: 0, vy: 0, ground: true, face: 1, t: 0 });
  cam = 0; state = 'play';
}

function advance() {
  if (state === 'title') { deaths = 0; startLevel(1); }
  else if (state === 'dead' && deadT > 30) startLevel(level);
  else if (state === 'clear') startLevel(level + 1);
  else if (state === 'win') { state = 'title'; }
}

// ---------- lógica ----------
function hit(o) {
  const px = p.x + 2, py = p.y + 2, pw = p.w - 4, ph = p.h - 3;
  const oy = GY - o.h, m = o.type === 'spikes' ? 3 : 1;
  return px < o.x + o.w - m && px + pw > o.x + m && py < GY && py + ph > oy + m;
}

function update() {
  tick++;
  if (state === 'dead') { deadT++; p.vy += 0.5; p.y += p.vy; return; }
  if (state !== 'play') return;

  const left = keys.a || keys.arrowleft, right = keys.d || keys.arrowright;
  const jump = keys.w || keys.arrowup, down = keys.s || keys.arrowdown;
  const dir = (right ? 1 : 0) - (left ? 1 : 0);
  p.vx = dir * SPEED;
  if (dir) p.face = dir;
  p.x = Math.max(0, p.x + p.vx);
  p.t += Math.abs(p.vx) * 0.12;

  if (jump && p.ground) { p.vy = -9.5; p.ground = false; }
  if (!jump && p.vy < -3.5) p.vy = -3.5;
  if (down && !p.ground) p.vy += 0.6;
  p.vy += 0.5; p.y += p.vy;
  if (p.y + p.h >= GY) { p.y = GY - p.h; p.vy = 0; p.ground = true; }

  for (const o of obs) {
    if (o.vs) {
      if (!o.active && o.x - p.x < 320) o.active = true;
      if (o.active) o.x -= o.vs;
    }
    if (hit(o)) { state = 'dead'; deadT = 0; deaths++; p.vy = -7; return; }
  }

  cam = Math.max(0, Math.min(p.x - 160, L + 100 - W));
  if (p.x + p.w >= L) state = level === TOTAL ? 'win' : 'clear';
}

// ---------- desenho ----------
const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };

function bitmap(rows, pal, x, y, s) {
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (pal[ch]) r(x + i * s, y + j * s, s, s, pal[ch]);
  }));
}

const APPLE = [
  '......1.22..', '.....11.....', '..55533555..', '.5344333335.', '.5344333335.', '.5334333335.',
  '.5333333335.', '.5333333335.', '..53333335..', '...5333355..', '....5555....',
];
const APPLE_PAL = { 1: '#6b3a1a', 2: '#3cb043', 3: '#ffcc1a', 4: '#fff2a0', 5: '#c28a00' };

function drawBackground() {
  const th = THEMES[level - 1];
  r(0, 0, W, H, th.sky);
  if (level === 3 || level === 5) {
    for (let i = 0; i < 40; i++) r((i * 97) % W, (i * 53) % 150, 2, 2, level === 3 ? '#fff' : '#ff9060');
  } else {
    for (let i = 0; i < 6; i++) {
      const x = ((i * 190 - cam * 0.2) % (W + 120) + W + 120) % (W + 120) - 60;
      r(x, 30 + (i % 3) * 25, 40, 10, '#ffffffcc'); r(x + 8, 22 + (i % 3) * 25, 24, 8, '#ffffffcc');
    }
  }
  for (let i = -1; i < 8; i++) {
    const x = i * 90 - (cam * 0.4 % 90);
    r(x, GY - 36, 60, 36, th.hill); r(x + 10, GY - 48, 40, 12, th.hill); r(x + 20, GY - 56, 20, 8, th.hill);
  }
  r(0, GY, W, H - GY, th.dirt);
  r(0, GY, W, 6, th.top);
  const off = -(cam % 16);
  for (let x = off; x < W; x += 16) {
    r(x, GY + 6, 1, 44, 'rgba(0,0,0,.25)');
    r(x + 8, GY + 22, 1, 28, 'rgba(0,0,0,.25)');
  }
  for (let y = GY + 22; y < H; y += 16) r(0, y, W, 1, 'rgba(0,0,0,.25)');
}

function drawObstacle(o) {
  const x = Math.round(o.x - cam), y = GY - o.h;
  if (x > W || x + o.w < 0) return;
  if (o.type === 'barrel') {
    r(x, y, o.w, o.h, '#8a5326'); r(x + 2, y - 2, o.w - 4, 2, '#8a5326'); r(x + 2, y + o.h, o.w - 4, 0, '#000');
    r(x, y + 4, o.w, 2, '#3a3a3a'); r(x, y + o.h - 6, o.w, 2, '#3a3a3a');
    r(x + 4, y + 1, 2, o.h - 2, '#b07a40'); r(x + o.w - 4, y + 1, 2, o.h - 2, '#5a3416');
    if (o.vs && o.active) r(x + 7, y + 8 + (tick >> 3) % 3 * 2, 4, 2, '#f0d090');
  } else if (o.type === 'spikes') {
    c.fillStyle = '#c8ccd4';
    for (let i = 0; i < o.w; i += 8) {
      c.beginPath(); c.moveTo(x + i, GY); c.lineTo(x + i + 4, y); c.lineTo(x + i + 8, GY); c.fill();
    }
    r(x, GY - 3, o.w, 3, '#6a6e78');
  } else if (o.type === 'log') {
    r(x + 2, y, o.w - 4, o.h, '#7a4a22'); r(x + 2, y + 3, o.w - 4, 2, '#5a3416'); r(x + 2, y + 9, o.w - 4, 2, '#9a6432');
    r(x, y + 1, 4, o.h - 2, '#d8a868'); r(x + o.w - 4, y + 1, 4, o.h - 2, '#d8a868');
    r(x + 1, y + 5, 2, 4, '#a07040'); r(x + o.w - 3, y + 5, 2, 4, '#a07040');
  } else {
    r(x, GY - 3, o.w, 3, '#3a3a3a');
    c.fillStyle = '#d83030';
    for (let i = 0; i < o.w; i += 6) {
      c.beginPath(); c.moveTo(x + i, GY - 3); c.lineTo(x + i + 3, y); c.lineTo(x + i + 6, GY - 3); c.fill();
    }
    r(x + o.w / 2 - 2, GY - 5, 4, 2, '#888');
  }
}

function drawGoal() {
  const x = Math.round(L - cam);
  if (level < TOTAL) {
    r(x + 20, GY - 90, 4, 90, '#d0d0d0'); r(x + 18, GY - 94, 8, 6, '#f5c518');
    r(x - 8, GY - 86, 28, 18, '#e03030'); r(x - 2, GY - 80, 8, 6, '#fff');
  } else {
    r(x + 6, GY - 20, 44, 20, '#9a9aa8'); r(x + 2, GY - 24, 52, 6, '#c0c0d0'); r(x + 10, GY - 20, 4, 20, '#7a7a88');
    const g = 0.5 + Math.sin(tick / 12) * 0.5;
    c.globalAlpha = 0.25 + g * 0.25; r(x + 6, GY - 70, 44, 44, '#fff2a0'); c.globalAlpha = 1;
    bitmap(APPLE, APPLE_PAL, x + 10, GY - 62 + Math.round(Math.sin(tick / 15) * 2), 3);
  }
}

function drawPlayer() {
  const x = Math.round(p.x - cam), y = Math.round(p.y), f = p.face;
  const air = !p.ground;
  const step = air ? 0 : Math.sin(p.t * 2);
  const lA = air ? 2 : Math.round(step * 3), lB = air ? -2 : -lA;
  // pernas (calça verde escura) e pés (ossos)
  r(x + 2, y + 18 + (lA > 0 ? -1 : 0), 4, 4, '#14501e'); r(x + 2 + lA * 0.5, y + 22, 5, 2, '#f0f0e8');
  r(x + 6, y + 18 + (lB > 0 ? -1 : 0), 4, 4, '#1c6a28'); r(x + 6 + lB * 0.5, y + 22, 5, 2, '#f0f0e8');
  // blusa preta
  r(x + 1, y + 12, 10, 7, '#161616'); r(x + 2, y + 13, 8, 1, '#2c2c2c');
  // braços com luvas amarelas
  const aS = air ? -3 : Math.round(step * 3);
  r(x + (f > 0 ? 8 : 0) + aS * 0.3, y + 13, 3, 4, '#161616'); r(x + (f > 0 ? 8 : 0) + aS * 0.5, y + 16 + (air ? -2 : 0), 3, 3, '#f5c518');
  r(x + (f > 0 ? 0 : 8) - aS * 0.3, y + 13, 3, 4, '#161616'); r(x + (f > 0 ? 0 : 8) - aS * 0.5, y + 16 + (air ? -2 : 0), 3, 3, '#f5c518');
  // caveira
  r(x + 1, y + 5, 10, 8, '#f4f4ec'); r(x + 2, y + 13, 8, 1, '#f4f4ec');
  r(x + (f > 0 ? 6 : 2), y + 8, 3, 3, '#111'); r(x + (f > 0 ? 2 : 7), y + 8, 3, 3, '#111');
  r(x + 5, y + 11, 2, 1, '#999');
  r(x + 3, y + 13, 1, 1, '#999'); r(x + 5, y + 13, 1, 1, '#999'); r(x + 7, y + 13, 1, 1, '#999');
  // boné amarelo
  r(x, y + 1, 12, 5, '#f5c518'); r(x + 2, y, 8, 2, '#f5c518'); r(x + 5, y, 2, 1, '#c89c00');
  r(f > 0 ? x + 8 : x - 3, y + 4, 7, 2, '#c89c00');
}

function text(t, x, y, col = '#fff', size = 14, align = 'center') {
  c.font = size === 14 ? FONT : `bold ${size}px "Courier New", monospace`;
  c.textAlign = align; c.fillStyle = '#000'; c.fillText(t, x + 1, y + 1); c.fillStyle = col; c.fillText(t, x, y);
}

function drawHUD() {
  text(`FASE ${level}/${TOTAL} - ${THEMES[level - 1].name}`, 8, 18, '#fff', 14, 'left');
  text(`MORTES: ${deaths}`, W - 8, 18, '#fff', 14, 'right');
  r(8, 26, 120, 5, 'rgba(0,0,0,.5)'); r(8, 26, 120 * Math.min(1, p.x / L), 5, '#f5c518');
}

function draw() {
  drawBackground();
  if (state === 'title') {
    level = 1; cam = 0; p.x = 200; p.y = GY - p.h; p.ground = true; p.t = tick / 10; p.vx = 1;
    drawPlayer();
    text('ESQUELETO RUNNER', W / 2, 80, '#f5c518', 32);
    text('Pule barris, espinhos, troncos e armadilhas', W / 2, 112);
    text('Chegue à maçã dourada na fase 5!', W / 2, 132);
    text('A/D andar  |  W pular  |  S cair rápido  |  F tela cheia', W / 2, 215, '#fff', 12);
    if (tick % 60 < 40) text('Pressione ENTER ou clique para jogar', W / 2, 175);
    return;
  }
  obs.forEach(drawObstacle); drawGoal(); drawPlayer(); drawHUD();
  if (state === 'play' && p.x < 200 && level === 1) text('A/D andar  -  W pular', W / 2 - cam * 0, 60);
  if (state === 'dead') {
    r(0, 0, W, H, 'rgba(120,0,0,.45)');
    text('VOCÊ CAIU!', W / 2, 110, '#fff', 30);
    if (deadT > 30 && tick % 60 < 40) text('ENTER para tentar de novo', W / 2, 145);
  } else if (state === 'clear') {
    r(0, 0, W, H, 'rgba(0,0,0,.5)');
    text(`FASE ${level} COMPLETA!`, W / 2, 110, '#f5c518', 28);
    text(`Próxima: ${THEMES[level].name} (mais difícil)`, W / 2, 140);
    if (tick % 60 < 40) text('ENTER para continuar', W / 2, 170);
  } else if (state === 'win') {
    r(0, 0, W, H, 'rgba(0,0,0,.75)');
    for (let i = 0; i < 30; i++) {
      const cx = (i * 53 + tick * (1 + i % 3)) % W, cy = (i * 37 + tick * 2) % H;
      r(cx, cy, 3, 3, ['#f5c518', '#fff2a0', '#e03030', '#3cb043'][i % 4]);
    }
    const g = 0.5 + Math.sin(tick / 12) * 0.5;
    c.globalAlpha = 0.2 + g * 0.2; r(W / 2 - 50, 40, 100, 100, '#fff2a0'); c.globalAlpha = 1;
    bitmap(APPLE, APPLE_PAL, W / 2 - 42, 48, 7);
    text('VOCÊ CONQUISTOU A MAÇÃ DOURADA!', W / 2, 175, '#f5c518', 20);
    text(`Mortes: ${deaths}`, W / 2, 200);
    if (tick % 60 < 40) text('ENTER para voltar ao início', W / 2, 235);
  }
}

// ---------- loop (60 passos por segundo) ----------
let last = performance.now(), acc = 0;
function loop(now) {
  acc = Math.min(acc + now - last, 100); last = now;
  while (acc >= 1000 / 60) { update(); acc -= 1000 / 60; }
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
})();
