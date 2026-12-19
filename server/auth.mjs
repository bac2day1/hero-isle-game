// Server-side accounts (Guest cookie + Name/Password + WebAuthn Passkey), match history, and 12 achievements.
// Uses only Node.js built-in modules (node:crypto, node:fs, node:path). Never served statically over HTTP.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const ACHIEVEMENTS = [
  // Combat & Carnage
  { id: 'first_blood',      cat: 'combat',   ico: '⚔️', name: 'First Blood',        desc: 'Finish your first Hero Isle expedition.' },
  { id: 'slayer_100',       cat: 'combat',   ico: '💀', name: 'Century Slayer',     desc: 'Defeat 100 enemies in a single run.' },
  { id: 'slayer_1000',      cat: 'combat',   ico: '☠️', name: 'Legion Breaker',     desc: 'Defeat 1,000 lifetime enemies across runs.' },
  { id: 'slayer_10000',     cat: 'combat',   ico: '🩸', name: 'Swarm Scourge',      desc: 'Defeat 10,000 lifetime enemies across runs.' },
  { id: 'dps_carry',        cat: 'combat',   ico: '💥', name: 'Heavy Hitter',       desc: 'Average 250+ DPS in a single run.' },
  { id: 'warlord_bane',     cat: 'combat',   ico: '🪓', name: 'Warlord Bane',       desc: 'Bring down a siege Warlord.' },
  // Fortress & Tower Defense
  { id: 'castle_warden',    cat: 'fortress', ico: '🏰', name: 'Castle Warden',      desc: 'Score 50+ castle tower kills in one run.' },
  { id: 'master_architect', cat: 'fortress', ico: '🗼', name: 'Master Architect',   desc: 'Score 500+ castle tower kills in one run.' },
  { id: 'citadel_raised',   cat: 'fortress', ico: '👑', name: 'Grand Citadel',      desc: 'Upgrade your Command Post to Tier 3.' },
  { id: 'fortress_intact',  cat: 'fortress', ico: '🛡️', name: 'Unbroken Bastion',   desc: 'Extract victoriously with your fortress above 90% HP.' },
  // Support & Squad Co-op
  { id: 'field_medic',      cat: 'support',  ico: '💚', name: 'Field Medic',        desc: 'Restore 1,500+ health in a single run.' },
  { id: 'guardian_angel',   cat: 'support',  ico: '✨', name: 'Guardian Angel',     desc: 'Revive 3+ fallen teammates in a single run.' },
  { id: 'lan_squad',        cat: 'support',  ico: '⚡', name: 'LAN Legend',         desc: 'Complete a dedicated-server multiplayer run.' },
  { id: 'mvp_contributor',  cat: 'support',  ico: '💠', name: 'Squad MVP',          desc: 'Reach a 5,000+ Contribution Score in a single run.' },
  // Exploration & Boss Hunting
  { id: 'portal_sealer',    cat: 'explore',  ico: '🌀', name: 'Rift Closer',        desc: 'Seal an enemy portal permanently.' },
  { id: 'portal_purge',     cat: 'explore',  ico: '🔮', name: 'Rift Purge',         desc: 'Seal 6+ enemy portals in a single expedition.' },
  { id: 'boss_hunter',      cat: 'explore',  ico: '🌋', name: 'Titan Toppler',      desc: 'Defeat a Mini-Boss or the Raid Boss.' },
  { id: 'colossus_slayer',  cat: 'explore',  ico: '🐉', name: 'Colossus Slayer',    desc: 'Slay the Obsidian Colossus Raid Boss.' },
  { id: 'treasure_hunter',  cat: 'explore',  ico: '🎁', name: 'Island Raider',      desc: 'Open 5+ supply chests in a single run.' },
  // Mastery, Extraction & Death March
  { id: 'survivor',         cat: 'mastery',  ico: '🏆', name: 'Island Survivor',    desc: 'Win a match against the portal siege.' },
  { id: 'core_extract',     cat: 'mastery',  ico: '🚀', name: 'Beam Me Up',         desc: 'Extract safely on the finale beam.' },
  { id: 'speed_extract',    cat: 'mastery',  ico: '⏱️', name: 'Blitz Extraction',   desc: 'Extract victoriously in under 30 minutes.' },
  { id: 'death_march',      cat: 'mastery',  ico: '🔥', name: 'Last Stand',         desc: 'Survive into Round 2+ of Death March.' },
  { id: 'veteran_10',       cat: 'mastery',  ico: '🎖️', name: 'Hero Isle Veteran',  desc: 'Complete 10 total expeditions.' },
];

const COOKIE_NAME = 'hi_sess';
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const unb64u = (s) => Buffer.from(String(s || ''), 'base64url');
const cleanStr = (s, n = 20) => String(s ?? '').replace(/[^\w .\-!?]/g, '').trim().slice(0, n);

// Unified Contribution Score: blends combat (DPS), healing/support (HPS + revives), frontline tanking,
// castle defense (tower kills), objectives (portals, mini-bosses, raid boss), fast extraction & Death March depth.
export function calcContribution(e = {}) {
  const dur = Math.max(10, Number(e.time) || 10);
  const dps = Number.isFinite(e.dps) ? Math.max(0, e.dps) : Math.max(0, (Number(e.dmg) || 0) / dur);
  const hps = Number.isFinite(e.hps) ? Math.max(0, e.hps) : Math.max(0, (Number(e.heals) || 0) / dur);
  const kills = Math.max(0, Number(e.kills) || 0);
  const twKills = Math.max(0, Number(e.towerKills) || 0);
  const taken = Math.max(0, Number(e.taken) || 0);
  const revives = Math.max(0, Number(e.revives) || 0);
  const portals = Math.max(0, Number(e.portals) || 0);
  const minis = Math.max(0, Number(e.minis) || 0);
  const bosses = Math.max(0, Number(e.bosses) || 0);
  const lords = Math.max(0, Number(e.lords) || 0);
  const dmRound = Math.max(0, Number(e.dmRound) || 0);

  const combatPts = dps * 2.2 + Math.min(kills, 25000) * 0.25;
  const supportPts = hps * 4.5 + revives * 180 + Math.min(taken, 25000) * 0.04;
  const defensePts = Math.min(twKills, 15000) * 0.35;
  const objectivePts = portals * 160 + minis * 220 + bosses * 650 + lords * 90;
  const extractPts = e.extracted
    ? 600 + Math.max(0, (2700 - Math.min(2700, dur)) * 0.25)
    : (e.win ? 400 : 0);
  const dmPts = dmRound * 260;
  return Math.round(combatPts + supportPts + defensePts + objectivePts + extractPts + dmPts);
}

export function createAuthStore(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'accounts.json');
  const keyPath = path.join(dataDir, 'secret.key');

  let secret;
  if (fs.existsSync(keyPath)) secret = fs.readFileSync(keyPath, 'utf8').trim();
  if (!secret || secret.length < 32) {
    secret = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(keyPath, secret, { mode: 0o600 });
  }

  let db = { users: {} };
  if (fs.existsSync(dbPath)) {
    try { db = JSON.parse(fs.readFileSync(dbPath, 'utf8')); }
    catch { throw new Error('Cannot read accounts.json. Restore the account store before restarting.'); }
    if (!db?.users || typeof db.users !== 'object' || Array.isArray(db.users))
      throw new Error('Invalid accounts.json. Restore the account store before restarting.');
  }

  let saveTimer = null, saving = null, dirty = false;
  const flush = () => {
    clearTimeout(saveTimer); saveTimer = null;
    if (saving) return saving;
    saving = (async () => {
      const tmp = dbPath + '.tmp';
      while (dirty) {
        dirty = false;
        await fs.promises.writeFile(tmp, JSON.stringify(db, null, 2), { mode: 0o600 });
        await fs.promises.rename(tmp, dbPath);
      }
    })().catch((err) => { dirty = true; throw err; }).finally(() => { saving = null; });
    return saving;
  };
  const save = () => {
    dirty = true;
    if (saveTimer || saving) return;
    saveTimer = setTimeout(() => {
      flush().catch((err) => console.error('[accounts] Save failed:', err.code || err.message));
    }, 150);
  };

  const SESSION_TTL_MS = 30 * 24 * 3600 * 1000;
  const signToken = (u) => {
    const uid = typeof u === 'string' ? u : u.id;
    const rec = typeof u === 'string' ? db.users[u] : u;
    const ver = rec?.sessionVersion || 1;
    const exp = Date.now() + SESSION_TTL_MS;
    const payload = `${uid}.${ver}.${exp}`;
    const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  };
  const verifyToken = (tok) => {
    if (!tok || typeof tok !== 'string') return null;
    const parts = tok.split('.');
    if (parts.length !== 4) return null;
    const [uid, verStr, expStr, sig] = parts;
    const ver = Number(verStr), exp = Number(expStr);
    if (!uid || !Number.isInteger(ver) || !Number.isFinite(exp) || exp < Date.now()) return null;
    const payload = `${uid}.${verStr}.${expStr}`;
    const want = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    const a = Buffer.from(sig, 'utf8'), b = Buffer.from(want, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const rec = db.users[uid];
    if (!rec || (rec.sessionVersion || 1) !== ver) return null;
    return uid;
  };
  const parseCookies = (req) => {
    const out = {};
    for (const part of String(req.headers.cookie || '').split(';')) {
      const i = part.indexOf('=');
      if (i > 0) {
        try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch {}
      }
    }
    return out;
  };
  const setCookieHeader = (u) => `${COOKIE_NAME}=${encodeURIComponent(signToken(u))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
  const clearCookieHeader = () => `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

  const hashPassword = (pw) => {
    const salt = crypto.randomBytes(16).toString('hex');
    const key = crypto.scryptSync(pw, salt, 32).toString('hex');
    return `${salt}:${key}`;
  };
  const verifyPassword = (pw, stored) => {
    if (typeof pw !== 'string' || typeof stored !== 'string' || !stored.includes(':')) return false;
    const [salt, hex] = stored.split(':');
    if (!salt || !hex) return false;
    const got = crypto.scryptSync(pw, salt, 32);
    const want = Buffer.from(hex, 'hex');
    return got.length === want.length && crypto.timingSafeEqual(got, want);
  };
  // Accounts are identified by name + password: the same name with a different password is a different account
  const findByCredentials = (name, pw, except = null) => {
    const lower = String(name).toLowerCase();
    return Object.values(db.users).find((u) => u !== except && u.username && u.username.toLowerCase() === lower && verifyPassword(pw, u.pwHash));
  };
  const authHits = new Map(); // ip -> { n, ts }
  const authRateOk = (req) => {
    const ip = req.socket?.remoteAddress || 'local', now = Date.now();
    const rec = authHits.get(ip) || { n: 0, ts: now };
    if (now - rec.ts > 60000) { rec.n = 0; rec.ts = now; }
    rec.n++; authHits.set(ip, rec);
    return rec.n <= 25;
  };

  const mkUser = (name = '') => {
    const id = 'u_' + crypto.randomBytes(8).toString('hex');
    const u = {
      id,
      sessionVersion: 1,
      kind: 'guest', // 'guest' | 'password' | 'passkey'
      name: cleanStr(name, 16) || 'Hero' + crypto.randomInt(100, 999),
      username: '',
      pwHash: '',
      email: '',
      avatar: '',
      favHero: 'Knight.glb',
      prefs: { theme: 'light', gfx: 'high', gfx2: 'auto', len: 180, team: 4, netMode: 'lan' },
      stats: {
        runs: 0, wins: 0, kills: 0, towerKills: 0, bestTowerKills: 0, lords: 0, portals: 0, bosses: 0,
        bestTime: 0, bestDmRound: 0, fastestWin: 0, fastestHero: '',
        bestDps: 0, bestHps: 0, totalDmg: 0, totalHeals: 0, revives: 0,
        bestContribution: 0, totalContribution: 0, bestHero: '',
      },
      achievements: [],
      history: [],
      passkeys: [], // [{ id, pubKey, createdAt }]
      createdAt: Date.now(),
    };
    db.users[id] = u;
    save();
    return u;
  };

  const publicUser = (u) => ({
    id: u.id, kind: u.kind, name: u.name, username: u.username || '', hasPassword: !!u.pwHash,
    favHero: u.favHero, prefs: u.prefs, stats: u.stats,
    achievements: u.achievements, history: u.history,
    passkeyCount: (u.passkeys || []).length,
    passkeys: (u.passkeys || []).map((p, idx) => ({ idx, tag: String(p.id || '').slice(0, 10), createdAt: p.createdAt || 0 })),
  });

  const evalAchievements = (u, run) => {
    const have = new Set(u.achievements || []);
    const add = (id) => { if (!have.has(id)) { have.add(id); unlocked.push(ACHIEVEMENTS.find((a) => a.id === id)); } };
    const unlocked = [];
    // Combat & Carnage
    if (u.stats.runs >= 1) add('first_blood');
    if ((run.kills || 0) >= 100) add('slayer_100');
    if (u.stats.kills >= 1000) add('slayer_1000');
    if (u.stats.kills >= 10000) add('slayer_10000');
    if ((run.dps || 0) >= 250) add('dps_carry');
    if ((run.lords || 0) >= 1) add('warlord_bane');
    // Fortress & Tower Defense
    if ((run.towerKills || 0) >= 50) add('castle_warden');
    if ((run.towerKills || 0) >= 500) add('master_architect');
    if ((run.postTier || 1) >= 3) add('citadel_raised');
    if ((run.extracted || run.win) && (run.postHpPct || 0) >= 90) add('fortress_intact');
    // Support & Squad Co-op
    if ((run.heals || 0) >= 1500) add('field_medic');
    if ((run.revives || 0) >= 3) add('guardian_angel');
    if (run.online) add('lan_squad');
    if ((run.contribution || 0) >= 5000) add('mvp_contributor');
    // Exploration & Boss Hunting
    if ((run.portals || 0) >= 1) add('portal_sealer');
    if ((run.portals || 0) >= 6) add('portal_purge');
    if ((run.minis || 0) >= 1 || (run.bosses || 0) >= 1) add('boss_hunter');
    if ((run.bosses || 0) >= 1) add('colossus_slayer');
    if ((run.chests || 0) >= 5) add('treasure_hunter');
    // Mastery, Extraction & Death March
    if (run.win) add('survivor');
    if (run.extracted) add('core_extract');
    if ((run.extracted || run.win) && (run.time || 0) > 0 && (run.time || 0) <= 1800) add('speed_extract');
    if ((run.dmRound || 0) >= 2) add('death_march');
    if (u.stats.runs >= 10) add('veteran_10');
    u.achievements = [...have];
    return unlocked.filter(Boolean);
  };

  const getOrCreate = (req) => {
    const cookies = parseCookies(req);
    const uid = verifyToken(cookies[COOKIE_NAME]);
    if (uid && db.users[uid]) return { user: db.users[uid], fresh: false };
    return { user: mkUser(), fresh: true };
  };

  // Pending WebAuthn challenges (5-minute TTL)
  const challenges = new Map(); // challenge -> { uid, kind, ts, rpId }
  const pruneChallenges = () => { const now = Date.now(); for (const [k, v] of challenges) if (now - v.ts > 300000) challenges.delete(k); };
  const readJsonBody = (req, maxBytes = 32768) => new Promise((res, rej) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; if (raw.length > maxBytes) { rej(new Error('too_large')); req.destroy(); } });
    req.on('end', () => { try { res(raw ? JSON.parse(raw) : {}); } catch { rej(new Error('bad_json')); } });
    req.on('error', rej);
  });
  const sendJson = (res, status, obj, extraHeaders = {}) => {
    const body = JSON.stringify(obj);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body), ...extraHeaders });
    res.end(body);
  };

  const handleHttp = async (req, res, pathname) => {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      let sameHost = true;
      if (req.headers.origin) {
        try { sameHost = new URL(req.headers.origin).host === req.headers.host; }
        catch { sameHost = false; }
      }
      if (!sameHost || req.headers['sec-fetch-site'] === 'cross-site') {
        sendJson(res, 403, { error: 'foreign origin' }); return true;
      }
    }

    if (pathname === '/api/auth/config' && method === 'GET') {
      sendJson(res, 200, { passkeyReady: true, passwordReady: true, achievements: ACHIEVEMENTS });
      return true;
    }

    if (pathname === '/api/leaderboard' && method === 'GET') {
      // Multi-board sanitized server leaderboards: Contribution (default), Extract Time, DPS, HPS, Tower Defense, Death March, Lifetime Slays
      const baseRows = Object.values(db.users)
        .filter((u) => (u.stats?.runs || 0) > 0)
        .map((u) => {
          const st = u.stats || {}, hist = Array.isArray(u.history) ? u.history : [];
          let bestContrib = st.bestContribution || 0, sumContrib = st.totalContribution || 0;
          let bestDps = st.bestDps || 0, bestHps = st.bestHps || 0, bestTw = st.bestTowerKills || 0;
          let bestHero = st.bestHero || '', fastestHero = st.fastestHero || '';
          if (!bestContrib && hist.length) {
            for (const h of hist) {
              const sc = Number.isFinite(h.contribution) ? h.contribution : calcContribution(h);
              sumContrib += sc;
              if (sc > bestContrib) { bestContrib = sc; bestHero = h.hero || bestHero; }
              if ((h.dps || 0) > bestDps) bestDps = h.dps || 0;
              if ((h.hps || 0) > bestHps) bestHps = h.hps || 0;
              if ((h.towerKills || 0) > bestTw) bestTw = h.towerKills || 0;
            }
          }
          if (!fastestHero && st.fastestWin > 0) {
            const fastestRun = hist.filter((h) => h.win && h.time > 0).sort((a, b) => a.time - b.time)[0];
            if (fastestRun?.hero) fastestHero = fastestRun.hero;
          }
          const runs = st.runs || 1;
          return {
            _uid: u.id,
            name: u.name,
            favHero: u.favHero,
            bestHero: bestHero || hist[0]?.hero || '',
            fastestHero: fastestHero || bestHero || hist[0]?.hero || '',
            runs: st.runs || 0,
            wins: st.wins || 0,
            kills: st.kills || 0,
            towerKills: st.towerKills || 0,
            bestTowerKills: bestTw || st.towerKills || 0,
            bosses: st.bosses || 0,
            portals: st.portals || 0,
            revives: st.revives || 0,
            totalDmg: st.totalDmg || 0,
            totalHeals: st.totalHeals || 0,
            bestDps: +Number(bestDps || 0).toFixed(1),
            bestHps: +Number(bestHps || 0).toFixed(1),
            bestTime: st.bestTime || 0,
            bestDmRound: st.bestDmRound || 0,
            fastestWin: st.fastestWin || 0,
            bestContribution: Math.round(bestContrib),
            avgContribution: Math.round(sumContrib / runs),
            achCount: (u.achievements || []).length,
          };
        });
      const stripUid = (arr) => arr.map(({ _uid, ...rest }) => rest);
      const topRaw = (arr, cmp) => arr.slice().sort(cmp);
      const rawBoards = {
        contribution: topRaw(baseRows, (a, b) => (b.bestContribution - a.bestContribution) || (b.wins - a.wins) || (b.kills - a.kills)),
        extract: topRaw(baseRows.filter((r) => r.fastestWin > 0), (a, b) => (a.fastestWin - b.fastestWin) || (b.bestContribution - a.bestContribution)),
        dps: topRaw(baseRows.filter((r) => r.bestDps > 0), (a, b) => (b.bestDps - a.bestDps) || (b.totalDmg - a.totalDmg)),
        hps: topRaw(baseRows.filter((r) => r.bestHps > 0 || r.revives > 0), (a, b) => (b.bestHps - a.bestHps) || (b.revives - a.revives) || (b.totalHeals - a.totalHeals)),
        towers: topRaw(baseRows.filter((r) => r.towerKills > 0), (a, b) => (b.bestTowerKills - a.bestTowerKills) || (b.towerKills - a.towerKills)),
        deathmarch: topRaw(baseRows.filter((r) => r.bestDmRound > 0), (a, b) => (b.bestDmRound - a.bestDmRound) || (b.bestTime - a.bestTime)),
        slays: topRaw(baseRows, (a, b) => (b.kills - a.kills) || (b.bosses - a.bosses)),
      };
      const cookies = parseCookies(req);
      const meUid = verifyToken(cookies[COOKIE_NAME]);
      let myBest = null, myContributionRank = null;
      if (meUid) {
        const cIdx = rawBoards.contribution.findIndex((r) => r._uid === meUid);
        if (cIdx >= 0) myContributionRank = cIdx + 1;
        const order = ['contribution', 'extract', 'dps', 'hps', 'towers', 'deathmarch', 'slays'];
        for (const key of order) {
          const idx = rawBoards[key].findIndex((r) => r._uid === meUid);
          if (idx >= 0) {
            const rank = idx + 1;
            if (!myBest || rank < myBest.rank) myBest = { rank, board: key };
          }
        }
      }
      const boards = Object.fromEntries(Object.entries(rawBoards).map(([k, arr]) => [k, stripUid(arr.slice(0, 10))]));
      sendJson(res, 200, { leaderboard: boards.contribution, boards, myBest, myContributionRank });
      return true;
    }

    if (pathname === '/api/auth/passkey' && method === 'DELETE') {
      let body = {}; try { body = await readJsonBody(req); } catch { sendJson(res, 400, { error: 'bad json' }); return true; }
      const { user } = getOrCreate(req);
      const idx = Number(body.idx);
      if (!Number.isInteger(idx) || idx < 0 || idx >= (user.passkeys || []).length) {
        sendJson(res, 400, { error: 'invalid passkey index' }); return true;
      }
      user.passkeys.splice(idx, 1);
      if (!user.passkeys.length && !user.pwHash) user.kind = 'guest';
      else if (!user.passkeys.length && user.pwHash) user.kind = 'password';
      save();
      sendJson(res, 200, { user: publicUser(user) });
      return true;
    }

    if (pathname === '/api/auth/me' && method === 'GET') {
      const { user, fresh } = getOrCreate(req);
      sendJson(res, 200, { user: publicUser(user), achievements: ACHIEVEMENTS }, fresh ? { 'Set-Cookie': setCookieHeader(user.id) } : {});
      return true;
    }

    if (pathname === '/api/auth/guest' && method === 'POST') {
      let body = {}; try { body = await readJsonBody(req); } catch { sendJson(res, 400, { error: 'bad json' }); return true; }
      const { user } = getOrCreate(req);
      if (body.name) user.name = cleanStr(body.name, 16) || user.name;
      save();
      sendJson(res, 200, { user: publicUser(user) }, { 'Set-Cookie': setCookieHeader(user.id) });
      return true;
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      const cookies = parseCookies(req);
      const prevUid = verifyToken(cookies[COOKIE_NAME]);
      if (prevUid && db.users[prevUid]) {
        db.users[prevUid].sessionVersion = (db.users[prevUid].sessionVersion || 1) + 1;
        save();
      }
      const guest = mkUser();
      sendJson(res, 200, { user: publicUser(guest) }, { 'Set-Cookie': setCookieHeader(guest) });
      return true;
    }

    if (pathname === '/api/profile' && (method === 'PATCH' || method === 'POST')) {
      let body = {}; try { body = await readJsonBody(req); } catch { sendJson(res, 400, { error: 'bad json' }); return true; }
      const { user, fresh } = getOrCreate(req);
      if (typeof body.name === 'string') {
        const n = cleanStr(body.name, 16);
        if (n && user.username) {
          // The sign-in is name + password, so renaming a password account needs the password and may not
          // collide with another account that already uses this exact name + password pair.
          if (n.length < 2) { sendJson(res, 400, { error: 'Name must be 2–16 characters.' }); return true; }
          if (n !== user.username) {
            const pw = typeof body.password === 'string' ? body.password : '';
            if (!pw) { sendJson(res, 400, { error: 'Enter your password to change your name.' }); return true; }
            if (!verifyPassword(pw, user.pwHash)) { sendJson(res, 401, { error: 'Wrong password.' }); return true; }
            if (findByCredentials(n, pw, user)) {
              sendJson(res, 409, { error: 'An account with that name and password already exists. Pick another name.' }); return true;
            }
          }
          user.username = n;
        }
        if (n) user.name = n;
      }
      if (typeof body.favHero === 'string' && /^[A-Za-z0-9_]+\.glb$/.test(body.favHero)) user.favHero = body.favHero;
      if (body.prefs && typeof body.prefs === 'object') {
        if (['light', 'dark'].includes(body.prefs.theme)) user.prefs.theme = body.prefs.theme;
        if (['comp', 'high', 'ultra'].includes(body.prefs.gfx)) user.prefs.gfx = body.prefs.gfx;
        if (['auto', 'ultra', 'high', 'balanced', 'perf', 'low'].includes(body.prefs.gfx2)) user.prefs.gfx2 = body.prefs.gfx2;
        if ([180, 1200].includes(Number(body.prefs.len))) user.prefs.len = Number(body.prefs.len);
        if (Number(body.prefs.team) >= 1 && Number(body.prefs.team) <= 8) user.prefs.team = Math.round(Number(body.prefs.team));
        if (['lan', 'internet'].includes(body.prefs.netMode)) user.prefs.netMode = body.prefs.netMode;
      }
      save();
      sendJson(res, 200, { user: publicUser(user) }, fresh ? { 'Set-Cookie': setCookieHeader(user.id) } : {});
      return true;
    }

    if (pathname === '/api/history' && method === 'POST') {
      let body = {}; try { body = await readJsonBody(req); } catch { sendJson(res, 400, { error: 'bad json' }); return true; }
      const { user, fresh } = getOrCreate(req);
      const timeSec = Math.max(0, Math.min(10800, Math.round(Number(body.time) || 0)));
      const dur = Math.max(10, timeSec);
      const maxKills = Math.max(200, timeSec * 25);
      const kills = Math.max(0, Math.min(maxKills, Number(body.kills) | 0));
      const dmg = Math.max(0, Math.min(dur * 25000, Math.round(Number(body.dmg) || 0)));
      const heals = Math.max(0, Math.min(dur * 10000, Math.round(Number(body.heals) || 0)));
      const taken = Math.max(0, Math.min(dur * 5000, Math.round(Number(body.taken) || 0)));
      const revives = Math.max(0, Math.min(200, Number(body.revives) | 0));
      const dps = +(Math.max(0, Math.min(25000, Number.isFinite(Number(body.dps)) && Number(body.dps) > 0 ? Number(body.dps) : dmg / dur))).toFixed(1);
      const hps = +(Math.max(0, Math.min(10000, Number.isFinite(Number(body.hps)) && Number(body.hps) > 0 ? Number(body.hps) : heals / dur))).toFixed(1);
      const entry = {
        ts: Date.now(),
        win: !!body.win,
        hero: cleanStr(body.hero || 'Knight', 20),
        mode: cleanStr(body.mode || 'Solo', 20),
        online: !!body.online,
        kills,
        towerKills: Math.max(0, Math.min(kills, Number(body.towerKills) | 0)),
        time: timeSec,
        level: Math.max(1, Math.min(50, Number(body.level) | 0)),
        lords: Math.max(0, Math.min(60, Number(body.lords) | 0)),
        portals: Math.max(0, Math.min(16, Number(body.portals) | 0)),
        minis: Math.max(0, Math.min(12, Number(body.minis) | 0)),
        bosses: Math.max(0, Math.min(2, Number(body.bosses) | 0)),
        extracted: !!body.extracted,
        dmRound: Math.max(0, Math.min(50, Number(body.dmRound) | 0)),
        postTier: Math.max(1, Math.min(3, Number(body.postTier) | 0 || 1)),
        postHpPct: Math.max(0, Math.min(100, Math.round(Number(body.postHpPct) || 0))),
        chests: Math.max(0, Math.min(60, Number(body.chests) | 0)),
        dmg, heals, taken, revives, dps, hps,
      };
      entry.contribution = calcContribution(entry);
      user.stats.runs++;
      if (entry.win) user.stats.wins++;
      user.stats.kills += entry.kills;
      user.stats.towerKills += entry.towerKills;
      user.stats.bestTowerKills = Math.max(user.stats.bestTowerKills || 0, entry.towerKills);
      user.stats.lords += entry.lords;
      user.stats.portals += entry.portals;
      user.stats.bosses += entry.minis + entry.bosses;
      user.stats.totalDmg = (user.stats.totalDmg || 0) + entry.dmg;
      user.stats.totalHeals = (user.stats.totalHeals || 0) + entry.heals;
      user.stats.revives = (user.stats.revives || 0) + entry.revives;
      user.stats.bestDps = Math.max(user.stats.bestDps || 0, entry.dps);
      user.stats.bestHps = Math.max(user.stats.bestHps || 0, entry.hps);
      user.stats.totalContribution = (user.stats.totalContribution || 0) + entry.contribution;
      if (entry.contribution >= (user.stats.bestContribution || 0)) {
        user.stats.bestContribution = entry.contribution;
        user.stats.bestHero = entry.hero;
      }
      user.stats.bestTime = Math.max(user.stats.bestTime || 0, entry.time);
      user.stats.bestDmRound = Math.max(user.stats.bestDmRound || 0, entry.dmRound || 0);
      if ((entry.extracted || entry.win) && entry.time > 0) {
        if (!user.stats.fastestWin || entry.time < user.stats.fastestWin) {
          user.stats.fastestWin = entry.time;
          user.stats.fastestHero = entry.hero;
        }
      }
      user.history.unshift(entry);
      if (user.history.length > 40) user.history.length = 40;
      const unlocked = evalAchievements(user, entry);
      save();
      sendJson(res, 200, { user: publicUser(user), unlocked }, fresh ? { 'Set-Cookie': setCookieHeader(user.id) } : {});
      return true;
    }

    // ---- WebAuthn Passkey registration & sign-in ----
    const validRpOrigin = (origin, rpId) => {
      try {
        const u = new URL(origin);
        if (u.hostname !== rpId) return false;
        return u.protocol === 'https:' || (u.protocol === 'http:' && (rpId === 'localhost' || rpId === '127.0.0.1' || /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(rpId)));
      } catch { return false; }
    };
    const parseHostRpId = (req) => {
      const h = String(req.headers.host || 'localhost').split(':')[0].trim().toLowerCase();
      return /^[a-z0-9.-]+$/.test(h) ? h : 'localhost';
    };

    if (pathname === '/api/auth/passkey/register/options' && method === 'POST') {
      pruneChallenges();
      const { user, fresh } = getOrCreate(req);
      const rpId = parseHostRpId(req);
      const challenge = b64u(crypto.randomBytes(32));
      challenges.set(challenge, { uid: user.id, kind: 'reg', ts: Date.now(), rpId });
      sendJson(res, 200, {
        challenge,
        rp: { name: 'Hero Isle', id: rpId },
        user: { id: b64u(user.id), name: user.name, displayName: user.name },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'preferred' },
        timeout: 60000,
      }, fresh ? { 'Set-Cookie': setCookieHeader(user) } : {});
      return true;
    }

    if (pathname === '/api/auth/passkey/register/verify' && method === 'POST') {
      let body = {}; try { body = await readJsonBody(req); } catch { sendJson(res, 400, { error: 'bad json' }); return true; }
      const { user } = getOrCreate(req);
      let cd;
      try { cd = JSON.parse(unb64u(body.clientDataJSON).toString('utf8')); } catch { sendJson(res, 400, { error: 'invalid clientDataJSON' }); return true; }
      const ch = challenges.get(cd.challenge);
      if (!ch || ch.kind !== 'reg' || ch.uid !== user.id || cd.type !== 'webauthn.create' || Date.now() - ch.ts > 300000) {
        if (ch) challenges.delete(cd.challenge);
        sendJson(res, 400, { error: 'invalid or expired passkey challenge' }); return true;
      }
      if (!validRpOrigin(cd.origin, ch.rpId)) {
        challenges.delete(cd.challenge);
        sendJson(res, 403, { error: 'passkey origin mismatch' }); return true;
      }
      challenges.delete(cd.challenge);
      const credId = String(body.id || '').slice(0, 256);
      const pubKey = String(body.publicKey || '').slice(0, 1024);
      if (!credId || !pubKey) { sendJson(res, 400, { error: 'missing credential id or public key' }); return true; }
      try {
        crypto.createPublicKey({ key: unb64u(pubKey), format: 'der', type: 'spki' });
      } catch {
        sendJson(res, 400, { error: 'invalid SPKI public key' }); return true;
      }
      // Enforce global credential uniqueness across all users
      const owner = Object.values(db.users).find((u) => (u.passkeys || []).some((p) => p.id === credId));
      if (owner && owner.id !== user.id) {
        sendJson(res, 409, { error: 'passkey already registered to another account' }); return true;
      }
      user.passkeys ||= [];
      if (!user.passkeys.some((p) => p.id === credId)) {
        user.passkeys.push({ id: credId, pubKey, createdAt: Date.now() });
      }
      if (user.kind === 'guest') user.kind = 'passkey';
      if (body.name) user.name = cleanStr(body.name, 16) || user.name;
      save();
      sendJson(res, 200, { user: publicUser(user) }, { 'Set-Cookie': setCookieHeader(user) });
      return true;
    }

    if (pathname === '/api/auth/passkey/login/options' && method === 'POST') {
      pruneChallenges();
      const rpId = parseHostRpId(req);
      const challenge = b64u(crypto.randomBytes(32));
      challenges.set(challenge, { uid: null, kind: 'auth', ts: Date.now(), rpId });
      // Use discoverable credentials (empty allowCredentials) to avoid enumerating other users' credential IDs
      sendJson(res, 200, { challenge, rpId, allowCredentials: [], timeout: 60000, userVerification: 'preferred' });
      return true;
    }

    if (pathname === '/api/auth/passkey/login/verify' && method === 'POST') {
      let body = {}; try { body = await readJsonBody(req); } catch { sendJson(res, 400, { error: 'bad json' }); return true; }
      let cd;
      const cdRaw = unb64u(body.clientDataJSON);
      try { cd = JSON.parse(cdRaw.toString('utf8')); } catch { sendJson(res, 400, { error: 'invalid clientDataJSON' }); return true; }
      const ch = challenges.get(cd.challenge);
      if (!ch || ch.kind !== 'auth' || cd.type !== 'webauthn.get' || Date.now() - ch.ts > 300000) {
        if (ch) challenges.delete(cd.challenge);
        sendJson(res, 400, { error: 'invalid or expired passkey challenge' }); return true;
      }
      if (!validRpOrigin(cd.origin, ch.rpId)) {
        challenges.delete(cd.challenge);
        sendJson(res, 403, { error: 'passkey origin mismatch' }); return true;
      }
      challenges.delete(cd.challenge);
      const credId = String(body.id || '');
      const found = Object.values(db.users).find((u) => (u.passkeys || []).some((p) => p.id === credId));
      if (!found) { sendJson(res, 401, { error: 'Passkey not recognized on this server.' }); return true; }
      const pkRec = found.passkeys.find((p) => p.id === credId);
      // Fail closed: require stored SPKI public key, authenticatorData, and valid cryptographic signature
      if (!pkRec?.pubKey || typeof body.authenticatorData !== 'string' || !body.authenticatorData || typeof body.signature !== 'string' || !body.signature) {
        sendJson(res, 401, { error: 'Missing passkey cryptographic assertion.' }); return true;
      }
      try {
        const authData = unb64u(body.authenticatorData);
        if (authData.length < 37) { sendJson(res, 401, { error: 'Invalid authenticatorData length.' }); return true; }
        const wantRpHash = crypto.createHash('sha256').update(ch.rpId).digest();
        if (!crypto.timingSafeEqual(authData.subarray(0, 32), wantRpHash)) {
          sendJson(res, 401, { error: 'Passkey RP ID hash mismatch.' }); return true;
        }
        if ((authData[32] & 0x01) === 0) {
          sendJson(res, 401, { error: 'Passkey User Present flag missing.' }); return true;
        }
        const clientHash = crypto.createHash('sha256').update(cdRaw).digest();
        const signed = Buffer.concat([authData, clientHash]);
        const keyObj = crypto.createPublicKey({ key: unb64u(pkRec.pubKey), format: 'der', type: 'spki' });
        const ok = crypto.verify('sha256', signed, keyObj, unb64u(body.signature));
        if (!ok) { sendJson(res, 401, { error: 'Invalid passkey cryptographic signature.' }); return true; }
      } catch {
        sendJson(res, 401, { error: 'Passkey signature verification failed.' }); return true;
      }
      sendJson(res, 200, { user: publicUser(found) }, { 'Set-Cookie': setCookieHeader(found) });
      return true;
    }

    // ---- Simple Name & Password registration and sign-in ----
    if (pathname === '/api/auth/register' && method === 'POST') {
      if (!authRateOk(req)) { sendJson(res, 429, { error: 'Too many attempts. Wait a moment and try again.' }); return true; }
      let body = {}; try { body = await readJsonBody(req); } catch { sendJson(res, 400, { error: 'bad json' }); return true; }
      const username = cleanStr(body.username, 16);
      const password = typeof body.password === 'string' ? body.password : '';
      if (username.length < 2) { sendJson(res, 400, { error: 'Name must be 2–16 characters.' }); return true; }
      if (password.length < 6 || password.length > 128) { sendJson(res, 400, { error: 'Password must be at least 6 characters.' }); return true; }
      if (findByCredentials(username, password)) {
        sendJson(res, 409, { error: 'An account with that name and password already exists. Sign in instead, or pick a different password.' }); return true;
      }
      const { user } = getOrCreate(req);
      // Upgrade current pure guest account in-place so match history & achievements carry over automatically
      const account = (user.kind === 'guest' && !user.pwHash && !(user.passkeys?.length)) ? user : mkUser(username);
      account.username = username;
      account.name = username;
      account.pwHash = hashPassword(password);
      account.kind = 'password';
      save();
      sendJson(res, 200, { user: publicUser(account) }, { 'Set-Cookie': setCookieHeader(account) });
      return true;
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      if (!authRateOk(req)) { sendJson(res, 429, { error: 'Too many attempts. Wait a moment and try again.' }); return true; }
      let body = {}; try { body = await readJsonBody(req); } catch { sendJson(res, 400, { error: 'bad json' }); return true; }
      const username = cleanStr(body.username, 16);
      const password = typeof body.password === 'string' ? body.password : '';
      if (!username || !password) { sendJson(res, 400, { error: 'Enter your name and password.' }); return true; }
      const found = findByCredentials(username, password);
      if (!found) {
        sendJson(res, 401, { error: 'Invalid name or password.' }); return true;
      }
      sendJson(res, 200, { user: publicUser(found) }, { 'Set-Cookie': setCookieHeader(found) });
      return true;
    }

    return false;
  };

  return { handleHttp, flush, ACHIEVEMENTS, clearCookieHeader };
}
