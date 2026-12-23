// Runs the game on the first screen and the word picker under it.

import { HEROES, WORLDS, GOALS, STEP, write, check, build, start, tick } from './plan.js';
import { LOOK, INK, makeLayers, drawSky, drawGround, drawCrate, drawStar, drawFlag, drawHero } from './art.js';

const $ = (id) => document.getElementById(id);
const hero = $('top');
const canvas = $('scene');
const g = canvas.getContext('2d');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const GROUND = 104;

let W = 0;
let H = 0;
let G = 0;
let tile = 60;
let room = 345;
let dpr = 1;
let layers = {};
let seed = 3;
let plan;
let world;
let route = [];
let next = 0;
let run;
let mode = 'bot'; // bot, you, over, won
let wait = 0;
let shown = 'sunset';
let before = null;
let blend = 1;
let bits = [];
let clock = 0;
let pressed = false;
const pose = { turn: 0, run: 0, wide: 1, tall: 1, face: 5, air: false, blink: false, squash: 0 };

const choice = () => ({ hero: $('who').value, world: $('where').value, goal: $('goal').value });

// ---------- make a new game from the words ----------

function make() {
  const result = check(write(choice(), seed));
  plan = result.plan;
  world = build(plan);
  route = result.run.jumps || [];
  report(result);
  if (plan.world !== shown) {
    before = shown;
    shown = plan.world;
    blend = calm.matches ? 1 : 0;
    layers[shown] ||= makeLayers(shown, room, W > 900);
  }
  hero.dataset.world = shown;
  restart('bot');
}

function restart(who) {
  run = start();
  next = 0;
  mode = who;
  wait = 0;
  bits = [];
  if (who === 'you') {
    run.y = 2.6;
    run.ground = false;
  }
  status();
  if (calm.matches) draw();
}

function report({ plan, fixes, run, facts }) {
  const who = HEROES[plan.hero].name;
  const lines = [];
  if (facts.crate) lines.push(`The highest crate is ${facts.crate}. ${who} can jump ${facts.canJump}.`);
  if (facts.gap) lines.push(`The widest gap is ${facts.gap}. ${who} can cross ${facts.canCross}${plan.goal.speedUp ? ' there' : ''}.`);
  lines.push(
    plan.goal.count
      ? `A bot played it first and got ${run.got} of ${run.total} stars. You need ${plan.goal.count}.`
      : 'A bot played it first and reached the end.',
  );
  $('checks').replaceChildren(...lines.map((text) => Object.assign(document.createElement('li'), { textContent: text })));
  const first = fixes[0];
  const more = fixes.length - 1;
  $('fixes').textContent = first
    ? `The first draft had ${fixes.length === 1 ? 'a mistake' : fixes.length + ' mistakes'}: ${first}${more ? `, and ${more} more. All fixed.` : '. Fixed.'}`
    : 'The first draft had no mistakes.';
  const { level, ...top } = plan;
  const head = JSON.stringify(top, null, 2).replace(/\n}$/, ',\n  "level": [\n');
  $('json').textContent = head + level.map((i) => '    ' + JSON.stringify(i)).join(',\n') + '\n  ]\n}';
}

function status(text) {
  const words = {
    bot: 'A bot is playing. Tap here to take over.',
    you: 'Tap or press space to jump.',
    over: 'No hearts left. Tap to try again.',
    won: 'You did it. Tap to play again.',
  };
  if (calm.matches && mode === 'bot') words.bot = 'Tap here to play.';
  const say = text || words[mode];
  if ($('say').textContent !== say) $('say').textContent = say;
  const need = plan.goal.count;
  $('hearts').textContent = '♥'.repeat(Math.max(0, run.hearts)) + '♡'.repeat(3 - Math.max(0, run.hearts));
  $('stars').textContent = need ? `${Math.min(need, run.got.size)} of ${need} stars` : '';
  $('stars').hidden = !need;
}

// ---------- size ----------

function resize() {
  const r = hero.getBoundingClientRect();
  W = Math.round(r.width);
  H = Math.round(r.height);
  G = H - GROUND;
  room = G - (hero.querySelector('.words p').getBoundingClientRect().bottom - r.top);
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  tile = W < 700 ? 40 : Math.max(50, Math.min(66, W / 21));
  layers = {};
  layers[shown] = makeLayers(shown, room, W > 900);
  before = null;
  blend = 1;
  if (plan) draw();
}

// ---------- one moment of the game ----------

function puff(x, y, n, kind) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 1 + Math.random() * 3;
    bits.push({
      x, y, kind, vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v * (kind === 'dust' ? 0.5 : 1.3),
      life: 1, size: 0.05 + Math.random() * 0.1, hue: Math.floor(Math.random() * 4),
    });
  }
}

function update(dt) {
  clock += dt;
  if (blend < 1) blend = Math.min(1, blend + dt * 1.8);
  pose.blink = clock % 3.4 < 0.12;
  const steps = Math.max(1, Math.round(dt / STEP));
  for (let i = 0; i < steps; i++) {
    let jump = false;
    if (mode === 'bot' && next < route.length && run.x >= route[next] && run.ground) {
      jump = true;
      next++;
    }
    if (mode === 'you' && pressed) {
      jump = true;
      if (run.ground) pressed = false;
    }
    tick(run, plan, world, jump);
  }
  for (const e of run.events) {
    if (e === 'jump') { pose.squash = -1; pose.face = 1 + Math.floor(Math.random() * 6); puff(run.x, run.y + 0.1, 4, 'dust'); }
    if (e === 'land') { pose.squash = 1; puff(run.x, run.y + 0.1, 6, 'dust'); }
    if (e === 'star') puff(run.x + 0.2, run.y + 0.6, 7, 'spark');
    if (e === 'hit') puff(run.x, run.y + 0.5, 10, 'hurt');
    if (e === 'win') puff(run.x, run.y + 1.5, 46, 'party');
  }
  if (run.events.length) {
    run.events.length = 0;
    status();
  }
  if (run.done) {
    if (!wait && mode === 'you') {
      const won = run.won;
      mode = won ? 'won' : 'over';
      status(won || run.hearts <= 0 ? '' : `Only ${run.got.size} stars. Tap to try again.`);
    }
    wait += dt;
    if (wait > (mode === 'bot' ? 1.8 : 9)) restart('bot');
  }
  pose.air = !run.ground;
  pose.squash *= Math.exp(-dt * 11);
  pose.wide = 1 + pose.squash * 0.17;
  pose.tall = 1 - pose.squash * 0.17;
  if (!run.done) {
    pose.run += dt * plan.speed * 2.7;
    pose.turn += dt * (pose.air ? 7.5 : 4.6);
  } else if (run.won) {
    const flat = Math.round(pose.turn / (Math.PI / 2)) * (Math.PI / 2);
    pose.turn += (flat - pose.turn) * Math.min(1, dt * 10);
  }
  for (const b of bits) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy -= 7 * dt;
    b.life -= dt * (b.kind === 'party' ? 0.6 : 1.7);
  }
  bits = bits.filter((b) => b.life > 0);
}

// ---------- draw ----------

function labels(camera, toX) {
  const small = W < 700;
  g.font = `500 ${small ? 11.5 : 12.5}px ui-monospace, "Cascadia Code", Menlo, Consolas, monospace`;
  g.textBaseline = 'alphabetic';
  for (const item of plan.level) {
    const size = item.gap || item.stars || 1;
    const x = toX(item.x);
    if (x > W + 40 || x < -260) continue;
    const near = run.x > item.x - 1.2 && run.x < item.x + size + 0.5;
    const what = item.crate ? 'crate' : item.gap ? 'gap' : 'stars';
    const text = small ? `${what} ${item[what]}` : `{ "x": ${item.x}, "${what}": ${item[what]} }`;
    const y = G + (what === 'stars' ? 82 : 52);
    g.fillStyle = near ? '#FFD84A' : LOOK[shown].label;
    g.globalAlpha = near ? 1 : 0.78;
    g.fillRect(x + 1, G + 26, 1.5, y - G - 38);
    g.fillText(text, x, y);
    g.globalAlpha = 1;
  }
}

function draw() {
  const left = W < 700 ? 1.7 : Math.min(5, (W * 0.24) / tile);
  const camera = run.x - left;
  const toX = (x) => (x - camera) * tile;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (before && blend < 1) {
    layers[before] ||= makeLayers(before, room, W > 900);
    drawSky(g, before, W, G, camera, clock, layers[before]);
    g.globalAlpha = 1;
    g.save();
    g.beginPath();
    g.arc(W * 0.24, G, blend * blend * Math.hypot(W, G) * 1.05, 0, Math.PI * 2);
    g.clip();
    drawSky(g, shown, W, G, camera, clock, layers[shown]);
    g.restore();
  } else drawSky(g, shown, W, G, camera, clock, layers[shown]);

  drawGround(g, shown, W, G, H, toX, world.gaps);
  labels(camera, toX);
  for (const c of world.crates) {
    const x = toX(c.from);
    if (x > -tile && x < W + tile) drawCrate(g, x, G, tile, c.h);
  }
  const flag = toX(plan.length);
  if (flag < W + tile) drawFlag(g, flag, G, tile, clock);
  world.stars.forEach((s, i) => {
    const x = toX(s.x);
    if (run.got.has(i) || x < -40 || x > W + 40) return;
    drawStar(g, x, G - s.y * tile + Math.sin(clock * 3 + i) * 3, tile * 0.23, Math.sin(clock * 2 + i) * 0.16);
  });

  const x = toX(run.x);
  const y = G - run.y * tile;
  if (run.y > -0.4 && !world.gaps.some((p) => run.x > p.from && run.x < p.to)) {
    const k = 1 / (1 + Math.max(0, run.y) * 0.7);
    g.fillStyle = `rgba(42,16,48,${0.34 * k})`;
    g.beginPath();
    g.ellipse(x - tile * 0.1, G + 1, tile * 0.46 * k, 5 * k, 0, 0, Math.PI * 2);
    g.fill();
  }
  if (!(run.safe > 0 && Math.floor(clock * 14) % 2)) {
    g.save();
    g.beginPath();
    g.rect(0, 0, W, run.y < -0.05 ? G + 90 : H);
    g.clip();
    g.translate(x, y);
    drawHero(g, plan.hero, tile, pose);
    g.restore();
  }
  for (const b of bits) {
    const colors = {
      dust: [LOOK[shown].turfLight], spark: ['#FFD84A', '#FFF6C8'], hurt: ['#E8385A', '#FFFFFF'],
      party: ['#FFD84A', '#E8385A', '#7BDCD5', '#FFFFFF'],
    }[b.kind];
    g.globalAlpha = Math.min(1, b.life * 1.6);
    g.fillStyle = colors[b.hue % colors.length];
    const s = b.size * tile;
    g.fillRect(toX(b.x) - s / 2, G - b.y * tile - s / 2, s, s);
  }
  g.globalAlpha = 1;
}

// ---------- keep time, but only while the game is on the screen ----------

let last = 0;
let seen = true;
let ticking = false;

function frame(now) {
  if (!seen || document.hidden) {
    ticking = false;
    return;
  }
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

function wake() {
  if (ticking || !seen || document.hidden) return;
  if (calm.matches && mode === 'bot') return;
  ticking = true;
  last = performance.now();
  requestAnimationFrame(frame);
}

// ---------- hands ----------

function press() {
  if (mode === 'you') pressed = true;
  else restart('you');
  wake();
}

let handled = 0;
const field = $('play');
field.addEventListener('pointerdown', (e) => {
  // On a phone the first touch may be a scroll, so only a full tap takes over.
  if (mode === 'you' || e.pointerType === 'mouse') {
    handled = e.timeStamp;
    press();
  }
});
field.addEventListener('pointerup', () => { pressed = false; });
field.addEventListener('click', (e) => {
  if (handled && e.timeStamp - handled < 1200) {
    handled = 0;
    return;
  }
  press();
});
field.addEventListener('keydown', (e) => {
  if (e.key !== ' ' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
  e.preventDefault();
  if (!e.repeat) press();
});
field.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') e.preventDefault();
  pressed = false;
});

// Build it, and bring the game back into view next to the words.
function remake() {
  make();
  const top = field.getBoundingClientRect().top;
  if (top < -60) window.scrollBy({ top: top - 12, behavior: calm.matches ? 'auto' : 'smooth' });
  wake();
}

for (const [id, list] of [['who', HEROES], ['where', WORLDS], ['goal', GOALS]]) {
  $(id).replaceChildren(...Object.entries(list).map(([value, { label }]) => new Option(label, value)));
  $(id).addEventListener('change', remake);
}
$('again').addEventListener('click', () => {
  seed += 1;
  remake();
});

new ResizeObserver(resize).observe(hero);
document.fonts?.ready.then(resize);
new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(canvas);
document.addEventListener('visibilitychange', wake);
calm.addEventListener('change', () => { restart('bot'); wake(); });

resize();
make();
hero.classList.add('live');
wake();

// ---------- the quiet picture at the end of the page ----------

function endPicture() {
  const c = $('end-scene');
  const r = c.getBoundingClientRect();
  const w = Math.round(r.width);
  const h = Math.round(r.height);
  if (!w || !h) return;
  const k = Math.min(2, window.devicePixelRatio || 1);
  c.width = w * k;
  c.height = h * k;
  const p = c.getContext('2d');
  p.scale(k, k);
  const ground = h - 46;
  const s = w < 700 ? 46 : 70;
  drawSky(p, 'sunset', w, ground, 21, 16, makeLayers('sunset', 345, w > 900));
  drawGround(p, 'sunset', w, ground, h, (x) => x * s, []);
  const at = w < 700 ? w * 0.36 : w * 0.62;
  ['lunchbox', 'dice', 'robot'].forEach((name, i) => {
    p.save();
    p.fillStyle = 'rgba(42,16,48,.3)';
    p.translate(at + i * s * 1.5, ground);
    p.beginPath();
    p.ellipse(-s * 0.1, 1, s * 0.46, 5, 0, 0, Math.PI * 2);
    p.fill();
    drawHero(p, name, s, { turn: 0, run: 1.2 * i, face: 5, air: false, blink: false });
    p.restore();
  });
  [0, 1, 2].forEach((i) => drawStar(p, at + (i + 0.0) * s * 1.5, ground - s * (i === 1 ? 2.2 : 1.8), s * 0.22, 0.1 * (i - 1)));
}
new ResizeObserver(endPicture).observe($('end-scene'));

// For the share picture and the tests.
window.runner = {
  get state() { return { mode, x: run.x, y: run.y, hearts: run.hearts, got: run.got.size, plan, ink: INK }; },
  jumpTo(x) { while (run.x < x && !run.done) update(STEP); draw(); },
};
