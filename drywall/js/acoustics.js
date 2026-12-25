// Sound travels through openings, not walls. Rooms are nodes; doors, arches, stairs, hatches and blown-out walls are portals.
// The cheapest route decides how loud and how dull a sound is, and which doorway it seems to come from.
import { ROOMS, STAIRS, LV, roomAt, lvOf } from './map.js';
const OUT = -1, D3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export class Acoustics {
  constructor(world) {
    this.w = world; const P = this.P = []; const idx = (x, y, z) => { const r = roomAt(x, y, z); return r ? ROOMS.indexOf(r) : OUT; }; this.idx = idx;
    const side = (o, y) => o.axis === 'x' ? [idx(o.c - .6, y, o.u ?? (o.u0 + o.u1) / 2), idx(o.c + .6, y, o.u ?? (o.u0 + o.u1) / 2)] : [idx(o.u ?? (o.u0 + o.u1) / 2, y, o.c - .6), idx(o.u ?? (o.u0 + o.u1) / 2, y, o.c + .6)];
    const add = (x, y, z, ab, f) => { if (ab[0] !== ab[1]) P.push({ x, y, z, a: ab[0], b: ab[1], f }); };
    for (const o of world.openings) { const y = (o.y0 + o.y1) / 2, q = o.panel >= 0 ? world.panels[o.panel] : null; add(o.axis === 'x' ? o.c : o.u, y, o.axis === 'x' ? o.u : o.c, side(o, y), () => q && q.up ? (q.touched ? 2.5 : 5) : 0); }
    for (const q of world.panels) if (q.kind === 'soft') { const c = world.center(q), y = q.v0 + 1.5; add(c.x, y, c.z, side(q, y), () => q.touched ? this.gap(q) : 99); } else if (q.kind === 'hatch') { const c = world.center(q); add(c.x, c.y, c.z, [idx(c.x, c.y - 1, c.z), idx(c.x, c.y + 1, c.z)], () => q.up ? 9 : 0); }
    for (const s of STAIRS) if (!s.ext) { const x = (s.lo + s.hi) / 2, z = (s.z0 + s.z1) / 2, y = LV[s.lv + 1]; add(x, y, z, [idx(x, y - 1, z), idx(x, y + 1, z)], () => 0); }
    this.by = new Map(); P.forEach((p, i) => { p.i = i; for (const r of [p.a, p.b]) { if (!this.by.has(r)) this.by.set(r, []); this.by.get(r).push(p); } }); this.d = new Float64Array(P.length); this.first = new Int32Array(P.length); this.rm = -2; this.at = { x: 1e9, y: 0, z: 0 }; this.ts = -9;
  }
  gap(q) { if (q.gapV === q.ver && q.gapC !== undefined) return q.gapC; let n = 0; for (const c of q.m) if (!c) n++; q.gapV = q.ver; return q.gapC = n < 3 ? 99 : Math.max(.5, 7 - n * .05); }
  from(l, now) { // one Dijkstra from the listener, reused until they move or the building changes
    if (now - this.ts < .15 && D3(l, this.at) < .6) return; this.ts = now; this.at = { ...l }; for (const q of this.w.panels) if (q.touched) q.ver = now; const { P, d, first } = this; d.fill(1e9); const cost = new Float64Array(P.length), act = []; for (const p of P) if ((cost[p.i] = p.f()) < 99) act.push(p.i); this.rm = this.idx(l.x, l.y, l.z); const done = new Uint8Array(P.length);
    for (const p of this.by.get(this.rm) || []) { d[p.i] = D3(l, p) + cost[p.i]; first[p.i] = p.i; }
    for (;;) { let k = -1, m = 60; for (const i of act) if (!done[i] && d[i] < m) { m = d[i]; k = i; } if (k < 0) break; done[k] = 1; const p = P[k]; for (const r of [p.a, p.b]) for (const q of this.by.get(r)) if (!done[q.i] && cost[q.i] < 99) { const v = m + D3(p, q) + cost[q.i] + 1; if (v < d[q.i]) { d[q.i] = v; first[q.i] = first[k]; } } }
  }
  // how the listener hears a source: effective distance, bends, and the portal it arrives through
  hear(l, s, now) {
    const direct = D3(l, s); if (direct < 1) return { d: direct, muf: 0, at: s }; const r = this.idx(s.x, s.y, s.z); this.from(l, now); if (r === this.rm) return { d: direct, muf: r === OUT && !this.w.los(l, s) ? .45 : 0, at: s };
    let best = 1e9, k = -1; for (const p of this.by.get(r) || []) { const v = this.d[p.i] + D3(p, s); if (v < best) { best = v; k = p.i; } } const wall = direct + 9 + Math.abs(lvOf(s.y) - lvOf(l.y)) * 2; // straight through the structure
    if (k < 0 || wall < best) return { d: wall, muf: 1, at: s }; return { last: this.P[k], d: best, muf: Math.min(.85, Math.max(0, (best - direct) / 14) + .12), at: this.P[this.first[k]] };
  }
}
