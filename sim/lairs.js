// Shared deterministic lair registry & post-boss portal respawn placement.
// Zero Three.js, zero DOM — used identically by sim/server-sim.js and client/fx-combat.js
// so every guard camp, mini-boss, and Raid Boss shares one exact mob ID across server and clients.
import { hexDist, isWalkable } from './world-gen.js';
import { MINI_ARCHETYPES } from './combat-rules.js';
import { WOOKAR, WOOKAR_SEAT } from './wookar.js';

export const CAMP_TIER_SCALE = {
  2: { hpScale: 1.35, tierMul: 1.1 },
  3: { hpScale: 2.1,  tierMul: 1.35 },
  4: { hpScale: 2.8,  tierMul: 1.6 },
};

// Iterates W.tiles in the exact order fx-world.js creates ents, assigning deterministic positive IDs:
//   - Wookar keeps WOOKAR_SEAT (1) for compatibility.
//   - Every other placed boss, mini-boss, and camp guard gets sequential IDs starting at 2.
export function collectLairSpecs(W) {
  const lairs = [];
  let nextId = WOOKAR_SEAT + 1;
  let miniIdx = 0;

  for (const t of W.tiles) {
    if (t.boss) {
      const id = nextId++;
      lairs.push({
        key: `boss:${t.q},${t.r}`,
        kind: 'boss',
        tile: t,
        q: t.q,
        r: t.r,
        x: t.x,
        z: t.z,
        mobs: [{
          id,
          kind: 'boss',
          type: 'golem',
          x: t.x - 0.2,
          z: t.z - 0.2,
          ry: Math.atan2(-t.x, -t.z),
          tierMul: 1,
          hpScale: 1,
        }],
      });
    }
    if (t.mini) {
      const isWookar = t.mini.bossId === WOOKAR.id;
      const id = isWookar ? WOOKAR_SEAT : nextId++;
      const arch = isWookar ? WOOKAR : MINI_ARCHETYPES[miniIdx++ % MINI_ARCHETYPES.length];
      lairs.push({
        key: `mini:${t.q},${t.r}`,
        kind: 'mini',
        tile: t,
        q: t.q,
        r: t.r,
        x: t.x,
        z: t.z,
        isWookar,
        arch,
        mobs: [{
          id,
          kind: 'mini',
          type: 'mini',
          x: t.x,
          z: t.z,
          ry: Math.atan2(-t.x, -t.z),
          isWookar,
          arch,
          tierMul: 1,
          hpScale: 1,
        }],
      });
    }
    if (t.camp) {
      const ct = t.camp.tier || 2;
      const sc = CAMP_TIER_SCALE[ct] || CAMP_TIER_SCALE[4];
      const members = [];
      for (let k = 0; k < t.camp.n; k++) {
        const a = (k / t.camp.n) * 6.28 + 0.4;
        members.push({
          id: nextId++,
          kind: 'camp',
          type: 'guard',
          x: t.x + Math.cos(a) * 0.8,
          z: t.z + Math.sin(a) * 0.8,
          ry: a + Math.PI,
          tier: ct,
          hpScale: sc.hpScale,
          tierMul: sc.tierMul,
        });
      }
      lairs.push({
        key: `camp:${t.q},${t.r}`,
        kind: 'camp',
        tile: t,
        q: t.q,
        r: t.r,
        x: t.x,
        z: t.z,
        tier: ct,
        mobs: members,
      });
    }
  }

  return { lairs, maxId: nextId - 1 };
}

// Picks `count` brand-new walkable, reachable portal tiles around the island perimeter/outer ring,
// avoiding every previous portal tile (and staying well outside the Command Post / home meadow).
export function pickRespawnPortalTiles(W, oldPortalCoords = [], count = 0, rng = Math.random, blocked = null) {
  const want = Math.max(4, count || W.portals?.length || 12);
  const oldList = oldPortalCoords.map((p) => (p.t ? { q: p.t.q, r: p.t.r } : { q: p.q, r: p.r }));
  const oldSet = new Set(oldList.map((p) => `${p.q},${p.r}`));
  const blockedSet = blocked instanceof Set ? blocked : new Set();
  const minHome = Math.max(9, Math.round((W.R || 26) * 0.46));
  const flood = W.flood?.dist;

  const baseCandidates = W.tiles.filter((t) =>
    isWalkable(t)
    && t.type !== 'bridge'
    && !t.ramp
    && !t.solid
    && !oldSet.has(`${t.q},${t.r}`)
    && !blockedSet.has(`${t.q},${t.r}`)
    && hexDist(0, 0, t.q, t.r) >= minHome
    && (!flood || flood.has(`${t.q},${t.r}`))
  );

  // Distribute picks evenly around the compass so every flank of the island gets fresh rifts.
  const picked = [];
  const tryPick = (minOldDist, minSelfDist, avoidFeatures) => {
    const sectors = want;
    const baseAngle = rng() * Math.PI * 2;
    for (let s = 0; s < sectors && picked.length < want; s++) {
      const targetAng = baseAngle + (s / sectors) * Math.PI * 2;
      let best = null, bestScore = -1e9;
      for (const t of baseCandidates) {
        if (picked.includes(t)) continue;
        if (avoidFeatures && (t.node || t.boss || t.mini || t.poi)) continue;
        if (minOldDist > 0 && oldList.some((o) => hexDist(t.q, t.r, o.q, o.r) < minOldDist)) continue;
        if (minSelfDist > 0 && picked.some((p) => hexDist(t.q, t.r, p.q, p.r) < minSelfDist)) continue;
        const ang = Math.atan2(t.z, t.x);
        const da = Math.abs(Math.atan2(Math.sin(ang - targetAng), Math.cos(ang - targetAng)));
        // Prefer tiles near this compass sector and comfortably out toward the outer ring
        const score = -da * 5.0 + hexDist(0, 0, t.q, t.r) * 0.14 + (rng() - 0.5) * 0.35;
        if (score > bestScore) { bestScore = score; best = t; }
      }
      if (best) picked.push(best);
    }
  };

  tryPick(3, 5, true);
  if (picked.length < want) tryPick(2, 4, true);
  if (picked.length < want) tryPick(1, 3, false);
  if (picked.length < want) tryPick(1, 2, false);

  return picked;
}
