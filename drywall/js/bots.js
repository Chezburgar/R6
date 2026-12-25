// AI. Bots use the same body, weapons, interactions and gadgets as humans.
import { ATK, DEF, WEAPONS, OP, SPEED, SECOND } from './data.js';
import { SITES, ROOMS, LV, W, D } from './map.js';
import { movePlayer, eyeOf, dirOf, clamp, wrap, dist3 } from './world.js';
import { inSite, interaction } from './sim.js';
const rnd = (a, b) => a + Math.random() * (b - a), pickOf = a => a[Math.floor(Math.random() * a.length)];
const DIFF = [{ react: .75, err: .075, track: 4.5, head: .08, burst: .5 }, { react: .45, err: .045, track: 7, head: .2, burst: .7 }, { react: .24, err: .024, track: 11, head: .4, burst: .9 }];
export class Bot {
  constructor(sim, p) { this.s = sim; this.p = p; this.newRound(); }
  newRound() { this.path = null; this.goal = null; this.tgt = null; this.seen = new Map(); this.see = 0; this.ammo = 0; this.rel = 0; this.next = 0; this.jobs = null; this.stuck = 0; this.look = null; this.hold = 0; this.think = rnd(0, .2); this.err = [0, 0]; this.wait = rnd(0, 5); this.crouch = 0; this.stage = 0; this.gadT = rnd(4, 14); this.roam = Math.random() < .35; }
  get d() { return DIFF[this.s.opts.diff] || DIFF[1]; }
  know(q, conf) { this.seen.set(q.i, { x: q.b.x, y: q.b.y, z: q.b.z, t: this.s.t }); if (!this.tgt && conf >= .5) this.look = { x: q.b.x, y: q.b.y + 1.2, z: q.b.z, t: this.s.t + 2.5 }; }
  onHurt(a) { if (a.team !== this.p.team) this.know(a, 1); }
  hear(x, y, z, r, by) { const q = this.s.players[by]; if (!q || q.team === this.p.team || !this.p.alive) return; const d = Math.hypot(x - this.p.b.x, (y - this.p.b.y) * 1.6, z - this.p.b.z); if (d < r * .8) { this.heard = { x: x + rnd(-1, 1), y, z: z + rnd(-1, 1), t: this.s.t }; if (!this.tgt && d < 14) this.look = { x, y: y + 1.2, z, t: this.s.t + 2 }; } }
  site(k) { const S = SITES[this.s.site], a = k ? S.b : S.a; return { x: a[0], y: a[1], z: a[2] }; }
  near(q, r) { for (let k = 0; k < 12; k++) { const n = this.s.nav.near(q.x + rnd(-r, r), q.y, q.z + rnd(-r, r)); if (n >= 0) return this.s.nav.pos(n); } return q; }
  go(g, o) { this.goal = g; this.path = this.s.nav.path(this.p.b, g, o); this.pi = 0; this.stuck = 0; return !!this.path; }
  tick(dt) {
    const { s, p } = this, b = p.b; if (!p.alive) return; if (s.phase === 'prep' && p.team === ATK) { this.driveDrone(dt); return; } if (p.down) { movePlayer(s.world, b, { stance: 2 }, dt); return; } if (s.phase === 'end') { movePlayer(s.world, b, {}, dt); return; }
    const inp = { f: 0, s: 0, stance: 0 }; this.sense(dt); let aim = null;
    if (this.tgt && s.phase === 'action') { aim = this.fight(dt, inp); } else this.job(dt, inp);
    if (this.p.act || p.use) { inp.f = inp.s = 0; }
    if (!aim && this.look && this.look.t > s.t && !p.use) aim = this.look;
    if (aim) this.turn(aim, dt, this.tgt ? this.d.track : 6); else if (this.face) this.turn(this.face, dt, 7);
    const k = SPEED[OP[p.op].speed] * (1 - p.slow); movePlayer(s.world, b, inp, dt, k);
    if (b.moving > 3 && p.quiet < s.t && Math.random() < dt * 2) s.noise(b.x, b.y, b.z, b.sprint ? 13 : 8, p.i);
  }
  turn(q, dt, sp) { const b = this.p.b, e = eyeOf(b), dx = q.x - e.x, dy = q.y - e.y, dz = q.z - e.z, y = Math.atan2(-dx, -dz), pt = Math.atan2(dy, Math.hypot(dx, dz)), k = Math.min(1, dt * sp); b.yaw = wrap(b.yaw + wrap(y - b.yaw) * k); b.pitch += (clamp(pt, -1.3, 1.3) - b.pitch) * k; }
  sense(dt) {
    const { s, p } = this; if ((this.think -= dt) > 0) { if (this.tgt && (!this.tgt.alive)) this.tgt = null; return; } this.think = .12; if (p.stun > s.t) { this.tgt = null; this.see = 0; return; }
    const e = eyeOf(p.b); let best = null, bd = 60; for (const q of s.players) { if (q.team === p.team || !q.alive) continue; const c = { x: q.b.x, y: q.b.y + q.b.h * .72, z: q.b.z }, d = dist3(c, e); if (d > bd) continue; if (this.tgt !== q && s.facing(p, q.b) < (d < 3 ? -.2 : .42)) continue; if (q.down && best) continue; const E = eyeOf(q.b); if ((s.world.los(e, c) || s.world.los(e, E)) && !s.smokeBlocks(e, c)) { bd = q.down ? d + 20 : d; best = q; } }
    if (best) { if (this.tgt !== best) { const mv = p.b.moving > 1 ? 1.2 : .72; this.see = (this.d.react * rnd(.7, 1.4) + bd * .008) * mv; this.err = [rnd(-1, 1) * this.d.err * 2.4 * mv, rnd(-1, 1) * this.d.err * 1.6 * mv]; this.head = Math.random() < this.d.head; } this.tgt = best; this.lost = s.t; this.know(best, 0); this.last = { x: best.b.x, y: best.b.y, z: best.b.z, t: s.t }; }
    else if (this.tgt && s.t - this.lost > .5) { this.look = { x: this.tgt.b.x, y: this.tgt.b.y + 1.2, z: this.tgt.b.z, t: s.t + 2 }; this.tgt = null; }
  }
  fight(dt, inp) {
    const { s, p } = this, q = this.tgt, b = p.b; p.use = false; this.see -= dt; this.rel -= dt; const d = dist3(q.b, b), W0 = WEAPONS[p.w ? OP[p.op].side : p.prim] || WEAPONS.tern; p.ads = d > 4 ? 1 : 0;
    const ec = Math.pow(.25, dt); this.err[0] = this.err[0] * ec + rnd(-1, 1) * this.d.err * dt * 5; this.err[1] = this.err[1] * ec + rnd(-1, 1) * this.d.err * dt * 4;
    const aim = { x: q.b.x + Math.cos(b.yaw) * this.err[0] * d, y: q.b.y + q.b.h * (this.head ? 1 : .68) + this.err[1] * d, z: q.b.z - Math.sin(b.yaw) * this.err[0] * d };
    this.str = (this.strT = (this.strT || 0) - dt) < 0 ? (this.strT = rnd(.5, 1.3), pickOf([-1, 0, 0, 1])) : this.str; inp.s = this.str * .7; inp.ads = p.ads; if (this.crouch) inp.stance = 1; if (W0.pellets && d > 7) inp.f = .8;
    if (p.op === 'bulwark' && p.gad > 0 && d < 6 && Math.random() < dt * 1.2) s.gadget(p.i, { s: 'g' });
    if (this.rel > 0 || this.see > 0) return aim; if (this.ammo <= 0) { this.ammo = W0.mag; if (this.fired) { this.rel = W0.reload; this.fired = 0; s.emit({ e: 'reload', i: p.i, w: p.w }); return aim; } }
    if ((this.pause = (this.pause || 0) - dt) > 0) return aim; if (s.t >= this.next && s.world.los(eyeOf(b), { x: q.b.x, y: q.b.y + q.b.h * .72, z: q.b.z })) {
      const e = eyeOf(b), dd = dirOf(b.yaw, b.pitch), al = (dd[0] * (aim.x - e.x) + dd[1] * (aim.y - e.y) + dd[2] * (aim.z - e.z)) / (dist3(aim, e) || 1); if (al > .985) { const sp = (W0.pellets ? W0.spread : .006 + W0.spread * .16), ds = []; for (let k = 0; k < (W0.pellets || 1); k++) { const v = dirOf(b.yaw + rnd(-sp, sp), b.pitch + rnd(-sp, sp)); ds.push(v); } this.next = s.t + 60 / W0.rpm * (W0.semi ? 1.5 : 1); s.shot(p.i, { w: p.w, o: [e.x, e.y, e.z], d: ds }); this.ammo--; this.fired = 1; this.err[1] += W0.rec[0] * .004; if (Math.random() < .13) this.pause = rnd(.15, .5) * (1.4 - this.d.burst); } }
    return aim;
  }
  follow(dt, inp, sprint) {
    const { s, p } = this, b = p.b, P = this.path; if (!P || this.pi >= P.length) return true; let n = P[this.pi]; const dx = n.x - b.x, dz = n.z - b.z, l = Math.hypot(dx, dz); if (l < .34 && Math.abs(n.y - b.y) < 1.2) { this.pi++; this.stuck = 0; if (this.pi >= P.length) return true; n = P[this.pi]; }
    const a = P[Math.min(P.length - 1, this.pi + 3)]; this.face = { x: a.x, y: b.y + 1.5 + (a.y - b.y) * .4, z: a.z }; if (l > .02) { const wx = dx / l, wz = dz / l, sn = Math.sin(b.yaw), cs = Math.cos(b.yaw); inp.f = -sn * wx - cs * wz; inp.s = cs * wx - sn * wz; } inp.sprint = sprint && inp.f > .8;
    this.stuck = b.moving < .35 ? this.stuck + dt : Math.max(0, this.stuck - dt * 2); if (this.stuck > .3) this.clear(inp); if (this.stuck > 3.5) { this.path = null; this.stuck = 0; } return false;
  }
  clear(inp) { // something solid is in the way: barricades get broken, defenders just open them
    const { s, p } = this, b = p.b, n = this.path[this.pi]; if (!n) return; const dx = n.x - b.x, dz = n.z - b.z, l = Math.hypot(dx, dz) || 1, h = s.world.ray(b.x, b.y + 1.1, b.z, dx / l, 0, dz / l, 1.6); if (h && h.panel && h.panel.kind === 'barr') { b.yaw = Math.atan2(-dx, -dz); b.pitch = -.1; inp.f = .3; inp.s = 0; if (p.op === 'maul' && p.gad > 0) s.gadget(p.i, { s: 'g' }); else s.melee(p.i); } else { inp.s = Math.sin(s.t * 3) > 0 ? 1 : -1; for (const e of s.ents.values()) if (e.type === 'shield' && dist3(e, b) < 1.5) this.path = null; }
  }
  act(kind, at, dt, inp) { // stand near `at`, face it, hold F
    const { p, s } = this; if (dist3(p.b, at) > 1.5 && !this.goalAct) { this.goalAct = 1; this.go(at); } if (this.path && !this.follow(dt, inp, true)) { p.use = false; return false; } this.face = at; const a = interaction(s, p); p.use = !!a && a.k === kind; return p.use; }
  job(dt, inp) { const { s, p } = this; p.ads = 0; if (this.ammo < 8 && this.fired) { this.ammo = WEAPONS[p.prim]?.mag || 20; this.fired = 0; s.emit({ e: 'reload', i: p.i, w: p.w }); this.pause = 2; }
    if (s.phase === 'action') { const hurt = s.players.find(q => q.team === p.team && q.down && q.alive && dist3(q.b, p.b) < 9); if (hurt && (!this.heard || s.t - this.heard.t > 2)) { if (dist3(hurt.b, p.b) > 1.3) { if (!this.path || this.goal !== hurt) this.go({ ...hurt.b }), this.goal = hurt; this.follow(dt, inp, true); } else { this.face = hurt.b; p.use = true; } return; } }
    if (p.team === DEF) this.defend(dt, inp); else this.attack(dt, inp); }
  defend(dt, inp) {
    const { s, p } = this, S = SITES[s.site], w = s.world; if (!this.jobs) this.jobs = this.plan();
    const up = s.uplink; if (up && up.planted) { p.use = false; if (dist3(up, p.b) > 1.3) { if (this.goal !== up || (!this.path && this.stuck === 0)) { this.go(up); this.goal = up; } if (this.follow(dt, inp, dist3(up, p.b) > 6)) this.path = null; } else { const busy = s.players.some(q => q !== p && q.act && q.act.k === 'disarm'); if (busy) { this.guard(dt, inp); } else { this.face = up; p.use = true; inp.stance = 1; } } return; }
    const j = this.jobs[0]; if (j) { if (!j.t0) { j.t0 = s.t; this.go(j.at); } if (s.t - j.t0 > (j.max || 13)) { this.jobs.shift(); p.use = false; return; } if (this.path && !this.follow(dt, inp, true)) { p.use = false; return; } this.face = j.look; inp.f = inp.s = 0; j.w = (j.w || 0) + dt; if (j.w < .45) return; if (j.k === 'gad') { s.gadget(p.i, { s: j.s }); this.jobs.shift(); return; } const a = interaction(s, p); if (a && a.k === j.k) p.use = true; else if (p.use || j.w > 1.6) { p.use = false; this.jobs.shift(); } return; }
    p.use = false; if (p.op === 'mender' && p.gad > 0 && p.hp < p.max - 35 && s.phase === 'action') { b_down(this); s.gadget(p.i, { s: 'g', d: [0, 1, 0] }); }
    this.guard(dt, inp);
  }
  plan() { // set-up list for the preparation phase
    const { s, p } = this, w = s.world, S = SITES[s.site], jobs = [], rs = [ROOMS[S.ra], ROOMS[S.rb]], same = s.players.filter(q => q.team === DEF), me = same.indexOf(p); const inS = (x, z) => rs.find(r => x > r.x0 + .1 && x < r.x1 - .1 && z > r.z0 + .1 && z < r.z1 - .1);
    const stand = (c, ax) => { for (const k of [.95, -.95]) { const q = { x: c.x + (ax === 'x' ? k : 0), y: LV[S.lv], z: c.z + (ax === 'z' ? k : 0) }; if (inS(q.x, q.z)) { const n = s.nav.near(q.x, q.y, q.z, 1); if (n >= 0) return s.nav.pos(n); } } return null; };
    const walls = w.panels.filter(q => q.kind === 'soft' && q.lv === S.lv && q.up).map(q => { const c = w.center(q), a = inS(c.x + (q.axis === 'x' ? .5 : 0), c.z + (q.axis === 'z' ? .5 : 0)), b = inS(c.x - (q.axis === 'x' ? .5 : 0), c.z - (q.axis === 'z' ? .5 : 0)); return { q, c, out: !!a !== !!b }; }).filter(x => x.out).sort((a, b) => a.q.id - b.q.id);
    for (let k = 0; k < 2; k++) { const x = walls[(me * 2 + k) * Math.max(1, Math.floor(walls.length / 10)) % walls.length]; if (!x) continue; const at = stand(x.c, x.q.axis); if (at) jobs.push({ k: 'reinforce', at, look: { x: x.c.x, y: LV[S.lv] + 1.3, z: x.c.z } }); }
    const doors = w.openings.filter(o => o.lv === S.lv && o.kind !== 'arch').map(o => ({ o, c: { x: o.axis === 'x' ? o.c : o.u, z: o.axis === 'x' ? o.u : o.c } })).map(x => ({ ...x, at: stand(x.c, x.o.axis) })).filter(x => x.at), dr = doors.length ? doors[me % doors.length] : null;
    if (dr && me < 3 && dr.o.panel >= 0 && !w.panels[dr.o.panel].up) jobs.push({ k: 'barricade', at: dr.at, look: { x: dr.c.x, y: LV[S.lv] + 1.4, z: dr.c.z }, max: 9 });
    const G = OP[p.op].gad, n = Math.min(2, G.n); if (['place', 'throw'].includes(G.mode)) for (let k = 0; k < n; k++) { const x = doors[(me + k * 2 + 1) % Math.max(1, doors.length)]; if (!x) break; if (G.id === 'port') { const q = walls[(me * 3 + k * 4) % walls.length], at = stand(q.c, q.q.axis); if (at) jobs.push({ k: 'gad', s: 'g', at, look: { x: q.c.x, y: LV[S.lv] + 1.4, z: q.c.z } }); } else jobs.push({ k: 'gad', s: 'g', at: x.at, look: { x: x.c.x, y: LV[S.lv] + (G.id === 'eye' ? 2.7 : .3), z: x.c.z } }); }
    if (['wire', 'shield'].includes(p.sec)) { const x = doors[(me + 2) % Math.max(1, doors.length)]; if (x) jobs.push({ k: 'gad', s: 's', at: x.at, look: { x: x.c.x, y: LV[S.lv] + .4, z: x.c.z } }); } return jobs;
  }
  guard(dt, inp) {
    const { s, p } = this, S = SITES[s.site]; this.hold -= dt; if (p.op === 'shade' && p.gad > 0 && this.heard && s.t - this.heard.t < 1 && p.quiet < s.t && Math.random() < dt * .3) s.gadget(p.i, { s: 'g' });
    if (this.hold <= 0 && (!this.path || this.pi >= this.path.length)) { let g; const h = this.heard; if (this.roam && s.phase === 'action') { g = h && s.t - h.t < 12 && Math.random() < .6 ? this.near(h, 3) : (() => { const r = pickOf(ROOMS); return this.near({ x: (r.x0 + r.x1) / 2, y: LV[r.lv], z: (r.z0 + r.z1) / 2 }, 2); })(); } else { const q = this.site(Math.random() < .5 ? 0 : 1); g = this.near(q, 4); } this.go(g, { softCost: 12, inside: true }); this.hold = rnd(6, 16); this.sweep = rnd(0, 6); this.crouch = Math.random() < .45; }
    const done = this.follow(dt, inp, false); if (done) { this.path = null; inp.stance = this.crouch && this.hold < 14 ? 1 : 0; const a = this.sweep + Math.sin(s.t * .5) * 1.1, q = this.heard && s.t - this.heard.t < 6 ? this.heard : null; this.face = q ? { x: q.x, y: q.y + 1.2, z: q.z } : { x: p.b.x + Math.cos(a) * 5, y: p.b.y + 1.35, z: p.b.z + Math.sin(a) * 5 }; } else if (!inp.sprint) inp.walk = this.roam;
  }
  attack(dt, inp) {
    const { s, p } = this, up = s.uplink, S = SITES[s.site], left = s.left; this.utility(dt); if (!up) return;
    if (up.planted) { if (this.stage !== 9) { this.stage = 9; this.go(this.near(up, 6)); } if (this.follow(dt, inp, true)) { this.face = { x: up.x, y: up.y + 1, z: up.z }; inp.stance = 1; } return; }
    if (up.carrier < 0) { const cl = s.players.filter(q => q.team === ATK && q.alive && !q.down && q.bot).sort((a, b) => dist3(a.b, up) - dist3(b.b, up))[0]; if (cl === p) { if (dist3(p.b, up) < 1.4) { p.use = true; return; } if (this.goal !== up) { this.go(up); this.goal = up; } this.follow(dt, inp, true); return; } }
    if (this.stage === 0) { this.wait -= dt; if (this.wait > 0) return; this.stage = 1; const cor = { x: rnd(1, W - 1), y: LV[S.lv], z: 9.2 }; this.go(this.near(cor, 2)); return; }
    if (this.stage === 1) { if (this.path && !this.follow(dt, inp, p.b.x < -1 || p.b.x > W + 1 || p.b.z < -1 || p.b.z > D + 1)) { const inside = p.b.x > 0 && p.b.x < W && p.b.z > 0 && p.b.z < D; if (inside && left > 60) inp.walk = 1; return; } if (!this.path && this.goal) { const g = this.goal; if (Math.random() < dt * 2) this.go(g); if (dist3(p.b, g) > 2) return; } this.stage = 2; this.hold = Math.min(rnd(4, 18), Math.max(0, left - 70)); return; }
    if (this.stage === 2) { this.hold -= dt; const q = this.site(p.i % 2); this.face = { x: q.x, y: q.y + 1.3, z: q.z }; inp.stance = 1; if (this.hold < 0 || left < 65) { this.stage = 3; this.go(this.near(q, 1.2)); } return; }
    if (this.stage === 3) { if (!this.path) { this.go(this.near(this.site(p.i % 2), 2)); } const arrived = this.follow(dt, inp, left < 30); if (up.carrier === p.i && inSite(s.site, p.b) && (arrived || left < 25)) { p.use = true; inp.stance = 1; inp.f = inp.s = 0; this.path = null; return; } if (arrived) { this.hold -= dt; const a = s.t * .7 + p.i; this.face = { x: p.b.x + Math.cos(a) * 4, y: p.b.y + 1.3, z: p.b.z + Math.sin(a) * 4 }; if (this.hold < -4) { this.hold = rnd(2, 6); this.go(this.near(this.site(Math.random() < .5), 3)); } } }
  }
  utility(dt) { // attackers spend gadgets while approaching the site
    const { s, p } = this, G = OP[p.op].gad; if ((this.gadT -= dt) > 0 || this.stage < 2) return; this.gadT = rnd(6, 14); const e = eyeOf(p.b), q = this.site(p.i % 2), dx = q.x - e.x, dz = q.z - e.z, l = Math.hypot(dx, dz) || 1, d = [dx / l, .12, dz / l], h = s.world.ray(e.x, e.y, e.z, d[0], 0, d[2], 2.2);
    if (['breach', 'lance', 'drill'].includes(G.id)) { if (h && h.panel) { s.gadget(p.i, { s: 'g', d: [d[0], 0, d[2]] }); setTimeout(() => s.phase === 'action' && s.detonate(p.i), 1800); } } else if (G.id === 'bolt') { const f = s.world.ray(e.x, e.y, e.z, d[0], 0, d[2], 15); if (f && f.panel && f.panel.reinf) s.gadget(p.i, { s: 'g', d: [d[0], 0, d[2]] }); } else if (['quake', 'hijack', 'pulse', 'tangle'].includes(G.id) && p.gad > 0) s.gadget(p.i, { s: 'g', d: G.id === 'tangle' ? [0, -1, 0] : d });
    else if (p.secN > 0 && !h && ['stun', 'smoke', 'frag'].includes(p.sec) && l < 12) s.gadget(p.i, { s: 's', d });
  }
  driveDrone(dt) { const { s, p } = this; const e = [...s.ents.values()].find(x => x.type === 'drone' && x.owner === p.i); if (!e) return; if (!this.dp) { const S = this.site(p.i % 2); this.dp = s.nav.path(e, this.near(S, 5)); this.di = 0; } const P = this.dp; if (!P || this.di >= P.length) { e.ai = {}; e.yaw += dt * .6; } else { const n = P[this.di], dx = n.x - e.x, dz = n.z - e.z; if (Math.hypot(dx, dz) < .35) this.di++; e.yaw = Math.atan2(-dx, -dz); e.ai = { f: .8 }; } this.dpT = (this.dpT || 0) - dt; if (this.dpT < 0) { this.dpT = .5; for (const q of s.players) if (q.team === DEF && q.alive && q.quiet < s.t && Math.random() < .25 && dist3(q.b, e) < 12 && s.world.los({ x: e.x, y: e.y + .1, z: e.z }, eyeOf(q.b))) s.mark(q, ATK, 1.5); } if (s.left < .5) this.dp = null; }
}
function b_down(bot) { bot.p.b.pitch = Math.min(bot.p.b.pitch, 0); }
