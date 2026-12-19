// Tower looks: what each tower wears at each of its five levels. Pure data (no Three.js), shared by the game (fx-build, batched
// instances) and the FX Lab so both show the same towers.
// Height lock: a level-up may add bastions, banners, braziers, ground piles and glowing gems, but never rises above the Lv 1 crown line.
// Every part is placed from the tower's own geometry G = { crown, hw, cx, cz }: the Lv 1 crown height, the half-width of the stone body
// and the body's centre, so one recipe dresses a game tower and its lab twin alike.

// gltf pieces used as dressing: vertical extent [y0, y1] and width at scale 1 (measured from the models)
export const MODEL = {
  'banner_yellow_full.gltf': { y0: 0, y1: 0.5, w: 0.16 }, 'banner_blue_full.gltf': { y0: 0, y1: 0.5, w: 0.16 }, 'banner_red_full.gltf': { y0: 0, y1: 0.5, w: 0.16 }, 'banner_green_full.gltf': { y0: 0, y1: 0.5, w: 0.16 },
  'torch_lit.gltf': { y0: -0.4, y1: 0.73, w: 0.56 },
  'barrel_large.gltf': { y0: 0, y1: 2, w: 1.8 }, 'crate_A_big.gltf': { y0: 0, y1: 0.21, w: 0.22 },
  'Gem_Large.gltf': { y0: -0.38, y1: 0.38, w: 0.76 }, 'Gem_Medium.gltf': { y0: -0.23, y1: 0.23, w: 0.46 }, 'Gem_Small.gltf': { y0: -0.15, y1: 0.15, w: 0.3 },
  'Gems_Pile_Small.gltf': { y0: 0, y1: 0.64, w: 1.05 }, 'Gems_Pile_Large.gltf': { y0: 0, y1: 0.75, w: 1.35 },
  'Stone_Bricks_Stack_Large.gltf': { y0: 0, y1: 1.23, w: 1.5 }, 'Stone_Chunks_Large.gltf': { y0: 0, y1: 1.04, w: 1.5 }, 'rock_single_A.gltf': { y0: 0, y1: 0.07, w: 0.3 },
  'projectile_cannonball.gltf': { y0: -0.08, y1: 0.08, w: 0.16 }, 'shield_round_color.gltf': { y0: -0.44, y1: 0.44, w: 0.88 },
  'building_tower_base_yellow.gltf': { y0: 0, y1: 1.5, w: 0.92 }, 'arch_gate.gltf': { y0: 0, y1: 4.41, w: 4.22 },
};

// the game's towers: Lv 1 crown height (model height x def.sc), body half-width and body centre, all in world units
export const LOOK = {
  arrow:     { crown: 2.52, hw: 0.58, cx: 0, cz: 0 },
  frost:     { crown: 2.74, hw: 0.68, cx: 0, cz: 0 },
  cannon:    { crown: 2.35, hw: 0.55, cx: 0, cz: 0.03 },
  fire:      { crown: 2.52, hw: 0.58, cx: 0, cz: 0 },
  spire:     { crown: 2.94, hw: 0.7, cx: 0, cz: 0 },
  sanctuary: { crown: 0.95, hw: 0.64, cx: 0, cz: -0.45 },
  mortar:    { crown: 2.25, hw: 0.55, cx: 0, cz: -0.07 },
};
// the body's own colour ladder: copper, silver, gold, platinum, mythic (a gentle multiply on the stone, never a repaint)
export const BODY_TINT = [[1, 1, 1], [1.04, 1.04, 1.08], [1.14, 1.06, 0.9], [1.1, 1.14, 1.22], [1.24, 1.3, 1.48]];
export const HOT = { ice: [0.6, 1.7, 2.6], gold: [2.4, 1.7, 0.5], fire: [2.8, 0.9, 0.25], arc: [1.2, 1.5, 3.0], life: [1.2, 2.4, 1.4], white: [2.2, 2.4, 2.8], moon: [1.6, 1.8, 2.8] };
export const GLOW_HEX = { ice: 0x9fe4ff, gold: 0xffd27a, fire: 0xff7a2a, arc: 0x8cb4ff, life: 0xa8ffb8, white: 0xe8f4ff, moon: 0xc8d4ff };

const BAN = { 2: 'banner_yellow_full.gltf', 3: 'banner_red_full.gltf', 4: 'banner_blue_full.gltf', 5: 'banner_green_full.gltf' };

// tiny builder: positions are fractions of the body: x/z in half-widths from the centre, y as a fraction of the crown line
// everything stays inside the hex tile (circumradius ~1.0); parts that would reach further are pulled in toward the tower
export const REACH = 1.0;
const make = (G) => {
  const k = G.hw / 0.58, mk = (f, x, y, z, o = {}) => {
    const s = (o.s ?? 1) * k, ax = G.cx + x * G.hw * 0.72, az = G.cz + z * G.hw * 0.72, r = Math.hypot(ax, az), half = MODEL[f].w * s * 0.5, f2 = r + half > REACH ? Math.max(0, REACH - half) / r : 1;
    return { f, p: [ax * f2, y * G.crown, az * f2], s, sy: o.sy, ry: o.ry || 0, hot: o.hot, gl: o.gl };
  };
  const banner = (lv, x, y, z, o = {}) => mk(BAN[lv], x, y, z, { s: 1.7, ...o });
  const torch = (x, y, z, hot = 'fire') => mk('torch_lit.gltf', x, y, z, { s: 0.45, hot, gl: hot });
  const crate = (x, z, s = 2.4, ry = 0) => mk('crate_A_big.gltf', x, 0, z, { s, ry });
  const keg = (x, z, s = 0.22, ry = 0) => mk('barrel_large.gltf', x, 0, z, { s, ry });
  const ball = (x, y, z) => mk('projectile_cannonball.gltf', x, y, z, { s: 2.2 });
  const bastion = (x, z, h = 0.5) => mk('building_tower_base_yellow.gltf', x, 0, z, { s: 0.5, sy: h });
  const gem = (size, x, y, z, hot, o = {}) => mk(size === 'L' ? 'Gem_Large.gltf' : size === 'M' ? 'Gem_Medium.gltf' : 'Gem_Small.gltf', x, y, z, { s: 1, hot, gl: hot, ...o });
  const pile = (big, x, z, hot, s = 0.5) => mk(big ? 'Gems_Pile_Large.gltf' : 'Gems_Pile_Small.gltf', x, 0, z, { s, hot, gl: hot });
  const rocks = (x, z, s = 0.45, ry = 0) => mk('Stone_Chunks_Large.gltf', x, 0, z, { s, ry });
  const shield = (x, y, z, ry = 0) => mk('shield_round_color.gltf', x, y, z, { s: 0.5, ry });
  const arch = (x, z, ry = 0) => mk('arch_gate.gltf', x, 0, z, { s: 0.14, ry });
  const ring4 = (fn) => [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b], i) => fn(a, b, i));
  return { mk, banner, torch, crate, keg, ball, bastion, gem, pile, rocks, shield, arch, ring4 };
};

// what each level ADDS to the one before it (level 1 is the bare tower)
const RECIPE = {
  arrow: (G, M) => ({
    2: [M.banner(2, 0, 0.6, 1.08), M.crate(1.2, 0.7), M.crate(-1.15, 0.85, 2.0, 0.6), M.shield(-0.55, 0.36, 1.05), M.shield(0.55, 0.36, 1.05)],
    3: [M.torch(1.15, 0.72, 0.9), M.torch(-1.15, 0.72, 0.9), M.banner(3, 1.1, 0.55, 0.2, { ry: Math.PI / 2 }), M.banner(3, -1.1, 0.55, 0.2, { ry: -Math.PI / 2 })],
    4: [M.bastion(1.45, 0.95), M.bastion(-1.45, 0.95), M.gem('S', 0, 0.3, 1.06, 'white', { s: 1.4 }), M.gem('S', 0, 0.5, 1.06, 'white', { s: 1.4 }), M.gem('S', 0, 0.7, 1.06, 'white', { s: 1.4 })],
    5: [...M.ring4((a, b) => M.gem('M', a * 0.95, 0.88, b * 0.95, 'arc', { s: 1.2 })), M.pile(false, 0, 1.55, 'arc', 0.6), M.banner(5, 0, 0.62, -1.08, { ry: Math.PI })],
  }),
  frost: (G, M) => ({
    2: [M.banner(2, 0, 0.6, 1.08), M.gem('M', 0.95, 0.12, 0.7, 'ice', { s: 1.3 }), M.gem('M', -0.95, 0.12, 0.7, 'ice', { s: 1.3 })],
    3: [M.pile(false, 1.4, 0.5, 'ice', 0.5), M.pile(false, -1.4, 0.5, 'ice', 0.5), M.gem('S', 0.7, 0.86, 0.95, 'ice', { s: 1.3 }), M.gem('S', -0.7, 0.86, 0.95, 'ice', { s: 1.3 }), M.gem('S', 0, 0.9, -1.0, 'ice', { s: 1.3 })],
    4: [M.bastion(1.45, 0.9, 0.55), M.bastion(-1.45, 0.9, 0.55), M.gem('M', 0, 0.35, 1.06, 'ice', { s: 1.2 }), M.gem('M', 0, 0.62, 1.06, 'ice', { s: 1.2 }), M.pile(true, 0, 1.6, 'ice', 0.55)],
    5: [...M.ring4((a, b) => M.gem('M', a * 0.9, 0.86, b * 0.9, 'white', { s: 1.3 })), M.pile(true, 1.6, -0.9, 'white', 0.5), M.pile(true, -1.6, -0.9, 'white', 0.5), M.banner(5, 0, 0.62, -1.08, { ry: Math.PI })],
  }),
  cannon: (G, M) => ({
    2: [M.ball(1.15, 0.07, 0.9), M.ball(1.45, 0.07, 0.75), M.ball(1.3, 0.2, 0.82), M.banner(2, 0, 0.55, 1.12), M.keg(-1.2, 0.8)],
    3: [M.keg(-1.2, 0.8, 0.26), M.keg(-1.55, 0.2, 0.22, 1), M.torch(1.15, 0.7, -0.9), M.torch(-1.15, 0.7, -0.9), M.shield(0, 0.34, 1.1)],
    4: [M.bastion(1.5, -0.2, 0.6), M.bastion(-1.5, -0.2, 0.6), M.gem('S', 1.12, 0.4, 0.2, 'fire', { s: 1.4, ry: Math.PI / 2 }), M.gem('S', -1.12, 0.4, 0.2, 'fire', { s: 1.4, ry: Math.PI / 2 }), M.rocks(0, 1.7, 0.35)],
    5: [M.pile(true, 1.5, 1.1, 'fire', 0.5), M.pile(true, -1.5, 1.1, 'fire', 0.5), ...M.ring4((a, b) => M.gem('M', a * 1.05, 0.72, b * 0.7, 'fire', { s: 1.1 })), M.banner(5, 0, 0.55, -1.12, { ry: Math.PI })],
  }),
  fire: (G, M) => ({
    2: [M.banner(2, 0, 0.6, 1.08), M.torch(1.1, 0.35, 0.9), M.torch(-1.1, 0.35, 0.9)],
    3: [M.pile(false, 1.35, 0.7, 'fire', 0.45), M.pile(false, -1.35, 0.7, 'fire', 0.45), M.torch(1.1, 0.72, -0.9), M.torch(-1.1, 0.72, -0.9), M.gem('S', 0, 0.3, 1.06, 'fire', { s: 1.4 })],
    4: [M.bastion(1.45, 0.95), M.bastion(-1.45, 0.95), M.gem('S', 0, 0.5, 1.06, 'fire', { s: 1.4 }), M.gem('S', 0, 0.7, 1.06, 'fire', { s: 1.4 }), M.rocks(0, 1.7, 0.35)],
    5: [...M.ring4((a, b) => M.gem('M', a * 0.95, 0.88, b * 0.95, 'fire', { s: 1.2 })), M.pile(true, 0, 1.6, 'fire', 0.55), M.banner(5, 0, 0.62, -1.08, { ry: Math.PI })],
  }),
  spire: (G, M) => ({
    2: [M.banner(2, 0, 0.6, 1.08), M.gem('S', 1.0, 0.22, 0.7, 'arc', { s: 1.3 }), M.gem('S', -1.0, 0.22, 0.7, 'arc', { s: 1.3 })],
    3: [M.gem('M', 0.95, 0.78, 0.55, 'arc', { s: 1.1 }), M.gem('M', -0.95, 0.78, 0.55, 'arc', { s: 1.1 }), M.gem('M', 0, 0.8, -1.0, 'arc', { s: 1.1 }), M.torch(1.2, 0.4, -0.7, 'gold')],
    4: [M.bastion(1.45, 0.95, 0.55), M.bastion(-1.45, 0.95, 0.55), M.gem('M', 0, 0.3, 1.06, 'arc', { s: 1.2 }), M.gem('M', 0, 0.55, 1.06, 'arc', { s: 1.2 }), M.pile(false, 0, 1.6, 'arc', 0.55)],
    5: [...M.ring4((a, b) => M.gem('L', a * 0.95, 0.85, b * 0.95, 'white', { s: 0.9 })), M.pile(true, 1.6, -0.9, 'arc', 0.5), M.pile(true, -1.6, -0.9, 'arc', 0.5), M.banner(5, 0, 0.62, -1.08, { ry: Math.PI })],
  }),
  mortar: (G, M) => ({
    2: [M.rocks(1.35, 0.8, 0.4), M.banner(2, 0, 0.55, 1.12), M.rocks(-1.3, 0.9, 0.32, 1)],
    3: [M.torch(1.15, 0.55, 0.9), M.torch(-1.15, 0.55, 0.9), M.keg(1.4, -0.5, 0.24), M.banner(3, 1.1, 0.5, 0.2, { ry: Math.PI / 2 })],
    4: [M.bastion(1.5, 0.3, 0.6), M.bastion(-1.5, 0.3, 0.6), M.gem('S', 0, 0.28, 1.1, 'fire', { s: 1.4 }), M.gem('S', 0, 0.48, 1.1, 'fire', { s: 1.4 }), M.rocks(0, 1.75, 0.5)],
    5: [M.pile(true, 1.55, 1.0, 'fire', 0.5), M.pile(true, -1.55, 1.0, 'fire', 0.5), ...M.ring4((a, b) => M.gem('M', a * 1.0, 0.7, b * 0.75, 'fire', { s: 1.1 })), M.banner(5, 0, 0.55, -1.12, { ry: Math.PI })],
  }),
  sanctuary: (G, M) => ({
    // Lv 2 a small banner (the silver bells swing in the lab layer), Lv 3 is lab-layer only (gold bells + blooms),
    // Lv 4 moonstone prisms in arched wings, Lv 5 a banner (the leaf crown is a lab-layer effect)
    2: [M.banner(2, 0, 0.3, 0.9, { s: 0.8 })],
    4: [M.arch(1.4, 0.1, Math.PI / 2), M.arch(-1.4, 0.1, Math.PI / 2), M.gem('S', 1.4, 0.3, 0.1, 'moon', { s: 0.9 }), M.gem('S', -1.4, 0.3, 0.1, 'moon', { s: 0.9 })],
    5: [M.banner(5, 0, 0.3, -1.2, { s: 0.8, ry: Math.PI })],
  }),
};

export const TOWER_TYPES = Object.keys(RECIPE);
const cache = new Map();
const recipeFor = (type, G) => {
  const key = `${type}|${G.crown}|${G.hw}|${G.cx}|${G.cz}`;
  if (!cache.has(key)) cache.set(key, RECIPE[type](G, make(G)));
  return cache.get(key);
};
// parts a tower wears at `level` (cumulative); each carries `lv`, the level it first appeared at, so a level-up knows what is new
export const dressFor = (type, level, G = LOOK[type]) => {
  const rec = recipeFor(type, G), out = [];
  for (let l = 2; l <= Math.min(5, level); l++) for (const p of rec[l] || []) out.push({ ...p, lv: l });
  return out;
};
export const partTop = (p) => p.p[1] + MODEL[p.f].y1 * (p.sy ?? p.s);
// farthest reach of a part from the tower's centre axis (x/z), counting its width
export const partReach = (p) => Math.hypot(p.p[0], p.p[2]) + MODEL[p.f].w * p.s * 0.5;
