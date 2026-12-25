// Host-authoritative match. Humans own their own movement; everything that hurts, breaks or scores is decided here.
import { ATK, DEF, RULES, WEAPONS, SECOND, OPS, OP, EYE, USE } from './data.js';
import { SITES, SPAWNS, ROOMS, LV, W, D, insideXZ, inside } from './map.js';
import { World, Nav, newBody, movePlayer, eyeOf, dirOf, clamp, dist3, wrap, SOLID, EMPTY, GLASS, PORT } from './world.js';
import { Acoustics } from './acoustics.js';
import { Bot, Team } from './bots.js';
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
export const ELECTRONIC = new Set(['drone', 'zdrone', 'eye', 'cam', 'damp', 'inter', 'rail', 'trip', 'bell']);
export const ENT_R = { drone: .16, zdrone: .16, cam: .15, eye: .1, damp: .16, inter: .17, rail: .16, trip: .13, bell: .13, shard: .14, tangle: .13, wire: 0, breach: .2, lance: .3, drill: .2, bolt: .1, satchel: .14, uplink: 0 };

// World-changing events are applied by this one function on every peer
export function applyWorld(w, e) {
  if (e.e === 'carve') for (const c of e.c) w.carve(w.panels[c[0]], c[1], c[2], c[3], c[4], c[5]);
  else if (e.e === 'fill') { const p = w.panels[e.p]; p.reinf = e.r || 0; w.fill(p, e.v); if (p.kind === 'barr' && e.v && w.openings[p.opening].kind === 'door') { for (let j = 0; j < 3; j++) for (let i = 4; i < 8; i++) p.m[j * p.nu + i] = 0; w.onPanel && w.onPanel(p); } }
  else if (e.e === 'glass') w.glass(w.panels[e.p], e.u, e.v, e.s); else if (e.e === 'cg') w.crack(w.panels[e.p], e.u, e.v, e.k); else if (e.e === 'eject') w.unglass(w.panels[e.p]);
  else if (e.e === 'box') w.addBox({ ...e.b }); else if (e.e === 'unbox') w.removeBox(e.id); else if (e.e === 'reset') { w.reset(); for (const o of w.openings) if (o.ext && o.panel >= 0) applyWorld(w, { e: 'fill', p: o.panel, v: SOLID }); }
}
export function moveDrone(w, d, i, dt) {
  const f = i.f || 0, s = i.s || 0, l = Math.max(1, Math.hypot(f, s)), sp = 4.6, sn = Math.sin(d.yaw), cs = Math.cos(d.yaw), a = Math.min(1, dt * 7); d.vx += ((-sn * f + cs * s) / l * sp - d.vx) * a; d.vz += ((-cs * f - sn * s) / l * sp - d.vz) * a; d.vy -= 13 * dt;
  // Coyote time and a short input buffer: a press just before landing or just after an edge still counts.
  d.air = d.ground ? 0 : (d.air ?? 1) + dt; d.want = i.jump ? .16 : Math.max(0, (d.want || 0) - dt); if (d.want > 0 && d.air < .1) { d.vy = 5; d.want = 0; d.air = 1; d.hop = 1; }
  const free = (x, y, z) => !w.blocked(x - .12, y + .02, z - .12, x + .12, y + .16, z + .12), n = 3; let g = 0;
  for (let q = 0; q < n; q++) {
    const x = d.x + d.vx * dt / n, z = d.z + d.vz * dt / n, st = d.air < .1; if (free(x, d.y, d.z)) d.x = x; else if (st && free(x, d.y + .22, d.z)) { d.x = x; d.y += .22; } else d.vx = 0; if (free(d.x, d.y, z)) d.z = z; else if (st && free(d.x, d.y + .22, z)) { d.z = z; d.y += .22; } else d.vz = 0;
    const y = d.y + d.vy * dt / n; if (free(d.x, y, d.z)) d.y = y; else { if (d.vy < 0) { g = 1; if (d.vy < -2.5) d.land = -d.vy; } d.vy = 0; }
  }
  d.ground = g;
}
const inRoom = (r, b) => { const y = LV[r.lv]; return b.x > r.x0 && b.x < r.x1 && b.z > r.z0 && b.z < r.z1 && Math.abs(b.y - y) < 1.2; };
export const inSite = (site, b) => inRoom(ROOMS[SITES[site].ra], b) || inRoom(ROOMS[SITES[site].rb], b);
// What would holding F do right now? Shared by HUD prompts, bots and the host.
export function interaction(c, p) {
  const b = p.b; if (!p.alive || p.down || b.vault) return null; const w = c.world, act = c.phase === 'action' || c.phase === 'prep'; if (!act) return null;
  if (b.rappel) return null;
  for (const q of c.players) if (q !== p && q.team === p.team && q.alive && q.down && dist3(q.b, b) < 1.6) return { k: 'revive', id: q.i, t: RULES.revive, label: 'Revive ' + q.name };
  const up = c.uplink; if (up && up.planted && p.team === DEF && dist3(up, b) < 1.6) return { k: 'disarm', id: 0, t: RULES.disarm, label: 'Disable uplink' };
  if (c.phase === 'action' && p.team === ATK && up) { if (!up.planted && up.carrier < 0 && dist3(up, b) < 1.6) return { k: 'pickup', id: 0, t: .2, label: 'Pick up uplink' }; if (up.carrier === p.i && inSite(c.site, b)) return { k: 'plant', id: 0, t: RULES.plant, label: 'Plant uplink' }; }
  const e = eyeOf(b), d = dirOf(b.yaw, b.pitch), h = w.ray(e.x, e.y, e.z, d[0], d[1], d[2], 2.1);
  if (p.team === DEF && h && h.panel && h.panel.reinforceable && !h.panel.reinf && p.reinf > 0) { let n = 0; for (const x of h.panel.m) if (x) n++; if (n > h.panel.m.length * .6 && !h.panel.m.includes(GLASS)) return { k: 'reinforce', id: h.panel.id, t: RULES.reinforce, label: h.panel.kind === 'hatch' ? 'Reinforce hatch' : 'Reinforce wall' }; }
  for (const o of w.openings) { if (o.panel < 0 || Math.abs(o.y0 - (o.kind === 'win' ? .9 : 0) - b.y) > .5) continue; const x = o.axis === 'x' ? o.c : o.u, z = o.axis === 'x' ? o.u : o.c, dx = x - b.x, dz = z - b.z, r = Math.hypot(dx, dz); if (r > 1.6 || r < .35 || (dx * d[0] + dz * d[2]) / r < .6 * Math.hypot(d[0], d[2])) continue; const P = w.panels[o.panel]; if (!P.up) return { k: 'barricade', id: P.id, t: RULES.barricade, label: 'Barricade' }; if (p.team === DEF) return { k: 'unbar', id: P.id, t: RULES.unbar, label: 'Tear down barricade' }; }
  return null;
}
function segHit(o, d, a, b, r) { // ray vs capsule, approximate entry distance
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = o[0] - a[0], wy = o[1] - a[1], wz = o[2] - a[2], B = d[0] * ux + d[1] * uy + d[2] * uz, C = ux * ux + uy * uy + uz * uz, D1 = d[0] * wx + d[1] * wy + d[2] * wz, E = ux * wx + uy * wy + uz * wz, den = C - B * B; let s = den > 1e-6 ? (E - B * D1) / den : 0; s = clamp(s, 0, 1); const t = s * B - D1; if (t < 0) return -1; const x = wx + d[0] * t - ux * s, y = wy + d[1] * t - uy * s, z = wz + d[2] * t - uz * s, q = x * x + y * y + z * z; return q > r * r ? -1 : Math.max(0, t - Math.sqrt(r * r - q));
}
export function hitBody(o, d, b) {
  const sn = Math.sin(b.yaw), cs = Math.cos(b.yaw), L = (b.lean || 0) * .42, hx = b.x + cs * L, hz = b.z - sn * L; let parts;
  if (b.stance === 2) { const bx = sn, bz = cs; parts = [['head', [hx, b.y + b.h, hz], [hx, b.y + b.h - .04, hz], .15], ['body', [hx + bx * .25, b.y + .2, hz + bz * .25], [b.x + bx * .85, b.y + .18, b.z + bz * .85], .22], ['limb', [b.x + bx * .9, b.y + .14, b.z + bz * .9], [b.x + bx * 1.6, b.y + .1, b.z + bz * 1.6], .16]]; }
  else { const y = b.y; parts = [['head', [hx, y + b.h + .03, hz], [hx, y + b.h - .05, hz], .14], ['body', [hx * .85 + b.x * .15, y + b.h - .32, hz * .85 + b.z * .15], [b.x, y + b.h * .52, b.z], .23], ['limb', [b.x, y + b.h * .48, b.z], [b.x, y + .12, b.z], .17]]; }
  let best = null; for (const [k, p, q, r] of parts) { const t = segHit(o, d, p, q, r); if (t >= 0 && (!best || t < best.t)) best = { t, part: k }; } return best;
}

export class Sim {
  constructor(world, opts, roster, out) {
    this.world = world; this.opts = { toWin: 4, diff: 1, prep: RULES.prep, action: RULES.action, pick: RULES.pick, site: -1, ...opts }; this.out = out; this.t = 0; this.score = [0, 0]; this.round = 0; this.ents = new Map(); this.eid = 1; this.phase = 'init'; this.left = 0; this.uplink = null; this.site = 0; this.nav = new Nav(world); this.ac = new Acoustics(world); this.later = [];
    this.players = roster.map((r, i) => ({ i, name: r.name, team: r.team, side: r.team, bot: !!r.bot, peer: r.peer ?? null, op: null, prim: null, sec: null, spawn: 0, alive: false, down: false, hp: 0, max: 100, b: newBody(0, 0, 0, 0), w: 0, ads: 0, gad: 0, secN: 0, drones: 0, reinf: 0, use: false, act: null, hist: [], k: 0, d: 0, pts: 0, stun: 0, slow: 0, conc: 0, quiet: 0, tp: 0, eq: 0, ready: false, nextShot: 0, shield: false }));
    this.teams = [new Team(this, ATK), new Team(this, DEF)]; this.brains = new Map(); for (const p of this.players) if (p.bot && !this.opts.sandbox) this.brains.set(p.i, new Bot(this, p));
    this.nextRound();
  }
  toBot(p) { p.bot = true; p.peer = null; p.name += ' (bot)'; this.brains.set(p.i, new Bot(this, p)); this.roster(); }
  emit(e) { applyWorld(this.world, e); this.out(e); }
  roster() { this.emit({ e: 'roster', p: this.players.map(p => ({ i: p.i, name: p.name, team: p.team, side: p.side, bot: p.bot, peer: p.peer, op: p.op, prim: p.prim, sec: p.sec, k: p.k, d: p.d, pts: p.pts, ready: p.ready, max: p.max })) }); }
  setPhase(ph, left, x = {}) { this.phase = ph; this.left = left; this.emit({ e: 'phase', ph, left, round: this.round, score: this.score, site: this.site, ...x }); }
  nextRound() {
    this.round++; if (this.round > 1 && (this.round === 4 || this.round > 6)) for (const p of this.players) p.team = 1 - p.team;
    for (const p of this.players) { p.op = null; p.ready = false; p.alive = false; p.down = false; p.act = null; p.use = false; } this.ents.clear(); this.later = []; this.uplink = null; this.hijack = 0; this.quake = 0; this.quakeOn = 0; this.emit({ e: 'reset' }); this.ents.clear();
    this.world.map.cams.forEach(c => this.add('cam', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, team: DEF, owner: -1, label: c.n, pitch: -.3 }));
    this.site = this.opts.site >= 0 ? this.opts.site : Math.floor(Math.random() * SITES.length); this.setPhase('pick', this.opts.pick); this.roster();
  }
  pick(i, m) { const p = this.players[i]; if (this.phase !== 'pick') return; if (m.op && OP[m.op] && OP[m.op].team === p.team && !this.players.some(q => q !== p && q.team === p.team && q.op === m.op && !q.bot)) { for (const q of this.players) if (q !== p && q.op === m.op) q.op = null; p.op = m.op; p.prim = OP[m.op].prim.includes(m.prim) ? m.prim : OP[m.op].prim[0]; p.sec = OP[m.op].sec.includes(m.sec) ? m.sec : OP[m.op].sec[0]; } if (m.spawn !== undefined) p.spawn = clamp(m.spawn | 0, 0, SPAWNS.length - 1); if (m.ready) p.ready = true; this.roster(); if (this.players.every(q => q.bot || q.ready)) this.left = Math.min(this.left, 1.5); }
  deploy() {
    const slot = [0, 0], S = SITES[this.site], botSpawn = Math.floor(Math.random() * SPAWNS.length);
    for (const p of this.players) if (!p.op) { const free = OPS.filter(o => o.team === p.team && !this.players.some(q => q.team === p.team && q.op === o.id)); const o = free[Math.floor(Math.random() * free.length)]; p.op = o.id; p.prim = o.prim[p.bot ? 0 : 0]; p.sec = o.sec[Math.floor(Math.random() * 2)]; }
    for (const p of this.players) {
      const o = OP[p.op], n = slot[p.team]++; Object.assign(p, { alive: true, down: false, hp: o.hp, max: o.hp, w: 0, ads: 0, gad: o.gad.n, secN: SECOND[p.sec].n, drones: p.team === ATK ? 2 : 0, reinf: p.team === DEF ? 2 : 0, stun: 0, slow: 0, conc: 0, quiet: 0, outT: 0, hist: [], act: null, use: false, shield: p.op === 'bulwark', regen: 0 });
      let x, y, z, yaw; if (p.team === ATK) { const s = SPAWNS[p.bot ? (n % 2 ? botSpawn : (botSpawn + 1) % SPAWNS.length) : p.spawn]; const a = (n - 2) * 1.2; x = s.x + Math.cos(s.yaw) * a; z = s.z - Math.sin(s.yaw) * a; y = .02; yaw = s.yaw; }
      else { const q = n % 2 ? S.b : S.a; const k = this.nav.near(q[0] + [0, 0, 1.2, -1.2, 0][n], q[1], q[2] + [0, 0, .6, .6, 1.4][n]), v = this.nav.pos(k); x = v.x; y = v.y; z = v.z; yaw = n * 1.3; }
      p.b = newBody(x, y, z, yaw); p.tp++; this.emit({ e: 'tp', i: p.i, x: r3(x), y: r3(y), z: r3(z), yaw: r3(yaw), n: p.tp });
      if (p.team === ATK) { const outX = clamp(x, -4, W + 4), outZ = clamp(z, -4, D + 4); this.launchDrone(p, 'drone', outX + (n - 2) * .5, .1, outZ); }
    }
    this.roster(); this.nav = new Nav(this.world); this.setPhase('prep', this.opts.prep); for (const t of this.teams) t.newRound(); for (const b of this.brains.values()) b.newRound();
  }
  // ---- entities
  add(type, o) { const e = { id: this.eid++, type, off: 0, x: 0, y: 0, z: 0, yaw: 0, n: [0, 1, 0], hp: 1, born: this.t, ...o }; this.ents.set(e.id, e); this.emit({ e: 'add', ent: { id: e.id, type, owner: e.owner, team: e.team, x: r3(e.x), y: r3(e.y), z: r3(e.z), yaw: r3(e.yaw), pitch: e.pitch, n: e.n, kind: e.kind, label: e.label, ax: e.ax, w: e.w, ch: e.ch } }); return e; }
  del(e, fx) { if (!this.ents.has(e.id)) return; this.ents.delete(e.id); if (e.boxId) this.emit({ e: 'unbox', id: e.boxId }); this.emit({ e: 'del', id: e.id, fx, x: r2(e.x), y: r2(e.y), z: r2(e.z) }); }
  launchDrone(p, type, x, y, z) { return this.add(type, { x, y, z, yaw: p.b.yaw, owner: p.i, team: p.team, vx: 0, vy: 0, vz: 0, ch: type === 'zdrone' ? 3 : 0 }); }
  jammed(e, r = 2.8) { for (const j of this.ents.values()) if (j.type === 'damp' && j.off < this.t && dist3(j, e) < r) return true; return false; }
  // ---- damage
  hurt(q, dmg, by, o = {}) {
    if (!q.alive || this.phase !== 'action') return; const a = by >= 0 ? this.players[by] : null, armor = [1, .82, .91, 1][OP[q.op].speed]; if (o.part === 'head') dmg = q.down ? 200 : 999; else dmg *= armor * (o.part === 'limb' ? .75 : 1); dmg = Math.max(1, Math.round(dmg)); q.hp -= dmg; q.hurtT = this.t; q.lastBy = by; const br = this.brains.get(q.i); if (br && a) br.onHurt(a);
    this.emit({ e: 'hurt', i: q.i, by, d: Math.min(dmg, 200), part: o.part, x: a ? r2(a.b.x) : r2(o.x ?? q.b.x), z: a ? r2(a.b.z) : r2(o.z ?? q.b.z) });
    if (q.hp > 0) return; if (!q.down && o.part !== 'head' && q.hp > -40 && this.players.some(z => z !== q && z.team === q.team && z.alive && !z.down)) { q.down = true; q.hp = RULES.bleed; q.act = null; q.downBy = by; if (a && a.team !== q.team) a.pts += 50; this.dropUplink(q); this.emit({ e: 'down', i: q.i, by }); return; }
    this.kill(q, by, o);
  }
  kill(q, by, o = {}) { if (!q.alive) return; q.alive = false; q.down = false; q.d++; q.act = null; const a = by >= 0 ? this.players[by] : null; if (a && a !== q) { if (a.team !== q.team) { a.k++; a.pts += 100 + (o.part === 'head' ? 25 : 0); } else a.pts -= 100; } this.dropUplink(q); this.emit({ e: 'kill', i: q.i, by, w: o.w || '', head: o.part === 'head' ? 1 : 0 }); this.roster(); }
  dropUplink(q) { if (this.uplink && this.uplink.carrier === q.i) { this.uplink = { carrier: -1, planted: false, x: q.b.x, y: q.b.y, z: q.b.z }; this.upl(); } }
  upl() { const u = this.uplink; this.emit({ e: 'uplink', u: u && { carrier: u.carrier, planted: u.planted, x: r2(u.x || 0), y: r2(u.y || 0), z: r2(u.z || 0), left: u.left } }); }
  stun(q, kind, dur) { q[kind === 'flash' ? 'stun' : 'conc'] = this.t + dur; this.emit({ e: 'stun', i: q.i, kind, dur: r2(dur) }); }
  explode(x, y, z, r, dmg, by, { carve = 0, power = 2, fx = 'boom' } = {}) {
    this.emit({ e: 'boom', x: r2(x), y: r2(y), z: r2(z), r, fx });
    if (carve) { const out = []; this.world.blastPanels(x, y, z, carve, power, out); if (out.length) { this.emit({ e: 'carve', c: out }); this.opened(out); } }
    for (const q of this.players) { if (!q.alive) continue; const c = { x: q.b.x, y: q.b.y + q.b.h * .6, z: q.b.z }, d = Math.hypot(c.x - x, c.y - y, c.z - z); if (d > r) continue; if (!this.world.los({ x, y: y + .12, z }, c, false)) continue; if (q.shield && this.facing(q, { x, z }) > .5) continue; this.hurt(q, dmg * (1 - Math.max(0, d - .8) / r), by, { w: fx, x, z }); }
    for (const e of [...this.ents.values()]) if (e.type !== 'proj' && e.type !== 'smoke' && Math.hypot(e.x - x, e.y - y, e.z - z) < Math.min(r, 2.2)) this.del(e, 'spark');
    this.noise(x, y, z, 30, by);
  }
  facing(q, p) { const dx = p.x - q.b.x, dz = p.z - q.b.z, l = Math.hypot(dx, dz) || 1; return (-Math.sin(q.b.yaw) * dx - Math.cos(q.b.yaw) * dz) / l; }
  noise(x, y, z, r, by) { const s = { x, y: y + .4, z }; for (const b of this.brains.values()) if (b.p.alive && b.p.i !== by && Math.hypot(x - b.p.b.x, y - b.p.b.y, z - b.p.b.z) < r) b.hear(s, r, by); }
  opened(c) { for (const q of c) if (q[4] >= 2) { const p = this.world.panels[q[0]]; if (p.kind !== 'floor') this.nav.refresh(p, p.lv); } }
  carveWall(p, u, v, r, pow, sq = 1) { const c = this.world.panels.filter(q => q.up && q.axis === p.axis && q.kind === p.kind && Math.abs(q.c - p.c) < .01 && q.lv === p.lv && q.u1 > u - r && q.u0 < u + r).map(q => [q.id, r2(u), r2(v), r, pow, sq]); this.emit({ e: 'carve', c }); this.opened(c); }
  // ---- weapons
  shot(i, m) {
    const p = this.players[i]; if (!p.alive || p.down || this.phase !== 'action' && !(this.phase === 'prep' && p.team === DEF)) return; const id = m.w ? OP[p.op].side : p.prim, W0 = WEAPONS[id]; if (!W0 || this.t < p.nextShot - .06) return; p.nextShot = this.t + 60 / W0.rpm * .8; p.quiet = Math.min(p.quiet, this.t); const o = m.o, rt = clamp(m.rt ?? this.t, this.t - .4, this.t), hs = [], cv = []; this.thru = [];
    if (Math.hypot(o[0] - p.b.x, o[1] - p.b.y - p.b.h, o[2] - p.b.z) > 2) return;
    for (const d of m.d.slice(0, W0.pellets || 1)) hs.push(this.bullet(p, o, d, W0, id, rt, cv)); if (cv.length) this.emit({ e: 'carve', c: cv }); this.emit({ e: 'shot', i, w: id, o: o.map(r2), h: hs, p: this.thru.length ? this.thru : undefined }); this.noise(p.b.x, p.b.y, p.b.z, W0.quiet ? 11 : 32, i);
  }
  past(q, t) { const h = q.hist; for (let k = h.length - 1; k > 0; k--) if (h[k - 1].t <= t) { const a = h[k - 1], b = h[k], f = clamp((t - a.t) / Math.max(1e-3, b.t - a.t), 0, 1); return { ...b, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, h: a.h + (b.h - a.h) * f }; } return q.b; }
  bullet(p, o, d, wp, id, rt, cv) {
    let dmg = wp.dmg, t = 0; const skip = new Set(), max = 90, bodies = this.players.filter(q => q !== p && q.alive).map(q => [q, hitBody(o, d, this.past(q, rt))]).filter(x => x[1]).sort((a, b) => a[1].t - b[1].t);
    let ent = null; for (const e of this.ents.values()) { if (e.type === 'port') { const s = segHit(o, d, [e.x + e.n[0] * .13 - (e.ax === 'z' ? .12 : 0), e.y - PORT.b - .1, e.z + e.n[2] * .13 - (e.ax === 'x' ? .12 : 0)], [e.x + e.n[0] * .13 + (e.ax === 'z' ? .12 : 0), e.y - PORT.b - .1, e.z + e.n[2] * .13 + (e.ax === 'x' ? .12 : 0)], .075); if (s >= 0 && (!ent || s < ent.t)) ent = { t: s, e }; continue; } const R = ENT_R[e.type]; if (!R || (e.owner === p.i && e.type !== 'drone')) continue; const s = segHit(o, d, [e.x, e.y + .05, e.z], [e.x, e.y + .08, e.z], R); if (s >= 0 && (!ent || s < ent.t)) ent = { t: s, e }; }
    for (let n = 0; n < 7; n++) {
      const h = this.world.ray(o[0], o[1], o[2], d[0], d[1], d[2], max, { skip }), ht = h ? h.t : max, B = bodies[0];
      if (ent && ent.t < ht && (!B || ent.t < B[1].t)) { if (ent.e.type === 'port') { this.eject(ent.e); return this.at(o, d, ent.t, 'metal'); } if (ent.e.team !== p.team && !['wire'].includes(ent.e.type)) { p.pts += 10; this.del(ent.e, 'spark'); } return this.at(o, d, ent.t, 'metal'); }
      if (B && B[1].t < ht) { const [q, hb] = B, dd = hb.t, fall = dd < wp.fall[0] ? 1 : dd > wp.fall[1] ? wp.fall[2] : 1 - (1 - wp.fall[2]) * (dd - wp.fall[0]) / (wp.fall[1] - wp.fall[0]); if (q.shield && !q.down && q.b.stance < 2 && (q.b.yaw, this.facing(q, p.b) > .45) && !(q.ads > .5 && hb.part === 'head')) return this.at(o, d, hb.t, 'metal'); this.hurt(q, dmg * fall, p.i, { part: wp.pellets && hb.t > 5 && hb.part === 'head' ? 'body' : hb.part, w: id }); return this.at(o, d, hb.t, 'flesh'); }
      if (!h) return this.at(o, d, max, 'air');
      if (h.panel) { const P = h.panel; if (h.cell === GLASS) { const [u, v] = this.world.uv(P, h.x, h.y, h.z); this.emit({ e: 'cg', p: P.id, u: r2(u), v: r2(v), k: .06, x: r2(h.x), y: r2(h.y), z: r2(h.z) }); return this.at(o, d, h.t, 'glass', h.n); } if (P.reinf) return this.at(o, d, h.t, 'metal', h.n); if (P.kind !== 'hatch') { const [u, v] = this.world.uv(P, h.x, h.y, h.z), c = [P.id, r2(u), r2(v), wp.hole, 1, Math.round(wp.wear * (wp.pellets ? clamp(1.3 - h.t / 8, .15, 1) : 1))]; cv.push(c); } this.thru.push(this.at(o, d, h.t, P.kind === 'barr' || P.kind === 'hatch' ? 'plank' : P.kind === 'floor' ? 'wood' : 'plaster', h.n)); dmg *= P.kind === 'barr' ? .85 : .7; skip.add(P); if (t === 0) t = h.t; }
      else { if (h.box.pen && h.t1 - h.t < 1.3) { dmg *= .5; this.thru.push(this.at(o, d, h.t, h.box.mat, h.n)); skip.add(h.box); if (!t) t = h.t; } else return this.at(o, d, h.t, h.box.mat, h.n); }
      if (dmg < 5) return this.at(o, d, h.t, 'plaster', h.n);
    } return this.at(o, d, max, 'air');
  }
  at(o, d, t, s, n) { return [r2(o[0] + d[0] * t), r2(o[1] + d[1] * t), r2(o[2] + d[2] * t), s, n || 0]; }
  melee(i, ram) {
    const p = this.players[i]; if (!p.alive || p.down || this.t < (p.nextMelee || 0)) return; p.nextMelee = this.t + .55; const e = eyeOf(p.b), d = dirOf(p.b.yaw, p.b.pitch), o = [e.x, e.y, e.z]; let h = this.world.ray(...o, ...d, ram ? 1.9 : 1.5); const ht = h ? h.t : 1.6; this.emit({ e: 'melee', i, ram: ram ? 1 : 0 }); this.noise(e.x, e.y, e.z, ram ? 18 : 9, i);
    for (const q of this.players) if (q !== p && q.alive && q.team !== p.team && this.phase === 'action') { const b = hitBody(o, d, { ...q.b }); if (b && b.t < Math.min(ht, 1.5)) { this.hurt(q, 999, i, { w: 'melee', part: 'head' }); return; } }
    for (const x of [...this.ents.values()]) if (x.team !== p.team && !['proj', 'smoke', 'cam', 'port'].includes(x.type) && Math.hypot(x.x - e.x - d[0], x.y - e.y - d[1], x.z - e.z - d[2]) < 1.1) { x.hp -= x.type === 'wire' ? .5 : 1; if (x.hp <= 0) this.del(x, 'spark'); return; }
    if (!h || !h.panel || h.panel.kind !== 'barr') for (const q of this.world.openings) { // swings connect with a barricade even through its holes
      const P = q.panel >= 0 && this.world.panels[q.panel]; if (!P || !P.up) continue; const D0 = q.axis === 'x' ? d[0] : d[2], tt = (q.c - (q.axis === 'x' ? e.x : e.z)) / (D0 || 1e-9); if (tt < 0 || tt > 1.6 || (h && h.t < tt - .1)) continue; const u = (q.axis === 'x' ? e.z + d[2] * tt : e.x + d[0] * tt), v = e.y + d[1] * tt; if (u < q.u0 || u > q.u1 || v < q.y0 || v > q.y1) continue;
      h = { panel: P, x: e.x + d[0] * tt, y: v, z: e.z + d[2] * tt }; break; }
    if (h && h.box && !ram) this.emit({ e: 'thud', x: r2(h.x), y: r2(h.y), z: r2(h.z), m: h.box.mat }); if (!h || !h.panel) return; const P = h.panel, [u, v] = this.world.uv(P, h.x, h.y, h.z);
    if (h.cell === GLASS && !(ram && !P.reinf)) { this.emit({ e: 'cg', p: P.id, u: r2(u), v: r2(v), k: 1, x: r2(h.x), y: r2(h.y), z: r2(h.z) }); this.noise(h.x, h.y, h.z, 16, i); return; }
    if (ram) { if (P.reinf) { this.emit({ e: 'clang', x: r2(h.x), y: r2(h.y), z: r2(h.z) }); return; } p.gad--; if (P.kind === 'soft') this.carveWall(P, u, P.axis === 'y' ? v : Math.max(v, P.v0 + .5), .62, 2, 0); else this.emit({ e: 'carve', c: [[P.id, r2(u), r2(v), P.kind === 'floor' ? .8 : 2, 2]] }); this.nav.refresh(P, P.lv); return; }
    if (P.kind === 'barr') { P.hp--; if (P.hp <= 0) this.emit({ e: 'fill', p: P.id, v: EMPTY }); else this.emit({ e: 'carve', c: [[P.id, r2(u), r2(v), .24, 1.5]] }); this.emit({ e: 'crack', x: r2(h.x), y: r2(h.y), z: r2(h.z) }); }
    else if (P.reinf) this.emit({ e: 'clang', x: r2(h.x), y: r2(h.y), z: r2(h.z) }); else if (P.kind === 'soft') this.emit({ e: 'carve', c: [[P.id, r2(u), r2(v), .14, 1.5]] }); else this.emit({ e: 'thud', x: r2(h.x), y: r2(h.y), z: r2(h.z), m: 'wood' });
  }
  eject(e) { const P = this.world.panels[e.panel]; this.emit({ e: 'eject', p: P.id, x: r2(e.x), y: r2(e.y), z: r2(e.z) }); this.noise(e.x, e.y, e.z, 20, -1); this.del(e); }
  // Announce a gadget as it is being readied, so everyone sees and hears the wind-up. Bots wait for it too.
  ready(i, s) { const p = this.players[i], id = s === 'g' ? OP[p.op].gad.id : p.sec; if (p.alive && !p.down) this.emit({ e: 'gs', i, id }); return id; }
  windup(i, m) { const p = this.players[i], id = this.ready(i, m.s), [d, k] = USE[id]; p.busy = this.t + d; this.later.push({ t: this.t + d * k, f: () => { if (p.alive && !p.down) this.gadget(i, m); } }); return d; }
  // ---- gadgets. slot 'g' unique, 's' secondary
  gadget(i, m) {
    const p = this.players[i], O = OP[p.op]; if (!p.alive || p.down || !(this.phase === 'action' || (this.phase === 'prep' && p.team === DEF)) || this.t < (p.nextGad || 0)) return; const g = m.s === 'g', id = g ? O.gad.id : p.sec, left = g ? p.gad : p.secN; if (left <= 0) return; const use = () => { g ? p.gad-- : p.secN--; p.nextGad = this.t + .5; };
    const e = eyeOf(p.b), d = m.d || dirOf(p.b.yaw, p.b.pitch), h = this.world.ray(e.x, e.y, e.z, ...d, 2.4), own = { owner: i, team: p.team }, W1 = this.world;
    const onto = (type, x = {}) => { if (!h) return false; const P = h.panel; this.add(type, { ...own, x: h.x + h.n[0] * .03, y: h.y + h.n[1] * .03, z: h.z + h.n[2] * .03, n: h.n, yaw: p.b.yaw, panel: P ? P.id : -1, ...x }); use(); return true; };
    const toss = (kind, sp, fuse, stick) => { this.add('proj', { ...own, kind, x: e.x + d[0] * .3, y: e.y + d[1] * .3 - .05, z: e.z + d[2] * .3, vx: d[0] * sp, vy: d[1] * sp + (sp > 20 ? 0 : 1.6), vz: d[2] * sp, fuse, stick }); use(); };
    const floorAt = r => { const f = W1.ray(p.b.x - Math.sin(p.b.yaw) * r, p.b.y + .9, p.b.z - Math.cos(p.b.yaw) * r, 0, -1, 0, 2.4); return f && !W1.blocked(f.x - .2, f.y + .05, f.z - .2, f.x + .2, f.y + .6, f.z + .2) ? f : null; };
    switch (id) {
      case 'ram': this.melee(i, true); break;
      case 'zap': if (![...this.ents.values()].some(x => x.type === 'zdrone' && x.owner === i)) { const z = this.launchDrone(p, 'zdrone', e.x + d[0] * .4, p.b.y + .5, e.z + d[2] * .4); z.vx = d[0] * 4; z.vz = d[2] * 4; use(); } break;
      case 'breach': case 'lance': if (h && h.panel && (id === 'lance' || !h.panel.reinf)) onto(id); break;
      case 'drill': if (h && (h.panel || h.box.slab)) onto('drill', { d, blow: this.t + 2.6 }); break;
      case 'pulse': toss('pulse', 11, 1.4); break; case 'frag': toss('frag', 12, 3); break; case 'smoke': toss('smoke', 11, 1.3); break; case 'stun': toss('stun', 12, 1.5); break; case 'impact': toss('impact', 13, 9); break;
      case 'bolt': toss('bolt', 32, 9, 1); break; case 'satchel': toss('satchel', 9, 99, 1); break; case 'tangle': case 'shard': case 'rail': case 'eye': case 'bell': toss(id, 9, 99, 1); break;
      case 'quake': if (this.quake < this.t) { use(); this.quake = this.t + 5.5; this.quakeOn = this.t + 3; this.emit({ e: 'quake', by: i }); } break;
      case 'glare': { use(); this.emit({ e: 'glare', i }); for (const q of this.players) if (q.team !== p.team && q.alive && dist3(q.b, p.b) < 6.5 && this.facing(p, q.b) > .75 && W1.los(e, eyeOf(q.b)) && this.facing(q, p.b) > .1) this.stun(q, 'flash', 2.8); break; }
      case 'hijack': use(); this.hijack = this.t + 15; this.emit({ e: 'hijack', dur: 15 }); break;
      case 'trip': { let o = null, bd = 1.8; for (const q of W1.openings) { const c = { x: q.axis === 'x' ? q.c : q.u, y: q.y0 - (q.kind === 'win' ? .9 : 0), z: q.axis === 'x' ? q.u : q.c }, k = dist3(c, p.b); if (k < bd && q.kind !== 'arch' && this.facing(p, c) > .3 && ![...this.ents.values()].some(x => x.type === 'trip' && x.op === q.id)) { bd = k; o = q; } } if (o) { const s = o.axis === 'x' ? Math.sign(p.b.x - o.c) || 1 : Math.sign(p.b.z - o.c) || 1; this.add('trip', { ...own, op: o.id, x: o.axis === 'x' ? o.c + s * .14 : o.u0 + .08, z: o.axis === 'x' ? o.u0 + .08 : o.c + s * .14, y: o.y0 + .35, n: o.axis === 'x' ? [0, 0, 1] : [1, 0, 0], ax: o.axis, w: o.u1 - o.u0 }); use(); } break; }
      case 'damp': case 'inter': { const f = floorAt(.8); if (f) { this.add(id, { ...own, x: f.x, y: f.y + .02, z: f.z, yaw: p.b.yaw, ch: id === 'inter' ? 2 : 0 }); use(); } break; }
      case 'wire': { const f = floorAt(1.1); if (f) { this.add('wire', { ...own, x: f.x, y: f.y, z: f.z, yaw: p.b.yaw }); use(); } break; }
      case 'shield': { const f = floorAt(.95); if (f) { const al = Math.abs(Math.sin(p.b.yaw)) > .7, hx = al ? .06 : .6, hz = al ? .6 : .06, id2 = 1e6 + this.eid; if (W1.blocked(f.x - hx, f.y + .08, f.z - hz, f.x + hx, f.y + .9, f.z + hz)) break; this.nav.refresh({ x0: f.x - hx, x1: f.x + hx, z0: f.z - hz, z1: f.z + hz }, this.nav.lvl(f.y)); this.emit({ e: 'box', b: { x0: r3(f.x - hx), x1: r3(f.x + hx), y0: r3(f.y), y1: r3(f.y + .95), z0: r3(f.z - hz), z1: r3(f.z + hz), mat: 'metal', id: id2 } }); this.add('shield', { ...own, x: f.x, y: f.y, z: f.z, yaw: al ? Math.PI / 2 : 0, boxId: id2 }); use(); } break; }
      case 'port': if (h && h.panel && h.panel.kind === 'soft' && !h.panel.garage) { const P = h.panel, [u0, v0] = W1.uv(P, h.x, h.y, h.z); if (P.u1 - P.u0 < PORT.a * 2 + .24 || P.m.includes(GLASS)) { this.emit({ e: 'tell', i, s: 'No room for a Porthole here' }); break; } const snap = (q, a, o, c) => { const n = Math.round(2 * a / c); return o + (Math.round((q - o) / c - n / 2) + n / 2) * c; }, u = snap(clamp(u0, P.u0 + PORT.a + .11, P.u1 - PORT.a - .11), PORT.a, P.u0, P.cu), v = snap(clamp(v0, P.v0 + 1.2, P.v0 + 1.6), PORT.b, P.v0, P.cv), s = P.axis === 'x' ? Math.sign(h.n[0]) : Math.sign(h.n[2]); this.emit({ e: 'glass', p: P.id, u: +u.toFixed(4), v: +v.toFixed(4), s }); this.add('port', { ...own, x: P.axis === 'x' ? P.c : u, y: v, z: P.axis === 'x' ? u : P.c, n: h.n, ax: P.axis, panel: P.id, side: s }); use(); } break;
      case 'quiet': use(); p.quiet = this.t + 10; this.emit({ e: 'quiet', i, dur: 10 }); break;
      case 'dose': { let q = null, bt = 15; for (const x of this.players) if (x !== p && x.alive && x.team === p.team) { const k = hitBody([e.x, e.y, e.z], d, x.b); if (k && k.t < bt && (!h || k.t < W1.ray(e.x, e.y, e.z, ...d, 15)?.t || true) && W1.los(e, eyeOf(x.b))) { bt = k.t; q = x; } } q = q || p; if (!q.down && q.hp >= q.max) break; use(); if (q.down) { q.down = false; q.hp = 75; this.emit({ e: 'up', i: q.i }); } else q.hp = Math.min(q.max, q.hp + 40); p.pts += 20; this.emit({ e: 'dose', i, to: q.i }); break; }
    }
  }
  detonate(i) { for (const e of [...this.ents.values()]) if (e.owner === i && ['breach', 'lance', 'satchel'].includes(e.type) && e.off < this.t && this.t - e.born > .4) { if (e.type !== 'satchel' && this.jammed(e)) { this.emit({ e: 'fizz', x: r2(e.x), y: r2(e.y), z: r2(e.z) }); continue; } if (e.type === 'lance') { if (!e.blow) { e.blow = this.t + 1.6; this.emit({ e: 'burn', id: e.id, dur: 1.6 }); } } else this.blow(e); } }
  blow(e) {
    this.ents.delete(e.id); this.emit({ e: 'del', id: e.id }); const P = e.panel >= 0 ? this.world.panels[e.panel] : null, n = e.n;
    if (e.type === 'breach' || e.type === 'lance') { const L = e.type === 'lance'; if (P && P.up) { const [u, v] = this.world.uv(P, e.x, e.y, e.z); if (P.kind === 'soft') this.carveWall(P, u, P.v0 + (L ? 1.05 : .95), L ? 1.05 : .95, L ? 3 : 2); else { this.emit({ e: 'carve', c: [[P.id, r2(u), r2(v), 1.2, L ? 3 : 2]] }); this.nav.refresh(P, P.lv); } } this.explode(e.x - n[0] * .4, e.y - n[1] * .4, e.z - n[2] * .4, 2.6, L ? 90 : 70, e.owner, { fx: L ? 'therm' : 'boom' }); }
    else if (e.type === 'satchel') this.explode(e.x + n[0] * .1, e.y + n[1] * .1 + .05, e.z + n[2] * .1, 4.2, 190, e.owner, { carve: 1.1 });
    else if (e.type === 'drill') { const T = P ? .35 : .4, x = e.x - n[0] * T, y = e.y - n[1] * T, z = e.z - n[2] * T; if (P && !P.reinf) { const [u, v] = this.world.uv(P, e.x, e.y, e.z); this.emit({ e: 'carve', c: [[P.id, r2(u), r2(v), .16, 2]] }); } this.explode(x - n[0] * .5, y - n[1] * .9, z - n[2] * .5, 4, 130, e.owner, {}); }
  }
  droneFire(i, m) { const e = this.ents.get(m.id); if (!e || e.owner !== i || e.type !== 'zdrone' || e.ch <= 0 || this.jammed(e) || this.t < (e.next || 0)) return; e.ch--; e.next = this.t + .6; const o = [e.x, e.y + .1, e.z]; let best = null; for (const x of this.ents.values()) if (x.team !== e.team && ELECTRONIC.has(x.type)) { const t = segHit(o, m.d, [x.x, x.y, x.z], [x.x, x.y + .05, x.z], .3); if (t >= 0 && t < 14 && (!best || t < best.t)) best = { t, x }; } const h = this.world.ray(...o, ...m.d, 14), end = best && (!h || h.t > best.t - .35) ? best.t : h ? h.t : 14; if (best && end === best.t) { this.del(best.x, 'spark'); this.players[i].pts += 20; } this.emit({ e: 'zap', id: e.id, o: o.map(r2), h: this.at(o, m.d, end, 'metal'), ch: e.ch }); }
  spot(i, m) { const p = this.players[i]; let o, d = m.d, src = null; if (m.id) { src = this.ents.get(m.id); if (!src || src.off > this.t) return; o = [src.x, src.y + .08, src.z]; } else { if (!p.alive) return; const e = eyeOf(p.b); o = [e.x, e.y, e.z]; } let best = null; const h = this.world.ray(...o, ...d, 60, { sight: true }), max = h ? h.t : 60; for (const q of this.players) if (q.alive && q.team !== p.team) { const b = hitBody(o, d, { ...q.b }), c = b && b.t < max; if (c && !(src && q.quiet > this.t)) best = q; } if (best) { if (this.t - (best.marked || -9) > 3) p.pts += 10; best.marked = this.t; this.mark(best, p.team, 2.5); if (src && src.type !== 'cam') this.emit({ e: 'spotted', i: best.i }); } else this.emit({ e: 'ping', team: p.team, i, x: r2(o[0] + d[0] * max), y: r2(o[1] + d[1] * max), z: r2(o[2] + d[2] * max) }); }
  mark(q, team, dur) { this.emit({ e: 'mark', i: q.i, team, dur, x: r2(q.b.x), y: r2(q.b.y + q.b.h * .7), z: r2(q.b.z) }); this.teams[team].report(q, .5); }
  // ---- messages from humans
  input(i, m) {
    const p = this.players[i]; if (!p) return;
    switch (m.k) {
      case 'pose': if (m.n !== p.tp || !p.alive || ![m.x, m.y, m.z, m.yaw, m.pitch, m.h].every(Number.isFinite)) return; Object.assign(p.b, { yaw: m.yaw, pitch: m.pitch, h: m.h, stance: m.st, lean: m.l, rappel: m.r ? {} : null, vault: m.v ? {} : null, moving: m.mv, sprint: m.sp }); if (!(this.phase === 'prep' && p.team === ATK)) { const far = Math.hypot(m.x - p.b.x, m.z - p.b.z); if (far < 4) { p.b.x = m.x; p.b.y = m.y; p.b.z = m.z; } else { p.tp++; this.emit({ e: 'tp', i, x: r3(p.b.x), y: r3(p.b.y), z: r3(p.b.z), yaw: p.b.yaw, n: p.tp }); } } p.w = m.w; p.ads = m.a; p.use = !!m.u; p.eq = m.q; if (m.dr) { const e = this.ents.get(m.dr[0]); if (e && e.owner === i && e.off < this.t && !this.jammed(e)) { e.x = m.dr[1]; e.y = m.dr[2]; e.z = m.dr[3]; e.yaw = m.dr[4]; e.pitch = m.dr[5]; e.held = this.t; } } break;
      case 'pick': this.pick(i, m); break; case 'shot': this.shot(i, m); break; case 'melee': this.melee(i); break; case 'gad': this.gadget(i, m); break; case 'gs': this.ready(i, m.s === 'g' ? 'g' : 's'); break; case 'det': if ([...this.ents.values()].some(e => e.owner === i && ['breach', 'lance', 'satchel'].includes(e.type))) { this.emit({ e: 'gs', i, id: 'det' }); this.later.push({ t: this.t + .18, f: () => p.alive && this.detonate(i) }); } break; case 'spot': this.spot(i, m); break; case 'dfire': this.droneFire(i, m); break;
      case 'dep': if (p.alive && !p.down) this.emit({ e: 'gs', i, id: 'throwd' }); break; case 'drone': if (p.alive && !p.down && p.drones > 1 && this.phase === 'action') { p.drones--; const e = eyeOf(p.b), d = dirOf(p.b.yaw, 0), n = this.launchDrone(p, 'drone', p.b.x + d[0] * .5, p.b.y + .4, p.b.z + d[2] * .5); this.emit({ e: 'ctl', i, id: n.id }); } break;
      case 'reload': this.emit({ e: 'reload', i, w: m.w }); this.noise(p.b.x, p.b.y, p.b.z, 7, i); break;
      case 'fall': this.hurt(p, clamp(m.d, 0, 60), -1, { part: 'limb' }); break; case 'chat': this.emit({ e: 'chat', i, s: String(m.s).slice(0, 120), team: m.team ? p.team : -1 }); break;
    }
  }
  finish(p, a) {
    switch (a.k) {
      case 'revive': { const q = this.players[a.id]; q.down = false; q.hp = 40; p.pts += 50; this.emit({ e: 'up', i: q.i }); break; }
      case 'reinforce': p.reinf--; p.pts += 10; this.emit({ e: 'fill', p: a.id, v: SOLID, r: 1, by: p.i }); break;
      case 'barricade': this.emit({ e: 'fill', p: a.id, v: SOLID, by: p.i }); break; case 'unbar': this.emit({ e: 'fill', p: a.id, v: EMPTY }); break;
      case 'pickup': this.uplink = { carrier: p.i, planted: false }; this.upl(); break;
      case 'plant': { const b = p.b; this.uplink = { carrier: -1, planted: true, x: b.x - Math.sin(b.yaw) * .5, y: b.y, z: b.z - Math.cos(b.yaw) * .5, left: RULES.fuse }; p.pts += 100; this.left = RULES.fuse; this.upl(); this.setPhase('action', RULES.fuse, { planted: 1 }); break; }
      case 'disarm': p.pts += 100; this.uplink.dead = true; this.endRound(DEF, 'Uplink disabled'); break;
    }
  }
  endRound(team, why) { if (this.phase !== 'action') return; const w = this.players.find(p => p.team === team).side; this.score[w]++; for (const p of this.players) { p.act = null; if (p.team === team) p.pts += 50; } const over = this.score[w] >= this.opts.toWin; this.roster(); this.over = over; this.setPhase('end', over ? 10 : RULES.end, { win: team, side: w, why, over }); }
  // ---- main tick
  tick(dt) {
    this.t += dt; this.left -= dt; const T = this.t; if (this.opts.sandbox) this.range();
    if (this.phase === 'pick') { if (this.left <= 0) this.deploy(); return; }
    if (this.phase === 'end') { if (this.left <= 0) { if (this.over) { this.setPhase('over', 999); return; } this.nextRound(); } }
    if (this.phase === 'over') return;
    if (this.phase === 'prep' && this.left <= 0) { const c = this.players.find(p => p.team === ATK && !p.bot) || this.players.find(p => p.team === ATK); this.uplink = { carrier: c.i, planted: false }; this.upl(); this.setPhase('action', this.opts.action); }
    if (this.later.length) { const due = this.later.filter(q => q.t <= T); this.later = this.later.filter(q => q.t > T); for (const q of due) q.f(); }
    for (const t of this.teams) t.tick(dt); for (const b of this.brains.values()) b.tick(dt);
    for (const p of this.players) {
      if (!p.alive) continue; p.hist.push({ t: T, x: p.b.x, y: p.b.y, z: p.b.z, h: p.b.h, yaw: p.b.yaw, stance: p.b.stance, lean: p.b.lean }); if (p.hist.length > 20) p.hist.shift();
      if (p.down) { const helped = this.players.some(q => q.act && q.act.k === 'revive' && q.act.id === p.i); if (!helped) { p.hp -= dt * (p.b.moving > .2 ? 1.6 : 1); if (p.hp <= 0) this.kill(p, p.downBy, {}); } p.b.stance = 2; continue; }
      if (p.use) { let a = interaction(this, p); if (a && p.bot && p.team === ATK && a.k === 'barricade') a = null; if (a && p.act && p.act.k === a.k && p.act.id === a.id) { p.act.p += dt / a.t; if (p.act.p >= 1) { p.act = null; if (p.bot) p.use = false; this.finish(p, a); } } else { p.act = a && !(p.doneT > T) ? { k: a.k, id: a.id, p: 0 } : null; if (p.act) { this.emit({ e: 'act', i: p.i, k: a.k, id: a.id, t: a.t }); this.noise(p.b.x, p.b.y, p.b.z, a.k === 'plant' || a.k === 'reinforce' ? 14 : 6, p.i); } } } else p.act = null;
      p.slow = p.conc > T ? .4 : 0; if (this.phase === 'action' && p.team === DEF && !this.opts.sandbox) { if (inside(p.b)) p.outT = Math.max(0, p.outT - dt * 2); else { const was = p.outT; p.outT += dt; if (was < .4 && p.outT >= .4) this.emit({ e: 'tell', i: p.i, s: 'You are outside. Attackers will see you.', w: 1 }); if (p.outT > 2 && T - (p.outM || 0) > .7) { p.outM = T; this.mark(p, ATK, .9); } } }
    }
    this.tickEnts(dt);
    if (this.quakeOn && T > this.quakeOn && T < this.quake && this.phase === 'action') for (const q of this.players) if (q.team === DEF && q.alive && !q.down && q.b.moving > .4 && q.quiet < T && T - (q.qm || 0) > .5) { q.qm = T; this.mark(q, ATK, .7); }
    if (this.phase === 'action') {
      const up = [ATK, DEF].map(t => this.players.filter(p => p.team === t && p.alive && !p.down).length), pl = this.uplink && this.uplink.planted;
      if (this.opts.sandbox && !(pl && this.left <= 0)) return; if (!up[DEF]) this.endRound(ATK, 'Defenders eliminated'); else if (!up[ATK] && !pl) this.endRound(DEF, 'Attackers eliminated');
      else if (this.left <= 0) { if (pl) { if (!this.players.some(p => p.act && p.act.k === 'disarm' && p.act.p > .97)) { const u = this.uplink; this.endRound(ATK, 'Uplink complete'); this.emit({ e: 'boom', x: u.x, y: u.y, z: u.z, r: 6, fx: 'uplink' }); } } else if (!this.players.some(p => p.act && p.act.k === 'plant')) this.endRound(DEF, 'Time expired'); }
    }
  }
  range() { // empty building: stationary targets respawn, gadgets refill, the clock stops
    if (this.phase === 'action') this.left = Math.max(this.left, this.uplink && this.uplink.planted ? this.left : 600);
    for (const p of this.players) { if (this.phase !== 'action' && this.phase !== 'prep') return; if (!p.alive) { p.back = (p.back || 0) + 1; if (p.back > 90) { p.back = 0; p.hp = p.max; p.alive = true; p.down = false; p.tp++; this.emit({ e: 'tp', i: p.i, x: p.b.x, y: p.b.y, z: p.b.z, yaw: p.b.yaw, n: p.tp }); } } else if (!p.bot) { if ((p.gad < OP[p.op].gad.n || p.secN < SECOND[p.sec].n) && this.t - (p.nextGad || 0) > 4) { p.gad = OP[p.op].gad.n; p.secN = SECOND[p.sec].n; p.nextGad = this.t; } p.reinf = p.team === DEF ? 2 : 0; if (p.team === ATK) p.drones = 2; } }
  }
  tickEnts(dt) {
    const T = this.t, live = this.phase === 'action';
    for (const e of [...this.ents.values()]) {
      if (!this.ents.has(e.id)) continue; const on = e.off < T, foe = (r, dy = 1.2) => this.players.find(q => q.alive && !q.down && q.team !== e.team && Math.abs(q.b.y + .6 - e.y) < dy && Math.hypot(q.b.x - e.x, q.b.z - e.z) < r);
      switch (e.type) {
        case 'proj': this.tickProj(e, dt); break;
        case 'drone': case 'zdrone': if (e.held === undefined || T - e.held > .2) { const inp = e.ai || {}; if (Math.abs(e.vx) + Math.abs(e.vz) + Math.abs(e.vy) > .02 || inp.f || !e.ground) moveDrone(this.world, e, on && !this.jammed(e) ? inp : {}, dt); } break;
        case 'smoke': if (T > e.until) this.del(e); break;
        case 'lance': case 'bolt': case 'drill': { if (e.blow && on && T >= e.blow) { if (e.type === 'bolt') { const P = this.world.panels[e.panel]; this.ents.delete(e.id); this.emit({ e: 'del', id: e.id }); if (P) { const [u, v] = this.world.uv(P, e.x, e.y, e.z); if (P.kind === 'soft') this.carveWall(P, u, v, .5, 3); else this.emit({ e: 'carve', c: [[P.id, r2(u), r2(v), 1, 3]] }); } this.explode(e.x - e.n[0] * .3, e.y - e.n[1] * .3, e.z - e.n[2] * .3, 1.8, 45, e.owner, { fx: 'therm' }); } else this.blow(e); break; }
          if (e.panel >= 0 && this.world.panels[e.panel].reinf) for (const r of this.ents.values()) if (r.type === 'rail' && r.off < T && dist3(r, e) < 2.6 && T - e.born > .5) { this.del(e, 'arc'); break; } if (e.type !== 'lance' && this.ents.has(e.id) && this.jammed(e)) this.del(e, 'spark'); break; }
        case 'shard': if (live && !e.blow && foe(1.9)) { e.blow = T + .9; this.emit({ e: 'arm', id: e.id }); } if (e.blow && T >= e.blow) { this.ents.delete(e.id); this.emit({ e: 'del', id: e.id }); this.explode(e.x + e.n[0] * .1, e.y + e.n[1] * .1 + .05, e.z + e.n[2] * .1, 3, 62, e.owner, { fx: 'shard' }); } break;
        case 'bell': if (live && on) { const q = foe(1.8); if (q) { this.ents.delete(e.id); this.emit({ e: 'del', id: e.id }); this.emit({ e: 'boom', x: e.x, y: e.y, z: e.z, r: 3.5, fx: 'bell' }); for (const z of this.players) if (z.alive && dist3(z.b, e) < 4 && this.world.los({ x: e.x + e.n[0] * .1, y: e.y + .1, z: e.z + e.n[2] * .1 }, eyeOf(z.b))) this.stun(z, 'conc', 6); } } break;
        case 'tangle': if (live) { const q = foe(1.7); if (q) { this.ents.delete(e.id); this.emit({ e: 'del', id: e.id }); this.emit({ e: 'boom', x: e.x, y: e.y, z: e.z, r: 2, fx: 'bell' }); this.stun(q, 'conc', 4); this.hurt(q, 10, e.owner, { part: 'limb', w: 'tangle' }); this.mark(q, ATK, 3); } } break;
        case 'trip': if (live && on) { const o = this.world.openings[e.op]; for (const q of this.players) if (q.alive && q.team !== e.team && Math.abs((o.axis === 'x' ? q.b.x : q.b.z) - o.c) < .4 && Math.abs((o.axis === 'x' ? q.b.z : q.b.x) - o.u) < .8 && q.b.y > o.y0 - 1.2 && q.b.y < o.y1) { this.ents.delete(e.id); this.emit({ e: 'del', id: e.id }); this.emit({ e: 'boom', x: e.x, y: e.y, z: e.z, r: 2.5, fx: 'boom' }); this.hurt(q, 55, e.owner, { w: 'trip' }); break; } } break;
        case 'wire': for (const q of this.players) if (q.alive && q.team !== e.team && Math.abs(q.b.y - e.y) < .6 && Math.hypot(q.b.x - e.x, q.b.z - e.z) < 1.15) { q.slow = Math.max(q.slow, .5); if (T - (e.rat || 0) > .6 && q.b.moving > .3) { e.rat = T; this.emit({ e: 'rattle', x: r2(e.x), y: r2(e.y), z: r2(e.z) }); this.noise(e.x, e.y, e.z, 12, q.i); if (live && [...this.ents.values()].some(r => r.type === 'rail' && r.off < T && dist3(r, e) < 2.6)) this.hurt(q, 3, e.owner, { part: 'limb', w: 'rail' }); } } break;
        case 'port': if (!this.world.panels[e.panel].m.includes(GLASS)) this.del(e); break;
        case 'inter': if (on && e.ch > 0) for (const x of this.ents.values()) if (x.type === 'proj' && x.team !== e.team && dist3(x, e) < 4 && this.world.los({ x: e.x, y: e.y + .25, z: e.z }, x)) { e.ch--; this.emit({ e: 'zap', id: e.id, o: [r2(e.x), r2(e.y + .25), r2(e.z)], h: [r2(x.x), r2(x.y), r2(x.z), 'metal', 0] }); this.del(x, 'spark'); break; } break;
      }
    }
  }
  tickProj(e, dt) {
    const w = this.world; e.fuse -= dt; if (!e.rest) { e.vy -= (e.kind === 'bolt' ? 2 : 13) * dt; const l = Math.hypot(e.vx, e.vy, e.vz), s = l * dt; if (l > .05) {
      const d = [e.vx / l, e.vy / l, e.vz / l], h = w.ray(e.x, e.y, e.z, ...d, s + .05); if (h) {
        e.x = h.x + h.n[0] * .04; e.y = h.y + h.n[1] * .04; e.z = h.z + h.n[2] * .04; const own = { owner: e.owner, team: e.team };
        if (e.kind === 'impact') { this.ents.delete(e.id); this.emit({ e: 'del', id: e.id }); this.explode(e.x, e.y, e.z, 2.4, 62, e.owner, { carve: .75 }); return; }
        if (e.stick) { this.ents.delete(e.id); this.emit({ e: 'del', id: e.id }); if (e.kind === 'bolt' && !h.panel) { this.emit({ e: 'fizz', x: r2(e.x), y: r2(e.y), z: r2(e.z) }); return; } this.add(e.kind, { ...own, x: h.x + h.n[0] * .02, y: h.y + h.n[1] * .02, z: h.z + h.n[2] * .02, n: h.n, yaw: Math.atan2(-h.n[0], -h.n[2]) + (h.n[1] ? 0 : Math.PI), pitch: 0, panel: h.panel ? h.panel.id : -1, blow: e.kind === 'bolt' ? this.t + 1.6 : 0, label: e.kind === 'eye' ? 'Watch Eye' : undefined }); return; }
        const dn = e.vx * h.n[0] + e.vy * h.n[1] + e.vz * h.n[2]; e.vx = (e.vx - 1.45 * dn * h.n[0]) * .62; e.vy = (e.vy - 1.45 * dn * h.n[1]) * .62; e.vz = (e.vz - 1.45 * dn * h.n[2]) * .62; if (l > 2) this.emit({ e: 'tink', x: r2(e.x), y: r2(e.y), z: r2(e.z) }); if (h.n[1] > .5 && Math.hypot(e.vx, e.vy, e.vz) < .7) e.rest = 1;
      } else { e.x += d[0] * s; e.y += d[1] * s; e.z += d[2] * s; } } }
    if (e.y < -6) { this.del(e); return; } if (e.fuse > 0) return; this.ents.delete(e.id); this.emit({ e: 'del', id: e.id });
    if (e.kind === 'frag') this.explode(e.x, e.y + .05, e.z, 5, 150, e.owner, { carve: .6 });
    else if (e.kind === 'smoke') this.add('smoke', { x: e.x, y: e.y, z: e.z, team: e.team, owner: e.owner, until: this.t + 12 });
    else if (e.kind === 'stun') { this.emit({ e: 'boom', x: e.x, y: e.y, z: e.z, r: 1, fx: 'flash' }); for (const q of this.players) if (q.alive) { const c = eyeOf(q.b), d = dist3(c, e); if (d < 11 && w.los({ x: e.x, y: e.y + .1, z: e.z }, c)) { const f = this.facing(q, e); this.stun(q, 'flash', (f > .3 ? 3.4 : 1.1) * (1 - d / 16)); } } }
    else if (e.kind === 'pulse') { this.emit({ e: 'boom', x: e.x, y: e.y, z: e.z, r: 5, fx: 'emp' }); for (const x of this.ents.values()) if (ELECTRONIC.has(x.type) && x.team !== e.team && dist3(x, e) < 5) { x.off = this.t + 12; this.emit({ e: 'off', id: x.id, dur: 12 }); } }
  }
  smokeBlocks(a, b) { for (const s of this.ents.values()) if (s.type === 'smoke') { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz || 1, t = clamp(((s.x - a.x) * dx + (s.y + .8 - a.y) * dy + (s.z - a.z) * dz) / l, 0, 1); if (Math.hypot(a.x + dx * t - s.x, a.y + dy * t - s.y - .8, a.z + dz * t - s.z) < 2.1) return true; } return false; }
  snapshot() {
    return { t: r3(this.t), ph: this.phase, left: r2(this.left), pl: this.players.map(p => { const b = p.b; return [(p.alive ? 1 : 0) | (p.down ? 2 : 0) | (b.rappel ? 4 : 0) | (b.sprint ? 8 : 0) | (p.shield ? 16 : 0) | (p.quiet > this.t ? 32 : 0) | (b.vault ? 64 : 0) | (p.conc > this.t ? 128 : 0), r2(b.x), r2(b.y), r2(b.z), r2(b.yaw), r2(b.pitch), r2(b.h), r2(b.lean), b.stance, p.w, Math.ceil(p.hp), p.act ? p.act.k : 0, p.act ? r2(p.act.p) : 0, r2(p.ads), r2(b.moving || 0), p.gad, p.secN, p.eq, p.reinf, p.drones, r2(p.slow), p.act ? p.act.id : -1]; }), en: [...this.ents.values()].filter(e => e.type === 'proj' || e.type === 'drone' || e.type === 'zdrone').map(e => [e.id, r2(e.x), r2(e.y), r2(e.z), r2(e.yaw), r2(e.pitch || 0)]) };
  }
}
