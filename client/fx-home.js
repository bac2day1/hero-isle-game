// Homepage dock, Account Manager (Guest cookie + Name/Password + Passkey), Profile / Match History, 12 Achievements & Leaderboard.
import { GFX_PRESETS, setQuality, migrateQuality, hasSavedQuality, sfx } from './fx-core.js';
import { ROSTER, heroIconSvg } from './fx-heroes.js';
import { openSettings } from './fx-settings.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const b64uToBuf = (s) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0)).buffer;
};
const bufToB64u = (buf) => {
  let s = ''; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const initHome = ({ stage, combat, net, toast }) => {
  let user = null, achievements = [], leaderboard = [], boards = {}, myContribRank = null, lbCat = 'contribution', achCat = 'all', histFilter = 'all', achSubTab = 'ach', activeTab = '', dark = false, renaming = false;
  const LB_CATS = [
    { id: 'contribution', ico: '💠', label: 'Contribution', desc: 'Overall impact combining DPS, HPS, revives, tower kills, bosses, portals, extraction speed & Death March depth.' },
    { id: 'extract',      ico: '⚡', label: 'Extract Time', desc: 'Fastest victorious extractions — lower clear time ranks higher.' },
    { id: 'dps',          ico: '⚔️', label: 'DPS',          desc: 'Highest single-run hero damage per second.' },
    { id: 'hps',          ico: '💚', label: 'HPS',          desc: 'Highest single-run healing per second & frontline support.' },
    { id: 'towers',       ico: '🏰', label: 'Towers',       desc: 'Best fortress defense & castle tower kills.' },
    { id: 'deathmarch',   ico: '☠️', label: 'Death March',  desc: 'Deepest post-extraction Fight-to-the-Death survival round.' },
    { id: 'slays',        ico: '💀', label: 'Total Slays',  desc: 'Lifetime enemies defeated across all runs.' },
  ];
  const ACH_CATS = [
    { id: 'all',      ico: '🏆', label: 'All' },
    { id: 'combat',   ico: '⚔️', label: 'Combat' },
    { id: 'fortress', ico: '🏰', label: 'Fortress' },
    { id: 'support',  ico: '💚', label: 'Support' },
    { id: 'explore',  ico: '🧭', label: 'Exploration' },
    { id: 'mastery',  ico: '👑', label: 'Mastery' },
  ];
  const fmtCompact = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'k' : Math.round(n || 0).toLocaleString());
  const cleanHero = (s) => String(s || '').replace(/\s*(?:·\s*)?you$/i, '').trim() || '—';
  const heroForRow = (r) => ROSTER.find((x) => x.label.toLowerCase() === cleanHero(r.bestHero).toLowerCase()) || ROSTER.find((x) => x.file === r.favHero) || ROSTER[0];
  const loadLeaderboard = async () => {
    const r = await apiFetch('/api/leaderboard');
    if (r.ok) {
      if (r.data.boards && typeof r.data.boards === 'object') boards = r.data.boards;
      if (Array.isArray(r.data.leaderboard)) leaderboard = r.data.leaderboard;
      myContribRank = Number.isInteger(r.data.myContributionRank) ? r.data.myContributionRank : null;
      paintNav();
    }
  };

  const style = document.createElement('style');
  style.textContent = `
  .hm-nav{position:absolute;bottom:20px;left:50%;transform:translateX(-50%);z-index:12;display:none;flex-direction:column;align-items:stretch;gap:9px;
    padding:11px 12px 10px;border-radius:22px;background:linear-gradient(180deg,rgba(20,30,54,.68),rgba(9,14,26,.74));border:1.5px solid rgba(255,211,77,.28);color:#eaf2ff;
    font:700 14px system-ui,-apple-system,"Segoe UI",sans-serif;backdrop-filter:blur(12px);
    box-shadow:0 22px 54px rgba(0,0,0,.66),0 0 36px -14px rgba(255,200,50,.35),inset 0 1px 0 rgba(255,255,255,.12);pointer-events:auto;max-width:96vw;min-width:min(380px,92vw)}
  body.attract .hm-nav{display:flex}
  body.attract .cb-cta{display:none !important}
  .hm-nav-sub{display:flex;align-items:center;gap:8px}
  .hm-nav-sub button{flex:1 0 auto}
  .hm-nav button{min-height:44px;border:1.5px solid rgba(255,255,255,.15);border-radius:13px;background:linear-gradient(180deg,rgba(255,255,255,.09),rgba(255,255,255,.04));color:#eaf2ff;font:800 14px/1 system-ui,sans-serif;padding:0 16px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:7px;white-space:nowrap;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 4px 12px rgba(0,0,0,.28);transition:background .14s,border-color .14s,transform .14s cubic-bezier(.2,.8,.3,1),box-shadow .16s,filter .14s}
  .hm-nav button:hover{background:linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,.07));border-color:rgba(255,211,77,.58);transform:translateY(-2px);box-shadow:0 8px 20px -6px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.18)}
  .hm-nav button:active{transform:translateY(1px) scale(.985)}
  .hm-nav button.on{background:linear-gradient(180deg,rgba(255,211,77,.24),rgba(255,211,77,.09));border-color:rgba(255,211,77,.7);color:#fff}
  .hm-nav button.hm-play{width:100%;min-height:58px;border-radius:15px;padding:0 28px;font:900 18.5px/1 system-ui,sans-serif;letter-spacing:.05em;text-transform:uppercase;
    background:linear-gradient(180deg,#fff0a6 0%,#ffd34d 42%,#f4ae1a 100%);color:#1e1300;border:1.5px solid #fff3b8;border-bottom:4px solid #a96d06;
    text-shadow:0 1px 0 rgba(255,255,255,.45);
    box-shadow:0 12px 30px -8px rgba(255,196,46,.68),inset 0 1px 0 rgba(255,255,255,.75)}
  .hm-nav button.hm-play:hover{filter:brightness(1.06);transform:translateY(-2px);border-color:#fff8d6;border-bottom-color:#b87808;
    box-shadow:0 16px 36px -6px rgba(255,204,60,.82),inset 0 1px 0 rgba(255,255,255,.88)}
  .hm-nav button.hm-play:active{transform:translateY(1px) scale(.99);border-bottom-width:2px}
  .hm-nav .hm-user{background:linear-gradient(180deg,rgba(103,216,255,.16),rgba(103,216,255,.06));border-color:rgba(103,216,255,.36);color:#e4f7ff}
  .hm-nav .hm-user:hover{background:linear-gradient(180deg,rgba(103,216,255,.26),rgba(103,216,255,.1));border-color:#67d8ff}
  .hm-nav .hm-user.guest{flex:1 1 auto;justify-content:space-between;gap:10px;padding:0 10px 0 14px;background:linear-gradient(180deg,rgba(255,211,77,.14),rgba(103,216,255,.07));border-color:rgba(255,211,77,.46);color:#fff}
  .hm-nav .hm-user.guest:hover{background:linear-gradient(180deg,rgba(255,211,77,.24),rgba(103,216,255,.12));border-color:#ffd34d}
  .hm-nav .hm-user-name{display:inline-flex;align-items:center;gap:6px;font:800 13.5px/1 system-ui,sans-serif;min-width:0;overflow:hidden;text-overflow:ellipsis}
  .hm-nav .hm-user-cta{flex:none;padding:5px 10px;border-radius:8px;background:linear-gradient(180deg,rgba(255,211,77,.26),rgba(255,180,40,.14));border:1px solid rgba(255,211,77,.55);font:850 11px/1 system-ui,sans-serif;letter-spacing:.03em;color:#ffe699}
  .hm-nav .hm-lb-guest{flex:0 0 auto;min-width:74px}

  /* Unified Dark-Glass Overlays matching New Expedition (fx-lobby.js) */
  .hm-modal{position:absolute;inset:0;z-index:45;display:none;place-items:center;padding:12px;background:radial-gradient(120% 90% at 50% 0%,rgba(40,62,112,.38),rgba(4,7,14,.9));pointer-events:auto;font:500 13px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;color:#eaf2ff;-webkit-font-smoothing:antialiased}
  .hm-modal.on{display:grid}
  .hm-modal *{box-sizing:border-box}
  .hm-card{position:relative;width:min(1040px,96vw);height:min(720px,88vh);display:flex;flex-direction:column;gap:14px;padding:16px 20px 18px;border-radius:20px;
    background:linear-gradient(180deg,rgba(18,26,46,.97),rgba(9,14,26,.98));border:1px solid rgba(255,255,255,.14);color:#eaf2ff;
    box-shadow:0 32px 96px rgba(0,0,0,.72),inset 0 1px 0 rgba(255,255,255,.09);animation:hmIn .18s ease-out;overflow:hidden}
  @keyframes hmIn{from{opacity:0;transform:translateY(8px) scale(.985)}to{opacity:1;transform:none}}
  .hm-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:11px;border-bottom:1px solid rgba(255,255,255,.09);flex:0 0 auto}
  .hm-brand{display:flex;flex-direction:column;line-height:1.05;flex:0 0 auto}
  .hm-brand b{font:900 10px/1 system-ui;letter-spacing:.22em;color:#ffd34d}
  .hm-brand span{font:900 19px/1.15 system-ui;letter-spacing:-.01em;color:#fff}
  .hm-tabs{display:flex;align-items:center;gap:5px;padding:4px;border-radius:14px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.08)}
  .hm-tabbtn{display:inline-flex;align-items:center;gap:7px;min-height:36px;padding:0 14px;border-radius:10px;border:1px solid transparent;background:transparent;cursor:pointer;font:800 12.5px/1 system-ui;color:#9eb0d0;white-space:nowrap;transition:background .14s,border-color .14s,color .14s}
  .hm-tabbtn:hover{background:rgba(255,255,255,.06);color:#fff}
  .hm-tabbtn.on{background:linear-gradient(180deg,rgba(255,211,77,.24),rgba(255,211,77,.09));border-color:rgba(255,211,77,.65);color:#fff}
  .hm-x{width:36px;height:36px;border-radius:11px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#eaf2ff;cursor:pointer;font:800 15px system-ui;flex:0 0 auto;display:grid;place-items:center;transition:background .14s,border-color .14s}
  .hm-x:hover{background:rgba(255,106,90,.18);border-color:rgba(255,106,90,.48)}
  .hm-body{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:13px;overflow-y:auto;padding-right:2px;scrollbar-gutter:stable;scrollbar-width:thin;scrollbar-color:rgba(255,211,77,.35) transparent}
  .hm-body-ach{overflow:hidden}
  .hm-body-ach>.hm-prog,.hm-body-ach>.hm-lbcats{flex:0 0 auto}
  .hm-body-ach>.hm-ach{flex:1 1 auto;min-height:0;overflow-y:auto;align-content:start;padding:2px 4px 2px 0;scrollbar-gutter:stable;scrollbar-width:thin;scrollbar-color:rgba(255,211,77,.35) transparent}

  .hm-kpi{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:9px}
  .hm-stat{padding:11px 10px;border-radius:13px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.1);text-align:center}
  .hm-stat b{display:block;font:900 20px/1.1 system-ui;color:#fff;font-variant-numeric:tabular-nums}
  .hm-stat.gold b{color:#ffd34d}
  .hm-stat.ok b{color:#7dffa0}
  .hm-stat span{display:block;font:750 10.5px/1.2 system-ui;letter-spacing:.04em;text-transform:uppercase;color:#8fa3c7;margin-top:4px}

  .hm-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .hm-box{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);border-radius:15px;padding:13px 15px}
  .hm-box h3{margin:0 0 8px;font:850 11px/1 system-ui;letter-spacing:.12em;text-transform:uppercase;color:#8fa3c7;display:flex;align-items:center;justify-content:space-between;gap:8px}
  .hm-sub{font:600 12px/1.35 system-ui;color:#9eb0d0;margin:0 0 9px}
  .hm-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  .hm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 13px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.07);color:#eaf2ff;font:800 12.5px/1 system-ui;cursor:pointer;white-space:nowrap;transition:background .14s,border-color .14s,filter .14s}
  .hm-btn:hover{background:rgba(255,255,255,.13);border-color:rgba(255,255,255,.28)}
  .hm-btn.gold{background:linear-gradient(180deg,#ffe27a,#ffc533);color:#231700;border-color:transparent;box-shadow:0 5px 16px -6px #ffc533}
  .hm-btn.ok{background:linear-gradient(180deg,rgba(125,255,160,.25),rgba(125,255,160,.1));border-color:rgba(125,255,160,.55);color:#9dffb8}
  .hm-btn.ok:hover{background:rgba(125,255,160,.28)}
  .hm-btn.alt{background:rgba(255,255,255,.05);color:#cfe0ff}
  .hm-btn.red{border-color:rgba(255,106,90,.45);background:rgba(255,106,90,.12);color:#ffd2cc}
  .hm-btn.sm{min-height:28px;padding:0 10px;font-size:11.5px;border-radius:8px}
  .hm-in{height:36px;padding:0 11px;border-radius:9px;border:1px solid rgba(255,255,255,.2);background:#0a1222;color:#fff;font:700 13px system-ui}
  .hm-in:focus{border-color:#ffd34d;outline:none}
  .hm-pkrow{display:flex;justify-content:space-between;align-items:center;font:700 12px system-ui;margin-top:7px;padding:6px 10px;border-radius:9px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.08)}
  .hm-acct{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .hm-sec{padding:11px 13px;border-radius:12px;background:rgba(0,0,0,.2);border:1px solid rgba(255,255,255,.07);display:flex;flex-direction:column;gap:8px;min-width:0}
  .hm-sec>label{font:850 10.5px/1 system-ui;letter-spacing:.1em;text-transform:uppercase;color:#7f93b8}
  .hm-who{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .hm-who b{font:850 20px/1.1 system-ui;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .hm-sec .hm-sub{margin:0}
  .hm-sec .hm-in{width:100%;box-sizing:border-box}
  .hm-acct-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:8px}
  .hm-acct-foot .hm-msg{margin:0;flex:1}
  @media (max-width:860px){.hm-acct{grid-template-columns:1fr}}

  .hm-prog{display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:13px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1)}
  .hm-prog b{font:850 13px system-ui;color:#ffd34d;white-space:nowrap}
  .hm-prog-bar{flex:1;height:8px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}
  .hm-prog-bar i{display:block;height:100%;background:linear-gradient(90deg,#ffd34d,#7dffa0);border-radius:99px;transition:width .25s ease}
  .hm-ach{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
  .hm-ac{display:flex;gap:11px;align-items:center;padding:11px 12px;border-radius:13px;background:rgba(255,255,255,.035);border:1.5px solid rgba(255,255,255,.09);opacity:.58;transition:border-color .14s,background .14s,opacity .14s}
  .hm-ac.got{opacity:1;background:linear-gradient(135deg,rgba(125,255,160,.14),rgba(255,211,77,.05));border-color:rgba(125,255,160,.5);box-shadow:0 0 18px -8px rgba(125,255,160,.55)}
  .hm-ac i{width:38px;height:38px;border-radius:10px;display:grid;place-items:center;background:rgba(0,0,0,.32);border:1px solid rgba(255,255,255,.1);font-style:normal;font-size:20px;flex:0 0 38px}
  .hm-ac.got i{border-color:rgba(125,255,160,.5);background:rgba(125,255,160,.14)}
  .hm-ac b{display:flex;align-items:center;gap:6px;font:850 13px/1.15 system-ui;color:#fff}
  .hm-ac.got b::after{content:"✓";padding:1px 5px;border-radius:99px;background:rgba(125,255,160,.2);color:#7dffa0;font:900 10px system-ui}
  .hm-ac small{display:block;font:600 11.5px/1.3 system-ui;color:#9eb0d0;margin-top:2px}

  .hm-tab{width:100%;border-collapse:collapse;font:650 12.5px system-ui;font-variant-numeric:tabular-nums}
  .hm-tab th{text-align:left;padding:7px 10px;font:850 10.5px system-ui;letter-spacing:.08em;text-transform:uppercase;color:#8fa3c7;border-bottom:1px solid rgba(255,255,255,.1)}
  .hm-tab td{text-align:left;padding:8px 10px;border-bottom:1px solid rgba(255,255,255,.06);color:#e2ecff}
  .hm-tab tr:last-child td{border-bottom:none}
  .hm-tab tr:hover td{background:rgba(255,255,255,.04)}
  .hm-rank{display:inline-grid;place-items:center;min-width:26px;height:22px;padding:0 6px;border-radius:7px;background:rgba(255,255,255,.08);font:900 11px ui-monospace,monospace}
  .hm-rank.r1{background:rgba(255,211,77,.24);color:#ffd34d;border:1px solid rgba(255,211,77,.5)}
  .hm-rank.r2{background:rgba(206,220,242,.2);color:#e2ecff;border:1px solid rgba(206,220,242,.4)}
  .hm-rank.r3{background:rgba(235,148,88,.22);color:#ffb98a;border:1px solid rgba(235,148,88,.45)}
  .hm-lbcats{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
  .hm-lbcat{display:inline-flex;align-items:center;gap:5px;min-height:32px;padding:0 11px;border-radius:9px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.045);color:#b8c8e6;font:800 12px/1 system-ui;cursor:pointer;transition:background .14s,border-color .14s,color .14s}
  .hm-lbcat:hover{background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.25)}
  .hm-lbcat.on{background:linear-gradient(180deg,rgba(255,211,77,.24),rgba(255,211,77,.09));border-color:rgba(255,211,77,.65);color:#ffd34d}
  .hm-lbwho{display:inline-flex;align-items:center;gap:7px}
  .hm-lbscore{font:900 13.5px ui-monospace,monospace;color:#ffd34d}
  .hm-lbscore.ok{color:#7dffa0}
  .hm-lbscore.hot{color:#ff947a}
  .hm-lbdesc{margin:0 0 10px;font:600 12px/1.35 system-ui;color:#9eb0d0}
  .hm-msg{font:750 12px system-ui;min-height:17px;color:#7dffa0;margin-top:6px}
  .hm-msg.err{color:#ff8a7a}
  body.attract .cb-cta{bottom:16px !important}
  @media (max-width:860px){.hm-kpi{grid-template-columns:repeat(3,1fr)}.hm-grid{grid-template-columns:1fr}.hm-ach{grid-template-columns:repeat(2,1fr)}.hm-brand{display:none}}`;
  document.head.appendChild(style);

  const nav = document.createElement('div'); nav.className = 'hm-nav';
  const modal = document.createElement('div'); modal.className = 'hm-modal';
  const card = document.createElement('div'); card.className = 'hm-card';
  modal.appendChild(card);
  stage.append(nav, modal);

  const apiFetch = async (url, opt = {}) => {
    const r = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...opt });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  };

  const applyTheme = (isDark) => {
    dark = !!isDark;
    nav.classList.toggle('dark', dark);
    card.classList.toggle('dark', dark);
    try { localStorage.setItem('hi_ui_theme', dark ? 'dark' : 'light'); } catch {}
  };
  applyTheme((() => { try { return localStorage.getItem('hi_ui_theme') === 'dark'; } catch { return false; } })());

  const loadAccount = async () => {
    const { ok, data } = await apiFetch('/api/auth/me');
    if (ok && data.user) {
      user = data.user;
      achievements = data.achievements || [];
      if (user.name && net()) net().state.name = user.name;
      if (GFX_PRESETS[user.prefs?.gfx2]) setQuality(user.prefs.gfx2);
      else if (!hasSavedQuality() && user.prefs?.gfx && user.prefs.gfx !== 'high' && migrateQuality(user.prefs.gfx)) setQuality(user.prefs.gfx);
      paintNav();
      loadLeaderboard();
    }
  };
  const paintNav = () => {
    const isGuest = !user || user.kind === 'guest';
    const kindBadge = user?.kind === 'password' ? '💠' : user?.kind === 'passkey' ? '🔑' : '👤';
    const achN = user ? `${user.achievements.length}/${achievements.length || 24}` : '0/24';
    const lbTxt = myContribRank ? `🏅 #${myContribRank}` : '🏅';
    const lbTip = myContribRank ? `Your Contribution rank: #${myContribRank} — click to view Leaderboards` : 'Server Leaderboards';
    const profileBtn = isGuest
      ? `<button data-tab="profile" class="hm-user guest" title="Temporary guest profile — Sign in or Register to unlock achievements & save progress"><span class="hm-user-name">👤 ${esc(user?.name || 'Guest')}</span><span class="hm-user-cta">Sign in / Register</span></button>`
      : `<button data-tab="profile" class="hm-user" title="View Profile & Account">${kindBadge} ${esc(user.name)}</button>`;
    const achBtn = isGuest ? '' : `<button data-tab="ach" title="Achievements">🏆 ${achN}</button>`;
    nav.innerHTML = `
      <button class="hm-play" data-tab="play">⚔ Start a Run</button>
      <div class="hm-nav-sub">
        ${profileBtn}
        ${achBtn}
        <button data-tab="lb" class="${isGuest ? 'hm-lb-guest' : ''}" title="${esc(lbTip)}" aria-label="${esc(lbTip)}">${lbTxt}</button>
      </div>`;
    nav.querySelectorAll('[data-tab]').forEach((b) => {
      const k = b.dataset.tab;
      const isOn = k === 'profile' ? activeTab === 'profile' : k === 'ach' ? (activeTab === 'ach' && achSubTab === 'ach') : k === 'lb' ? (activeTab === 'ach' && achSubTab === 'lb') : false;
      b.classList.toggle('on', isOn);
      b.onclick = (e) => { e.stopPropagation(); openTab(k); };
    });
  };

  const close = () => { activeTab = ''; modal.classList.remove('on'); paintNav(); };
  modal.onclick = (e) => { if (e.target === modal) close(); };
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && activeTab) { e.preventDefault(); close(); } });

  const setMsg = (txt, err = false) => { const m = card.querySelector('.hm-msg'); if (m) { m.textContent = txt; m.classList.toggle('err', err); } };

  // WebAuthn rejects IP addresses as the relying-party domain ("invalid domain"), so passkeys only work on hostnames
  const passkeyBlockedMsg = () => {
    const h = location.hostname;
    if (!/^(\d{1,3}(\.\d{1,3}){3}|\[.*\]|[0-9a-f:]+:[0-9a-f:]*)$/i.test(h)) return '';
    return /^(127\.|\[?::1\]?$)/.test(h)
      ? `Passkeys need a domain name, not an IP. Open ${location.protocol}//localhost${location.port ? ':' + location.port : ''}${location.pathname} instead.`
      : 'Passkeys do not work when the game is opened by IP address. Use a hostname/domain, or sign in with name + password.';
  };

  const registerPasskey = async () => {
    if (!window.PublicKeyCredential) { setMsg('This browser does not support Passkeys.', true); return; }
    const blocked = passkeyBlockedMsg();
    if (blocked) { setMsg(blocked, true); return; }
    setMsg('Opening passkey prompt…');
    const opt = await apiFetch('/api/auth/passkey/register/options', { method: 'POST' });
    if (!opt.ok) { setMsg(opt.data.error || 'Passkey setup failed.', true); return; }
    try {
      const pk = opt.data;
      const cred = await navigator.credentials.create({
        publicKey: {
          ...pk,
          challenge: b64uToBuf(pk.challenge),
          user: { ...pk.user, id: b64uToBuf(pk.user.id) },
        },
      });
      const ver = await apiFetch('/api/auth/passkey/register/verify', {
        method: 'POST',
        body: JSON.stringify({
          id: cred.id,
          clientDataJSON: bufToB64u(cred.response.clientDataJSON),
          publicKey: cred.response.getPublicKey ? bufToB64u(cred.response.getPublicKey()) : '',
          name: user?.hasPassword ? undefined : user?.name,
        }),
      });
      if (!ver.ok) { setMsg(ver.data.error || 'Could not verify passkey.', true); return; }
      user = ver.data.user;
      toast?.('<b>🔑 Passkey registered!</b> Your profile & history are now protected.', '#7dffa0');
      renderTab();
    } catch (e) { setMsg(e?.name === 'NotAllowedError' ? 'Passkey prompt cancelled.' : String(e?.message || 'Passkey failed.'), true); }
  };

  const loginPasskey = async () => {
    if (!window.PublicKeyCredential) { setMsg('This browser does not support Passkeys.', true); return; }
    const blocked = passkeyBlockedMsg();
    if (blocked) { setMsg(blocked, true); return; }
    setMsg('Waiting for passkey…');
    const opt = await apiFetch('/api/auth/passkey/login/options', { method: 'POST' });
    if (!opt.ok) { setMsg('Could not start passkey sign-in.', true); return; }
    try {
      const pk = opt.data;
      const cred = await navigator.credentials.get({
        publicKey: {
          challenge: b64uToBuf(pk.challenge),
          rpId: pk.rpId,
          timeout: pk.timeout,
          userVerification: pk.userVerification,
          allowCredentials: (pk.allowCredentials || []).map((c) => ({ type: 'public-key', id: b64uToBuf(c.id) })),
        },
      });
      const ver = await apiFetch('/api/auth/passkey/login/verify', {
        method: 'POST',
        body: JSON.stringify({
          id: cred.id,
          clientDataJSON: bufToB64u(cred.response.clientDataJSON),
          authenticatorData: bufToB64u(cred.response.authenticatorData),
          signature: bufToB64u(cred.response.signature),
        }),
      });
      if (!ver.ok) { setMsg(ver.data.error || 'Passkey sign-in failed.', true); return; }
      user = ver.data.user;
      if (net()) net().state.name = user.name;
      toast?.(`<b>Welcome back, ${esc(user.name)}!</b>`, '#7dffa0');
      renderTab();
    } catch (e) { setMsg(e?.name === 'NotAllowedError' ? 'Passkey sign-in cancelled.' : String(e?.message || 'Passkey sign-in failed.'), true); }
  };

  const renderTab = () => {
    paintNav();
    if (!activeTab) return;
    const got = new Set(user?.achievements || []);
    const achTotal = achievements.length || 24;
    const isGuest = !user || user.kind === 'guest';
    if (isGuest && activeTab === 'ach' && achSubTab === 'ach') activeTab = 'profile';
    const headTitle = activeTab === 'profile' ? 'Profile & Account' : achSubTab === 'lb' ? 'Server Leaderboard' : 'Achievements';
    const achTabBtn = isGuest ? '' : `<button type="button" class="hm-tabbtn${activeTab === 'ach' && achSubTab === 'ach' ? ' on' : ''}" data-nav="ach">🏆 Achievements (${got.size}/${achTotal})</button>`;
    const headerHtml = `<div class="hm-head">
      <div class="hm-brand"><b>HERO ISLE</b><span>${headTitle}</span></div>
      <div class="hm-tabs" role="tablist">
        <button type="button" class="hm-tabbtn${activeTab === 'profile' ? ' on' : ''}" data-nav="profile">👤 ${isGuest ? 'Profile & Sign In' : 'Profile'}</button>
        ${achTabBtn}
        <button type="button" class="hm-tabbtn${activeTab === 'ach' && achSubTab === 'lb' ? ' on' : ''}" data-nav="lb">🏅 Leaderboard</button>
      </div>
      <button type="button" class="hm-x" id="hm-x" title="Close (Esc)">✕</button>
    </div>`;

    if (activeTab === 'profile') {
      const st = user?.stats || {}, hist = user?.history || [];
      const filtered = hist.filter((h) => histFilter === 'all' ? true : histFilter === 'wins' ? h.win : histFilter === 'dm' ? (h.dmRound || 0) > 0 : !!h.online);
      const isSignedIn = user && user.kind !== 'guest';
      const statusBadge = user?.hasPassword
        ? `<span style="color:#7dffa0;letter-spacing:.04em">✓ Registered · ${esc(user.username || user.name)}</span>`
        : user?.kind === 'passkey'
          ? `<span style="color:#7dffa0;letter-spacing:.04em">🔑 Passkey (${user.passkeyCount})</span>`
          : '<span style="color:#ffd34d;letter-spacing:.04em">Guest Session</span>';
      const pkRows = (user?.passkeys || []).map((p) => `<div class="hm-pkrow" style="margin-top:0"><span>🔑 Device Passkey #${p.idx + 1} (${esc(p.tag)}…)</span><button type="button" class="hm-btn sm red" data-delpk="${p.idx}">Remove</button></div>`).join('');
      const histRows = filtered.length
        ? filtered.slice(0, 15).map((h) => {
            const perf = (h.dps || h.hps) ? `${h.dps ? `${Math.round(h.dps)} DPS` : ''}${h.dps && h.hps ? ' · ' : ''}${h.hps ? `${Math.round(h.hps)} HPS` : ''}` : `${h.kills} kills`;
            return `<tr><td>${h.win ? '🏆 Win' : '💀 Loss'}${h.dmRound ? ` · Rd ${h.dmRound}` : ''}</td><td>${esc(cleanHero(h.hero))}</td><td><span class="hm-lbscore" style="font-size:12px">💠 ${(h.contribution || 0).toLocaleString()}</span></td><td>${perf}</td><td>${fmt(h.time)}</td><td>${esc(h.mode)}</td></tr>`;
          }).join('')
        : '<tr><td colspan="6" style="opacity:.62;text-align:center;padding:16px">No matching runs yet — launch an expedition to record your career stats!</td></tr>';

      const acctPanelHtml = isSignedIn
        ? `<div class="hm-box">
            <h3><span>Account &amp; Identity</span>${statusBadge}</h3>
            <div class="hm-acct">
              <div class="hm-sec">
                <label>${user?.hasPassword ? 'Name &amp; sign-in' : 'Display name'}</label>
                ${renaming || !user?.hasPassword
                  ? `<input class="hm-in" id="hm-nm" maxlength="16" value="${esc(user?.name || '')}" placeholder="Name">
                     ${user?.hasPassword ? '<input class="hm-in" id="hm-npw" type="password" maxlength="128" autocomplete="current-password" placeholder="Current password">' : ''}
                     <div class="hm-row"><button type="button" class="hm-btn gold" id="hm-save">${user?.hasPassword ? 'Save' : 'Save Name'}</button>${user?.hasPassword ? '<button type="button" class="hm-btn alt" id="hm-rncancel">Cancel</button>' : ''}</div>`
                  : `<div class="hm-who"><b>${esc(user?.name || '')}</b><button type="button" class="hm-btn sm alt" id="hm-rn">✏️ Rename</button></div>
                     <p class="hm-sub">Your name + password is how you sign in.</p>`}
              </div>
              <div class="hm-sec">
                <label>Passkeys</label>
                ${pkRows || '<p class="hm-sub">Sign in on this device without typing a password.</p>'}
                <div class="hm-row"><button type="button" class="hm-btn ok" id="hm-pk-reg">🔑 Add Passkey</button></div>
              </div>
            </div>
            <div class="hm-acct-foot"><div class="hm-msg" id="hm-amsg"></div><button type="button" class="hm-btn sm red" id="hm-out">Sign Out</button></div>
          </div>`
        : `<div class="hm-box">
            <h3><span>Your Name &amp; Account</span>${statusBadge}</h3>
            <p class="hm-sub">Playing as a temporary guest. Pick your name &amp; a password to keep your stats, achievements and leaderboard rank — guest progress carries over automatically.</p>
            <div class="hm-row">
              <input class="hm-in" id="hm-au" maxlength="16" autocomplete="username" value="${esc(user?.name || '')}" placeholder="Your name" style="flex:1;min-width:140px">
              <input class="hm-in" id="hm-ap" type="password" maxlength="128" autocomplete="new-password" placeholder="Password (6+ chars)" style="flex:1;min-width:140px">
              <button type="button" class="hm-btn gold" id="hm-reg">✨ Register</button>
              <button type="button" class="hm-btn ok" id="hm-login">Sign In</button>
              <button type="button" class="hm-btn alt" id="hm-pk-in" title="Sign in with a saved device passkey">🔑 Passkey</button>
            </div>
            <div class="hm-msg" id="hm-amsg"></div>
          </div>`;

      card.innerHTML = `${headerHtml}<div class="hm-body">
        <div class="hm-kpi">
          <div class="hm-stat gold"><b>💠 ${(st.bestContribution || 0).toLocaleString()}</b><span>Best Contribution</span></div>
          <div class="hm-stat ok"><b>${st.wins || 0} / ${st.runs || 0}</b><span>Wins / Runs</span></div>
          <div class="hm-stat"><b>${st.fastestWin ? fmt(st.fastestWin) : '—'}</b><span>Fastest Extract</span></div>
          <div class="hm-stat"><b>${st.bestDps ? Math.round(st.bestDps).toLocaleString() : '—'}</b><span>Peak DPS</span></div>
          <div class="hm-stat ok"><b>${st.bestHps ? Math.round(st.bestHps).toLocaleString() : '—'}</b><span>Peak HPS</span></div>
          <div class="hm-stat"><b>${st.bestDmRound ? 'Rd ' + st.bestDmRound : '—'}</b><span>Death March Best</span></div>
        </div>
        ${acctPanelHtml}
        <div class="hm-box">
          <h3>
            <span>Recent Expeditions (${filtered.length})</span>
            <span class="hm-row" style="gap:5px">
              ${[['all','All'],['wins','🏆 Wins'],['dm','☠️ Death March'],['online','🌐 Online']].map(([k,l]) => `<button type="button" class="hm-btn sm ${histFilter === k ? 'ok' : 'alt'}" data-hf="${k}">${l}</button>`).join('')}
            </span>
          </h3>
          <table class="hm-tab"><tr><th>Result</th><th>Hero</th><th>Contribution</th><th>Performance</th><th>Time</th><th>Mode</th></tr>${histRows}</table>
        </div>
      </div>`;
      const setAcctMsg = (txt, err = false) => { const m = card.querySelector('#hm-amsg') || card.querySelector('.hm-msg'); if (m) { m.textContent = txt; m.classList.toggle('err', err); } };
      card.querySelectorAll('[data-hf]').forEach((b) => { b.onclick = () => { histFilter = b.dataset.hf; renderTab(); }; });
      card.querySelectorAll('[data-delpk]').forEach((b) => {
        b.onclick = async () => {
          const r = await apiFetch('/api/auth/passkey', { method: 'DELETE', body: JSON.stringify({ idx: Number(b.dataset.delpk) }) });
          if (r.ok) { user = r.data.user; toast?.('Passkey removed from account', '#ffd34d'); renderTab(); }
        };
      });
      card.querySelector('#hm-rn')?.addEventListener('click', () => { renaming = true; renderTab(); card.querySelector('#hm-nm')?.focus(); });
      card.querySelector('#hm-rncancel')?.addEventListener('click', () => { renaming = false; renderTab(); });
      card.querySelector('#hm-save')?.addEventListener('click', async () => {
        const name = card.querySelector('#hm-nm').value.trim();
        const password = card.querySelector('#hm-npw')?.value || '';
        const r = await apiFetch('/api/profile', { method: 'PATCH', body: JSON.stringify({ name, password }) });
        if (!r.ok) { setAcctMsg(r.data?.error || 'Could not change name.', true); return; }
        user = r.data.user; if (net()) net().state.name = user.name; paintNav();
        renaming = false; renderTab();
        setAcctMsg(user.hasPassword ? `Name & sign-in changed to ${user.name}.` : 'Display name saved!');
      });
      const doAuth = async (endpoint, successToast) => {
        const username = card.querySelector('#hm-au')?.value.trim() || '';
        const password = card.querySelector('#hm-ap')?.value || '';
        if (username.length < 2) { setAcctMsg('Enter a name (2–16 characters).', true); return; }
        if (password.length < 6) { setAcctMsg('Password must be at least 6 characters.', true); return; }
        setAcctMsg(endpoint.includes('register') ? 'Registering account…' : 'Signing in…');
        const r = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify({ username, password }) });
        if (!r.ok) { setAcctMsg(r.data.error || 'Account request failed.', true); return; }
        user = r.data.user;
        if (net()) net().state.name = user.name;
        toast?.(successToast(user.name), '#7dffa0');
        loadLeaderboard();
        renderTab();
      };
      card.querySelector('#hm-reg')?.addEventListener('click', () => doAuth('/api/auth/register', (n) => `<b>Account registered as ${esc(n)}!</b>`));
      card.querySelector('#hm-login')?.addEventListener('click', () => doAuth('/api/auth/login', (n) => `<b>Welcome back, ${esc(n)}!</b>`));
      card.querySelector('#hm-ap')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') card.querySelector('#hm-reg')?.click(); });
      card.querySelector('#hm-pk-reg')?.addEventListener('click', registerPasskey);
      card.querySelector('#hm-pk-in')?.addEventListener('click', loginPasskey);
      card.querySelector('#hm-out')?.addEventListener('click', async () => {
        const r = await apiFetch('/api/auth/logout', { method: 'POST' });
        if (r.ok) { user = r.data.user; renaming = false; myContribRank = null; toast?.('Switched to a fresh Guest profile', '#ffd34d'); loadLeaderboard(); renderTab(); }
      });
    } else if (activeTab === 'ach') {
      const pct = Math.round((got.size / Math.max(1, achTotal)) * 100);
      const filteredAch = achCat === 'all' ? achievements : achievements.filter((a) => a.cat === achCat);
      const achPills = ACH_CATS.map((c) => {
        const n = c.id === 'all' ? achievements.length : achievements.filter((a) => a.cat === c.id).length;
        return `<button type="button" class="hm-lbcat${achCat === c.id ? ' on' : ''}" data-achcat="${c.id}">${c.ico} ${c.label} (${n})</button>`;
      }).join('');
      const curCat = LB_CATS.find((c) => c.id === lbCat) || LB_CATS[0];
      const list = Array.isArray(boards[curCat.id]) ? boards[curCat.id] : (curCat.id === 'contribution' ? leaderboard : []);
      const whoCell = (r) => `<span class="hm-lbwho">${heroIconSvg(heroForRow(r), 22)}<b>${esc(r.name)}</b></span>`;
      const rkCell = (i) => `<span class="hm-rank ${i < 3 ? 'r' + (i + 1) : ''}">#${i + 1}</span>`;
      const emptyRow = (cols) => `<tr><td colspan="${cols}" style="opacity:.62;text-align:center;padding:18px">No qualifying runs on this board yet — complete an expedition to claim #1!</td></tr>`;
      let lbHead = '', lbBody = '';
      if (curCat.id === 'contribution') {
        lbHead = '<tr><th>Rank</th><th>Player</th><th>Contribution</th><th>Avg</th><th>Hero</th><th>Wins / Runs</th></tr>';
        lbBody = list.length ? list.map((r, i) => `<tr><td>${rkCell(i)}</td><td>${whoCell(r)}</td><td><span class="hm-lbscore">💠 ${r.bestContribution.toLocaleString()}</span></td><td>${r.avgContribution.toLocaleString()}</td><td>${esc(cleanHero(r.bestHero))}</td><td>${r.wins} / ${r.runs}</td></tr>`).join('') : emptyRow(6);
      } else if (curCat.id === 'extract') {
        lbHead = '<tr><th>Rank</th><th>Player</th><th>Fastest Extract</th><th>Hero</th><th>Contribution</th><th>Wins</th></tr>';
        lbBody = list.length ? list.map((r, i) => `<tr><td>${rkCell(i)}</td><td>${whoCell(r)}</td><td><span class="hm-lbscore ok">⚡ ${fmt(r.fastestWin)}</span></td><td>${esc(cleanHero(r.fastestHero || r.bestHero))}</td><td>💠 ${r.bestContribution.toLocaleString()}</td><td>${r.wins}</td></tr>`).join('') : emptyRow(6);
      } else if (curCat.id === 'dps') {
        lbHead = '<tr><th>Rank</th><th>Player</th><th>Peak DPS</th><th>Total Damage</th><th>Hero</th><th>Kills</th></tr>';
        lbBody = list.length ? list.map((r, i) => `<tr><td>${rkCell(i)}</td><td>${whoCell(r)}</td><td><span class="hm-lbscore hot">⚔️ ${r.bestDps.toLocaleString()}/s</span></td><td>${fmtCompact(r.totalDmg)}</td><td>${esc(cleanHero(r.bestHero))}</td><td>${r.kills.toLocaleString()}</td></tr>`).join('') : emptyRow(6);
      } else if (curCat.id === 'hps') {
        lbHead = '<tr><th>Rank</th><th>Player</th><th>Peak HPS</th><th>Total Healed</th><th>Revives</th><th>Hero</th></tr>';
        lbBody = list.length ? list.map((r, i) => `<tr><td>${rkCell(i)}</td><td>${whoCell(r)}</td><td><span class="hm-lbscore ok">💚 ${r.bestHps.toLocaleString()}/s</span></td><td>${fmtCompact(r.totalHeals)}</td><td>${r.revives}</td><td>${esc(cleanHero(r.bestHero))}</td></tr>`).join('') : emptyRow(6);
      } else if (curCat.id === 'towers') {
        lbHead = '<tr><th>Rank</th><th>Player</th><th>Best Tower Kills</th><th>Lifetime Tower Kills</th><th>Wins / Runs</th></tr>';
        lbBody = list.length ? list.map((r, i) => `<tr><td>${rkCell(i)}</td><td>${whoCell(r)}</td><td><span class="hm-lbscore">🏰 ${r.bestTowerKills.toLocaleString()}</span></td><td>${r.towerKills.toLocaleString()}</td><td>${r.wins} / ${r.runs}</td></tr>`).join('') : emptyRow(5);
      } else if (curCat.id === 'deathmarch') {
        lbHead = '<tr><th>Rank</th><th>Player</th><th>Best Round</th><th>Longest Run</th><th>Total Slays</th><th>Wins</th></tr>';
        lbBody = list.length ? list.map((r, i) => `<tr><td>${rkCell(i)}</td><td>${whoCell(r)}</td><td><span class="hm-lbscore hot">☠️ Rd ${r.bestDmRound}</span></td><td>${fmt(r.bestTime)}</td><td>${r.kills.toLocaleString()}</td><td>${r.wins}</td></tr>`).join('') : emptyRow(6);
      } else {
        lbHead = '<tr><th>Rank</th><th>Player</th><th>Lifetime Slays</th><th>Bosses Felled</th><th>Portals Sealed</th><th>Runs</th></tr>';
        lbBody = list.length ? list.map((r, i) => `<tr><td>${rkCell(i)}</td><td>${whoCell(r)}</td><td><span class="hm-lbscore">💀 ${r.kills.toLocaleString()}</span></td><td>${r.bosses}</td><td>${r.portals}</td><td>${r.runs}</td></tr>`).join('') : emptyRow(6);
      }
      const catPills = LB_CATS.map((c) => `<button type="button" class="hm-lbcat${c.id === curCat.id ? ' on' : ''}" data-lbcat="${c.id}">${c.ico} ${c.label}</button>`).join('');
      card.innerHTML = `${headerHtml}<div class="hm-body${achSubTab === 'ach' ? ' hm-body-ach' : ''}">
        ${achSubTab === 'ach'
          ? `<div class="hm-prog"><b>🏆 ${got.size} / ${achTotal} Unlocked</b><div class="hm-prog-bar"><i style="width:${pct}%"></i></div><span style="font:800 12px ui-monospace,monospace;color:#9eb0d0">${pct}%</span></div>
             <div class="hm-lbcats" style="margin-bottom:0">${achPills}</div>
             <div class="hm-ach">${filteredAch.map((a) => `<div class="hm-ac${got.has(a.id) ? ' got' : ''}"><i>${a.ico}</i><div><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></div></div>`).join('')}</div>`
          : `<div class="hm-box">
              <div class="hm-lbcats">${catPills}</div>
              <p class="hm-lbdesc">${curCat.ico} <b>${curCat.label}:</b> ${curCat.desc}</p>
              <table class="hm-tab">${lbHead}${lbBody}</table>
            </div>`}
      </div>`;
      card.querySelectorAll('[data-lbcat]').forEach((b) => {
        b.onclick = () => { lbCat = b.dataset.lbcat; sfx.ping?.(1.1); renderTab(); };
      });
      card.querySelectorAll('[data-achcat]').forEach((b) => {
        b.onclick = () => { achCat = b.dataset.achcat; sfx.ping?.(1.1); renderTab(); };
      });
    }
    card.querySelectorAll('[data-nav]').forEach((b) => {
      b.onclick = async () => {
        const dest = b.dataset.nav;
        sfx.ping?.(1.1);
        if (dest === 'profile') { activeTab = 'profile'; await loadAccount(); renderTab(); }
        else if (dest === 'ach') { activeTab = 'ach'; achSubTab = 'ach'; await loadAccount(); renderTab(); }
        else if (dest === 'lb') {
          activeTab = 'ach'; achSubTab = 'lb';
          await loadLeaderboard();
          renderTab();
        }
      };
    });
    card.querySelector('#hm-x')?.addEventListener('click', close);
  };

  const openTab = async (tab) => {
    // settings live in the shared full-screen overlay (fx-settings-ui.js), the same one the in-game gear opens
    if (tab === 'settings') { if (activeTab) close(); openSettings(); return; }
    // Start a Run opens the unified New Expedition screen directly (Solo, Host Room, Join Room)
    if (tab === 'play') {
      if (activeTab) close();
      sfx.ping?.(1.1);
      window.__attract?.stop?.();
      combat()?.reset?.();
      combat()?.showPicker?.();
      return;
    }
    sfx.ping?.(1.1);
    if (tab === 'lb') {
      activeTab = 'ach';
      achSubTab = 'lb';
      lbCat = 'contribution';
      modal.classList.add('on');
      await loadLeaderboard();
      renderTab();
      return;
    }
    if (tab === 'ach') {
      if (!user || user.kind === 'guest') { tab = 'profile'; }
      else achSubTab = 'ach';
    }
    activeTab = tab;
    modal.classList.add('on');
    if (tab === 'profile' || tab === 'ach') await loadAccount();
    renderTab();
  };

  // Record finished human matches automatically and pop unlocked achievement toasts
  const recordRun = async (summary) => {
    const r = await apiFetch('/api/history', { method: 'POST', body: JSON.stringify(summary) });
    if (r.ok && r.data.user) {
      user = r.data.user;
      paintNav();
      loadLeaderboard();
      for (const a of r.data.unlocked || []) {
        sfx.chime?.();
        toast?.(`<b>🏆 Achievement Unlocked: ${esc(a.name)}</b> · ${esc(a.desc)}`, '#ffd34d');
      }
    }
  };

  paintNav();
  loadAccount();
  const setTheme = (isDark) => {
    applyTheme(isDark); paintNav();
    if (user) apiFetch('/api/profile', { method: 'PATCH', body: JSON.stringify({ prefs: { theme: dark ? 'dark' : 'light' } }) });
  };
  return { openTab, close, recordRun, getUser: () => user, setTheme, isDark: () => dark };
};
