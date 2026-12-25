// DRYWALL - original roster, weapons and tuning. All names, stats and gadgets belong to this game.
export const ATK = 0, DEF = 1;
export const RULES = { pick: 30, prep: 45, action: 180, end: 7, fuse: 45, plant: 7, disarm: 7, reinforce: 5, barricade: 2.6, unbar: 0.9, revive: 5, bleed: 40 };

// spread = hip spread (rad), rec = [vertical, horizontal] kick in degrees, ads = seconds to aim
export const WEAPONS = {
  kestrel: { name: 'Kestrel 5', cls: 'ar', wear: 26, dmg: 42, rpm: 780, mag: 31, res: 155, reload: 2.5, rec: [.62, .3], spread: .045, ads: .26, fall: [25, 45, .6], hole: .06, snd: [1, .9] },
  brandt: { name: 'Brandt H7', cls: 'ar', wear: 32, dmg: 52, rpm: 620, mag: 26, res: 130, reload: 2.9, rec: [.85, .28], spread: .05, ads: .3, fall: [28, 50, .62], hole: .07, snd: [.85, 1] },
  sorrel: { name: 'Sorrel A2', cls: 'ar', wear: 23, dmg: 38, rpm: 860, mag: 36, res: 144, reload: 2.4, rec: [.58, .42], spread: .045, ads: .25, fall: [24, 42, .6], hole: .06, snd: [1.1, .85] },
  halyard: { name: 'Halyard DM', cls: 'dmr', wear: 45, dmg: 78, rpm: 330, mag: 16, res: 80, reload: 2.8, rec: [1.7, .4], spread: .06, ads: .34, fall: [40, 70, .75], hole: .09, semi: 1, zoom: 2.4, snd: [.72, 1.1] },
  ox: { name: 'Ox LMG', cls: 'lmg', wear: 30, dmg: 44, rpm: 660, mag: 80, res: 160, reload: 5.2, rec: [.8, .5], spread: .07, ads: .45, fall: [30, 55, .65], hole: .07, snd: [.8, 1] },
  pip: { name: 'Pip 9', cls: 'smg', wear: 16, dmg: 30, rpm: 920, mag: 32, res: 160, reload: 2.2, rec: [.45, .3], spread: .035, ads: .2, fall: [16, 30, .5], hole: .05, snd: [1.35, .7] },
  marlow: { name: 'Marlow C', cls: 'smg', wear: 19, dmg: 36, rpm: 720, mag: 30, res: 150, reload: 2.4, rec: [.5, .22], spread: .035, ads: .21, fall: [18, 32, .55], hole: .05, snd: [1.2, .75] },
  vesper: { name: 'Vesper SD', cls: 'smg', wear: 17, dmg: 33, rpm: 800, mag: 30, res: 150, reload: 2.3, rec: [.42, .25], spread: .035, ads: .21, fall: [16, 28, .5], hole: .05, quiet: 1, snd: [1.2, .3] },
  gale: { name: 'Gale 12', cls: 'sg', wear: 62, dmg: 24, pellets: 8, rpm: 95, mag: 7, res: 35, reload: 3.6, rec: [3, .6], spread: .055, ads: .24, fall: [6, 14, .25], hole: .1, semi: 1, snd: [.6, 1.2] },
  stub: { name: 'Stub Auto', cls: 'sg', wear: 44, dmg: 17, pellets: 8, rpm: 260, mag: 10, res: 50, reload: 3, rec: [2.1, .8], spread: .065, ads: .22, fall: [5, 12, .25], hole: .09, semi: 1, snd: [.7, 1.1] },
  penny: { name: 'Penny .45', cls: 'pistol', wear: 22, dmg: 48, rpm: 400, mag: 12, res: 48, reload: 1.7, rec: [1.2, .3], spread: .03, ads: .15, fall: [12, 24, .5], hole: .05, semi: 1, snd: [1.3, .7] },
  tern: { name: 'Tern 9', cls: 'pistol', wear: 16, dmg: 38, rpm: 500, mag: 17, res: 68, reload: 1.6, rec: [.8, .25], spread: .026, ads: .14, fall: [12, 24, .5], hole: .05, semi: 1, snd: [1.5, .6] },
};
export const SECOND = {
  breach: { name: 'Wall Charge', n: 2, desc: 'Sticks to soft walls, barricades and hatches. Detonate remotely.', place: 1, remote: 1 },
  frag: { name: 'Frag', n: 2, desc: 'Bounces, 3 second fuse.', thrown: 1 },
  smoke: { name: 'Smoke', n: 2, desc: 'Blocks sightlines for 12 seconds.', thrown: 1 },
  stun: { name: 'Flashbang', n: 3, desc: 'Blinds anyone looking at it.', thrown: 1 },
  wire: { name: 'Razor Wire', n: 2, desc: 'Slows attackers and rattles loudly.', place: 1 },
  impact: { name: 'Impact Charge', n: 2, desc: 'Explodes on contact. Opens soft walls.', thrown: 1 },
  satchel: { name: 'Satchel', n: 1, desc: 'Thrown sticky explosive, remote trigger.', thrown: 1, remote: 1 },
  shield: { name: 'Cover Plate', n: 1, desc: 'Waist-high bulletproof cover.', place: 1 },
};
// gad.mode: place (surface), throw, use (instant), tool (melee swing), drone, toggle
const ROLE = { maul: 'Soft breacher', wisp: 'Electronics hunter', kiln: 'Hard breacher', static: 'Electronics denial', tremor: 'Motion intel', rivet: 'Hard breacher', hornet: 'Area clearing', bulwark: 'Shield entry', nettle: 'Flank watch', chorus: 'Camera intel', burr: 'Traps', snag: 'Entry denial', faraday: 'Breach denial', hush: 'Signal jammer', pane: 'One-way window', owl: 'Cameras', shade: 'Silent roamer', mender: 'Medic', skeet: 'Projectile defence', toll: 'Concussion traps' };
const o = (id, team, name, real, speed, prim, sec2, gad, look, bio) => ({ id, team, name, real, role: ROLE[id], speed, armor: 4 - speed, hp: [0, 125, 110, 100][speed], prim, side: speed > 1 ? 'tern' : 'penny', sec: sec2, gad, look, bio });
export const OPS = [
  o('maul', ATK, 'MAUL', 'Ingrid Tveit', 1, ['brandt', 'gale'], ['frag', 'stun'], { id: 'ram', name: 'Pneumatic Ram', n: 20, mode: 'tool', desc: 'One swing opens a doorway-sized gap in soft walls, barricades and hatches.' }, { a: 0xc8622d, b: 0x3a3f3a, head: 'hard' }, 'Demolition foreman. Knocks once.'),
  o('wisp', ATK, 'WISP', 'Lena Okoro', 2, ['sorrel', 'halyard'], ['smoke', 'breach'], { id: 'zap', name: 'Arc Skiff', n: 1, mode: 'drone', desc: 'A second drone with three arc shots that destroy defender electronics.' }, { a: 0x46b3a6, b: 0x2f3b45, head: 'hood' }, 'Line technician who prefers to work from another room.'),
  o('kiln', ATK, 'KILN', 'Rafe Dunmore', 2, ['kestrel', 'gale'], ['stun', 'smoke'], { id: 'lance', name: 'Thermal Curtain', n: 2, mode: 'place', remote: 1, desc: 'Burns a wide hole through reinforced walls and hatches. Remote trigger.' }, { a: 0xe0a526, b: 0x4a3b2e, head: 'mask' }, 'Shipyard cutter. Patient, precise, singed.'),
  o('static', ATK, 'STATIC', 'Ewan Pryce', 1, ['brandt', 'kestrel'], ['breach', 'frag'], { id: 'pulse', name: 'Pulse Can', n: 3, mode: 'throw', desc: 'Shuts down all electronics within 5 m for 12 seconds, even through walls.' }, { a: 0x5b84c4, b: 0x31363c, head: 'cap' }, 'Retired radio engineer with a grudge against radios.'),
  o('tremor', ATK, 'TREMOR', 'Mateo Quill', 2, ['sorrel', 'halyard'], ['stun', 'breach'], { id: 'quake', name: 'Ground Listener', n: 2, mode: 'use', desc: 'After a 3 s warning, marks every defender who moves for 2.5 seconds.' }, { a: 0xb04a4a, b: 0x3a3a44, head: 'headset' }, 'Seismologist. Hears you shift your weight.'),
  o('rivet', ATK, 'RIVET', 'Sunniva Holt', 2, ['kestrel', 'ox'], ['smoke', 'frag'], { id: 'bolt', name: 'Bolt Gun', n: 4, mode: 'throw', desc: 'Fires burning bolts that punch crouch-sized holes in reinforcement.' }, { a: 0xd6d2c0, b: 0x38424e, head: 'hard' }, 'Bridge rigger. Never leaves a wall as she found it.'),
  o('hornet', ATK, 'HORNET', 'Anton Varga', 1, ['ox', 'brandt'], ['smoke', 'stun'], { id: 'drill', name: 'Bore Charge', n: 3, mode: 'place', desc: 'Drills through walls, floors or windows, then bursts on the far side.' }, { a: 0xd9c12f, b: 0x2c2c2a, head: 'mask' }, 'Mining surveyor. Loud by profession.'),
  o('bulwark', ATK, 'BULWARK', 'Bram Oduya', 2, ['tern'], ['breach', 'smoke'], { id: 'glare', name: 'Glare Panel', n: 4, mode: 'use', desc: 'Carries a full-height shield. The panel blinds enemies in front within 6 m.' }, { a: 0x9aa7b0, b: 0x23282d, head: 'visor' }, 'Crowd-control veteran with a very large flashlight.'),
  o('nettle', ATK, 'NETTLE', 'Safiya Rhaman', 2, ['kestrel', 'halyard'], ['breach', 'stun'], { id: 'tangle', name: 'Tangle Pod', n: 3, mode: 'throw', desc: 'Sticky trap: pins and marks any defender who passes it.' }, { a: 0x7ba05b, b: 0x4b4637, head: 'scarf' }, 'Long-range scout. Watches the way you came in.'),
  o('chorus', ATK, 'CHORUS', 'Jun Akiyama', 3, ['pip', 'halyard'], ['smoke', 'stun'], { id: 'hijack', name: 'Open Mic', n: 2, mode: 'use', desc: 'For 15 s: defender cameras are yours and their radios broadcast every footstep.' }, { a: 0xc45fa0, b: 0x2e2a3a, head: 'headset' }, 'Pirate broadcaster. Always on your frequency.'),
  o('burr', DEF, 'BURR', 'Agnes Mbeki', 2, ['marlow', 'gale'], ['wire', 'shield'], { id: 'shard', name: 'Burr Mine', n: 3, mode: 'throw', desc: 'Sticks anywhere. Arms on proximity, bursts one second later.' }, { a: 0x8fae4a, b: 0x3b3326, head: 'scarf' }, 'Hedge-layer. Everything she plants has thorns.'),
  o('snag', DEF, 'SNAG', 'Pavel Drozd', 2, ['pip', 'stub'], ['impact', 'satchel'], { id: 'trip', name: 'Trip Bar', n: 5, mode: 'place', desc: 'Fits in doors and windows. Detonates when an attacker crosses.' }, { a: 0x8c5a35, b: 0x2f3328, head: 'cap' }, 'Trapper from the high forest.'),
  o('faraday', DEF, 'FARADAY', 'Noor Haddad', 1, ['marlow', 'halyard'], ['wire', 'impact'], { id: 'rail', name: 'Live Rail', n: 2, mode: 'throw', desc: 'Electrifies reinforcements and wire within 2.5 m, frying attacker charges.' }, { a: 0x3f8fd0, b: 0x37322c, head: 'visor' }, 'Substation chief. Do not touch.'),
  o('hush', DEF, 'HUSH', 'Colm Reddy', 2, ['marlow', 'gale'], ['satchel', 'wire'], { id: 'damp', name: 'Dampener', n: 4, mode: 'place', desc: 'Stops drones and blocks remote charges within 2.8 m.' }, { a: 0x6f7682, b: 0x25272b, head: 'mask' }, 'Sound engineer who finally got some quiet.'),
  o('pane', DEF, 'PANE', 'Odile Fournier', 1, ['vesper', 'gale'], ['impact', 'wire'], { id: 'port', name: 'Porthole', n: 2, mode: 'place', desc: 'Wide bulletproof one-way window for any soft or reinforced wall. Punches craze the glass; shooting the latch under it drops the pane.' }, { a: 0x9c79c9, b: 0x33303a, head: 'visor' }, 'Glazier. Sees everything, says little.'),
  o('owl', DEF, 'OWL', 'Tess Marchetti', 2, ['pip', 'stub'], ['satchel', 'shield'], { id: 'eye', name: 'Watch Eye', n: 3, mode: 'throw', desc: 'Throwable camera for the whole team. Sticks to any surface.' }, { a: 0xd08a3c, b: 0x2d3a3a, head: 'headset' }, 'Night-shift security, twenty years, no incidents.'),
  o('shade', DEF, 'SHADE', 'Ines Caldeira', 3, ['vesper', 'stub'], ['impact', 'shield'], { id: 'quiet', name: 'Soft Step', n: 3, mode: 'use', desc: 'For 10 s: silent movement, invisible to drones, immune to Ground Listener.' }, { a: 0x4a4f6b, b: 0x1e2028, head: 'hood' }, 'Former stage dancer. You will not hear her.'),
  o('mender', DEF, 'MENDER', 'Dr. Luc Ferreira', 1, ['marlow', 'gale'], ['wire', 'impact'], { id: 'dose', name: 'Dose Pistol', n: 3, mode: 'use', desc: 'Heals a teammate at range, or yourself. Picks up the downed instantly.' }, { a: 0xd8dde0, b: 0x3a4652, head: 'cap' }, 'Ship surgeon. Bills later.'),
  o('skeet', DEF, 'SKEET', 'Hanna Vogt', 3, ['sorrel', 'stub'], ['shield', 'wire'], { id: 'inter', name: 'Clay Shooter', n: 3, mode: 'place', desc: 'Shoots incoming projectiles out of the air within 4 m. Two shots each.' }, { a: 0xd94f3a, b: 0x3c4030, head: 'headset' }, 'Olympic trap shooter, twice robbed of gold.'),
  o('toll', DEF, 'TOLL', 'Kasia Bielik', 3, ['pip', 'gale'], ['shield', 'satchel'], { id: 'bell', name: 'Tolling Mine', n: 3, mode: 'throw', desc: 'Sticky concussion mine. Leaves attackers dizzy and slow.' }, { a: 0x57b06a, b: 0x2a2f38, head: 'hood' }, 'Bell-founder’s daughter. Rings ears.'),
];
// How long each gadget takes in the hands, and the point (0..1) at which it takes effect. Every one has its own animation.
export const USE = { ram: [.8, .55], zap: [1, .7], lance: [1.9, .8], pulse: [.8, .6], quake: [1.5, .75], bolt: [.5, .3], drill: [1.7, .75], glare: [.6, .4], tangle: [.8, .6], hijack: [1.4, .75], shard: [.8, .6], trip: [1.5, .8], rail: [.8, .6], damp: [1.3, .75], port: [2.2, .8], eye: [.8, .6], quiet: [1.1, .7], dose: [.6, .35], inter: [1.6, .75], bell: [.8, .6], breach: [1.3, .75], frag: [.9, .65], smoke: [.8, .6], stun: [.8, .6], wire: [1.5, .7], impact: [.7, .55], satchel: [.8, .6], shield: [1.6, .75], throwd: [.9, .7], det: [.5, .4] };
export const PLACED = new Set(['lance', 'drill', 'trip', 'damp', 'port', 'inter', 'breach', 'wire', 'shield']);
export const OP = Object.fromEntries(OPS.map(x => [x.id, x]));
export const SPEED = [0, 0.86, 0.93, 1.0];
export const STAND = 0, CROUCH = 1, PRONE = 2;
export const EYE = [1.62, 1.05, .36], HGT = [1.74, 1.2, .5];
