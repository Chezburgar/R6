// Collision, ray casts and cell-based destruction. No DOM or three.js here, so the host simulation can run anywhere.
import { buildMap, BOUNDS, LV, NL, STAIRS, FACADES, insideXZ } from './map.js';
import { EYE, HGT, STAND, CROUCH, PRONE } from './data.js';
const CS = 2, GX = Math.ceil((BOUNDS.x1 - BOUNDS.x0 + 4) / CS), GZ = Math.ceil((BOUNDS.z1 - BOUNDS.z0 + 4) / CS), OX = BOUNDS.x0 - 2, OZ = BOUNDS.z0 - 2;
export const EMPTY = 0, SOLID = 1, STUD = 2, GLASS = 3, METAL = 4;
export const WEAR = { soft: 100, barr: 62, floor: 240 }, PORT = { a: .7, b: .41 };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
export const dirOf = (yaw, pitch) => { const c = Math.cos(pitch); return [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c]; };
export const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export class World {
  constructor() {
    const m = buildMap(); this.map = m; this.boxes = m.boxes; this.panels = m.panels; this.openings = m.openings; this.nextBox = m.boxes.length;
    this.cells = Array.from({ length: GX * GZ }, () => ({ b: [], p: [] })); this.onPanel = null; this.stamp = 0;
    this.boxes.forEach((b, i) => { b.id = i; if (!b.nocol) this.insert(b, 'b'); });
    for (const p of this.panels) {
      const h = p.t / 2;
      if (p.axis === 'x') Object.assign(p, { x0: p.c - h, x1: p.c + h, y0: p.v0, y1: p.v1, z0: p.u0, z1: p.u1 });
      else if (p.axis === 'z') Object.assign(p, { z0: p.c - h, z1: p.c + h, y0: p.v0, y1: p.v1, x0: p.u0, x1: p.u1 });
      else Object.assign(p, { y0: p.c - h, y1: p.c + h, x0: p.u0, x1: p.u1, z0: p.v0, z1: p.v1 });
      p.nu = Math.max(1, Math.round((p.u1 - p.u0) / p.cell)); p.nv = Math.max(1, Math.round((p.v1 - p.v0) / p.cell)); p.cu = (p.u1 - p.u0) / p.nu; p.cv = (p.v1 - p.v0) / p.nv;
      p.m = new Uint8Array(p.nu * p.nv); p.d = new Uint8Array(p.nu * p.nv); this.insert(p, 'p');
    }
    this.reset();
  }
  reset() { for (const p of this.panels) { p.reinf = 0; p.hot = 0; p.hp = 3; this.fill(p, p.empty ? EMPTY : SOLID); } for (const b of this.boxes.filter(b => b.dyn)) this.removeBox(b.id); }
  fill(p, v) {
    p.m.fill(v); p.d.fill(0); p.up = v !== EMPTY; p.hp = 3; p.cr = null; p.clr = 0; p.gs = 0;
    if (v === SOLID && p.kind === 'soft') for (let i = 0; i < p.nu; i++) if (i % 6 === 0) for (let j = 0; j < p.nv; j++) p.m[j * p.nu + i] = STUD;
    if (v === SOLID && p.kind === 'floor') for (let i = 0; i < p.nu; i++) if (i % 3 === 0) for (let j = 0; j < p.nv; j++) p.m[j * p.nu + i] = STUD;
    p.touched = 0; this.onPanel && this.onPanel(p);
  }
  insert(o, k) { this.eachCell(o, c => { c[k].push(o); }); }
  eachCell(o, f) { const a = clamp(Math.floor((o.x0 - OX) / CS), 0, GX - 1), b = clamp(Math.floor((o.x1 - OX) / CS), 0, GX - 1), c = clamp(Math.floor((o.z0 - OZ) / CS), 0, GZ - 1), d = clamp(Math.floor((o.z1 - OZ) / CS), 0, GZ - 1); for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) if (f(this.cells[z * GX + x])) return true; return false; }
  addBox(b) { b.dyn = 1; b.id = b.id ?? this.nextBox++; this.boxes.push(b); this.insert(b, 'b'); return b; }
  removeBox(id) { const i = this.boxes.findIndex(b => b.id === id && b.dyn); if (i < 0) return; const b = this.boxes[i]; this.boxes.splice(i, 1); this.eachCell(b, c => { const k = c.b.indexOf(b); if (k >= 0) c.b.splice(k, 1); }); }
  cellAt(p, u, v) { const i = Math.floor((u - p.u0) / p.cu), j = Math.floor((v - p.v0) / p.cv); return i < 0 || j < 0 || i >= p.nu || j >= p.nv ? EMPTY : p.m[j * p.nu + i]; }
  uv(p, x, y, z) { return p.axis === 'x' ? [z, y] : p.axis === 'z' ? [x, y] : [x, z]; }
  center(p) { const u = (p.u0 + p.u1) / 2, v = (p.v0 + p.v1) / 2; return p.axis === 'x' ? { x: p.c, y: v, z: u } : p.axis === 'z' ? { x: u, y: v, z: p.c } : { x: u, y: p.c, z: v }; }
  // is any solid overlapping this AABB?
  blocked(x0, y0, z0, x1, y1, z1, skipPanels) {
    const q = { x0, x1, z0, z1 };
    return this.eachCell(q, c => {
      for (const b of c.b) if (b.x0 < x1 && b.x1 > x0 && b.y0 < y1 && b.y1 > y0 && b.z0 < z1 && b.z1 > z0) return true;
      if (skipPanels !== 'all') for (const p of c.p) {
        if (!p.up || p.x0 >= x1 || p.x1 <= x0 || p.y0 >= y1 || p.y1 <= y0 || p.z0 >= z1 || p.z1 <= z0 || (skipPanels === 'nav' && p.kind === 'barr')) continue;
        if (p.kind === 'floor') return true;
        const [ua, va] = this.uv(p, x0, y0, z0), [ub, vb] = this.uv(p, x1, y1, z1);
        const i0 = clamp(Math.floor((ua - p.u0) / p.cu), 0, p.nu - 1), i1 = clamp(Math.floor((ub - p.u0) / p.cu), 0, p.nu - 1), j0 = clamp(Math.floor((va - p.v0) / p.cv), 0, p.nv - 1), j1 = clamp(Math.floor((vb - p.v0) / p.cv), 0, p.nv - 1);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (p.m[j * p.nu + i]) return true;
      }
      return false;
    });
  }
  bodyFree(x, y, z, h, r = .28) { return !this.blocked(x - r, y + .02, z - r, x + r, y + h, z + r); }
  // nearest hit. skip: Set of objects to ignore. sight: one-way glass is clear from its owner's side until it is cracked through
  ray(ox, oy, oz, dx, dy, dz, max, { skip, sight } = {}) {
    let best = null, bt = max; const st = ++this.stamp, ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    const test = (o, isP) => {
      if (o._s === st) return; o._s = st; if (skip && skip.has(o)) return;
      let a = (o.x0 - ox) * ix, b = (o.x1 - ox) * ix, t0 = Math.min(a, b), t1 = Math.max(a, b), ax = 0;
      a = (o.y0 - oy) * iy; b = (o.y1 - oy) * iy; let lo = Math.min(a, b), hi = Math.max(a, b); if (lo > t0) { t0 = lo; ax = 1; } if (hi < t1) t1 = hi;
      a = (o.z0 - oz) * iz; b = (o.z1 - oz) * iz; lo = Math.min(a, b); hi = Math.max(a, b); if (lo > t0) { t0 = lo; ax = 2; } if (hi < t1) t1 = hi;
      if (t1 < Math.max(t0, 0) || t0 >= bt) return;
      if (isP) {
        let hit = -1, cell = 0; const s = Math.max(t0, 0);
        for (const k of [.02, .5, .98]) { const t = s + (t1 - s) * k, [u, v] = this.uv(o, ox + dx * t, oy + dy * t, oz + dz * t), c = this.cellAt(o, u, v); if (c && !(sight && c === GLASS && o.clr < 3 && (o.axis === 'x' ? dx : dz) * o.gs < 0)) { hit = k < .1 ? s : t; cell = c; break; } }
        if (hit < 0 || hit >= bt) return; bt = hit; best = { t: hit, o, panel: o, cell, ax, t1 };
      } else { if (t0 < 0) { t0 = 0; } bt = t0; best = { t: t0, o, box: o, ax, t1 }; }
    };
    let cx = Math.floor((ox - OX) / CS), cz = Math.floor((oz - OZ) / CS); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    let tx = Math.abs(dx) < 1e-9 ? 1e9 : ((cx + (dx > 0 ? 1 : 0)) * CS + OX - ox) / dx, tz = Math.abs(dz) < 1e-9 ? 1e9 : ((cz + (dz > 0 ? 1 : 0)) * CS + OZ - oz) / dz; const ddx = Math.abs(CS * ix), ddz = Math.abs(CS * iz); let enter = 0;
    while (cx >= 0 && cz >= 0 && cx < GX && cz < GZ && enter <= bt) {
      const c = this.cells[cz * GX + cx]; for (const b of c.b) if (!b.invis) test(b, false); for (const p of c.p) if (p.up) test(p, true);
      if (tx < tz) { enter = tx; tx += ddx; cx += sx; } else { enter = tz; tz += ddz; cz += sz; }
    }
    if (best) { best.x = ox + dx * best.t; best.y = oy + dy * best.t; best.z = oz + dz * best.t; const s = [dx, dy, dz][best.ax] > 0 ? -1 : 1; best.n = best.ax === 0 ? [s, 0, 0] : best.ax === 1 ? [0, s, 0] : [0, 0, s]; }
    return best;
  }
  los(a, b, sight = true) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz); if (d < .05) return true; return !this.ray(a.x, a.y, a.z, dx / d, dy / d, dz / d, d - .05, { sight }); }
  // Bullets only wear a surface down. A cell opens after repeated hits, so one round leaves a mark and not a window.
  wear(p, u, v, r, amt) {
    if (!p.up || p.reinf || p.kind === 'hatch') return 0; const lim = WEAR[p.kind], ci = Math.floor((u - p.u0) / p.cu), cj = Math.floor((v - p.v0) / p.cv); let n = 0, st = 0;
    for (let j = Math.max(0, cj - 1); j <= Math.min(p.nv - 1, cj + 1); j++) for (let i = Math.max(0, ci - 1); i <= Math.min(p.nu - 1, ci + 1); i++) {
      const k = j * p.nu + i, c = p.m[k]; if (!c || c === GLASS || (c === STUD && p.kind === 'floor')) continue; const home = i === ci && j === cj, was = p.d[k], q = Math.min(255, was + Math.round((home ? amt : amt * .4) * (c === STUD ? .3 : 1))); p.d[k] = q;
      if (q >= lim) { p.m[k] = EMPTY; n++; } else if (was < lim * .45 && q >= lim * .45) st = 1;
    }
    if (n) { p.touched = 1; if (!p.m.some(c => c)) p.up = false; } if (n || st) this.onPanel && this.onPanel(p); return n;
  }
  // Remove cells within radius r of (u,v). power 1 bullets (wear), 1.5 fists, 2 explosives/ram, 3 hard breach. Deterministic so peers stay in sync.
  carve(p, u, v, r, power, square) {
    if (power === 1) return this.wear(p, u, v, r, square || 25); if (!p.up) return 0; if (p.reinf && power < 3) return 0;
    if (p.kind === 'hatch') { if (power < 2) return 0; this.fill(p, EMPTY); return 99; }
    let n = 0; const i0 = clamp(Math.floor((u - r - p.u0) / p.cu), 0, p.nu - 1), i1 = clamp(Math.floor((u + r - p.u0) / p.cu), 0, p.nu - 1), j0 = clamp(Math.floor((v - r - p.v0) / p.cv), 0, p.nv - 1), j1 = clamp(Math.floor((v + r - p.v0) / p.cv), 0, p.nv - 1);
    const home = clamp(Math.floor((v - p.v0) / p.cv), 0, p.nv - 1) * p.nu + clamp(Math.floor((u - p.u0) / p.cu), 0, p.nu - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * p.nu + i, c = p.m[k]; if (!c || (c === STUD && (power < 2 || p.kind === 'floor')) || (c === GLASS && power < 2)) continue;
      const du = p.u0 + (i + .5) * p.cu - u, dv = p.v0 + (j + .5) * p.cv - v, e = square ? Math.max(Math.abs(du), Math.abs(dv)) : Math.hypot(du, dv) - ((i * 7 + j * 13) % 5) * .02 * (power > 1 ? 1 : 0);
      if (e <= r || k === home) { p.m[k] = EMPTY; n++; }
    }
    if (n) { p.touched = 1; if (p.kind === 'barr' && power > 1) { let left = 0; for (const c of p.m) if (c) left++; if (left < p.m.length * .35) p.m.fill(EMPTY); } if (!p.m.some(c => c)) p.up = false; this.onPanel && this.onPanel(p); }
    return n;
  }
  glass(p, u, v, side) { for (let j = 0; j < p.nv; j++) for (let i = 0; i < p.nu; i++) { const du = Math.abs(p.u0 + (i + .5) * p.cu - u), dv = Math.abs(p.v0 + (j + .5) * p.cv - v); if (du < PORT.a && dv < PORT.b) p.m[j * p.nu + i] = GLASS; } p.up = true; p.gs = side; p.gu = u; p.gv = v; p.cr = []; p.clr = 0; this.onPanel && this.onPanel(p); }
  crack(p, u, v, k) { if (!p.cr) return; p.cr.push([u, v, k]); if (p.cr.length > 40) p.cr.shift(); p.clr += k; this.onCrack && this.onCrack(p); }
  unglass(p) { for (let k = 0; k < p.m.length; k++) if (p.m[k] === GLASS) p.m[k] = EMPTY; p.touched = 1; p.cr = null; p.clr = 0; this.onPanel && this.onPanel(p); }
  // Sphere of destruction through every panel it touches
  blastPanels(x, y, z, r, power, out) { const q = { x0: x - r, x1: x + r, z0: z - r, z1: z + r }, seen = new Set(); this.eachCell(q, c => { for (const p of c.p) { if (seen.has(p) || !p.up) continue; seen.add(p); const [u, v] = this.uv(p, x, y, z), d = Math.abs((p.axis === 'x' ? x : p.axis === 'z' ? z : y) - p.c); if (d < r && u > p.u0 - r && u < p.u1 + r && v > p.v0 - r && v < p.v1 + r) out.push([p.id, +u.toFixed(2), +v.toFixed(2), +Math.sqrt(r * r - d * d).toFixed(2), power]); } }); }
}

// ------------------------------------------------------------------ movement (same code for humans and bots)
export const newBody = (x, y, z, yaw) => ({ x, y, z, vx: 0, vy: 0, vz: 0, yaw, pitch: 0, stance: 0, h: EYE[0], lean: 0, sprint: 0, ground: 1, rappel: null, vault: null, step: 0, moving: 0 });
export function movePlayer(w, p, i, dt, k = 1) {
  if (p.vault) { const v = p.vault; v.t += dt / v.d; const t = Math.min(1, v.t), e = t * t * (3 - 2 * t); p.x = v.x0 + (v.x1 - v.x0) * e; p.z = v.z0 + (v.z1 - v.z0) * e; p.y = v.y0 + (v.y1 - v.y0) * e + Math.sin(Math.PI * t) * v.lift; p.vx = p.vy = p.vz = 0; if (t >= 1) { p.vault = null; p.y = v.y1; } p.h += ((t < .85 ? .9 : EYE[p.stance]) - p.h) * Math.min(1, dt * 12); return; }
  if (p.rappel) return moveRappel(w, p, i, dt);
  // stance
  if (i.stance !== undefined && i.stance !== p.stance) { if (i.stance > p.stance || w.bodyFree(p.x, p.y, p.z, HGT[i.stance])) p.stance = i.stance; }
  p.h += (EYE[p.stance] - p.h) * Math.min(1, dt * (p.stance === PRONE ? 6 : 11));
  const f = i.f || 0, s = i.s || 0, l = Math.hypot(f, s) || 1, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
  p.sprint = i.sprint && f > .3 && p.stance === STAND && !i.ads ? 1 : 0;
  const base = (p.sprint ? 5.2 : p.stance === STAND ? (i.walk ? 1.9 : 3.5) : p.stance === CROUCH ? (i.walk ? 1.2 : 1.9) : .75) * (i.ads ? .62 : 1) * k, mag = Math.min(1, Math.hypot(f, s));
  const wx = (-sn * f + cs * s) / l * base * mag, wz = (-cs * f - sn * s) / l * base * mag, a = Math.min(1, dt * (p.ground ? 12 : 2));
  p.vx += (wx - p.vx) * a; p.vz += (wz - p.vz) * a; p.vy -= 16 * dt;
  const H = HGT[p.stance], r = .28; let mx = p.vx * dt, mz = p.vz * dt; const n = Math.max(1, Math.ceil(Math.max(Math.abs(mx), Math.abs(mz)) / .12)); mx /= n; mz /= n; const ox = p.x, oz = p.z;
  for (let q = 0; q < n; q++) {
    for (const ax of [0, 1]) {
      const nx = p.x + (ax ? 0 : mx), nz = p.z + (ax ? mz : 0); if (nx === p.x && nz === p.z) continue;
      if (w.bodyFree(nx, p.y, nz, H, r)) { p.x = nx; p.z = nz; }
      else if (p.ground) { let ok = 0; for (const up of [.12, .24, .36]) if (w.bodyFree(nx, p.y + up, nz, H, r)) { p.x = nx; p.z = nz; p.y += up; ok = 1; break; } if (!ok) { if (ax) p.vz = 0; else p.vx = 0; } }
      else if (ax) p.vz = 0; else p.vx = 0;
    }
  }
  let dy = p.vy * dt; p.ground = 0; const m = Math.max(1, Math.ceil(Math.abs(dy) / .1)); dy /= m;
  for (let q = 0; q < m; q++) { if (w.bodyFree(p.x, p.y + dy, p.z, H, r)) p.y += dy; else { if (dy < 0) { p.ground = 1; let lo = 0, hi = -dy; for (let z = 0; z < 6; z++) { const c = (lo + hi) / 2; if (w.bodyFree(p.x, p.y - c, p.z, H, r)) lo = c; else hi = c; } p.y -= lo; p.fall = p.vy; } p.vy = 0; break; } }
  if (!p.ground && p.vy <= 0 && p.vy > -2.2 && !w.bodyFree(p.x, p.y - .3, p.z, H, r)) { let lo = 0, hi = .3; for (let z = 0; z < 7; z++) { const c = (lo + hi) / 2; if (w.bodyFree(p.x, p.y - c, p.z, H, r)) lo = c; else hi = c; } p.y -= lo; p.ground = 1; p.vy = 0; }
  p.moving = Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-4); p.step += p.moving * dt;
  const want = i.lean || 0; p.lean += (want - p.lean) * Math.min(1, dt * 9); if (Math.abs(p.lean) > .05) { const L = p.lean * .42; if (w.blocked(Math.min(p.x, p.x + cs * L) - .1, p.y + p.h - .1, Math.min(p.z, p.z - sn * L) - .1, Math.max(p.x, p.x + cs * L) + .1, p.y + p.h + .1, Math.max(p.z, p.z - sn * L) + .1)) p.lean *= .7; }
}
export const eyeOf = p => ({ x: p.x + Math.cos(p.yaw) * p.lean * .42, y: p.y + p.h, z: p.z - Math.sin(p.yaw) * p.lean * .42 });
export function tryVault(w, p) {
  if (p.vault || p.rappel || !p.ground || p.stance === PRONE) return false;
  const sn = -Math.sin(p.yaw), cs = -Math.cos(p.yaw), hit = w.ray(p.x, p.y + .5, p.z, sn, 0, cs, 1); if (!hit) return false;
  for (let top = .4; top <= 1.35; top += .1) {
    const ex = p.x + sn * (hit.t + .32), ez = p.z + cs * (hit.t + .32); if (!w.bodyFree(ex, p.y + top, ez, HGT[1] - .05, .2)) continue;
    for (let d = .4; d <= 1.7; d += .1) { const x = p.x + sn * (hit.t + d), z = p.z + cs * (hit.t + d); if (!w.bodyFree(x, p.y + top, z, HGT[1] - .05, .2)) break; if (w.bodyFree(x, p.y + .03, z, HGT[1])) { startVault(p, x, p.y + .03, z, top + .1, .6); return true; } }
    if (w.bodyFree(ex, p.y + top + .02, ez, HGT[1])) { startVault(p, ex, p.y + top + .02, ez, .15, .6); return true; }
  }
  return false;
}
function startVault(p, x, y, z, lift, d) { p.vault = { x0: p.x, y0: p.y, z0: p.z, x1: x, y1: y, z1: z, t: 0, d, lift }; if (p.stance === STAND) p.stance = CROUCH; }
// Rappelling works on every outside face listed in the map, including the courtyard and the tower.
const OFF = .55, nrm = f => f.axis === 'x' ? [f.s, 0] : [0, f.s];
export function rappelSide(p) {
  return FACADES.findIndex(f => { const u = f.axis === 'x' ? p.z : p.x, out = ((f.axis === 'x' ? p.x : p.z) - f.c) * f.s; if (u < f.a + .4 || u > f.b - .4) return false; return p.y < f.top - .4 ? p.y > f.base - .3 && out > 0 && out < 1.3 : p.y < f.top + .6 && out < 0 && out > -.95; });
}
export function startRappel(w, p) {
  const k = rappelSide(p); if (k < 0) return false; const f = FACADES[k], roof = p.y > f.top - .4, y = roof ? f.top - .9 : Math.max(p.y, f.base) + .4, x = f.axis === 'x' ? f.c + f.s * OFF : p.x, z = f.axis === 'x' ? p.z : f.c + f.s * OFF; if (!w.bodyFree(x, y, z, HGT[1])) return false;
  p.rappel = { k }; p.stance = 0; p.lean = 0; p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0; return true;
}
function moveRappel(w, p, i, dt) {
  const f = FACADES[p.rappel.k], [nx] = nrm(f), sp = i.sprint ? 3 : 1.9; p.h += (EYE[1] - p.h) * Math.min(1, dt * 8); p.lean += ((i.lean || 0) - p.lean) * Math.min(1, dt * 9); p.sprint = 0;
  const side = (i.s || 0) * (nx ? -Math.sin(p.yaw) : Math.cos(p.yaw)), ox = p.x, oy = p.y, oz = p.z, ny = clamp(p.y + (i.f || 0) * sp * dt, f.base, f.top - .5), nu = clamp((nx ? p.z : p.x) + side * sp * dt, f.a + .4, f.b - .4);
  const x = nx ? p.x : nu, z = nx ? nu : p.z; if (w.bodyFree(x, p.y, z, HGT[1])) { p.x = x; p.z = z; } let low = 0; if (w.bodyFree(p.x, ny, p.z, HGT[1])) p.y = ny; else if (ny < p.y) low = 1;
  p.moving = Math.hypot(p.x - ox, p.y - oy, p.z - oz) / Math.max(dt, 1e-4); p.step += p.moving * dt; if ((p.y <= f.base + .02 || low) && i.f < 0) { p.rappel = null; p.ground = 1; }
}
export function rappelAction(w, p) { // swing through a window or mantle onto the roof
  const f = FACADES[p.rappel.k], [nx, nz] = nrm(f);
  if (p.y > f.top - 1.1) { const x = p.x - nx * 1.2, z = p.z - nz * 1.2; if (w.bodyFree(x, f.top + .02, z, HGT[1])) { p.rappel = null; startVault(p, x, f.top + .02, z, .5, .8); return 'roof'; } }
  for (const o of w.openings) { if (!o.ext || o.kind === 'arch' || o.axis !== f.axis || Math.abs(o.c - f.c) > .1) continue; const u = nx ? p.z : p.x; if (Math.abs(u - o.u) > .75 || Math.abs(p.y + .6 - (o.y0 + .5)) > 1.2 || w.panels[o.panel].up) continue; const x = nx ? o.c - nx * .75 : o.u, z = nx ? o.u : o.c - nz * .75; for (const y of [LV[o.lv] + .03, o.y0 + .03]) if (w.bodyFree(x, y, z, HGT[1])) { p.rappel = null; startVault(p, x, y, z, .25, .7); return 'window'; } }
  return false;
}
// ------------------------------------------------------------------ navigation grid
const NC = .5, NX = Math.floor((BOUNDS.x1 - BOUNDS.x0) / NC), NZ = Math.floor((BOUNDS.z1 - BOUNDS.z0) / NC), NN = NX * NZ, NT = NN * NL;
export class Nav {
  constructor(w) {
    this.w = w; this.ok = new Uint8Array(NT); this.out = new Uint8Array(NT); this.barr = new Int16Array(NT).fill(-1); this.g = new Float64Array(NT); this.from = new Int32Array(NT); this.seen = new Uint32Array(NT); this.tag = 0; this.links = new Map();
    for (let l = 0; l < NL; l++) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = BOUNDS.x0 + (i + .5) * NC, z = BOUNDS.z0 + (j + .5) * NC; if (l !== 1 && !insideXZ(x, z, 7)) continue; this.test(l * NN + j * NX + i, x, z, LV[l]); }
    for (const o of w.openings) if (o.panel >= 0 && o.kind !== 'win') this.cells(o.axis === 'x' ? o.c - .35 : o.u0, o.axis === 'x' ? o.u0 : o.c - .35, o.axis === 'x' ? o.c + .35 : o.u1, o.axis === 'x' ? o.u1 : o.c + .35, o.lv, k => { this.barr[k] = o.panel; });
    for (const s of STAIRS) { const dir = Math.sign(s.hi - s.lo), zc = (s.z0 + s.z1) / 2, a = this.near(s.lo - dir * .45, LV[s.lv], zc), b = this.near(s.hi + dir * .45, LV[s.lv + 1], zc); if (a < 0 || b < 0) continue; for (const [m, n] of [[a, b], [b, a]]) { if (!this.links.has(m)) this.links.set(m, []); this.links.get(m).push(n); } }
  }
  test(k, x, z, y) { const w = this.w; this.out[k] = insideXZ(x, z) && y < 6 ? 0 : 1; this.ok[k] = !w.blocked(x - .24, y + .06, z - .24, x + .24, y + 1.7, z + .24, 'nav') && w.blocked(x - .1, y - .15, z - .1, x + .1, y - .02, z + .1) ? 1 : 0; }
  cells(x0, z0, x1, z1, l, f) { const i0 = Math.max(0, Math.floor((x0 - BOUNDS.x0) / NC)), i1 = Math.min(NX - 1, Math.floor((x1 - BOUNDS.x0) / NC)), j0 = Math.max(0, Math.floor((z0 - BOUNDS.z0) / NC)), j1 = Math.min(NZ - 1, Math.floor((z1 - BOUNDS.z0) / NC)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(l * NN + j * NX + i, BOUNDS.x0 + (i + .5) * NC, BOUNDS.z0 + (j + .5) * NC); }
  refresh(o, l) { this.cells(o.x0 - .5, o.z0 - .5, o.x1 + .5, o.z1 + .5, l, (k, x, z) => this.test(k, x, z, LV[l])); }
  list(x0, z0, x1, z1, l) { const r = []; this.cells(x0, z0, x1 - .01, z1 - .01, l, k => { if (this.ok[k]) r.push(this.pos(k)); }); return r; }
  lvl(y) { return y < -1.4 ? 0 : y < 1.8 ? 1 : y < 5 ? 2 : 3; }
  pos(k) { const l = Math.floor(k / NN), r = k % NN; return { x: BOUNDS.x0 + (r % NX + .5) * NC, y: LV[l], z: BOUNDS.z0 + (Math.floor(r / NX) + .5) * NC }; }
  near(x, y, z, rad = 6) { const l = this.lvl(y), ci = Math.floor((x - BOUNDS.x0) / NC), cj = Math.floor((z - BOUNDS.z0) / NC); let best = -1, bd = 1e9; for (let r = 0; r <= rad; r++) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = ci + i, b = cj + j; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const k = l * NN + b * NX + a; if (!this.ok[k]) continue; const p = this.pos(k), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = k; } } if (best >= 0) return best; } return best; }
  path(a, b, { softCost = 4, inside = false } = {}) {
    const s = this.near(a.x, a.y, a.z), e = this.near(b.x, b.y, b.z); if (s < 0 || e < 0) return null; const tag = ++this.tag, { g, from, seen } = this, ep = this.pos(e), heap = [], F = [];
    const push = (k, f) => { let i = heap.length; heap.push(k); F.push(f); while (i) { const q = (i - 1) >> 1; if (F[q] <= f) break; heap[i] = heap[q]; F[i] = F[q]; i = q; } heap[i] = k; F[i] = f; };
    const pop = () => { const r = heap[0], k = heap.pop(), f = F.pop(), n = heap.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && F[c + 1] < F[c]) c++; if (F[c] >= f) break; heap[i] = heap[c]; F[i] = F[c]; i = c; } heap[i] = k; F[i] = f; } return r; };
    const hh = k => { const p = this.pos(k); return Math.hypot(p.x - ep.x, p.z - ep.z) + Math.abs(p.y - ep.y) * 1.2; };
    g[s] = 0; seen[s] = tag; from[s] = -1; push(s, hh(s)); let it = 0;
    while (heap.length && it++ < 70000) {
      const k = pop(); if (k === e) { const out = []; for (let q = e; q >= 0; q = from[q]) out.push(this.pos(q)); return out.reverse(); }
      const r = k % NN, i = r % NX, j = Math.floor(r / NX), base = k - r, gk = g[k];
      const go = (n, c) => { if (!this.ok[n]) return; const bp = this.barr[n]; if (bp >= 0 && this.w.panels[bp].up) c += softCost; if (inside && this.out[n]) c += 40; const v = gk + c; if (seen[n] === tag && g[n] <= v) return; seen[n] = tag; g[n] = v; from[n] = k; push(n, v + hh(n)); };
      const L = i > 0, Rr = i < NX - 1, U = j > 0, Dn = j < NZ - 1; if (L) go(base + r - 1, .5); if (Rr) go(base + r + 1, .5); if (U) go(base + r - NX, .5); if (Dn) go(base + r + NX, .5);
      if (L && U && this.ok[base + r - 1] && this.ok[base + r - NX]) go(base + r - NX - 1, .71); if (Rr && U && this.ok[base + r + 1] && this.ok[base + r - NX]) go(base + r - NX + 1, .71); if (L && Dn && this.ok[base + r - 1] && this.ok[base + r + NX]) go(base + r + NX - 1, .71); if (Rr && Dn && this.ok[base + r + 1] && this.ok[base + r + NX]) go(base + r + NX + 1, .71);
      const lk = this.links.get(k); if (lk) for (const n of lk) go(n, 5.5);
    }
    return null;
  }
}
