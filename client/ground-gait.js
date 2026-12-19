import { NET_TELEPORT } from './fx-netsync.js';

// Median planted-toe travel per second in the shipped rigs, before model/world scaling.
const MEDIUM = { Running_A: 3.23, Walking_A: 0.72, Walking_Backwards: 0.78, Running_Strafe_Left: 3.39, Running_Strafe_Right: 3.42 };
const LARGE = { Running_A: 3.36, Walking_A: 2.50 };

export function groundSpeed(dx, dz, dt) {
  const d2 = dx * dx + dz * dz;
  return dt > 0 && d2 > (0.08 * dt) ** 2 && d2 <= NET_TELEPORT ** 2 ? Math.sqrt(d2) / dt : 0;
}

export function gaitRate(clip, speed, scale, large = false) {
  return speed / ((large ? LARGE : MEDIUM)[clip] * scale);
}

export function heroGait(h, dx, dz, speed, resting = 'Idle_A', opts = null) {
  const c = h.c, scale = c.gaitScale * c.wrap.scale.x;
  const smooth = !!(opts && opts.smooth);
  const stepDt = Math.max(0.001, Math.min(0.1, opts?.dt || 1 / 60));
  let effSpd = speed;
  if (smooth) {
    // Hold moving state briefly across a single late net sample so remote puppets don't flash Idle_A between packets.
    if (speed > 0) { h._stopT = 0; h._gSpd = speed; }
    else {
      h._stopT = (h._stopT || 0) + stepDt;
      effSpd = h._stopT < 0.085 && (h._gSpd || 0) > 0.35 && h.was && h.was !== resting ? h._gSpd * 0.85 : 0;
      if (!effSpd) h._gSpd = 0;
    }
  }
  let clip = resting, rate = 1;
  if (effSpd) {
    const angle = Math.atan2(dx, dz) - c.wrap.rotation.y;
    const forward = Math.cos(angle);
    const walkBase = (c.large ? 2.5 : 1.25) * scale;
    const wasWalk = h.was === 'Walking_A' || h.was === 'Walking_Backwards';
    const walk = smooth ? (wasWalk ? effSpd < walkBase * 1.12 : effSpd < walkBase * 0.88) : effSpd < walkBase;
    let useSpd = effSpd;
    clip = walk ? 'Walking_A' : 'Running_A';
    const wasStrafe = h.was === 'Running_Strafe_Left' || h.was === 'Running_Strafe_Right';
    const strafeLim = smooth ? (wasStrafe ? 0.72 : 0.48) : 0.65;
    if (forward < -0.65) {
      if (walk && !c.large) clip = 'Walking_Backwards';
      else useSpd = -effSpd; // Backpedal at running speed without fast-forwarding a short walking stride.
    } else if (forward < strafeLim && !c.large) clip = Math.sin(angle) > 0 ? 'Running_Strafe_Left' : 'Running_Strafe_Right';
    rate = gaitRate(clip, useSpd, scale, c.large);
  }
  if (clip !== h.was) { h.was = clip; c.play(clip, { speed: rate }); }
  else if (effSpd) c.setPlaySpeed(rate);
}
