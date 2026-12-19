// Towers and upgrades: six tower families x five tiers, built only from KayKit pieces (stacked tower bodies, flags,
// crystals) plus glowing rings whose colour and number climb with the tier.
import {
  THREE, S, rand, clamp, lerp, V, hot, scene, camera, stage, renderer, bloom, inst, node, char, load, equip, handBone, wpos, ownMats, setEmissive,
  Spring, spawn, after, onTick, hitstop, shake, sparks, debris, puff, star, dome, ring, scorch, flash, trail, lightning, popText, explosion, sfx,
  flameBolt, iceBolt, iceBoltSpin, coldMist, iceSpikes, iceLane, burn, crystal, BLUE, poolTex, glowRise, poolGlow, arrowStyle, lob, armTip,
} from '../client/fx-core.js';
import { dressFor, BODY_TINT, GLOW_HEX } from '../client/tower-looks.js';

const Z0 = -1.8, SLOT = [-4.8, -2.4, 0, 2.4, 4.8];
const TIER = [
  { n: 'Copper', c: 0xd2753a, e: 0.0, m: 0 }, { n: 'Silver', c: 0xdfe5ee, e: 0.1, m: 0 }, { n: 'Gold', c: 0xffc43a, e: 0.3, m: 0.5 },
  { n: 'Sparkle Platinum', c: 0xeaf6ff, e: 0.9, m: 1.6 }, { n: 'Mythic Platinum', c: 0xbfe4ff, e: 1.8, m: 3.2 },
];
const crit = (k) => 2 * Math.sqrt(k);
// each lab family wears the dress of its game twin; G is the Lv 1 body of the lab model (crown height, half-width, centre)
const LABG = {
  cannon: ['cannon', { crown: 2.25, hw: 0.5, cx: 0, cz: 0.03 }], catapult: ['mortar', { crown: 2.16, hw: 0.5, cx: 0, cz: -0.07 }], archer: ['arrow', { crown: 2.33, hw: 0.46, cx: 0, cz: 0 }],
  fire: ['fire', { crown: 2.3, hw: 0.5, cx: 0, cz: 0 }], bolt: ['spire', { crown: 2.3, hw: 0.5, cx: 0, cz: 0 }], frost: ['frost', { crown: 2.3, hw: 0.5, cx: 0, cz: 0 }], sanctuary: ['sanctuary', { crown: 0.95, hw: 0.64, cx: 0, cz: -0.45 }],
};

const FAMILY = {
  cannon: { label: 'ðŸ’£ Cannon', info: ['1 barrel, iron ball', '2 barrels, bigger balls', '2 big barrels, wide blasts', '3 barrels, heavy shells + scorch', '4 barrels, huge blasts, shock rings'] },
  catapult: { label: 'ðŸª¨ Catapult', info: ['Light rock', 'Bigger rock', 'Flaming boulder', 'Cluster: 3 rocks', 'Meteor boulder, giant crater'] },
  archer: { label: 'ðŸ¹ Archers', info: ['1 archer, plain arrows', '2 archers', '2 archers, flame arrows', '3 archers, flame volleys', '4 archers, thunder volleys'] },
  fire: { label: 'ðŸ”¥ Fire caster', info: ['Small ember crystal', 'Bigger bolt', '2 bolts', '3 bolts, burning ground', 'Inferno core, 3 bolts'] },
  bolt: { label: 'âš¡ Electric caster', info: ['Single zap', 'Chains to 2', 'Chains to 3', 'Chains to 4, thick arcs', 'Storm core, chains to 6'] },
  frost: { label: 'â„ Frost caster', info: ['Frost bolt, freezes 1', 'Bigger bolt, freezes an area', 'Bolt + ice spike ring', 'Ice spike lane', 'Glacier lane, freezes all'] },
  sanctuary: { label: '✨ Sanctuary', info: ['Soft warm heart-light and ground glow', 'Silver prayer bells chime on each pulse, motes drift', 'Gold bells, blooms grow at the foot', 'Moonstone prisms in arched wings, wisps orbit and fly to allies', 'Living-light leaf crown, leaves fall on allies and walls'] },
};

export default async function towers(ctx) {
  const { scenes, setStep, wait, until, flight, shotT, SPEED, mkEnemy, hit: hit0, enemies, resetEnemies, freezeEnemy, cannonShot } = ctx;
  const hit = (e, d, o = {}) => hit0(e, d, { ...o, dmg: Math.max(1, Math.round((o.dmg || 12) / 6)) });
  const g = new THREE.Group(); scene.add(g); g.visible = false;
  const row = new THREE.Group(); g.add(row);
  const demoG = new THREE.Group(); g.add(demoG);
  renderer.localClippingEnabled = true;

  const ballSrc = await load('projectile_cannonball.gltf'), rockSrc = await load('projectile_catapult.gltf'), arrowSrc = await load('arrow_bow.gltf');
  const foes = [await mkEnemy(-1.6, 3.3, -Math.PI / 2), await mkEnemy(0, 4.0, -Math.PI / 2), await mkEnemy(1.6, 3.3, -Math.PI / 2)];
  foes.forEach((e) => { e.c.wrap.rotation.y = -Math.PI / 2; e.face = -Math.PI / 2; g.add(e.c.wrap); });
  const alive = () => foes.filter((e) => !e.dead);
  const prep = () => foes.forEach((e) => { if (!e.dead && !e.frozen) { e.hp = e.hpMax = 99; } });
  const chestOf = (e) => e.pos.clone().add(V(0, 1.0, 0));
  const nearest = (t) => alive().slice().sort((a, b) => a.pos.distanceTo(t.pos) - b.pos.distanceTo(t.pos));
  const dust = (p) => { for (let i = 0; i < 3; i++) puff(p.clone().add(V(rand(-0.3, 0.3), 0.1, rand(-0.3, 0.3))), { size: 0.5, grow: 2, life: 0.9, color: 0x8a8070, rise: 0.5, a0: 0.4 }); };

  const tickers = new Set();
  onTick((dt) => { try { lab.style.display = g.visible ? 'block' : 'none'; } catch (e) { /* not built yet */ } if (g.visible) for (const f of tickers) f(dt); });

  // ------------------------------------------------------------------ shared dressing: the same per-level parts the game builds (client/tower-looks.js)
  // Nothing rises above the Lv 1 crown: upgrades add width, weight, glow and clutter at the foot and flanks, never height.
  const dress = async (t) => {
    const { tier } = t, [type, G] = LABG[t.fam], glows = [], gk = type === 'sanctuary' ? 0.35 : 1; // the sanctuary's pale models wash out if lit full strength
    t.base = 0;
    for (const p of dressFor(type, tier + 1, G)) {
      const o = await inst(p.f); o.scale.set(p.s, p.sy ?? p.s, p.s); o.rotation.y = p.ry; o.position.set(p.p[0], p.p[1], p.p[2]);
      if (p.hot) { setEmissive(o, GLOW_HEX[p.hot], 1.0 * gk); glows.push({ o, ph: rand(0, 6.28), col: GLOW_HEX[p.hot] }); }
      t.g.add(o);
    }
    let cd = 0;
    tickers.add(t.dressT = (dt) => {
      for (const gl of glows) setEmissive(gl.o, gl.col, (0.9 + Math.sin(S.time * 2 + gl.ph) * 0.3) * gk);
      cd -= dt; if (tier < 3 || cd > 0 || !S.juice || !t.g.parent.visible || t.hold || !glows.length) return; cd = tier === 4 ? 0.16 : 0.28;
      const gl = glows[Math.floor(rand(0, glows.length))];
      sparks(gl.o.getWorldPosition(V()), { n: 1, speed: 0.9, dir: V(0, 1, 0), cone: 0.3, color: gl.col, mult: 5, life: 1.3, grav: -1.2, size: 0.6 });
    });
    // body metal ladder: copper, silver, gold, platinum, mythic
    const [r, gg, b] = BODY_TINT[tier]; t.tint = (body) => body.traverse((m) => { if (m.isMesh) for (const mt of [].concat(m.material)) if (mt.color) mt.color.setRGB(mt.color.r * r, mt.color.g * gg, mt.color.b * b); });
  };

  const aimSpring = () => new Spring(22, crit(22));
  const turnTo = (sp, t, tg) => { const d = tg.pos.clone().sub(t.pos); sp.to = Math.atan2(d.x, d.z); return until(() => Math.abs(sp.x - sp.to) < 0.04 && Math.abs(sp.v) < 0.15); };

  // ------------------------------------------------------------------ CANNON
  const mkCannon = async (t) => {
    const m = await inst('building_tower_cannon_blue.gltf'); m.position.y = t.base; t.g.add(m);
    const turret = node(m, 'cannon_turret_blue'), barrel = node(m, 'cannon_blue');
    m.scale.setScalar(1.1); turret.scale.multiplyScalar(1.1); t.top = t.base + 2.05 * 1.1; t.tint(m);
    const n = [1, 2, 2, 3, 4][t.tier], off = n === 1 ? [0] : n === 2 ? [-0.16, 0.16] : n === 3 ? [-0.22, 0, 0.22] : [-0.3, -0.1, 0.1, 0.3], bars = [], z0 = barrel.position.z, x0 = barrel.position.x;
    for (let i = 0; i < n; i++) { const b = i === 0 ? barrel : barrel.clone(); if (i) barrel.parent.add(b); b.position.x = x0 + off[i]; b.rotation.y = off[i] * 0.35; bars.push({ b, rec: new Spring(14, crit(14)), z0, ay: new Spring(30, crit(30), off[i] * 0.35), ap: new Spring(30, crit(30), 0), rest: off[i] * 0.35 }); }
    const yaw = aimSpring(); let busy = false;
    tickers.add(t.up = (dt) => { turret.rotation.y = yaw.step(dt); for (const r of bars) { r.b.position.z = r.z0 + r.rec.step(dt); r.b.rotation.y = r.ay.step(dt); r.b.rotation.x = r.ap.step(dt); } });
    // each barrel swings on its own to its own target, then fires
    const aimBarrel = (r, tg) => {
      const d = tg.pos.clone().sub(r.b.getWorldPosition(V())), a = Math.atan2(d.x, d.z) - yaw.x, w = Math.atan2(Math.sin(a), Math.cos(a));
      r.ay.to = clamp(w, -1.1, 1.1); r.ap.to = -clamp(Math.hypot(d.x, d.z) * 0.035, 0.05, 0.4);
    };
    t.fire = async () => {
      if (busy) return; busy = true; const list = nearest(t); if (!list.length) { busy = false; return; }
      await turnTo(yaw, t, list[0]);
      const k = [1, 1.15, 1.3, 1.5, 1.7][t.tier];
      await Promise.all(bars.map(async (r, i) => {
        await wait(i * 0.17); const tg = list[i % list.length]; aimBarrel(r, tg); await wait(0.2); turret.updateMatrixWorld(true);
        const mz = r.b.localToWorld(V(0, 0.05, 0.6)), dir = r.b.localToWorld(V(0, 0.05, 1.6)).sub(mz).normalize();
        flash(mz, { color: 0xffb050, k: 24, life: 0.2, dist: 8 }); star(mz, { size: 1.2, color: 0xffd090, mult: 6, life: 0.2, v: V() });
        sparks(mz, { n: 14, speed: 11, dir: dir, cone: 0.5, color: 0xffc070, mult: 6 }); for (let j = 0; j < 4; j++) puff(mz.clone().addScaledVector(dir, j * 0.3), { size: 0.35, grow: 2.6, life: 1.3, color: 0x9a9ea8, rise: 0.4, a0: 0.5 });
        r.rec.x = -0.4; r.rec.v = 0; r.rec.to = 0; shake(0.2); sfx.shot();
        const ball = ballSrc.scene.clone(true); ball.userData.own = true; const end = chestOf(tg); after(0.1, () => sfx.whiz());
        await cannonShot(ball, g, mz, end, { scale: k, power: 0.9 + t.tier * 0.25, list: alive }); sfx.boom(0.6 + t.tier * 0.1);
        if (t.tier >= 3) scorch(tg.pos.clone(), 0.9 + t.tier * 0.25, 10);
      }));
      await wait(0.5); for (const r of bars) { r.ay.to = r.rest; r.ap.to = 0; } busy = false;
    };
  };

  // ------------------------------------------------------------------ CATAPULT
  const mkCatapult = async (t) => {
    const m = await inst('building_tower_catapult_blue.gltf'); m.position.y = t.base; t.g.add(m);
    const turret = node(m, 'catapult_turret_blue'), arm = node(m, 'catapult_arm_blue');
    m.scale.setScalar(1.1); turret.scale.multiplyScalar(1.1); t.top = t.base + 1.96 * 1.1; t.tint(m);
    const yaw = aimSpring(), aSp = new Spring(70, 9, 0); let busy = false;
    tickers.add(t.up = (dt) => { turret.rotation.y = yaw.step(dt); arm.rotation.x = aSp.step(dt); });
    t.fire = async () => {
      if (busy) return; busy = true; const list = nearest(t); if (!list.length) { busy = false; return; }
      await turnTo(yaw, t, list[0]); sfx.creak();
      aSp.k = 14; aSp.d = 6; aSp.to = -0.55; await wait(0.7);
      aSp.k = 60; aSp.d = 5; aSp.to = 2.5; sfx.whoosh(); shake(0.2);
      const CUP = V(0, 0.02, -0.55), n = [1, 1, 1, 3, 1][t.tier], big = [0.9, 1.15, 1.3, 0.9, 2.0][t.tier];
      let tip; await until(() => { tip = armTip(arm, aSp, CUP); return aSp.x > 0.2 && tip.elev < 0.95; });
      const up = tip.pos.clone(), rel = { speed: clamp(tip.speed, 14, 30), elev: clamp(tip.elev, 0.7, 1.1) };
      sparks(up, { n: 10, speed: 7, color: 0xd7b680, mult: 1.5 }); dust(up);
      await Promise.all(Array.from({ length: n }, async (_, i) => {
        const r = rockSrc.scene.clone(true); ownMats(r); r.scale.setScalar(3.2 * big); r.position.copy(up); g.add(r); const tg = list[i % list.length], end = tg.pos.clone().add(V(rand(-0.4, 0.4) * (n > 1), 0.2, rand(-0.4, 0.4) * (n > 1)));
        const tr = trail({ color: t.tier >= 2 ? 0xff8a30 : 0xd7b680, width: 0.4 * big, life: 0.6 });
        if (t.tier >= 2) { setEmissive(r, 0xff5a10, 1.3); burn(() => r.position.clone(), { dur: 1.6, size: 0.4 * big, color: 0xff7a1a }); }
        const from = up.clone().add(V(0, 0, 0));         const mk = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: poolTex, color: hot(0xff3a20, 1.6), transparent: true, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }));
        mk.rotation.x = -Math.PI / 2; mk.position.copy(end).setY(0.06); g.add(mk); let a = 0, T = 1.3;
                spawn({ update(dt) { a += dt; const k = clamp(a / T); mk.scale.setScalar((1.2 - 0.3 * k) * big); mk.material.opacity = 0.15 + 0.6 * k; if (Math.random() < 0.3) sparks(end.clone().setY(0.1), { n: 1, speed: 1.5, dir: V(0, 1, 0), cone: 0.3, color: 0xff5a30, life: 0.7, grav: -1, size: 0.5 }); if (k >= 1) { g.remove(mk); return false; } return true; } });
        await wait(i * 0.12);
        const fl = lob(r, from, end, { ...rel, tr, spin: 0.15, stretch: 0.012 }); T = a + fl.T; await fl; g.remove(r);
        explosion(end.clone(), 0.7 + t.tier * 0.2 * (n > 1 ? 0.6 : 1)); sfx.boom(0.8 + t.tier * 0.1); scorch(end, 1.2 * big, 14);
        debris(end.clone().setY(0.4), { n: 10 + t.tier * 4, speed: 8, size: 0.16, up: 1.4 });
        if (t.tier === 4) { ring(end.clone().setY(0.05), { r: 6, color: 0xffd9a0, life: 0.8, mult: 4 }); ring(end.clone().setY(0.05), { r: 3.6, color: 0xff8a30, life: 0.6, mult: 4 }); shake(0.6); hitstop(90); }
        for (const e of alive()) if (e.pos.distanceTo(end) < (n > 1 ? 1.4 : 1.6 + t.tier * 0.4)) hit(e, e.pos.clone().sub(end), { big: true, dmg: 60 + t.tier * 30 });
      }));
      aSp.k = 60; aSp.d = 8; aSp.to = 0; await wait(0.9); busy = false;
    };
  };

  // ------------------------------------------------------------------ ARCHERS
  const mkArcher = async (t) => {
    const b = await inst('building_tower_base_blue.gltf'); b.position.y = t.base; t.g.add(b); t.top = t.base + 1.5; t.tint(b);
    const n = [1, 2, 2, 3, 4][t.tier], units = [];
    for (let i = 0; i < n; i++) {
      const c = await char('Ranger.glb', 0.85), a = (i / n) * Math.PI * 2 + 0.6, r = n === 1 ? 0 : 0.27;
      c.wrap.position.set(Math.cos(a) * r, t.top - (n === 4 ? 0.06 : 0), Math.sin(a) * r); c.play('Idle_A'); t.g.add(c.wrap); await equip(c, 'bow_withString.gltf', 'l', { rot: [0, 0, Math.PI] }); units.push(c);
    }
    const kinds = ['regular', 'regular', 'flame', 'flame', 'thunder'], kind = kinds[t.tier], col = { regular: 0x9fd8ff, flame: 0xff8a30, thunder: 0x6ab4ff }[kind];
    let busy = false;
    const nock = (h) => { const r = wpos(handBone(h, 'r')), l = wpos(handBone(h, 'l')), d = l.clone().sub(r).normalize(); return { p: r.clone().addScaledVector(d, 0.14), d }; };
    t.fire = async () => {
      if (busy) return; busy = true; const list = nearest(t); if (!list.length) { busy = false; return; }
      await Promise.all(units.map(async (u, i) => {
        const tg = list[i % list.length], from0 = u.wrap.getWorldPosition(V()), d = tg.pos.clone().sub(from0);
        u.wrap.rotation.y = Math.atan2(d.x, d.z); await wait(i * 0.12);
        u.play('Ranged_Bow_Draw', { once: true, fade: 0.08 }); sfx.creak();
        const shots = t.tier >= 3 ? 3 : 1, arrows = [];
        for (let s = 0; s < shots; s++) { const o = new THREE.Group(), m = arrowSrc.scene.clone(true); ownMats(m); m.scale.setScalar(0.42); o.add(m); g.add(o); arrowStyle(o, kind); arrows.push(o); }
        let nocked = true; spawn({ update() { if (!nocked) return false; const nk = nock(u); arrows.forEach((o) => { o.position.copy(nk.p); o.lookAt(nk.p.clone().add(nk.d)); }); return true; } });
        await wait(Math.min(u.dur('Ranged_Bow_Draw') * 0.95, 0.7)); nocked = false;
        u.play('Ranged_Bow_Release', { once: true, fade: 0.04 }); sfx.twang();
        const n0 = nock(u); flash(n0.p, { color: col, k: 2.5, life: 0.1, dist: 2 }); sparks(n0.p, { n: 6, speed: 5, dir: n0.d, cone: 0.5, color: col });
        await Promise.all(arrows.map(async (o, s) => {
          o.position.copy(n0.p); const e = list[(i + s) % list.length], end = chestOf(e).add(V(rand(-0.3, 0.3), rand(-0.5, 0.45), rand(-0.3, 0.3)));
          end.y = lerp(end.y, n0.p.y, 0.35);
          const tr = trail({ color: col, width: 0.1, life: 0.4 }); if (kind === 'flame') burn(() => o.position.clone(), { dur: 0.6, size: 0.16, color: col });
          sfx.whiz(); await wait(s * 0.06); await flight(o, n0.p, end, shotT(n0.p, end, SPEED.bow, 0.12), 0.12, { tr, stretch: 0.01, snap: 0.6 });
          hit(e, e.pos.clone().sub(t.pos), { dmg: 20 + t.tier * 10, color: col });
          if (kind === 'flame') burn(() => e.pos.clone().add(V(0, 0.7, 0)), { dur: 1.6, size: 0.4 });
          if (kind === 'thunder') { let f = end; sfx.zap(); for (const x of alive().filter((y) => y !== e && y.pos.distanceTo(e.pos) < 4)) { const p = chestOf(x); lightning(f, p, { color: 0x58a6ff, thick: 0.1 }); flash(p, { color: 0x6ab4ff, k: 3, life: 0.12, dist: 3 }); hit(x, x.pos.clone().sub(e.pos), { dmg: 16, color: 0x8cc8ff }); f = p; } }
          g.remove(o);
        }));
        await wait(0.3); u.play('Idle_A', { fade: 0.15 });
      }));
      busy = false;
    };
  };

  // ------------------------------------------------------------------ CASTER TOWERS (fire / electric / frost)
  const COL = { fire: 0xff6a1a, bolt: 0x58a6ff, frost: 0x7fd8ff };
  const mkCaster = async (t, el) => {
    const m = await inst('building_tower_A_blue.gltf'); m.position.y = t.base; t.g.add(m);
    const roof = node(m, 'building_tower_A_top_blue'); if (roof) roof.visible = false;
    t.top = t.base + 1.5; const C = COL[el], tier = t.tier; t.tint(m);
    const mat = new THREE.MeshStandardMaterial({ color: C, emissive: C, emissiveIntensity: 1.1, roughness: 0.25, flatShading: true });
    const H = 0.5, W = [1, 1.12, 1.24, 1.38, 1.55][tier], gem = new THREE.Group(); gem.position.y = t.top + 0.3 + H * 0.4; t.g.add(gem);
    const up = crystal(H, H * 0.34, mat); up.clear(); up.position.y = -H * 0.3; const dn = crystal(H * 0.45, H * 0.34, mat); dn.clear(); dn.rotation.x = Math.PI; dn.position.y = -H * 0.3; gem.add(up, dn);
    const sats = [], orb = new THREE.Group(); gem.add(orb);
    for (let i = 0; i < tier; i++) { const s = crystal(0.22, 0.09, mat); s.clear(); s.position.set(Math.cos(i / tier * 6.28) * 0.5, 0, Math.sin(i / tier * 6.28) * 0.5); orb.add(s); sats.push(s); }
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.2 + tier * 0.3, 2.2 + tier * 0.3), new THREE.MeshBasicMaterial({ map: poolTex, color: hot(C, 0.9), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); glow.userData.nobox = true; gem.add(glow);
    let chargeK = 0, idleCd = 0; t.gem = gem;
    tickers.add(t.up = (dt) => {
      gem.rotation.y += dt * (0.8 + chargeK * 6); gem.position.y = t.top + 0.3 + H * 0.4 + Math.sin(S.time * 1.8 + t.tier) * 0.03; orb.rotation.y += dt * 1.5;
      glow.quaternion.copy(camera.quaternion);
      chargeK *= Math.exp(-dt * 3); const s = 1 + chargeK * 0.35; up.scale.set(H * 0.34 * s * W, H * s, H * 0.34 * s * W); mat.emissiveIntensity = 1.1 + chargeK * 3;
      idleCd -= dt; if (idleCd <= 0 && S.juice && t.g.parent.visible && !t.hold) {
        idleCd = el === 'bolt' ? 0.25 : 0.12; const p = t.pos.clone().add(gem.position);
        if (el === 'fire') { sparks(p.clone().add(V(0, H * 0.4, 0)), { n: 1, speed: 1.6, dir: V(0, 1, 0), cone: 0.4, color: 0xff8a30, mult: 6, life: 1.0, grav: -2, size: 0.6 }); puff(p.clone().add(V(0, H * 0.45, 0)), { size: 0.2, grow: 0.5, life: 0.4, color: 0xff7a1a, fire: true, mult: 3, rise: 1.2, a0: 0.8 }); }
        else if (el === 'bolt' && tier > 0) { const o = sats.length ? orb.children[Math.floor(rand(0, sats.length))].getWorldPosition(V()) : p.clone().add(V(rand(-0.5, 0.5), rand(0, 0.5), rand(-0.5, 0.5))); lightning(p, o, { color: C, life: 0.1, jag: 0.5, segs: 5, branches: 0, thick: 0.04 }); }
        else if (el === 'bolt') lightning(p, p.clone().add(V(rand(-0.4, 0.4), rand(0, 0.5), rand(-0.4, 0.4))), { color: C, life: 0.1, jag: 0.5, segs: 4, branches: 0, thick: 0.04 });
        else sparks(p.clone().add(V(rand(-0.3, 0.3), rand(-0.2, 0.4), rand(-0.3, 0.3))), { n: 1, speed: 0.6, color: 0xeaffff, mult: 6, life: 1.2, grav: 0.8, size: 0.6 });
      }
    });
    const tip = () => t.pos.clone().add(gem.position).add(V(0, H * 0.3, 0));
    const charge = async () => { chargeK = 1; ring(tip().setY(t.top + 0.05), { r: 1.6, color: C, life: 0.4, mult: 2 }); sfx.creak(); flash(tip(), { color: C, k: 6 + tier * 2, life: 0.35, dist: 5 }); await wait(0.35); };
    let busy = false;
    t.fire = async () => {
      if (busy) return; busy = true; const list = nearest(t); if (!list.length) { busy = false; return; }
      await charge();
      if (el === 'fire') {
        const n = [1, 1, 2, 3, 3][tier];
        await Promise.all(Array.from({ length: n }, async (_, i) => {
          await wait(i * 0.18); const from = tip(), tg = list[i % list.length], end = chestOf(tg), b = flameBolt(0xff6a10, 0.3 + tier * 0.07); g.add(b); b.position.copy(from);
          const tr = trail({ color: 0xff8a30, width: 0.3 + tier * 0.05, life: 0.5 }); burn(() => b.position.clone(), { dur: 0.6, size: 0.35 }); sfx.fire(); flash(from, { color: 0xff8a30, k: 12, life: 0.15, dist: 5 }); shake(0.1);
          await flight(b, from, end, shotT(from, end, 22, 0.15), 0.04, { tr }); g.remove(b);
          explosion(end.clone().setY(0.3), 0.8 + tier * 0.2); sfx.boom(0.6 + tier * 0.1); scorch(tg.pos.clone(), 1 + tier * 0.25, 12);
          if (tier >= 3) { burn(() => tg.pos.clone().add(V(0, 0.6, 0)), { dur: 3, size: 0.8 }); ring(tg.pos.clone().setY(0.05), { r: 4, color: 0xffc070, life: 0.6 }); }
          for (const e of alive()) if (e.pos.distanceTo(tg.pos) < 1.5 + tier * 0.3) hit(e, e.pos.clone().sub(tg.pos), { big: true, dmg: 45 + tier * 25, color: 0xffa040 });
        }));
      } else if (el === 'bolt') {
        const n = [1, 2, 3, 4, 6][tier]; let from = tip();
        for (let i = 0; i < n; i++) {
          const e = list[i % list.length], to = chestOf(e); sfx.zap(); lightning(from, to, { color: 0x58a6ff, thick: 0.12 + tier * 0.03 }); if (tier === 4) lightning(from, to, { color: 0xcfe6ff, thick: 0.035, life: 0.14 });
          flash(to, { color: 0x6ab4ff, k: 2.5, life: 0.12, dist: 3 }); sparks(to, { n: 10, speed: 7, color: 0x8cc8ff, mult: 4 }); dome(to, { r: 0.6, color: 0x6ab4ff, life: 0.16, mult: 1.5, power: 1.6 });
          await wait(0.04); hit(e, e.pos.clone().sub(t.pos), { dmg: 30 + tier * 12, color: 0x8cc8ff }); from = to; await wait(0.11);
        }
      } else {
        const tg = list[0], from = tip(), end = chestOf(tg);
        if (tier <= 2) {
          const b = iceBolt(0.22 + tier * 0.06); g.add(b); b.position.copy(from); const tr = trail({ color: 0x7fd8ff, width: 0.25, life: 0.5 }); let live = true; sfx.ice();
          spawn({ update(dt) { iceBoltSpin(b, dt); coldMist(b.position.clone(), 0.3, 1); return live; } });
          await flight(b, from, end, shotT(from, end, 22, 0.15), 0.04, { tr }); live = false; g.remove(b);
          const r = tier === 0 ? 0.1 : 1.9; for (const x of alive().filter((y) => y.pos.distanceTo(tg.pos) < r + 0.1)) freezeEnemy(x, 5);
          if (tier === 2) iceSpikes(tg.pos.clone(), { n: 10, r: 1.4, h: 1.1 }); shake(0.2);
        } else {
          let victims = []; const to = tg.pos.clone(), size = tier === 3 ? 0.8 : 1.1;
          await iceLane(from.clone().setY(0), to, { size, width: tier === 3 ? 1.6 : 2.6, onFinale: () => { victims = alive().filter((y) => y.pos.distanceTo(to) < (tier === 3 ? 2.2 : 3.4)); victims.forEach((x) => freezeEnemy(x, 6)); } });
        }
      }
      await wait(0.4); busy = false;
    };
  };

  // ------------------------------------------------------------------ assembling towers
  const mkTower = async (fam, tier, x, parent) => {
      const t = { fam, tier, x, pos: V(x, 0, Z0), g: new THREE.Group() };
    t.g.position.copy(t.pos); parent.add(t.g); await dress(t);
      if (fam === 'cannon') await mkCannon(t); else if (fam === 'catapult') await mkCatapult(t); else if (fam === 'archer') await mkArcher(t); else if (fam === 'sanctuary') await mkSanctuary(t); else await mkCaster(t, fam);
      return t;
    };
    const dispose = (list) => { list.forEach((t) => { t.g.parent?.remove(t.g); for (const k of ['up', 'dressT']) if (t[k]) tickers.delete(t[k]); }); list.length = 0; };

    // ------------------------------------------------------------------ SANCTUARY (heals; each level adds a living layer on top of the shared dressing)
    // T1 warm glow, T2 swinging silver bells that chime, T3 gold bells + blooms that grow around the foot, T4 orbiting light wisps,
    // T5 a flat living-light leaf crown whose leaves drift down onto the allies and walls being healed.
    // Everything stays under the Lv 1 crown line and inside the hex (centre of the shrine body is z = CZ).
    const CZ = -0.45, CROWN = 0.93, PULSE = [0xffb070, 0xdfe5ee, 0xffd27a, 0xc8d4ff, 0xa8ffb8], METAL = [0xc08050, 0xdfe5ee, 0xffc43a, 0xf0f6ff, 0xcfe4ff];
    let leafTex = null;
    const leafMap = () => leafTex ||= (() => {
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
      x.shadowColor = '#fff'; x.shadowBlur = 7; x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.moveTo(8, 32); x.quadraticCurveTo(32, 6, 56, 32); x.quadraticCurveTo(32, 58, 8, 32); x.fill();
      x.shadowBlur = 0; x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 2; x.beginPath(); x.moveTo(10, 32); x.lineTo(54, 32); x.stroke();
      return new THREE.CanvasTexture(c);
    })();
    const bellGeo = new THREE.LatheGeometry([[0.0, 0], [0.02, -0.006], [0.034, -0.03], [0.05, -0.07], [0.076, -0.108], [0.08, -0.122], [0.06, -0.118], [0.0, -0.1]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
    const leafGeo = new THREE.PlaneGeometry(0.28, 0.28), stemGeo = new THREE.CylinderGeometry(0.008, 0.012, 1, 5), budGeo = new THREE.SphereGeometry(0.034, 8, 6);
    const mkSanctuary = async (t) => {
      const m = await inst('building_shrine_yellow.gltf'); m.scale.setScalar(1.12); t.g.add(m); t.top = 0.95; t.tint(m);
      const tier = t.tier, col = PULSE[tier], centre = V(0, 0, CZ), wp = (v) => t.pos.clone().add(v);
      const targets = [V(-1.8, 0.06, 0.4), V(1.8, 0.06, 0.4)]; // where the heal lands in the lab: allies and walls either side
      const glowMat = (c, o, map = poolTex) => new THREE.MeshBasicMaterial({ map, color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });

      // soft warm light pooled on the ground under the shrine, brighter and wider each level
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(3 + tier * 0.45, 3 + tier * 0.45), glowMat(col, 0.2 + tier * 0.03)); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.03, CZ); pool.userData.nobox = true; t.g.add(pool);
      // a soft heart-light glowing behind the emblem on the shrine's face, brighter each level
      const heart = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), glowMat(col, 0.25 + tier * 0.1)); heart.position.set(0, 0.5, CZ + 0.42); heart.userData.nobox = true; t.g.add(heart);

      // prayer bells: real hanging objects on springs, hung from short brackets around the front of the roof line
      const bells = [], nb = [0, 2, 2, 4, 4][tier], bm = new THREE.MeshStandardMaterial({ color: METAL[tier], metalness: 0.85, roughness: 0.28, emissive: METAL[tier], emissiveIntensity: tier * 0.12, side: THREE.DoubleSide });
      const arm = new THREE.MeshStandardMaterial({ color: 0x9a7650, metalness: 0.5, roughness: 0.45 });
      for (let i = 0; i < nb; i++) {
        // each bell hangs from its own slim shepherd's-crook post standing on the ground, like a garden lamp
        const th = (nb === 2 ? [-1.25, 1.25] : [-1.4, -0.6, 0.6, 1.4])[i], RP = 0.85, HY = 0.62, g1 = new THREE.Group(); g1.position.set(0, 0, CZ); g1.rotation.y = th; t.g.add(g1);
        const crook = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, RP), V(0, 0.4, RP), V(0, HY - 0.03, RP - 0.01), V(0, HY + 0.05, RP - 0.07), V(0, HY + 0.03, RP - 0.15), V(0, HY - 0.02, RP - 0.2)]), 18, 0.011, 5), arm); g1.add(crook);
        const piv = new THREE.Group(); piv.position.set(0, HY - 0.02, RP - 0.2); g1.add(piv);
        const chain = new THREE.Mesh(stemGeo, arm); chain.scale.set(0.8, 0.07, 0.8); chain.position.y = -0.035; piv.add(chain);
        const bell = new THREE.Mesh(bellGeo, bm); bell.position.y = -0.065; bell.scale.setScalar(0.9 + tier * 0.07); piv.add(bell);
        bells.push({ piv, sx: new Spring(70, 2.4), sz: new Spring(70, 2.4), ph: rand(0, 6.28), at: wp(V(Math.sin(th) * (RP - 0.2), HY - 0.15, CZ + Math.cos(th) * (RP - 0.2))) });
      }

      // blooms grow up around the foot from level 3
      const blooms = [], nf = [0, 0, 7, 9, 11][tier], stemM = new THREE.MeshStandardMaterial({ color: 0x4f9a4a, roughness: 0.8 });
      for (let i = 0; i < nf; i++) {
        const a = (i / nf) * 6.283 + rand(-0.2, 0.2), r = rand(0.72, 0.8), h = rand(0.13, 0.22), grp = new THREE.Group(); grp.position.set(Math.sin(a) * r, 0, -0.2 + Math.cos(a) * r);
        const stem = new THREE.Mesh(stemGeo, stemM); stem.scale.y = h; stem.position.y = h / 2; const bc = [0xffe9a8, 0xffb7d5, 0xd8f0ff][i % 3], bud = new THREE.Mesh(budGeo, new THREE.MeshStandardMaterial({ color: bc, emissive: bc, emissiveIntensity: 0.5, roughness: 0.4 })); bud.position.y = h;
        grp.add(stem, bud); grp.scale.setScalar(0.001); t.g.add(grp); blooms.push({ grp, bud, sp: new Spring(50, 5, 0), to: 1, ph: rand(0, 6.28), delay: i * 0.12 });
      }

      // wisps: little lights that orbit the shrine and swing out to the allies on every pulse
      const wisps = []; if (tier >= 3) for (let i = 0; i < 4; i++) {
        const mat = glowMat(0xdfe6ff, 0.8), s = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), mat); s.userData.nobox = true; t.g.add(s);
        wisps.push({ s, a: (i / 4) * 6.283, k: new Spring(26, 4.5, 0), tgt: targets[i % 2], h: 0.5 + (i % 2) * 0.22 });
      }

      // leaf crown: flat, drooping slightly toward the rim like the skirt of a tree crown
      const leaves = [], nl = tier === 4 ? 18 : 0;
      for (let i = 0; i < nl; i++) {
        const a = (i / nl) * 6.283 * 2.4, rr = 0.4 + (i / nl) * 0.28, mat = glowMat(i % 3 ? 0x6dff90 : 0xffdc70, 0.9, leafMap()), mesh = new THREE.Mesh(leafGeo, mat);
        mesh.position.set(Math.sin(a) * rr, 0.93 - (rr - 0.4) * 0.35 + (i % 2) * 0.012, -0.3 + Math.cos(a) * rr); mesh.scale.setScalar(0.001); t.g.add(mesh);
        leaves.push({ mesh, mat, a, rr, sp: new Spring(60, 6, 0), to: 1, ph: rand(0, 6.28), back: 0 });
      }
      const dropLeaf = (lf, to) => {
        const from = lf.mesh.position.clone(), mat = glowMat(lf.mat.color, 0.85, leafMap()), mesh = new THREE.Mesh(leafGeo, mat); mesh.position.copy(from); mesh.scale.setScalar(0.9); t.g.add(mesh);
        const v = V((to.x - from.x) * 0.5 + rand(-0.25, 0.25), 0.5, (to.z - from.z) * 0.5 + rand(-0.25, 0.25)), ph = rand(0, 6.28); let life = 0;
        lf.to = 0; lf.back = S.time + rand(2.2, 3.4);
        spawn({ update(dt) {
          life += dt; v.y = Math.max(v.y - 3.0 * dt, -0.7); v.x += (to.x - mesh.position.x) * 1.2 * dt; v.z += (to.z - mesh.position.z) * 1.2 * dt; v.x *= 1 - 1.1 * dt; v.z *= 1 - 1.1 * dt;
          mesh.position.addScaledVector(v, dt); mesh.rotation.set(Math.PI / 2 + Math.sin(life * 5 + ph) * 0.8, life * 2.4, Math.cos(life * 4 + ph) * 0.6);
          if (!mesh.parent) return false;
          if (mesh.position.y <= to.y) { const p = wp(mesh.position); sparks(p, { n: 4, speed: 0.9, dir: V(0, 1, 0), cone: 0.9, color: 0xa8ffb8, mult: 5, life: 1.0, grav: -0.5, size: 0.6 }); star(p, { size: 0.45, color: 0xd8ffd8, life: 0.6 }); t.g.remove(mesh); mat.dispose(); return false; }
          return true;
        } });
      };

      let busy = false, idleCd = 0, windT = 0, bornT = 0;
      tickers.add(t.up = (dt) => {
        bornT += dt; windT += dt; heart.quaternion.copy(camera.quaternion); heart.material.opacity = 0.25 + tier * 0.1 + Math.sin(S.time * 1.6) * 0.06;
        for (const b of bells) { b.sx.to = Math.sin(S.time * 0.9 + b.ph) * 0.05; b.sz.to = Math.cos(S.time * 0.7 + b.ph) * 0.04; b.piv.rotation.x = b.sx.step(dt); b.piv.rotation.z = b.sz.step(dt); }
        for (const f of blooms) { f.sp.to = bornT > f.delay ? 1 : 0; const k = Math.max(0.001, f.sp.step(dt)); f.grp.scale.setScalar(k); f.grp.rotation.z = Math.sin(S.time * 1.3 + f.ph) * 0.07; f.bud.material.emissiveIntensity = 0.5 + Math.sin(S.time * 2 + f.ph) * 0.2; }
        for (const w of wisps) {
          w.a += dt * (0.9 - w.k.x * 0.4); const k = clamp(w.k.step(dt), -0.2, 1.15), r = 0.8, oc = V(Math.sin(w.a) * r, w.h + Math.sin(S.time * 2 + w.a * 2) * 0.05, CZ + Math.cos(w.a) * r), ot = V(w.tgt.x, 0.8, w.tgt.z);
          w.s.position.copy(oc).lerp(ot, k); w.s.quaternion.copy(camera.quaternion); w.s.scale.setScalar(1 + Math.abs(w.k.v) * 0.04);
          if (Math.abs(w.k.v) > 1.2 && S.juice) sparks(wp(w.s.position), { n: 1, speed: 0.2, color: 0xdfe6ff, mult: 6, life: 0.8, grav: -0.2, size: 0.55 });
        }
        for (const lf of leaves) {
          if (lf.to === 0 && S.time > lf.back) lf.to = 1; lf.sp.to = lf.to; const k = Math.max(0.001, lf.sp.step(dt));
          lf.mesh.scale.setScalar(k); lf.mesh.rotation.set(-Math.PI / 2 + 0.28 + Math.sin(S.time * 1.1 + lf.ph) * 0.1, lf.a, Math.cos(S.time * 0.9 + lf.ph) * 0.08);
        }
        idleCd -= dt; if (idleCd > 0 || !S.juice || !t.g.parent.visible || t.hold || tier < 1) return; idleCd = [0.6, 0.55, 0.4, 0.3, 0.22][tier];
        const a = rand(0, 6.283), r = rand(0.2, 0.7);
        sparks(wp(V(Math.sin(a) * r, rand(0.3, 0.8), CZ + Math.cos(a) * r)), { n: 1, speed: 0.25, dir: V(0, 1, 0), cone: 0.6, color: col, mult: 5, life: 1.8, grav: -0.3, size: 0.6 });
        if (tier === 4 && leaves.length && Math.random() < 0.25) { const lf = leaves[Math.floor(rand(0, leaves.length))]; if (lf.to === 1 && lf.sp.x > 0.9) dropLeaf(lf, V(rand(-1.2, 1.2), 0.05, rand(0.2, 1.1))); }
      });

      // motes that curl out to an ally or wall, leaving a thin trail of light dust
      const flow = (from, to, c, delay) => after(delay, () => {
        let u = 0, e = 0; const sw = rand(-3, 3);
        spawn({ update(dt) {
          u += dt / 1.1; e -= dt; const k = Math.min(1, u), p = from.clone().lerp(to, k); p.y += Math.sin(k * Math.PI) * 0.7; p.x += Math.sin(k * 9 + sw) * 0.08;
          if (e <= 0) { e = 0.035; sparks(p, { n: 1, speed: 0.15, color: c, mult: 6, life: 0.9, grav: -0.3, size: 0.7 }); }
          if (k >= 1) { star(to, { size: 0.5, color: c, life: 0.6 }); return false; } return true;
        } });
      });
      t.fire = async () => {
        if (busy) return; busy = true; const c = wp(V(0, 0.6, CZ));
        flash(c, { color: col, k: 8 + tier * 2, life: 0.5, dist: 6 }); poolGlow(wp(centre), 3 + tier * 0.55, 1.3, 0.5, col);
        if (tier === 0) sfx.whoosh(); else bells.forEach((b, i) => after(0.07 * i, () => { b.sx.v += 6 * (i % 2 ? 1 : -1); b.sz.v += 4; sfx.ping(0.55 + i * 0.16); star(b.at, { size: 0.35, color: METAL[tier], life: 0.7 }); }));
        for (let i = 0; i < 10 + tier * 5; i++) sparks(c, { n: 1, speed: rand(0.8, 1.8), dir: V(rand(-1, 1), rand(0.3, 0.9), rand(-1, 1)).normalize(), cone: 0.2, color: col, mult: 5, life: 1.8, grav: -0.35, size: 0.7 });
        const nfl = 2 + tier * 2; for (let i = 0; i < nfl; i++) flow(c, wp(targets[i % 2]).add(V(rand(-0.3, 0.3), 0.8, rand(-0.3, 0.3))), col, i * 0.09);
        for (const f of blooms) f.bud.material.emissiveIntensity = 2.2;
        wisps.forEach((w, i) => { w.k.v += 9; w.k.to = 1; after(1.3 + i * 0.1, () => { w.k.to = 0; }); });
        if (leaves.length) leaves.filter((l) => l.to === 1).sort(() => Math.random() - 0.5).slice(0, 7).forEach((lf, i) => after(0.15 + i * 0.12, () => dropLeaf(lf, V(targets[i % 2].x + rand(-0.4, 0.4), 0.05, targets[i % 2].z + rand(-0.4, 0.4)))));
        await wait(1.5); busy = false;
      };
  };

  // ------------------------------------------------------------------ labels
  const lab = document.createElement('div'); lab.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden'; stage.appendChild(lab);
  const labels = SLOT.map(() => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;transform:translate(-50%,0);text-align:center;white-space:nowrap;font:600 9px/1.2 system-ui,sans-serif;color:#fff;background:rgba(15,20,32,.78);padding:3px 6px;border-radius:6px;border:1px solid rgba(255,255,255,.2);backdrop-filter:blur(3px);display:none'; lab.appendChild(d); return d; });
  const proj = V();
  tickers.add(() => {
    const w = stage.clientWidth, h = stage.clientHeight;
    labels.forEach((d, i) => {
      const t = i === 'demo' ? null : cur.list[i]; if (!t || !g.visible || demo.on) { d.style.display = 'none'; return; }
      proj.set(t.x, 0, Z0 + 0.7).project(camera); d.style.display = 'block'; d.style.left = ((proj.x * 0.5 + 0.5) * w) + 'px'; d.style.top = ((-proj.y * 0.5 + 0.5) * h) + 'px';
    });
  });
  const demoLab = labels[2];

  // ------------------------------------------------------------------ state + actions
  const cur = { fam: 'cannon', list: [] }; const demo = { on: false, t: null, tier: 0, gen: 0 };
  const select = async (fam) => {
    demo.gen++; demo.on = false; demoG.visible = false; dispose(demo.t ? [demo.t] : []); demo.t = null; row.visible = true; cur.fam = fam; dispose(cur.list);
    for (let i = 0; i < 5; i++) cur.list.push(await mkTower(fam, i, SLOT[i], row));
    labels.forEach((d, i) => { d.innerHTML = `<b style="color:#${TIER[i].c.toString(16).padStart(6, '0')}">T${i + 1} ${TIER[i].n}</b>`; });
  };
  const refresh = async (fam) => { await select(fam); if (scenes.towers) { scenes.towers.recipe = TIER.map((t, i) => [`T${i + 1} ${t.n}.`, FAMILY[fam].info[i]]); scenes.towers.recipeTitle = FAMILY[fam].label.slice(2) + ': five tiers'; if (g.visible) window.fxlab.show('towers'); } };
  const fireAll = async () => { prep(); const src = demo.on ? [demo.t] : cur.list; for (const t of src) { t.fire(); await wait(0.28); } };
  const fireOne = (i) => { prep(); (demo.on ? demo.t : cur.list[i]).fire(); };

  const below = new THREE.Plane(V(0, -1, 0), 0), above = new THREE.Plane(V(0, 1, 0), 0), state = { y: 0 };
  onTick(() => { below.constant = state.y; above.constant = -state.y; });
  const clip = (o, pl) => o.traverse((m) => { if (m.material) for (const k of [].concat(m.material)) { k.clippingPlanes = pl ? [pl] : null; k.needsUpdate = true; } });
  // white-hot infusion: lit surfaces glow brightest at the seam and cool off with distance from it, on both the old and the new tower
  const INF = { seam: { value: 0 }, on: { value: 1 }, heat: { value: new THREE.Color(0xcfeaff) } };
  const infuse = (root) => root.traverse((m) => {
    if (!m.isMesh) return;
    const patch = (mt) => {
      if (!mt.isMeshStandardMaterial) return mt;
      const c = mt.clone();
      c.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { uSeam: INF.seam, uOn: INF.on, uHeat: INF.heat });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wp0 = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwp0 = instanceMatrix * wp0;\n#endif\nvWY = (modelMatrix * wp0).y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY;\nuniform float uSeam;\nuniform float uOn;\nuniform vec3 uHeat;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uHeat * uOn * 2.2 * exp(-abs(vWY - uSeam) * 2.6);');
      };
      c.customProgramCacheKey = () => 'infuse';
      return c;
    };
    m.material = Array.isArray(m.material) ? m.material.map(patch) : patch(m.material);
  });

  let upBusy = false;
  const upgradeDemo = async () => {
    if (upBusy) return; upBusy = true; const gen = ++demo.gen; const live = () => gen === demo.gen; row.visible = false; demo.on = true; demoG.visible = true;
    if (demo.t) dispose([demo.t]);
    demo.tier = 0; const first = await mkTower(cur.fam, 0, 0, demoG); if (!live()) { dispose([first]); upBusy = false; return; } demo.t = first;
    labels[2].style.display = 'block'; setStep(0);
    for (let i = 1; i < 5; i++) {
      await wait(1.0); if (!live()) break; prep(); demo.t.fire(); await wait(2.6); if (!live()) break;
      const old = demo.t, nt = await mkTower(cur.fam, i, 0, demoG); if (!live()) { dispose([nt]); break; } setStep(Math.min(i, 3));
      nt.hold = true; old.hold = true; INF.on.value = 1; INF.seam.value = 0; infuse(nt.g); infuse(old.g);
      state.y = 0.01; clip(nt.g, below); clip(old.g, above); sfx.creak(); poolGlow(V(0, 0, Z0), 3, 1.4, 0.5);
      await glowRise(V(0, 0, Z0), 0.85, nt.top + (nt.pipY ? nt.pipY - nt.top + 0.3 : 0.7), 1.6, (y, by) => { state.y = by; INF.seam.value = by; if (nt.hold && by > 1.2) nt.hold = false; }, 1.6, { rim: true });
      INF.on.value = 0; nt.hold = false;
      dispose([old]); clip(nt.g, null); demo.t = nt; demo.tier = i;
      sfx.boom(0.5); shake(0.4); hitstop(70); ring(V(0, 0.08, Z0), { r: 4.4, color: TIER[i].c, life: 0.7, mult: 3 }); flash(V(0, 1.5, Z0), { color: TIER[i].c, k: 12, life: 0.35, dist: 7 });
      sparks(V(0, nt.top, Z0), { n: 26, speed: 7, color: TIER[i].c, mult: 5 }); popText(V(0, nt.top + 1.1, Z0), 'TIER ' + (i + 1), { color: '#bfe6ff', size: 0.9 });
    }
    if (live()) { await wait(0.8); if (live() && demo.t) { prep(); demo.t.fire(); await wait(3); } }
    upBusy = false;
  };
  const backToRow = async () => { if (upBusy) return; await select(cur.fam); };

  // height lock check: the tallest solid point of each level against Lv 1 (soft glow planes don't count)
  const topOf = (t) => { let y = -1, r = 0; t.g.updateMatrixWorld(true); const b = new THREE.Box3(); t.g.traverse((o) => { if (!o.isMesh || o.userData.nobox || o.parent?.userData?.nobox) return; b.setFromObject(o); if (!b.isEmpty()) { y = Math.max(y, b.max.y); r = Math.max(r, Math.hypot(b.max.x - t.pos.x, b.max.z - t.pos.z), Math.hypot(b.min.x - t.pos.x, b.min.z - t.pos.z)); } }); return { y: +y.toFixed(2), reach: +r.toFixed(2) }; };
  window.fxlabTowers = { heightCheck: async () => { const out = {}; for (const fam of Object.keys(FAMILY)) { await select(fam); out[fam] = cur.list.map(topOf); } await select(cur.fam); return out; } };

  await select('cannon');
  scenes.towers = {
    group: g, title: 'Towers and upgrades',
    blurb: 'Seven tower types, five upgrade levels each, built from KayKit pieces. Towers never grow taller: each level adds banners, bastions, braziers, gems and glow around the same crown line.',
    cam: [[0, 5.4, 13.2], [0, 1.6, 0.2]],
    enter: () => { setStep(-1); bloom.strength = 0.22; bloom.threshold = 1.5; },
    leave: () => { bloom.strength = 0.6; bloom.threshold = 1.05; },
    buttons: [
      ['â€” Pick a tower family â€”'],
      ...Object.keys(FAMILY).map((k) => [FAMILY[k].label, () => refresh(k)]),
      ['â€” See it work â€”'],
      ['ðŸŽ¯ Fire all tiers', fireAll, 'go'], ['â¬† Upgrade one tower T1 â†’ T5', upgradeDemo, 'go'], ['â–¦ Back to the lineup', () => refresh(cur.fam)], ['â™» Reset foes', resetEnemies],
    ],
    recipeTitle: 'Cannon: five tiers',
    recipe: TIER.map((t, i) => [`T${i + 1} ${t.n}.`, FAMILY.cannon.info[i]]),
    rules: ['Each tier changes the silhouette, not only the numbers, so players can read a tower from far away.', 'Upgrades use the same white-blue light that builds towers.', 'Gold and white trim are reserved for high tiers; a Mythic tower should be spotted across the map.'],
  };
}
