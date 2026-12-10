// Kaboom Atoll core: level generator + physics world (Matter.js)
(function (root) {
const S = 40;              // cell size
const GROUND = 0;          // ground surface y (Matter y grows downward)
const TOTAL = 400, PER_WORLD = 25;

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));

const SHAPES = ['tower', 'block', 'stepped', 'twin', 'tee', 'pyramid'];
const MATS = [
  { id: 'concrete', shock: 1.6, stretch: 3.5, col: '#b9bcc4' },
  { id: 'brick', shock: 1.4, stretch: 3, col: '#c46a4e' },
  { id: 'glass', shock: 1.2, stretch: 2.6, col: '#8fc3dc' },
  { id: 'steel', shock: 1.9, stretch: 4, col: '#8b93a3' },
];

function genLevel(n) {
  const r = rng(n * 7919 + 13);
  const t = (n - 1) / (TOTAL - 1);
  const world = Math.floor((n - 1) / PER_WORLD);
  let shape = SHAPES[Math.min(SHAPES.length - 1, Math.floor(r() * Math.min(SHAPES.length, 1 + n / 8)))];
  if (n <= 3) shape = 'tower';
  let floors = Math.min(24, 4 + Math.floor(n / 14) + ri(r, 0, 3));
  let cols = Math.min(8, 2 + Math.floor(n / 40) + ri(r, 0, 2));
  if (shape === 'block') { cols = Math.min(9, cols + 2); floors = Math.max(4, floors - 3); }
  if (shape === 'twin') cols = Math.max(5, cols | 1);
  if (shape === 'pyramid') cols = Math.max(5, cols);
  if (shape === 'tee') cols = Math.max(3, cols);
  // occupancy grid: rows[f] = array of booleans per column (cols wide)
  const W = shape === 'tee' ? cols + 2 : cols;
  const grid = [];
  for (let f = 0; f < floors; f++) {
    const row = new Array(W).fill(false);
    for (let c = 0; c < W; c++) {
      let on = true;
      if (shape === 'stepped') { const cut = Math.floor(f / Math.ceil(floors / 3)); on = c >= cut && c < W - cut || W - 2 * cut < 1 && c === Math.floor(W / 2); }
      if (shape === 'pyramid') { const half = (W - 1) / 2; const lim = half * (1 - f / floors) + 0.6; on = Math.abs(c - half) <= lim; }
      if (shape === 'twin') { const bridgeTop = f >= Math.floor(floors * 0.55) && f < Math.floor(floors * 0.55) + 2; on = c <= 1 || c >= W - 2 || bridgeTop; if (f >= Math.floor(floors * 0.55) + 2 && c > 1 && c < W - 2) on = false; }
      if (shape === 'tee') { on = (c >= 1 && c < W - 1) || f >= floors - 3; }
      row[c] = on;
    }
    grid.push(row);
  }
  const mat = MATS[(world + ri(r, 0, 1)) % MATS.length];
  // charge slots: whole ground floor + a couple of higher rows
  const slots = [];
  const addRow = f => { for (let c = 0; c < W; c++) if (grid[f] && grid[f][c] && (f === 0 || c === 0 || c === W - 1 || !grid[f][c - 1] || !grid[f][c + 1] || r() < 0.5)) slots.push([c, f]); };
  addRow(0);
  if (floors >= 6) addRow(Math.floor(floors / 3));
  if (floors >= 10) addRow(Math.floor(floors * 2 / 3));
  const base = grid[0].filter(Boolean).length;
  const extra = Math.max(0, 3 - Math.floor(n / 60));
  const charges = Math.min(slots.length, base + extra);
  const par = base;
  const targetFrac = 0.42 - 0.18 * t;
  const height = floors * S;
  const target = Math.max(S * 2.2, height * targetFrac);
  const nb = n < 4 ? 0 : n < 15 ? 1 : 2;
  const gap = Math.max(1.2, 4.5 - t * 3.5 + r()) * S;
  const houses = [];
  const bw = W * S;
  const hside = r() < 0.5 ? -1 : 1;
  for (let i = 0; i < nb; i++) {
    const side = i === 0 ? hside : -hside;
    const hw = ri(r, 2, 4) * S * 0.8, hh = ri(r, 2, 3) * S * 0.75;
    houses.push({ x: side * (bw / 2 + gap + hw / 2), w: hw, h: hh, hue: ri(r, 0, 5) });
  }
  const out = { n, world, shape, floors, W, grid, mat, slots, charges, par, target, height, houses };
  const cal = root.KA_CAL && root.KA_CAL[n - 1];
  if (cal) { out.par = cal[0]; out.charges = Math.min(slots.length, cal[0] + extra); out.target = Math.max(target, cal[1]); }
  return out;
}

function build(L, M) {
  const { Engine, Bodies, Composite, Constraint, Events, Body } = M;
  const engine = Engine.create({ positionIterations: 10, velocityIterations: 8, constraintIterations: 6 });
  engine.gravity.y = 1.9;
  const ground = Bodies.rectangle(0, GROUND + 200, 6000, 400, { isStatic: true, friction: 0.9, label: 'ground' });
  const cells = []; const map = {};
  const x0 = -L.W * S / 2 + S / 2;
  for (let f = 0; f < L.floors; f++) for (let c = 0; c < L.W; c++) {
    if (!L.grid[f][c]) continue;
    const b = Bodies.rectangle(x0 + c * S, GROUND - S / 2 - f * S, S, S, { friction: 0.8, frictionStatic: 1.2, restitution: 0, density: 0.004, frictionAir: 0.004, label: 'cell', slop: 0.02 });
    b.cell = { c, f, joints: [], seed: (c * 31 + f * 17) % 7 }; b.isSleeping = false;
    cells.push(b); map[c + ',' + f] = b;
  }
  const joints = [];
  const weld = (a, b, dx, dy) => {
    for (const k of [-0.8, 0.8]) {
      const pa = dx ? { x: dx * S / 2, y: k * S / 2 } : { x: k * S / 2, y: dy * S / 2 };
      const pb = dx ? { x: -dx * S / 2, y: k * S / 2 } : { x: k * S / 2, y: -dy * S / 2 };
      const j = Constraint.create({ bodyA: a, bodyB: b, pointA: pa, pointB: pb, length: 0, stiffness: 0.6, damping: 0.02, render: { visible: false } });
      j.alive = true; joints.push(j); a.cell.joints.push(j); b.cell.joints.push(j);
    }
  };
  for (const b of cells) {
    const { c, f } = b.cell;
    const R = map[(c + 1) + ',' + f], U = map[c + ',' + (f + 1)];
    if (R) weld(b, R, 1, 0);
    if (U) weld(b, U, 0, -1);
  }
  const houses = L.houses.map(h => { const b = Bodies.rectangle(h.x, GROUND - h.h / 2, h.w, h.h, { isStatic: true, label: 'house' }); b.house = h; h.damaged = false; return b; });
  Composite.add(engine.world, [ground, ...cells, ...houses, ...joints]);
  const st = { L, M, engine, cells, joints, houses, ground, map, t: 0, live: false, pending: [], quiet: 0, hits: 0 };
  // freeze until the blast starts: building cells static
  for (const b of cells) Body.setStatic(b, true);
  Events.on(engine, 'collisionStart', ev => {
    for (const p of ev.pairs) {
      const a = p.bodyA, b = p.bodyB;
      const hh = a.label === 'house' ? a : b.label === 'house' ? b : null;
      const other = hh === a ? b : a;
      if (hh && other.label === 'cell' && st.live) {
        const v = Math.hypot(other.velocity.x, other.velocity.y);
        if (v > 1.2 && !hh.house.damaged) { hh.house.damaged = true; st.onHouse && st.onHouse(hh.house); }
      }
    }
  });
  return st;
}

function breakJoint(st, j) {
  if (!j.alive) return; j.alive = false;
  st.M.Composite.remove(st.engine.world, j);
}
function breakBody(st, b) { for (const j of b.cell.joints) breakJoint(st, j); }

function crumble(st, b) {
  const { Body } = st.M;
  b.rubble = true; st.crumbles = (st.crumbles || 0) + 1;
  const r = ((b.id * 9301 + 49297) % 233280) / 233280;
  Body.scale(b, 0.8, 0.42);
  Body.setVelocity(b, { x: b.velocity.x * 0.6 + (r - 0.5) * 1.2, y: b.velocity.y });
  Body.setAngularVelocity(b, (r - 0.5) * 0.12);
  st.onCrumble && st.onCrumble(b);
}
// charges: [{c,f,order}]
function arm(st, charges) {
  const { Body } = st.M;
  for (const b of st.cells) { Body.setStatic(b, false); Body.setDensity(b, 0.004); b.prevV = { x: 0, y: 0 }; }
  st.live = true; st.t = 0;
  st.pending = charges.map(ch => ({ ...ch, at: 6 + (ch.order - 1) * 24 })).sort((a, b) => a.at - b.at);
}

function blast(st, ch) {
  const { Body, Composite } = st.M;
  const b = st.map[ch.c + ',' + ch.f];
  if (!b) return null;
  const p = { x: b.position.x, y: b.position.y };
  breakBody(st, b);
  Composite.remove(st.engine.world, b);
  st.cells.splice(st.cells.indexOf(b), 1); delete st.map[ch.c + ',' + ch.f]; b.gone = true;
  for (const o of st.cells) {
    const dx = o.position.x - p.x, dy = o.position.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d < S * 1.6) breakBody(st, o);
    if (d < S * 1.15 && !o.rubble) crumble(st, o);
    if (d < S * 2.6) {
      const k = (1 - d / (S * 2.6)) * 0.011 * o.mass;
      Body.applyForce(o, o.position, { x: dx / d * k, y: dy / d * k - k * 0.2 });
    }
  }
  return p;
}

function step(st, onBlast) {
  const { Engine } = st.M;
  st.t++;
  while (st.pending.length && st.pending[0].at <= st.t) { const ch = st.pending.shift(); const p = blast(st, ch); if (p && onBlast) onBlast(p, ch); }
  Engine.update(st.engine, 1000 / 60);
  if (!st.live) return;
  const m = st.L.mat; let moving = 0;
  for (const b of st.cells) {
    const v = b.velocity, pv = b.prevV || v;
    const dv = Math.hypot(v.x - pv.x, v.y - pv.y);
    if (dv > m.shock) { breakBody(st, b); if (!b.rubble && dv > m.shock * 1.4) crumble(st, b); }
    b.prevV = { x: v.x, y: v.y };
    if (Math.hypot(v.x, v.y) > 0.25 || Math.abs(b.angularVelocity) > 0.01) moving++;
  }
  for (const j of st.joints) {
    if (!j.alive) continue;
    const a = j.bodyA, b = j.bodyB;
    const ca = Math.cos(a.angle), sa = Math.sin(a.angle), cb = Math.cos(b.angle), sb = Math.sin(b.angle);
    const ax = a.position.x + j.pointA.x * ca - j.pointA.y * sa, ay = a.position.y + j.pointA.x * sa + j.pointA.y * ca;
    const bx = b.position.x + j.pointB.x * cb - j.pointB.y * sb, by = b.position.y + j.pointB.x * sb + j.pointB.y * cb;
    if (Math.hypot(ax - bx, ay - by) > m.stretch) breakJoint(st, j);
  }
  st.quiet = (moving <= 1 && !st.pending.length) ? st.quiet + 1 : 0;
}

function measure(st) {
  let top = Infinity;
  for (const b of st.cells) { if (b.position.y > GROUND + 50) continue; top = Math.min(top, b.bounds.min.y); }
  return top === Infinity ? 0 : GROUND - top;
}
function settled(st) { return st.live && (st.quiet > 45 || st.t > 60 * 14); }

root.KA = { S, GROUND, TOTAL, PER_WORLD, genLevel, build, arm, step, measure, settled, MATS };
})(typeof window !== 'undefined' ? window : globalThis);
