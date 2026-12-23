// Everything you see in the game is drawn here with canvas shapes. No pictures.
// The light always comes from the upper right.

import { random } from './plan.js';

export const INK = '#2A1030';

export const LOOK = {
  sunset: {
    sky: ['#EE5638', '#FF8055', '#FFB46C', '#FFE2AC'],
    sun: '#FFF4D2', far: ['#F7A878', '#EE8A66'], mid: ['#D9686F', '#B94468'],
    near: ['#8E3260', '#5E1F4B'], bush: ['#7A2A57', '#B4506F'], tree: '#5A1C47',
    turf: '#79B257', turfLight: '#BADF78', pit: '#FFAE68', label: '#CDB1D6',
  },
  snow: {
    sky: ['#78B4E4', '#A4CFEF', '#D3E8F6', '#FFF3E4'],
    sun: '#FFFEF6', far: ['#D5E5F2', '#B7D0E6'], mid: ['#AFCAE4', '#86ABD1'],
    near: ['#E8F1F9', '#A9C5E0'], bush: ['#8DB0D4', '#FFFFFF'], tree: '#35588C',
    turf: '#F4FAFF', turfLight: '#FFFFFF', pit: '#CFE5F5', label: '#CDB1D6',
  },
  space: {
    sky: ['#150A30', '#2A1455', '#56287D', '#B04E7E'],
    sun: '#FFB765', far: ['#5E3490', '#44256F'], mid: ['#7A4AA6', '#54307E'],
    near: ['#4A2A78', '#2F1853'], bush: ['#3A1F62', '#8F62BC'], tree: '#241145',
    turf: '#C6B4E6', turfLight: '#F1E8FF', pit: '#7D3C82', label: '#CDB1D6',
  },
};

const TAU = Math.PI * 2;

function box(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function blob(g, x, y, rx, ry, color) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
  g.fill();
}

// ---------- hills that repeat, painted once and then only moved ----------

function ridge(width, seed, waves) {
  const r = random(seed);
  const list = waves.map(([n, a]) => [n, a, r() * TAU]);
  return (x) => list.reduce((sum, [n, a, p]) => sum + a * Math.sin((TAU * n * x) / width + p), 0);
}

function strip(width, height, scale, paint) {
  const c = document.createElement('canvas');
  c.width = Math.round(width * scale);
  c.height = Math.round(height * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  paint(g, width, height);
  return { c, width, height };
}

function hill(g, w, h, base, top, colors) {
  const fade = g.createLinearGradient(0, h - base - 50, 0, h);
  fade.addColorStop(0, colors[0]);
  fade.addColorStop(1, colors[1]);
  g.fillStyle = fade;
  g.beginPath();
  g.moveTo(-4, h);
  for (let x = -4; x <= w + 4; x += 5) g.lineTo(x, h - base - top(x));
  g.lineTo(w + 4, h);
  g.fill();
}

const wrapped = (w, x, paint) => [x - w, x, x + w].forEach(paint);

function palm(g, x, y, h, color) {
  const lean = h * 0.07;
  const topX = x + lean;
  const topY = y - h;
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.lineWidth = Math.max(2, h * 0.03);
  g.beginPath();
  g.moveTo(x, y + 6);
  g.quadraticCurveTo(x + lean * 0.1, y - h * 0.6, topX, topY);
  g.stroke();
  const size = h * 0.36;
  for (const a of [-3.0, -2.6, -2.22, -1.82, -1.36, -0.94, -0.54, -0.14]) {
    const droop = size * 0.42 * Math.abs(Math.cos(a));
    const endX = topX + Math.cos(a) * size;
    const endY = topY + Math.sin(a) * size * 0.8 + droop;
    const midX = topX + Math.cos(a) * size * 0.55;
    const midY = topY + Math.sin(a) * size * 0.8 - size * 0.12;
    g.lineWidth = Math.max(1.4, h * 0.016);
    g.beginPath();
    g.moveTo(topX, topY);
    g.quadraticCurveTo(midX, midY, endX, endY);
    g.stroke();
    g.lineWidth = Math.max(1, h * 0.011);
    for (let t = 0.25; t <= 1; t += 0.125) {
      const u = 1 - t;
      const px = u * u * topX + 2 * u * t * midX + t * t * endX;
      const py = u * u * topY + 2 * u * t * midY + t * t * endY;
      const long = size * 0.2 * (1.15 - t * 0.6);
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + Math.cos(a) * long * 0.45, py + long);
      g.stroke();
    }
  }
}

function pine(g, x, y, h, color, snow) {
  for (let i = 0; i < 3; i++) {
    const w = h * (0.44 - i * 0.1);
    const by = y - h * (0.1 + i * 0.27);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x - w / 2, by);
    g.quadraticCurveTo(x, by + h * 0.05, x + w / 2, by);
    g.lineTo(x, by - h * 0.42);
    g.fill();
    g.fillStyle = snow;
    g.beginPath();
    g.moveTo(x + w * 0.12, by - h * 0.3);
    g.lineTo(x, by - h * 0.42);
    g.lineTo(x + w * 0.4, by - h * 0.07);
    g.quadraticCurveTo(x + w * 0.2, by - h * 0.1, x + w * 0.12, by - h * 0.3);
    g.fill();
  }
}

// A tea garden: long hedges that follow the hill, with dark paths between them.
function teaRows(g, w, h, base, top, look) {
  const rows = 6;
  const line = (row) => (x) => h - base - top(x) * (1 - row * 0.09) + 7 + row * 9 + row * row * 2.2;
  for (let row = 0; row < rows; row++) {
    const y = line(row);
    const size = 8 + row * 2.6;
    const n = Math.round(w / (size * 1.9));
    const step = w / n;
    if (row === 2 || row === 4) {
      for (const at of row === 2 ? [0.2, 0.63] : [0.42, 0.9]) picker(g, at * w, y(at * w) + size * 0.1, 24 + row * 3);
    }
    const edge = (down, bump) => {
      g.beginPath();
      g.moveTo(0, h + 2);
      g.lineTo(0, y(0) + down);
      for (let i = 0; i < n; i++) {
        const x = i * step;
        g.quadraticCurveTo(x + step / 2, y(x + step / 2) + down - size * bump, x + step, y(x + step) + down);
      }
      g.lineTo(w, h + 2);
      g.fill();
    };
    g.fillStyle = look.bush[1];
    edge(0, 0.75);
    g.fillStyle = look.bush[0];
    edge(size * 0.42, 0.55);
    g.fillStyle = look.tree;
    edge(size * 1.02, 0);
  }
}

// A tea picker with a japi, the wide round hat of Assam. The hedge hides the legs.
function picker(g, x, y, s) {
  g.fillStyle = '#C9773B';
  box(g, x - s * 0.36, y - s * 0.66, s * 0.26, s * 0.42, s * 0.07);
  g.fill();
  g.fillStyle = '#FFD84A';
  g.beginPath();
  g.moveTo(x - s * 0.12, y - s * 0.62);
  g.quadraticCurveTo(x + s * 0.02, y - s * 0.72, x + s * 0.15, y - s * 0.6);
  g.lineTo(x + s * 0.22, y + s * 0.1);
  g.lineTo(x - s * 0.22, y + s * 0.1);
  g.fill();
  g.strokeStyle = '#7A3E2B';
  g.lineWidth = s * 0.09;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + s * 0.08, y - s * 0.48);
  g.quadraticCurveTo(x + s * 0.3, y - s * 0.36, x + s * 0.4, y - s * 0.16);
  g.stroke();
  blob(g, x + s * 0.04, y - s * 0.76, s * 0.12, s * 0.13, '#7A3E2B');
  g.fillStyle = '#FFE9BF';
  g.beginPath();
  g.moveTo(x - s * 0.36, y - s * 0.78);
  g.quadraticCurveTo(x - s * 0.04, y - s * 0.96, x + s * 0.03, y - s * 1.1);
  g.quadraticCurveTo(x + s * 0.12, y - s * 0.96, x + s * 0.44, y - s * 0.78);
  g.quadraticCurveTo(x + s * 0.04, y - s * 0.7, x - s * 0.36, y - s * 0.78);
  g.fill();
}

// room is the free height above the ground, so the trees never touch the words.
export function makeLayers(name, room, wide) {
  const look = LOOK[name];
  const w = wide ? 2000 : 1100;
  const k = Math.max(0.45, Math.min(1, room / 345));
  const scale = Math.min(1.5, window.devicePixelRatio || 1);
  const r = random(name.length * 97);
  const far = strip(w, 330 * k, scale, (g, W, H) => {
    const back = ridge(W, 11, [[2, 26 * k], [5, 13 * k], [9, 5 * k]]);
    const front = ridge(W, 23, [[3, 20 * k], [7, 9 * k]]);
    g.globalAlpha = 0.65;
    hill(g, W, H, 215 * k, back, look.far);
    g.globalAlpha = 1;
    hill(g, W, H, 160 * k, front, look.far);
  });
  const mid = strip(w, 340 * k, scale, (g, W, H) => {
    const top = ridge(W, 41, [[2, 20 * k], [3, 11 * k], [7, 5 * k]]);
    const base = 98 * k;
    const count = wide ? 17 : 10;
    for (let i = 0; i < count; i++) {
      const x0 = ((i + r() * 0.7) / count) * W;
      const size = (92 + r() * 92) * k;
      wrapped(W, x0, (x) => {
        const y = H - base - top(x0) + 6;
        if (name === 'sunset') palm(g, x, y, size, look.tree);
        if (name === 'snow') pine(g, x, y + 8, size * 0.95, look.tree, '#E9F3FC');
        if (name === 'space') {
          blob(g, x, y + 14 * k, size * 0.5, size * 0.42, look.mid[0]);
          blob(g, x + size * 0.16, y - size * 0.02, size * 0.2, size * 0.1, look.far[0]);
        }
      });
    }
    hill(g, W, H, base, top, look.mid);
  });
  const near = strip(w, 170 * k, scale, (g, W, H) => {
    const top = ridge(W, 67, [[2, 15 * k], [5, 7 * k]]);
    const base = 78 * k;
    hill(g, W, H, base, top, look.near);
    if (name === 'sunset') teaRows(g, W, H, base, top, look);
    else {
      for (let i = 0; i < 26; i++) {
        const x0 = ((i + r()) / 26) * W;
        const down = 14 + r() * 60 * k;
        const size = 12 + r() * 24;
        wrapped(W, x0, (x) => {
          const y = H - base - top(x0) + down;
          if (name === 'space') {
            blob(g, x, y, size, size * 0.34, look.bush[1]);
            blob(g, x + 1, y + 2, size * 0.86, size * 0.25, look.bush[0]);
          } else if (i % 3 === 0) pine(g, x, y, size * 2.6, look.tree, '#E9F3FC');
          else blob(g, x, y, size * 1.5, size * 0.3, 'rgba(255,255,255,.7)');
        });
      }
    }
  });
  return { far, mid, near };
}

function slide(g, layer, offset, W, bottom) {
  const w = layer.width;
  let x = -(((offset % w) + w) % w);
  for (; x < W; x += w) g.drawImage(layer.c, x, bottom - layer.height, w + 0.5, layer.height);
}

// ---------- sky ----------

const dots = (() => {
  const r = random(5);
  return Array.from({ length: 110 }, () => [r(), r(), r(), r()]);
})();

export function drawSky(g, name, W, G, camera, time, layers) {
  const look = LOOK[name];
  const sky = g.createLinearGradient(0, 0, 0, G);
  look.sky.forEach((c, i) => sky.addColorStop([0, 0.42, 0.78, 1][i], c));
  g.fillStyle = sky;
  g.fillRect(0, 0, W, G + 2);

  const R = Math.max(54, Math.min(W * 0.12, G * 0.19, 128));
  const sx = W * (W < 700 ? 0.76 : 0.75);
  const sy = G - Math.min(G * 0.37, 330);

  if (name === 'space') {
    for (const [a, b, c, d] of dots) {
      g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(time * (0.4 + c) + d * 6));
      blob(g, a * W, b * G * 0.72, 0.8 + c * 1.3, 0.8 + c * 1.3, '#FFF3E4');
    }
    g.globalAlpha = 1;
    planet(g, sx, sy - R * 0.5, R * 0.86);
  } else {
    g.globalAlpha = 0.16;
    blob(g, sx, sy, R * 2.5, R * 2.5, look.sun);
    g.globalAlpha = 0.24;
    blob(g, sx, sy, R * 1.62, R * 1.62, look.sun);
    g.globalAlpha = 1;
    blob(g, sx, sy, R, R, look.sun);
    clouds(g, name, W, G, camera, time);
    if (name === 'sunset' && W >= 700) birds(g, W, G, time);
  }
  slide(g, layers.far, camera * 7, W, G + 1);
  slide(g, layers.mid, camera * 17, W, G + 1);
  slide(g, layers.near, camera * 33, W, G + 1);
  if (name === 'snow') {
    g.fillStyle = '#FFFFFF';
    for (const [a, b, c, d] of dots) {
      const y = ((b + time * (0.045 + c * 0.05)) % 1) * G;
      const x = (((a + Math.sin(time * 0.5 + d * 6) * 0.012 - camera * 0.004 * (1 + c)) % 1) + 1) % 1;
      blob(g, x * W, y, 1.4 + c * 2.4, 1.4 + c * 2.4, 'rgba(255,255,255,.92)');
    }
  }
}

function planet(g, x, y, r) {
  const ring = (from, to) => {
    g.save();
    g.translate(x, y);
    g.rotate(-0.34);
    g.strokeStyle = '#F3D7FF';
    g.lineWidth = r * 0.13;
    g.beginPath();
    g.ellipse(0, 0, r * 1.75, r * 0.42, 0, from, to);
    g.stroke();
    g.strokeStyle = '#C58BE0';
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.ellipse(0, 0, r * 1.52, r * 0.35, 0, from, to);
    g.stroke();
    g.restore();
  };
  ring(Math.PI, TAU);
  g.save();
  blob(g, x, y, r, r, '#FFB765');
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.clip();
  blob(g, x, y - r * 0.32, r * 1.2, r * 0.13, '#FFD08C');
  blob(g, x, y + r * 0.16, r * 1.2, r * 0.17, '#F79752');
  blob(g, x, y + r * 0.62, r * 1.2, r * 0.12, '#E97F4C');
  g.fillStyle = 'rgba(64,20,84,.38)';
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.arc(x + r * 0.42, y - r * 0.34, r * 1.04, 0, TAU, true);
  g.fill('evenodd');
  g.restore();
  ring(0, Math.PI);
}

function clouds(g, name, W, G, camera, time) {
  const color = name === 'snow' ? 'rgba(255,255,255,.75)' : 'rgba(255,238,206,.42)';
  const wide = W + 420;
  // On a phone the words fill the upper sky, so clouds stay near the sun.
  const rows = W < 700
    ? [[0.2, 0.67, 130], [0.75, 0.61, 170]]
    : [[0.1, 0.36, 210], [0.45, 0.2, 260], [0.72, 0.44, 170], [0.93, 0.12, 230]];
  g.fillStyle = color;
  rows.forEach(([a, b, size], i) => {
    g.save();
    const x = ((((a * wide - time * (5 + i * 2) - camera * 3) % wide) + wide) % wide) - 210;
    const y = G * b;
    if (W >= 700) g.globalAlpha = fade((x + size / 2) / W);
    box(g, x, y, size, 16, 8);
    g.fill();
    box(g, x + size * 0.22, y - 13, size * 0.5, 16, 8);
    g.fill();
    box(g, x + size * 0.42, y + 13, size * 0.4, 11, 6);
    g.fill();
    g.restore();
  });
}

// Clouds and birds melt away before they reach the words on the left.
const fade = (part) => Math.max(0, Math.min(1, (part - 0.6) / 0.14));

function birds(g, W, G, time) {
  g.strokeStyle = 'rgba(90,28,71,.7)';
  g.lineWidth = 2;
  g.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const x = W * 1.1 - ((time * 26 + i * 34 + (i % 2) * 14) % (W * 1.3));
    const y = G * 0.3 + i * 11 + Math.sin(time + i) * 5;
    const flap = 4 + Math.sin(time * 6 + i * 1.7) * 4;
    g.globalAlpha = fade(x / W);
    g.beginPath();
    g.moveTo(x - 9, y - flap);
    g.quadraticCurveTo(x - 3, y - 2, x, y);
    g.quadraticCurveTo(x + 3, y - 2, x + 9, y - flap);
    g.stroke();
  }
  g.globalAlpha = 1;
}

// ---------- things in the level ----------

export function drawGround(g, name, W, G, H, toX, gaps) {
  const look = LOOK[name];
  g.fillStyle = INK;
  g.fillRect(0, G, W, H - G + 1);
  const holes = gaps.map((p) => [toX(p.from), toX(p.to)]).filter(([a, b]) => b > -20 && a < W + 20);
  for (const [a, b] of holes) {
    const deep = g.createLinearGradient(0, G, 0, G + 96);
    deep.addColorStop(0, look.pit);
    deep.addColorStop(1, INK);
    g.fillStyle = deep;
    g.fillRect(a, G - 1, b - a, 98);
    g.fillStyle = 'rgba(42,16,48,.35)';
    g.fillRect(b - 9, G, 9, 96);
  }
  let from = -20;
  const lands = [];
  for (const [a, b] of [...holes].sort((p, q) => p[0] - q[0])) {
    lands.push([from, a]);
    from = b;
  }
  lands.push([from, W + 20]);
  const shift = ((toX(0) % 30) + 30) % 30;
  for (const [a, b] of lands) {
    if (b - a < 4) continue;
    g.save();
    box(g, a, G - 3, b - a, 24, 7);
    g.clip();
    g.fillStyle = look.turf;
    g.fillRect(a, G - 3, b - a, 11);
    g.beginPath();
    for (let x = a - 30 + ((shift - a) % 30); x < b + 30; x += 30) {
      g.moveTo(x, G + 7);
      g.quadraticCurveTo(x + 8, G + 21, x + 15, G + 7);
      g.moveTo(x + 15, G + 7);
      g.quadraticCurveTo(x + 22, G + 15, x + 30, G + 7);
    }
    g.fill();
    g.fillStyle = look.turfLight;
    g.fillRect(a, G - 3, b - a, 4);
    g.restore();
  }
}

export function drawCrate(g, x, G, s, h) {
  blob(g, x + s * 0.34, G + 1, s * 0.62, 5, 'rgba(42,16,48,.28)');
  for (let i = 0; i < h; i++) {
    const y = G - (i + 1) * s;
    g.save();
    box(g, x + 1, y + 1, s - 2, s - 1, s * 0.12);
    g.fillStyle = '#17848E';
    g.fill();
    g.clip();
    g.fillStyle = '#0E5B66';
    g.fillRect(x, y, s * 0.17, s);
    g.fillRect(x, y + s * 0.86, s, s * 0.2);
    g.fillStyle = '#7BDCD5';
    g.fillRect(x, y, s, s * 0.1);
    g.fillStyle = '#36AAB0';
    g.fillRect(x + s * 0.88, y, s * 0.14, s);
    g.strokeStyle = '#0E5B66';
    g.lineWidth = s * 0.085;
    g.beginPath();
    g.moveTo(x + s * 0.2, y + s * 0.82);
    g.lineTo(x + s * 0.86, y + s * 0.16);
    g.stroke();
    g.restore();
  }
}

export function drawStar(g, x, y, r, turn = 0) {
  const shape = (k) => {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? r * 0.52 * k : r * k;
      g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    g.closePath();
  };
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.lineJoin = 'round';
  shape(1);
  g.fillStyle = '#F29A2E';
  g.strokeStyle = '#F29A2E';
  g.lineWidth = r * 0.34;
  g.stroke();
  g.fill();
  g.translate(r * 0.07, -r * 0.08);
  shape(0.86);
  g.fillStyle = '#FFD84A';
  g.strokeStyle = '#FFD84A';
  g.lineWidth = r * 0.22;
  g.stroke();
  g.fill();
  blob(g, r * 0.2, -r * 0.24, r * 0.17, r * 0.11, '#FFF6C8');
  g.restore();
}

export function drawFlag(g, x, G, s, time) {
  const top = G - s * 3.1;
  blob(g, x - 4, G + 1, s * 0.4, 5, 'rgba(42,16,48,.28)');
  g.fillStyle = '#FFF6EA';
  box(g, x - 3, top, 7, s * 3.1, 3);
  g.fill();
  blob(g, x + 0.5, top - 3, 7, 7, '#FFD84A');
  g.fillStyle = '#E8385A';
  g.beginPath();
  g.moveTo(x + 4, top + 6);
  const w = s * 1.35;
  for (let i = 0; i <= 10; i++) g.lineTo(x + 4 + (w * i) / 10, top + 6 + Math.sin(time * 5 - i * 0.7) * i * 0.6);
  for (let i = 10; i >= 0; i--) g.lineTo(x + 4 + (w * i) / 10, top + s * 0.92 + Math.sin(time * 5 - i * 0.7) * i * 0.6);
  g.fill();
}

// ---------- the three heroes. Each stands on (0, 0) and is about one tile big ----------

const PIPS = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

function dice(g, s, pose) {
  const a = s * 0.8;
  const turn = pose.turn;
  const corner = Math.abs(((turn % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2));
  const middle = (a / 2) * (Math.cos(corner) + Math.sin(corner)) * 0.98;
  g.save();
  g.translate(0, -middle);
  g.rotate(turn);
  box(g, -a / 2, -a / 2, a, a, a * 0.2);
  g.fillStyle = '#FFFFFF';
  g.fill();
  g.save();
  g.clip();
  g.rotate(-turn);
  g.fillStyle = '#E3CFE0';
  g.beginPath();
  g.moveTo(-a, -a * 0.45);
  g.lineTo(a * 0.45, a);
  g.lineTo(-a, a);
  g.fill();
  g.fillStyle = 'rgba(190,150,196,.55)';
  g.beginPath();
  g.moveTo(-a, a * 0.05);
  g.lineTo(0, a);
  g.lineTo(-a, a);
  g.fill();
  g.restore();
  for (const [px, py] of PIPS[pose.face || 5]) blob(g, px * a * 0.26, py * a * 0.26, a * 0.1, a * 0.1, '#E8385A');
  g.restore();
}

function legs(g, s, pose, color) {
  g.strokeStyle = color;
  g.lineWidth = s * 0.1;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  [0, Math.PI].forEach((p, i) => {
    const hip = (i ? 0.16 : -0.14) * s;
    const swing = pose.air ? (i ? 0.5 : -0.3) : Math.sin(pose.run + p);
    const lift = pose.air ? 0.1 : Math.max(0, Math.cos(pose.run + p)) * 0.12;
    const fx = hip + swing * s * 0.2;
    const fy = -lift * s - s * 0.03;
    g.beginPath();
    g.moveTo(hip, -s * 0.24);
    g.lineTo(fx, fy);
    g.lineTo(fx + s * 0.1, fy);
    g.stroke();
  });
}

function eyes(g, s, x, y, size, pose) {
  const shut = pose.blink ? 0.12 : 1;
  for (const d of [0, size * 2.5]) {
    blob(g, x + d, y, size, size * 1.18 * shut, '#FFFFFF');
    if (shut === 1) blob(g, x + d + size * 0.28, y + size * 0.1, size * 0.5, size * 0.6, INK);
  }
}

function lunchbox(g, s, pose) {
  const w = s * 0.98;
  const h = s * 0.5;
  const y = -s * 0.72;
  legs(g, s, pose, INK);
  const open = pose.air ? -0.42 : -0.03 * Math.abs(Math.sin(pose.run));
  if (pose.air) {
    blob(g, -s * 0.2, y + 2, s * 0.13, s * 0.13, '#8BC34A');
    blob(g, s * 0.03, y - s * 0.02, s * 0.15, s * 0.14, '#FF8A4C');
    blob(g, s * 0.25, y + 2, s * 0.12, s * 0.12, '#E8385A');
  }
  g.save();
  box(g, -w / 2, y, w, h, [s * 0.05, s * 0.05, s * 0.18, s * 0.18]);
  g.fillStyle = '#3F78F0';
  g.fill();
  g.clip();
  g.fillStyle = '#2A55BE';
  g.fillRect(-w / 2, y, w * 0.15, h);
  g.fillRect(-w / 2, y + h * 0.8, w, h * 0.3);
  g.restore();
  eyes(g, s, s * 0.06, y + h * 0.42, s * 0.085, pose);
  g.strokeStyle = INK;
  g.lineWidth = s * 0.035;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(s * 0.18, y + h * 0.6, s * 0.07, 0.3, Math.PI - 0.3);
  g.stroke();
  g.save();
  g.translate(-w / 2, y);
  g.rotate(open);
  g.strokeStyle = '#FFE9C9';
  g.lineWidth = s * 0.06;
  g.beginPath();
  g.arc(w * 0.5, -s * 0.15, s * 0.15, Math.PI, 0);
  g.stroke();
  box(g, -s * 0.03, -s * 0.17, w + s * 0.06, s * 0.19, [s * 0.13, s * 0.13, s * 0.03, s * 0.03]);
  g.fillStyle = '#6FA0FF';
  g.fill();
  g.fillStyle = '#A9C8FF';
  box(g, w * 0.2, -s * 0.15, w * 0.72, s * 0.045, s * 0.02);
  g.fill();
  g.fillStyle = '#FFE9C9';
  box(g, w * 0.72, -s * 0.05, s * 0.13, s * 0.12, s * 0.03);
  g.fill();
  g.restore();
}

function robot(g, s, pose) {
  const w = s * 0.72;
  const y = -s * 0.92;
  blob(g, 0, -s * 0.13, s * 0.15, s * 0.15, INK);
  g.save();
  g.translate(0, -s * 0.13);
  g.rotate(pose.run);
  g.strokeStyle = '#CDB1D6';
  g.lineWidth = s * 0.045;
  for (let i = 0; i < 3; i++) {
    g.rotate(TAU / 6);
    g.beginPath();
    g.moveTo(-s * 0.09, 0);
    g.lineTo(s * 0.09, 0);
    g.stroke();
  }
  g.restore();
  if (pose.air) {
    g.fillStyle = '#FFD84A';
    g.beginPath();
    g.moveTo(-s * 0.12, -s * 0.06);
    g.quadraticCurveTo(-s * 0.04, s * (0.26 + 0.08 * Math.sin(pose.run * 9)), s * 0.12, -s * 0.06);
    g.fill();
  }
  g.strokeStyle = INK;
  g.lineWidth = s * 0.05;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, y);
  g.quadraticCurveTo(-s * 0.02, y - s * 0.12, -s * 0.08, y - s * 0.2);
  g.stroke();
  blob(g, -s * 0.08, y - s * 0.22, s * 0.07, s * 0.07, '#FF6B4A');
  g.save();
  box(g, -w / 2, y, w, s * 0.7, s * 0.2);
  g.fillStyle = '#F7EDFF';
  g.fill();
  g.clip();
  g.fillStyle = '#CDB1E0';
  g.fillRect(-w / 2, y, w * 0.2, s);
  g.fillRect(-w / 2, y + s * 0.58, w, s * 0.2);
  g.restore();
  box(g, -w * 0.3, y + s * 0.13, w * 0.76, s * 0.27, s * 0.12);
  g.fillStyle = INK;
  g.fill();
  const shut = pose.blink ? 0.15 : 1;
  blob(g, -s * 0.03, y + s * 0.265, s * 0.05, s * 0.07 * shut, '#7BF0DC');
  blob(g, s * 0.17, y + s * 0.265, s * 0.05, s * 0.07 * shut, '#7BF0DC');
  blob(g, s * 0.08, y + s * 0.52, s * 0.055, s * 0.055, '#FF6B4A');
}

const DRAW = { dice, lunchbox, robot };

export function drawHero(g, hero, s, pose) {
  g.save();
  g.scale(pose.wide || 1, pose.tall || 1);
  DRAW[hero](g, s, pose);
  g.restore();
}
