// The small "game maker" behind the first screen.
// 1. write()  makes a rough level plan, mistakes included.
// 2. check()  tests the plan with plain code and repairs it.
// 3. solve()  is the bot. It must win before a visitor sees the game.
// No AI runs here. Flappye does this job with an LLM, a server and Unity.

export const HEROES = {
  dice: { label: 'a rolling dice', name: 'The dice', height: 2.1, seconds: 0.66 },
  lunchbox: { label: 'a lunch box', name: 'The lunch box', height: 1.9, seconds: 0.62 },
  robot: { label: 'a small robot', name: 'The robot', height: 2.8, seconds: 0.8 },
};

export const WORLDS = {
  sunset: { label: 'an Assam sunset', speed: 5.2, lift: 0, float: 1 },
  snow: { label: 'fresh snow', speed: 5.9, lift: 0, float: 1 },
  space: { label: 'outer space', speed: 5, lift: 0.6, float: 1.28 },
};

export const GOALS = {
  stars: { label: 'collect 8 stars', plan: { collect: 'stars', count: 8 } },
  flag: { label: 'reach the flag', plan: { reach: 'flag' } },
  speed: { label: 'survive while it gets faster', plan: { survive: true, speedUp: 1.5 } },
};

export const STEP = 1 / 120;
export const BODY = { half: 0.34, middle: 0.42, reach: 0.64 };
const PAD = 0.1;
const LENGTH = 60;

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round1 = (n) => Math.round(n * 10) / 10;

export function physics(plan) {
  const { height, seconds } = plan.jump;
  return { g: (8 * height) / seconds ** 2, up: (4 * height) / seconds };
}

export function speedAt(plan, x) {
  const extra = (plan.goal.speedUp || 1) - 1;
  return plan.speed * (1 + extra * Math.min(1, Math.max(0, x / plan.length)));
}

// Turns the plan's short lines into solid things with real positions.
export function build(plan) {
  const { g } = physics(plan);
  const crates = [];
  const gaps = [];
  const stars = [];
  plan.level.forEach((item, i) => {
    if (item.crate) crates.push({ from: item.x, to: item.x + 1, h: item.crate, i });
    if (item.gap) gaps.push({ from: item.x, to: item.x + item.gap, i });
    if (item.stars) {
      const mid = item.x + item.stars / 2;
      const v = speedAt(plan, mid);
      for (let k = 0; k < item.stars; k++) {
        const x = item.x + k + 0.5;
        const drop = (g / 2) * ((x - mid) / v) ** 2;
        const y = item.on === 'ground' ? BODY.middle : BODY.middle + plan.jump.height - drop;
        stars.push({ x, y, i });
      }
    }
  });
  return { crates, gaps, stars };
}

export function overGap(world, x, pad = -0.12) {
  return world.gaps.some((p) => x > p.from - pad && x < p.to + pad);
}

export function touches(world, x, y, pad = -0.06) {
  return world.crates.some(
    (c) => x + BODY.half + pad > c.from && x - BODY.half - pad < c.to && y < c.h + Math.max(0, pad),
  );
}

function starsNear(world, x, y, reach, got) {
  world.stars.forEach((s, i) => {
    if (s && Math.abs(s.x - x) < 1 && Math.hypot(s.x - x, s.y - (y + BODY.middle)) < reach) got.add(i);
  });
}

// Only the things a jump from x could meet.
function around(world, x) {
  const near = (c) => c.to > x - 1 && c.from < x + 9;
  return {
    crates: world.crates.filter(near),
    gaps: world.gaps.filter(near),
    stars: world.stars.map((s) => (s.x > x - 1 && s.x < x + 9 ? s : null)),
  };
}

// One jump from x, played out with the same steps as the real game.
function jumpFrom(plan, all, x) {
  const { g, up } = physics(plan);
  const world = around(all, x);
  const got = new Set();
  let y = 0;
  let vy = up;
  for (let n = 0; n < 600; n++) {
    x += speedAt(plan, x) * STEP;
    vy -= g * STEP;
    y += vy * STEP;
    if (touches(world, x, y, PAD)) return null;
    starsNear(world, x, Math.max(0, y), BODY.reach - 0.14, got);
    if (y <= 0 && vy < 0) return overGap(world, x, PAD) ? null : { x, got };
  }
  return null;
}

// The bot. It looks at every place it could jump and keeps the best route.
export function solve(plan) {
  const world = build(plan);
  const d = 0.1;
  const n = Math.ceil(plan.length / d);
  const best = new Array(n + 1).fill(-1e9);
  const jump = new Array(n + 1).fill(null);
  best[n] = 0;
  const cell = (x) => Math.min(n, Math.ceil(x / d - 1e-6));
  const safe = (x) => !overGap(world, x, PAD) && !touches(world, x, 0, PAD);
  const onFoot = (x) => {
    const got = new Set();
    starsNear(world, x, 0, 0.05 + BODY.reach / 4, got);
    return got.size ? 0.3 : 0;
  };
  for (let i = n - 1; i >= 0; i--) {
    const x = i * d;
    if (!safe(x)) continue;
    best[i] = best[i + 1] + onFoot(x);
    const j = jumpFrom(plan, world, x);
    if (j) {
      const score = best[cell(j.x)] + j.got.size - 0.05;
      if (score > best[i] + 1e-9) {
        best[i] = score;
        jump[i] = j;
      }
    }
  }
  if (best[0] < -1e8) {
    // Where does the road end? Follow every safe step forward.
    const seen = new Array(n + 1).fill(false);
    seen[0] = true;
    let far = 0;
    for (let i = 0; i < n; i++) {
      if (!seen[i] || !safe(i * d)) continue;
      far = i;
      seen[i + 1] = true;
      const j = jumpFrom(plan, world, i * d);
      if (j) seen[cell(j.x)] = true;
    }
    return { ok: false, stuck: far * d };
  }
  const jumps = [];
  const got = new Set();
  for (let i = 0; i < n; ) {
    const x = i * d;
    starsNear(world, x, 0, BODY.reach - 0.14, got);
    if (jump[i]) {
      jumps.push(x);
      jump[i].got.forEach((s) => got.add(s));
      i = cell(jump[i].x);
    } else i++;
  }
  return { ok: true, jumps, got: got.size, total: world.stars.length };
}

// A quick writer that does not know what the hero can do. So it makes mistakes.
export function write({ hero, world, goal }, seed) {
  const r = random(seed);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const h = HEROES[hero];
  const w = WORLDS[world];
  const plan = {
    hero,
    world,
    goal: { ...GOALS[goal].plan },
    speed: w.speed,
    jump: { height: round1(h.height + w.lift), seconds: Math.round(h.seconds * w.float * 100) / 100 },
    length: LENGTH,
    level: [],
  };
  let x = 7;
  let last = '';
  while (x < LENGTH - 8) {
    const roll = r();
    if (roll < 0.4 || last === 'stars') {
      plan.level.push({ x, crate: pick([1, 1, 1, 2, 2, 3]) });
      if (r() < 0.6) plan.level.push({ x: x - 1, stars: 3 });
      last = 'crate';
      x += 1;
    } else if (roll < 0.75) {
      const gap = pick([2, 2, 2, 3, 3, 4, 5]);
      plan.level.push({ x, gap });
      if (r() < 0.6) plan.level.push({ x: x + (gap - 3) / 2, stars: 3 });
      last = 'gap';
      x += gap;
    } else {
      plan.level.push({ x, stars: 3, on: 'ground' });
      last = 'stars';
      x += 3;
    }
    x += 3 + Math.floor(r() * 3);
  }
  return plan;
}

// Plain code reads the plan, repairs what cannot work, then lets the bot play.
export function check(draft) {
  const plan = { ...draft, level: draft.level.map((i) => ({ ...i })) };
  const fixes = [];
  const cross = (x) => speedAt(plan, x) * plan.jump.seconds;
  const clears = (h) => {
    const room = plan.jump.height - h - PAD;
    return room > 0 && 2 * Math.sqrt((2 * room) / physics(plan).g) * plan.speed > 1 + 2 * (BODY.half + PAD) + 0.1;
  };
  const maxCrate = clears(3) ? 3 : clears(2) ? 2 : 1;

  for (const item of plan.level) {
    if (item.crate > maxCrate) {
      fixes.push(`a crate at ${item.x} was ${item.crate} high, now ${maxCrate}`);
      item.crate = maxCrate;
    }
    if (item.gap) {
      const max = Math.max(1, Math.floor(cross(item.x) - 0.75));
      if (item.gap > max) {
        fixes.push(`a gap at ${item.x} was ${item.gap} wide, now ${max}`);
        const stars = plan.level.find((s) => s.stars && !s.on && Math.abs(s.x + 1.5 - (item.x + item.gap / 2)) < 0.01);
        if (stars) stars.x = item.x + (max - 3) / 2;
        item.gap = max;
      }
    }
  }

  let run = solve(plan);
  for (let tries = 0; !run.ok && tries < 12; tries++) {
    const bad = plan.level.findIndex((i) => (i.crate || i.gap) && i.x + (i.gap || 1) > run.stuck);
    if (bad < 0) break;
    const [gone] = plan.level.splice(bad, 1);
    fixes.push(`no room to land at ${gone.x}, so that ${gone.crate ? 'crate' : 'gap'} is gone`);
    run = solve(plan);
  }

  const need = plan.goal.count || 0;
  for (let x = 4; run.ok && run.got < need && x < plan.length - 6; x += 4) {
    const busy = plan.level.some((i) => x + 3.5 > i.x && x - 0.5 < i.x + (i.gap || i.stars || 1));
    if (busy) continue;
    plan.level.push({ x, stars: 3, on: 'ground' });
    fixes.push(`too few stars, so 3 more at ${x}`);
    run = solve(plan);
  }
  plan.level.sort((a, b) => a.x - b.x);
  run = solve(plan);

  const crates = plan.level.filter((i) => i.crate);
  const gaps = plan.level.filter((i) => i.gap);
  const widest = gaps.reduce((best, i) => (i.gap > (best?.gap || 0) ? i : best), null);
  return {
    plan,
    fixes,
    run,
    facts: {
      crate: Math.max(0, ...crates.map((i) => i.crate)),
      canJump: plan.jump.height,
      gap: widest?.gap || 0,
      canCross: round1(cross(widest?.x || 0)),
    },
  };
}

// ---- The rules of the game itself. The page and the tests both use these. ----

export function start() {
  return {
    x: 0, y: 0, vy: 0, ground: true, hearts: 3, safe: 0, time: 0,
    got: new Set(), done: false, won: false, events: [],
  };
}

function floorAt(world, s) {
  for (const c of world.crates) {
    const over = s.x + BODY.half - 0.08 > c.from && s.x - BODY.half + 0.08 < c.to;
    if (over && (s.safe <= 0 || s.y >= c.h - 0.12)) return c.h;
  }
  return overGap(world, s.x) ? -99 : 0;
}

function hurt(s) {
  if (s.safe > 0) return;
  s.hearts -= 1;
  s.safe = 1.4;
  s.events.push('hit');
  if (s.hearts <= 0) s.done = true;
}

export function tick(s, plan, world, wantJump) {
  if (s.done) return;
  const { g, up } = physics(plan);
  s.time += STEP;
  s.safe = Math.max(0, s.safe - STEP);
  if (wantJump && s.ground) {
    s.vy = up;
    s.ground = false;
    s.events.push('jump');
  }
  s.x += speedAt(plan, s.x) * STEP;
  let floor = floorAt(world, s);
  if (s.ground) {
    if (floor > s.y + 0.01) hurt(s);
    else if (floor < s.y - 0.01) {
      s.ground = false;
      s.vy = 0;
    }
  }
  if (!s.ground) {
    const before = s.y;
    s.vy -= g * STEP;
    s.y += s.vy * STEP;
    if (floor > 0 && s.y < floor - 0.12) {
      hurt(s);
      floor = floorAt(world, s);
    }
    if (s.vy < 0 && s.y <= floor && before >= floor - 0.12) {
      s.y = floor;
      s.vy = 0;
      s.ground = true;
      s.events.push('land');
    }
    if (s.y < -1.5) {
      const gap = world.gaps.find((p) => s.x < p.to + 1);
      s.safe = 0;
      hurt(s);
      s.x = (gap ? gap.to : s.x) + 0.5;
      s.y = 2;
      s.vy = 0;
    }
  }
  world.stars.forEach((star, i) => {
    if (s.got.has(i)) return;
    if (Math.hypot(star.x - s.x, star.y - (s.y + BODY.middle)) < BODY.reach) {
      s.got.add(i);
      s.events.push('star');
    }
  });
  if (!s.done && s.x >= plan.length) {
    s.done = true;
    s.won = s.got.size >= (plan.goal.count || 0);
    s.events.push(s.won ? 'win' : 'end');
  }
}
