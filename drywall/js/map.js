// "Saltmarsh Radio" - an original map: a decommissioned coastal broadcast station. Three storeys, 32 x 22 m.
export const LV = [-3.2, 0, 3.2], ROOF = 6.4, W = 32, D = 22, SLAB = .2, WH = 3.0;
export const BOUNDS = { x0: -18, x1: 50, z0: -18, z1: 40 };
const R = (lv, name, x0, z0, x1, z1, wall, floor, light = 0xffd9a8, li = 1) => ({ lv, name, x0, z0, x1, z1, wall, floor, light, li });
export const ROOMS = [
  R(1, 'Front Lobby', 0, 0, 10, 8, 0xa9b8a6, 'tile'), R(1, 'Record Archive', 10, 0, 20, 8, 0x8c5f4a, 'wood', 0xffbf80), R(1, 'Canteen', 20, 0, 32, 8, 0xc9b98f, 'tile', 0xfff0d0),
  R(1, 'Ground Corridor', 0, 8, 32, 12, 0xb8b4a4, 'conc'), R(1, 'Studio A', 0, 12, 12, 22, 0x4f7a78, 'carpet', 0xff9f70), R(1, 'Control Room', 12, 12, 18, 22, 0x5b5f7d, 'carpet', 0x8fc4ff), R(1, 'Generator Hall', 18, 12, 32, 22, 0x9a9c94, 'conc', 0xe8f0d0),
  R(2, 'Station Office', 0, 0, 10, 8, 0x7f8f5e, 'wood'), R(2, 'Newsroom', 10, 0, 22, 8, 0xb7a78a, 'carpet', 0xfff0dd), R(2, 'Bunk Room', 22, 0, 32, 8, 0x86a0b0, 'wood', 0xffc890),
  R(2, 'Upper Corridor', 0, 8, 32, 12, 0xb8b4a4, 'wood'), R(2, 'Server Room', 0, 12, 10, 22, 0x6c7f8f, 'tile', 0x80d0ff), R(2, 'Listening Lounge', 10, 12, 20, 22, 0xa8593f, 'carpet', 0xffa860), R(2, 'Transmitter Room', 20, 12, 32, 22, 0x8f9a86, 'conc', 0xc8ffd8),
  R(0, 'Boiler Room', 0, 0, 12, 8, 0x8a7a68, 'conc', 0xff9850), R(0, 'Dry Storage', 12, 0, 32, 8, 0x9b9a90, 'conc'), R(0, 'Lower Corridor', 0, 8, 32, 12, 0x8f958f, 'conc', 0xe0f0ff),
  R(0, 'Tape Vault', 0, 12, 12, 22, 0x6a7c6a, 'tile', 0xd8ffe0), R(0, 'Flood Tunnel', 12, 12, 20, 22, 0x71808a, 'conc', 0x90c8ff), R(0, 'Pump Room', 20, 12, 32, 22, 0x93806a, 'conc', 0xffc080),
];
export const SITES = [
  { name: 'Tape Vault / Flood Tunnel', lv: 0, a: [5, -3.2, 17.4], b: [16, -3.2, 18.6], ra: 17, rb: 18 },
  { name: 'Studio A / Control Room', lv: 1, a: [5.6, 0, 17.2], b: [15, 0, 17], ra: 4, rb: 5 },
  { name: 'Record Archive / Canteen', lv: 1, a: [15, 0, 4], b: [25.4, 0, 5.4], ra: 1, rb: 2 },
  { name: 'Server Room / Lounge', lv: 2, a: [5, 3.2, 17.6], b: [15, 3.2, 17.4], ra: 11, rb: 12 },
];
export const SPAWNS = [
  { name: 'Boat Pier', x: 9, z: -14, yaw: Math.PI }, { name: 'Access Road', x: 46, z: 9, yaw: Math.PI / 2 }, { name: 'Marsh Trail', x: 14, z: 36, yaw: 0 },
];
export const STAIRS = [ // lv = lower level; lo/hi = x of bottom/top
  { lv: 1, lo: 3, hi: 7.6 }, { lv: 1, lo: 28.6, hi: 24 }, { lv: 0, lo: 13.6, hi: 9 }, { lv: 0, lo: 17, hi: 21.6 },
];
const SZ0 = 10.5, SZ1 = 11.9;
export const HATCHES = [[1, 3, 15], [1, 24, 2.6], [1, 28, 19], [2, 15, 3.4], [2, 3.2, 19.4], [2, 26, 16], [3, 15, 15], [3, 28, 4]];
export function roomAt(x, y, z) { const lv = y < -.4 ? 0 : y < 2.9 ? 1 : 2; if (x < 0 || x > W || z < 0 || z > D || y > ROOF) return null; return ROOMS.find(r => r.lv === lv && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) || null; }
export function placeName(p) { if (p.y > ROOF - .5 && p.x > -1 && p.x < W + 1 && p.z > -1 && p.z < D + 1) return 'Roof'; const r = roomAt(p.x, p.y + .5, p.z); return r ? r.name : p.z < 0 ? 'Pier Side' : p.x > W ? 'Road Side' : p.z > D ? 'Marsh Side' : 'Mast Yard'; }

export function buildMap() {
  const boxes = [], panels = [], openings = [], lights = [], cams = [];
  const box = (x0, y0, z0, x1, y1, z1, mat, o = {}) => { boxes.push({ x0: Math.min(x0, x1), y0, z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1, z1: Math.max(z0, z1), mat, ...o }); };
  const panel = p => { p.id = panels.length; panels.push(p); return p; };
  // axis 'x': plane x=c, runs along z. axis 'z': plane z=c, runs along x.
  function wall(lv, axis, c, a, b, type, ops = []) {
    const y = LV[lv], ext = type === 'ext', T = type === 'soft' ? .14 : ext ? .3 : .22, h = T / 2, y1 = y + WH + (ext ? SLAB : 0);
    const seg = (u0, u1, v0, v1, mat, o) => axis === 'x' ? box(c - h, v0, u0, c + h, v1, u1, mat, o) : box(u0, v0, c - h, u1, v1, c + h, mat, o);
    const solid = (u0, u1, soft) => {
      if (u1 - u0 < .02) return;
      if (soft) { const n = Math.max(1, Math.round((u1 - u0) / 2.2)); for (let i = 0; i < n; i++) panel({ kind: 'soft', axis, c, t: .14, u0: u0 + (u1 - u0) * i / n, u1: u0 + (u1 - u0) * (i + 1) / n, v0: y, v1: y + WH, cell: .1, lv, reinforceable: true }); }
      else { const n = Math.max(1, Math.ceil((u1 - u0) / 4)); for (let i = 0; i < n; i++) seg(u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n, y, y1, ext ? (lv ? 'brick' : 'conc') : 'plaster', { wall: 1 }); }
    };
    let cur = ext ? a - (axis === 'z' ? .15 : -.15) : a, end = ext ? b + (axis === 'z' ? .15 : -.15) : b;
    for (const [k, p, w0] of ops.slice().sort((m, n) => m[1] - n[1])) {
      const w = w0 || (k === 'win' ? 1.4 : k === 'door' ? 1.2 : 2), u0 = p - w / 2, u1 = p + w / 2;
      solid(cur, u0, type === 'soft'); cur = u1;
      if (k === 'garage') { solid(u0, u1, true); const last = panels.slice(-Math.max(1, Math.round((u1 - u0) / 2.2))); last.forEach(q => { q.garage = 1; q.ext = 1; }); if (ext) seg(u0, u1, y + WH, y1, 'brick', { wall: 1 }); continue; }
      const top = 2.2, sill = k === 'win' ? .9 : 0;
      seg(u0, u1, y + top, y1, ext ? 'brick' : 'plaster', { wall: 1 }); if (sill) seg(u0, u1, y, y + sill, ext ? 'brick' : 'plaster', { wall: 1 });
      const op = { id: openings.length, kind: k, axis, c, u: p, u0, u1, y0: y + sill, y1: y + top, lv, ext, panel: -1 };
      if (k !== 'arch') op.panel = panel({ kind: 'barr', axis, c, t: .06, u0, u1, v0: y + sill, v1: y + top, cell: .1, lv, opening: op.id, empty: !ext, ext }).id;
      openings.push(op);
    }
    solid(cur, end, type === 'soft');
  }
  const d = (p, w) => ['door', p, w], w = p => ['win', p], ar = p => ['arch', p];
  // --- basement
  wall(0, 'z', 0, 0, W, 'ext'); wall(0, 'z', D, 0, W, 'ext'); wall(0, 'x', 0, 0, D, 'ext'); wall(0, 'x', W, 0, D, 'ext');
  wall(0, 'z', 8, 0, 12, 'soft', [d(3), d(10)]); wall(0, 'z', 8, 12, W, 'soft', [d(15), d(28)]);
  wall(0, 'z', 12, 0, 12, 'soft', [d(2), d(7)]); wall(0, 'z', 12, 12, 20, 'soft', [d(15.3)]); wall(0, 'z', 12, 20, W, 'hard', [d(23), d(30)]);
  wall(0, 'x', 12, 0, 8, 'soft', [d(4)]); wall(0, 'x', 12, 12, D, 'soft', [d(19.3)]); wall(0, 'x', 20, 12, D, 'soft', [d(14.7)]);
  // --- ground
  wall(1, 'z', 0, 0, W, 'ext', [w(2), d(5), w(8), w(13), w(17), w(22), d(27), w(30.2)]);
  wall(1, 'z', D, 0, W, 'ext', [w(4), w(9), w(15), ['garage', 24, 4.4], d(29.7)]);
  wall(1, 'x', 0, 0, D, 'ext', [w(4), d(9.3), w(17)]); wall(1, 'x', W, 0, D, 'ext', [w(4), d(9.3), w(16)]);
  wall(1, 'z', 8, 0, 10, 'hard', [ar(5)]); wall(1, 'z', 8, 10, 20, 'soft', [d(12), d(18)]); wall(1, 'z', 8, 20, W, 'soft', [d(22), d(29)]);
  wall(1, 'z', 12, 0, 12, 'soft', [d(1.7), d(8.3)]); wall(1, 'z', 12, 12, 18, 'soft', [d(15.3)]); wall(1, 'z', 12, 18, W, 'hard', [d(22.8), d(30.3)]);
  wall(1, 'x', 10, 0, 8, 'soft', [d(4.2)]); wall(1, 'x', 20, 0, 8, 'soft', [d(6.2)]); wall(1, 'x', 12, 12, D, 'soft', [d(19.7)]); wall(1, 'x', 18, 12, D, 'soft', [d(14.2)]);
  // --- upper
  wall(2, 'z', 0, 0, W, 'ext', [w(3), w(7), w(13), w(18), w(25), w(29)]); wall(2, 'z', D, 0, W, 'ext', [w(3), w(8), w(14), w(18), w(24), w(29)]);
  wall(2, 'x', 0, 0, D, 'ext', [w(4), w(9.3), w(17)]); wall(2, 'x', W, 0, D, 'ext', [w(4), w(9.3), w(17)]);
  wall(2, 'z', 8, 0, 10, 'soft', [d(3)]); wall(2, 'z', 8, 10, 22, 'soft', [d(12), d(20)]); wall(2, 'z', 8, 22, W, 'soft', [d(24), d(30)]);
  wall(2, 'z', 12, 0, 10, 'soft', [d(1.7), d(8.7)]); wall(2, 'z', 12, 10, 20, 'soft', [d(12), d(18)]); wall(2, 'z', 12, 20, W, 'hard', [d(22), d(30.3)]);
  wall(2, 'x', 10, 0, 8, 'soft', [d(2)]); wall(2, 'x', 22, 0, 8, 'soft', [d(6.2)]); wall(2, 'x', 10, 12, D, 'soft', [d(20.2)]); wall(2, 'x', 20, 12, D, 'soft', [d(14.2)]);
  // --- slabs
  const holes = lv => [...STAIRS.filter(s => s.lv === lv - 1).map(s => [Math.min(s.lo, s.hi), SZ0, Math.max(s.lo, s.hi), 12]), ...HATCHES.filter(h => h[0] === lv).map(h => [h[1] - .7, h[2] - .7, h[1] + .7, h[2] + .7])];
  const cuts = (max, extra) => { const s = [...new Set([0, max, ...extra])].filter(v => v >= 0 && v <= max).sort((a, b) => a - b), r = [s[0]]; for (let i = 1; i < s.length; i++) { const n = Math.ceil((s[i] - s[i - 1]) / 5); for (let k = 1; k <= n; k++) r.push(s[i - 1] + (s[i] - s[i - 1]) * k / n); } return r; };
  for (const lv of [1, 2, 3]) {
    const hs = holes(lv), y = lv === 3 ? ROOF : LV[lv];
    // per band so hatch cuts do not splinter the whole storey
    for (const [z0, z1] of [[0, 8], [8, 12], [12, D]]) {
      const bh = hs.filter(h => h[1] < z1 && h[3] > z0), rx = lv === 3 ? [] : ROOMS.filter(r => r.lv === lv && r.z0 === z0).flatMap(r => [r.x0, r.x1]);
      const xs = cuts(W, [...rx, ...bh.flatMap(h => [h[0], h[2]])]);
      for (let i = 0; i < xs.length - 1; i++) {
        const col = bh.filter(h => h[0] < xs[i + 1] - .01 && h[2] > xs[i] + .01), zs = cuts(z1 - z0, col.flatMap(h => [h[1] - z0, h[3] - z0])).map(v => v + z0);
        for (let j = 0; j < zs.length - 1; j++) {
          const mx = (xs[i] + xs[i + 1]) / 2, mz = (zs[j] + zs[j + 1]) / 2; if (col.some(h => mx > h[0] && mx < h[2] && mz > h[1] && mz < h[3])) continue;
          if (lv === 3 || z0 === 8) box(xs[i], y - SLAB, zs[j], xs[i + 1], y, zs[j + 1], lv === 3 ? 'roof' : 'floor', { slab: 1 });
          else panel({ kind: 'floor', axis: 'y', c: y - SLAB / 2, t: SLAB, u0: xs[i], u1: xs[i + 1], v0: zs[j], v1: zs[j + 1], cell: .2, lv });
        }
      }
    }
  }
  for (const [lv, x, z] of HATCHES) panel({ kind: 'hatch', axis: 'y', c: (lv === 3 ? ROOF : LV[lv]) - SLAB / 2, t: .12, u0: x - .7, u1: x + .7, v0: z - .7, v1: z + .7, cell: .2, lv, reinforceable: lv < 3 });
  // roof parapet
  for (const q of [[-.15, -.15, W + .15, .1], [-.15, D - .1, W + .15, D + .15], [-.15, .1, .1, D - .1], [W - .1, .1, W + .15, D - .1]]) box(q[0], ROOF, q[1], q[2], ROOF + .35, q[3], 'brick', { wall: 1 });
  box(-.2, LV[0] - .3, -.2, W + .2, LV[0], D + .2, 'floor', { slab: 1 });
  // stairs + rails
  for (const s of STAIRS) {
    const dir = Math.sign(s.hi - s.lo), st = Math.abs(s.hi - s.lo) / 16, y = LV[s.lv];
    for (let i = 0; i < 16; i++) box(s.lo + dir * st * i, y, SZ0, s.lo + dir * st * (i + 1), y + .2 * (i + 1), SZ1, 'step', { stair: 1 });
    const yt = LV[s.lv + 1]; box(s.lo, yt, SZ0 - .07, s.hi, yt + .95, SZ0, 'rail', { rail: 1 }); box(s.lo - dir * .07, yt, SZ0 - .07, s.lo, yt + .95, 12, 'rail', { rail: 1 });
  }
  // ground outside
  const B = BOUNDS; for (const q of [[B.x0, B.z0, B.x1, -.15], [B.x0, D + .15, B.x1, B.z1], [B.x0, -.15, -.15, D + .15], [W + .15, -.15, B.x1, D + .15]]) box(q[0], -.4, q[1], q[2], 0, q[3], 'ground', { slab: 1 });
  for (const q of [[B.x0 - 1, B.z0 - 1, B.x0, B.z1 + 1], [B.x1, B.z0 - 1, B.x1 + 1, B.z1 + 1], [B.x0, B.z0 - 1, B.x1, B.z0], [B.x0, B.z1, B.x1, B.z1 + 1]]) box(q[0], -1, q[1], q[2], 12, q[3], 'none', { invis: 1 });
  // ---- props: collision box + visual boxes
  const P = (lv, x, z, sx, sy, sz, mat, col, o = {}) => { const y = (lv === 3 ? ROOF : LV[lv]) + (o.y || 0); box(x - sx / 2, y, z - sz / 2, x + sx / 2, y + sy, z + sz / 2, mat, { col, prop: 1, pen: o.hard ? 0 : 1, nocol: o.nocol, glow: o.glow }); };
  const desk = (lv, x, z, r, col = 0x6b4b34) => { const [a, b] = r ? [.75, 1.6] : [1.6, .75]; P(lv, x, z, a, .06, b, 'wood', col, { y: .72 }); P(lv, x, z, a - .1, .72, b - .1, 'metal', 0x4a4f52); P(lv, x + (r ? .1 : 0), z + (r ? 0 : -.1), r ? .06 : .6, .38, r ? .6 : .06, 'metal', 0x1a1d20, { y: .85, nocol: 1 }); P(lv, x + (r ? .06 : 0), z + (r ? 0 : -.06), r ? .02 : .54, .32, r ? .54 : .02, 'glow', 0x3f7f9a, { y: .88, nocol: 1, glow: 1 }); };
  const rack = (lv, x, z, r, n = 1, col = 0x2a3036, led = 0x48e0b0) => { for (let i = 0; i < n; i++) { const X = x + (r ? 0 : i * .75), Z = z + (r ? i * .75 : 0); P(lv, X, Z, .72, 2, .72, 'metal', col, { hard: 1 }); for (let k = 0; k < 5; k++) P(lv, X, Z, .74, .03, .5, 'glow', k % 2 ? led : 0x244048, { y: .35 + k * .33, nocol: 1, glow: 1 }); } };
  const shelf = (lv, x, z, r, len, col = 0x7a5a3c) => { const [a, b] = r ? [.42, len] : [len, .42]; P(lv, x, z, a, 1.9, b, 'wood', col); const cs = [0x9c3d2e, 0x355c6b, 0xc9a44a, 0x4f6b45, 0xd9cfb8]; for (let k = 0; k < 4; k++) for (let i = 0, n = Math.floor(len / .4); i < n; i++) { const t = -len / 2 + .22 + i * .4; P(lv, x + (r ? 0 : t), z + (r ? t : 0), r ? .46 : .32, .3, r ? .32 : .46, 'fabric', cs[(i * 3 + k * 2 + (len * 7 | 0)) % 5], { y: .12 + k * .45, nocol: 1 }); } };
  const crate = (lv, x, z, s = 1, col = 0x8b6b42) => P(lv, x, z, s, s, s, 'wood', col);
  const sofa = (lv, x, z, r, s, col) => { const [a, b] = r ? [.9, 2] : [2, .9]; P(lv, x, z, a, .45, b, 'fabric', col); P(lv, x + (r ? s * .35 : 0), z + (r ? 0 : s * .35), r ? .2 : 2, .5, r ? 2 : .2, 'fabric', col, { y: .45 }); };
  // lobby
  P(1, 6.8, 5.6, 2.6, 1.05, .7, 'wood', 0x5c4632); P(1, 7.8, 4.9, .7, 1.05, .7, 'wood', 0x5c4632); sofa(1, 1, 5.6, 1, -1, 0x38605c); P(1, 2.6, 5.6, .7, .4, 1, 'wood', 0x7a5a3c); P(1, 9.6, 1, .5, 1.1, .5, 'fabric', 0x3f6b3a);
  // archive
  shelf(1, 12.6, 1.6, 0, 3.2); shelf(1, 12.8, 5.2, 0, 2.4, 0x5c3d2c); shelf(1, 17.4, 5.2, 0, 2.6, 0x5c3d2c); shelf(1, 19.6, 2.2, 1, 3); P(1, 15.2, 1, 1.2, .9, .6, 'wood', 0x4f3526);
  // canteen
  P(1, 25.6, 3.2, 2.2, .78, 1, 'wood', 0xb59a6c); P(1, 29.4, 5.6, 1.8, .78, 1, 'wood', 0xb59a6c); P(1, 31.4, 1.6, .7, .95, 2.4, 'metal', 0x9aa0a0, { hard: 1 }); P(1, 20.7, 2.2, .7, 1.95, .9, 'metal', 0xb5473a, { hard: 1 }); P(1, 25.2, 7.4, 3, .95, .6, 'metal', 0xa8aca8);
  // studio A
  P(1, 5.6, 14.6, 2.6, .8, 1.2, 'wood', 0x3c2c24); P(1, 10.8, 15.2, 1.5, 1.1, .8, 'metal', 0x23272a); P(1, 2.2, 20.6, 1.7, 1.15, .7, 'wood', 0x1d1a18); sofa(1, 7.4, 21.2, 0, 1, 0x7a3a2c); for (const zz of [13.2, 18.4]) P(1, .35, zz, .12, 1.2, 1.6, 'fabric', 0x2c4746, { y: 1, nocol: 1 });
  // control
  desk(1, 13.3, 15, 1); desk(1, 13.3, 16.8, 1); rack(1, 17.5, 16.6, 1, 4); P(1, 15, 21.2, 2.2, .8, .7, 'metal', 0x353b40);
  // generator
  P(1, 21.4, 16.8, 2.6, 1.5, 1.5, 'metal', 0x4d6b45, { hard: 1 }); P(1, 21.4, 16.8, .5, 1.1, .5, 'metal', 0x333333, { y: 1.5 }); P(1, 31.2, 14.5, .8, 1.9, 2, 'metal', 0x6d7276, { hard: 1 }); crate(1, 26.4, 13.2); crate(1, 27.5, 13.1, .8, 0x7a5c38); P(1, 19, 20.6, 1.1, 1.15, 1.8, 'metal', 0xb0452f, { hard: 1 });
  // office / newsroom / bunk
  desk(2, 5.6, 4.2, 0, 0x4a3022); shelf(2, .5, 6.2, 1, 2.4); sofa(2, 8.9, 5.4, 1, 1, 0x4a5a34); P(2, 1, 1, .9, 1.3, .9, 'metal', 0x3a4238, { hard: 1 });
  desk(2, 12.6, 5.2, 0); desk(2, 12.6, 2.2, 0); desk(2, 18, 5.2, 0); desk(2, 18, 2.2, 0); P(2, 21.4, 3, .6, 1.4, 2, 'metal', 0x767c7a);
  for (const [x, z] of [[27, 1.4], [27, 4.4], [31, 6]]) { P(2, x, z, 1, .5, 2, 'fabric', 0x4b6272); P(2, x, z, 1, .12, 2, 'fabric', 0x4b6272, { y: 1.4 }); } P(2, 22.7, 2, .7, 1.9, 1.6, 'metal', 0x5b6a66, { hard: 1 });
  // server / lounge / transmitter
  rack(2, 2.6, 16, 0, 3); rack(2, 6.6, 16, 0, 3); rack(2, 5.4, 20.4, 0, 4, 0x30363c, 0xffb040); desk(2, .8, 13.8, 1);
  sofa(2, 13.4, 19.6, 0, 1, 0x8a3f2a); sofa(2, 17.6, 15.6, 1, 1, 0x8a3f2a); P(2, 13.6, 17.6, 1.4, .42, .8, 'wood', 0x3f2d22); P(2, 19.3, 20, .8, 1.1, 1.8, 'wood', 0x3f2d22); shelf(2, 15, 12.5, 0, 2.6);
  P(2, 24, 19.4, 3, 2.1, 1.1, 'metal', 0x5f7168, { hard: 1 }); P(2, 29.4, 19, 1.2, 2.1, 2.6, 'metal', 0x5f7168, { hard: 1 }); P(2, 24, 18.82, 2.4, .5, .04, 'glow', 0xffa030, { y: 1.1, nocol: 1, glow: 1 }); crate(2, 23, 14.8, .9);
  // basement
  P(0, 2.4, 2, 1.8, 2.2, 1.8, 'metal', 0x9a5a35, { hard: 1 }); P(0, 5.4, 1.6, 1.2, 1.7, 1.2, 'metal', 0x767c7a, { hard: 1 }); P(0, 2.4, 2.92, .5, .3, .04, 'glow', 0xff6a20, { y: .6, nocol: 1, glow: 1 }); crate(0, 8.4, 5.6);
  for (const [x, z, s] of [[14, 2, 1.1], [15.2, 2.1, .9], [19, 5.4, 1.1], [23, 2.6, 1.2], [24.2, 2.4, 1], [29.8, 4.6, 1.1]]) crate(0, x, z, s); shelf(0, 19.4, .5, 0, 4, 0x55524a); shelf(0, 27.4, .5, 0, 3, 0x55524a);
  shelf(0, 3.4, 15.2, 0, 3.6, 0x46504a); shelf(0, 9.2, 15.2, 0, 2.6, 0x46504a); shelf(0, .5, 18.6, 1, 3.4, 0x46504a); shelf(0, 7.4, 21.5, 0, 4, 0x46504a); P(0, 8.6, 18.6, 1.6, .8, .8, 'wood', 0x6b4b34);
  P(0, 13.2, 16, .9, 1.1, 2, 'conc', 0x8a908e, { hard: 1 }); P(0, 18.7, 17.6, .9, 1.1, 2.2, 'conc', 0x8a908e, { hard: 1 }); P(0, 16, 21.6, 7.6, .7, .5, 'metal', 0x3e6a7a, { y: 1.9, nocol: 1 });
  P(0, 25, 17.4, 2.4, 1.4, 1.4, 'metal', 0x2f6a7a, { hard: 1 }); P(0, 30.6, 20.4, 1.6, 2, 1.6, 'metal', 0x2f6a7a, { hard: 1 }); crate(0, 21.8, 20.8, 1.1);
  // outside
  P(1, -9, 4, 2.2, 2.4, 6, 'metal', 0x3f6f73, { hard: 1 }); P(1, 40, 3, 2.2, 1.9, 4.8, 'metal', 0xc4b58c, { hard: 1 }); P(1, 41, 18, 6, 2.5, 2.4, 'metal', 0xb0572f, { hard: 1 }); P(1, 6, 29, 2.4, 1.2, 1.2, 'wood', 0x7a5c38); P(1, 24, 31, 4, 1.3, 1.6, 'conc', 0x8a908e, { hard: 1 }); P(1, 18, -8, 3, 1.2, 1.2, 'wood', 0x7a5c38); P(1, 2, -9, 1.6, 1.4, 1.6, 'wood', 0x7a5c38); P(1, 30, -9, 2.4, 2.2, 5, 'metal', 0x5b6a66, { hard: 1 }); P(1, 37, 28, 2, 1.8, 2, 'metal', 0x6d7276, { hard: 1 });
  for (const [x, z] of [[-10.4, 15.6], [-6.4, 15.6], [-10.4, 19.6], [-6.4, 19.6]]) P(1, x, z, .5, 9, .5, 'metal', 0xc8452f, { hard: 1 });
  P(3, 8, 6, 2.4, 1.3, 1.8, 'metal', 0x8a908e, { hard: 1 }); P(3, 22, 16, 2, 1.1, 2, 'metal', 0x8a908e, { hard: 1 });
  for (const r of ROOMS) { const nx = Math.max(1, Math.round((r.x1 - r.x0) / 6.5)), nz = r.z1 - r.z0 > 9 ? 2 : 1; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) lights.push({ lv: r.lv, x: r.x0 + (r.x1 - r.x0) * (i + .5) / nx, z: r.z0 + (r.z1 - r.z0) * (j + .5) / nz, c: r.light, i: r.li }); }
  for (const [n, x, y, z, yaw] of [['Lobby', .4, 2.6, .5, -2.4], ['Ground Corridor', 31.6, 2.6, 8.4, 1.75], ['Upper Corridor', .4, 5.8, 8.4, -1.75], ['Lower Corridor', 31.6, -.6, 8.4, 1.75], ['Generator', 31.6, 2.6, 21.6, .8]]) cams.push({ n, x, y, z, yaw });
  return { boxes, panels, openings, lights, cams };
}
