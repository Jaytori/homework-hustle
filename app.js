/* =========================================================
   Homework Hustle — homework, chores & lessons for the family
   Everything lives in this one file. No build step needed.
   ========================================================= */
'use strict';
const APP_VERSION = '2026.12.09-2'; // bump together with version.json and index.html on every release

/* ---------- tiny helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const ds = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/* The family lives in Vancouver: every "today" and every clock time uses Pacific time,
   even on a device (like a Raspberry Pi) whose own clock is set to another zone. */
const TZ = 'America/Vancouver';
const zFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const zParts = d => Object.fromEntries(zFmt.formatToParts(d).filter(x => x.type !== 'literal').map(x => [x.type, x.value]));
const zds = d => { const p = zParts(d); return `${p.year}-${p.month}-${p.day}`; };            // Pacific date of a moment
const zhm = d => { const p = zParts(d); return `${p.hour === '24' ? '00' : p.hour}:${p.minute}`; }; // Pacific time of a moment
const nowMins = () => toMins(zhm(new Date()));
const todayStr = () => zds(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ds(d); };
const dow = s => parseD(s).getDay();
const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 86400000);
const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const toMins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const nowISO = () => new Date().toISOString();
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function fmtDay(s) {
  const n = diffDays(todayStr(), s);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  return parseD(s).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
function fmtTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const hh = ((h + 11) % 12) + 1, ap = h >= 12 ? 'pm' : 'am';
  return m ? `${hh}:${pad(m)}${ap}` : `${hh}${ap}`;
}
function fmtDur(m) { m = +m || 0; if (m < 60) return `${m} min`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h} hr ${r} min` : `${h} hr`; }

/* ---------- storage (safe if localStorage is unavailable) ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('jq.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('jq.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  clear() { try { Object.keys(localStorage).filter(k => k.startsWith('jq.')).forEach(k => localStorage.removeItem(k)); } catch (e) { } }
};

/* ---------- family & settings ---------- */
const DEFAULT_PEOPLE = [
  { id: 'jacob', name: 'Jacob', emoji: '🐍', color: '#2e9e4f', soft: '#dff5e5', gcolor: '10', kid: true,
    subjects: ['Science', 'English', 'French', 'Visual Arts'], focus: ['Science', 'Visual Arts'] },
  { id: 'james', name: 'James', emoji: '🐒', color: '#e07b1a', soft: '#fdebd8', gcolor: '6', kid: true,
    subjects: ['Science', 'English', 'French', 'Visual Arts'], focus: [] },
  { id: 'mom', name: 'Parent', emoji: '🦜', color: '#7b52c7', soft: '#ece4fa', gcolor: '3', kid: false,
    subjects: [], focus: [] },
];

const TYPES = {
  homework: { label: 'Homework', emoji: '📚', xp: 15 },
  chore:    { label: 'Chore',    emoji: '🧹', xp: 10 },
  lesson:   { label: 'Lesson',   emoji: '🎵', xp: 10 },
  work:     { label: 'Work time', emoji: '⏱️', xp: 5 },
};
const TIP_XP = 5, EARLY_BONUS = 5, XP_PER_LEVEL = 100;
const LEVELS = ['Hatchling 🥚', 'Explorer 🧭', 'Trailblazer 🥾', 'Vine Swinger 🌿', 'River Ranger 🛶',
  'Canopy Captain 🌳', 'Temple Seeker 🛕', 'Waterfall Hero 💦', 'Jungle Legend 👑'];
const SUBJECT_EMOJI = { science: '🔬', english: '📖', french: '🥐', 'visual arts': '🎨', art: '🎨', math: '➗',
  music: '🎵', 'social studies': '🌎', pe: '⚽', 'phys ed': '⚽', band: '🎺', drama: '🎭', spanish: '💃', socials: '🌎' };
const subjEmoji = s => SUBJECT_EMOJI[(s || '').toLowerCase().trim()] || '📘';
const CHEERS = ['Awesome!', 'You did it!', 'Nailed it!', 'Way to go!', 'Boom! 💥', 'Super star!', 'Jungle power!', 'Crushed it!', 'High five! ✋'];

/* ---------- app state ---------- */
const S = {
  people: store.get('people', DEFAULT_PEOPLE),
  peopleUpdated: store.get('peopleUpdated', 0),
  items: store.get('items', []),
  tips: store.get('tips', []),
  events: store.get('events', []),          // family events pulled from Google Calendar
  me: store.get('me', null),
  scope: store.get('scope', 'me'),
  seenBadges: store.get('seenBadges', {}),
  seenLevel: store.get('seenLevel', {}),
  bank: store.get('bank', {}),             // XP bank: finished tasks kept after they leave the app
  gcal: store.get('gcal', { clientId: '', calendarId: '', lastSync: null, consented: false }),
  view: 'home',
  calMonth: null,
  calDay: todayStr(),
  taskFilter: 'all',
  lvlKid: null,
  badgeWho: null,
  syncState: 'off',
  diag: store.get('diag', {}),
  showDone: store.get('showDone', false),
  homeMode: 'hw',
  display: store.get('display', false),
  weather: store.get('weather', null),
};
function save(...keys) { if (keys.includes('items')) bankXP(); keys.forEach(k => store.set(k, S[k])); }

const person = id => S.people.find(p => p.id === id) || S.people[0];
const kids = () => S.people.filter(p => p.kid);
const live = () => S.items.filter(i => !i.deleted);
const isRepeat = it => it.repeat && it.repeat !== 'none';
const isDone = (it, d) => isRepeat(it) ? (it.doneDates || []).includes(d) : !!it.done;
const isParent = () => !person(S.me).kid;
// the parent profile is a viewer only: it sees the kids' things and has no tasks, XP or badges of its own
const viewKid = () => isParent() ? (kids().some(k => k.id === S.scope) ? S.scope : null) : (S.scope === 'all' ? null : S.me);
const inScope = it => kids().some(k => k.id === it.who) && (!viewKid() || it.who === viewKid());
const pStyle = p => `--pc:${p.color};--ps:${p.soft}`;
const label = it => it.type === 'work' ? 'Work on: ' + it.title : it.title;

function occursOn(it, d) {
  if (!it.date) return false;
  if (!isRepeat(it)) return it.date === d;
  if (d < it.date) return false;
  const w = dow(d);
  if (it.repeat === 'daily') return true;
  if (it.repeat === 'weekdays') return w >= 1 && w <= 5;
  if (it.repeat === 'weekly') return (it.days && it.days.length ? it.days : [dow(it.date)]).includes(w);
  return false;
}
function repeatText(it) {
  if (it.repeat === 'daily') return 'Every day';
  if (it.repeat === 'weekdays') return 'Every school day';
  if (it.repeat === 'weekly') return 'Every ' + (it.days && it.days.length ? it.days : [dow(it.date)]).map(d => DAY_SHORT[d]).join(', ');
  return '';
}
const itemsOn = (d, scoped = true) => live().filter(i => (!scoped || inScope(i)) && occursOn(i, d));
const eventsOn = d => S.events.filter(e => d >= e.date && d <= (e.endDate || e.date));
const overdue = (scoped = true) => live().filter(i => (!scoped || inScope(i)) && !isRepeat(i) && !i.done &&
  (i.type === 'homework' || i.type === 'chore') && i.date < todayStr());
const sortByTime = (a, b) => (a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : 0;
const sessionsFor = hwId => live().filter(i => i.type === 'work' && i.parentId === hwId).sort((a, b) => (a.date + a.time) < (b.date + b.time) ? -1 : 1);
const tipsFor = (who, subject) => S.tips.filter(t => !t.deleted && t.who === who && t.kind !== 'goal' && (!subject || t.subject.toLowerCase() === subject.toLowerCase()));
const goalFor = (who, subject) => S.tips.find(t => !t.deleted && t.who === who && t.kind === 'goal' && t.subject === subject);

/* =========================================================
   STATS, XP & BADGES
   ========================================================= */
/* XP bank: every finished task is copied into S.bank (shared through the hidden app-data event),
   so XP and levels stay put when old tasks are tidied away or deleted. Levels only go up.
   Entry: key -> [itemId, who, type, day, subject, early] (key is the item id, or id@day for repeats). */
function bankXP() {
  const b = S.bank, liveIds = new Set();
  let changed = false;
  for (const it of S.items) {
    if (it.deleted || it.sample || !it.who || !TYPES[it.type]) continue;
    liveIds.add(it.id);
    const want = new Map();
    if (isRepeat(it)) (it.doneDates || []).forEach(d => want.set(it.id + '@' + d, [it.id, it.who, it.type, d, it.subject || '', 0]));
    else if (it.done) {
      const day = it.doneAt ? zds(new Date(it.doneAt)) : it.date;
      want.set(it.id, [it.id, it.who, it.type, day, it.subject || '', it.type === 'homework' && day < it.date ? 1 : 0]);
    }
    want.forEach((v, k) => { if (JSON.stringify(b[k]) !== JSON.stringify(v)) { b[k] = v; changed = true; } });
  }
  // an un-ticked task gives its XP back
  for (const k in b) if (liveIds.has(b[k][0]) && !bankStillDone(k, b[k])) { delete b[k]; changed = true; }
  if (changed) store.set('bank', b);
}
function bankStillDone(k, e) {
  const it = S.items.find(i => i.id === e[0] && !i.deleted);
  if (!it) return true;
  return isRepeat(it) ? k.includes('@') && (it.doneDates || []).includes(e[3]) : !k.includes('@') && !!it.done;
}
function completions(who) {
  const out = [];
  const liveIds = new Set(live().map(i => i.id));
  for (const k in S.bank) {
    const [id, w, type, day, subject, early] = S.bank[k];
    if (w !== who || liveIds.has(id) || !TYPES[type]) continue; // (bonus XP entries are added in stats)
    out.push({ day, type, subject, early: !!early });
  }
  for (const it of live()) {
    if (it.who !== who) continue;
    if (isRepeat(it)) (it.doneDates || []).forEach(d => out.push({ day: d, type: it.type, subject: it.subject }));
    else if (it.done) {
      const day = it.doneAt ? zds(new Date(it.doneAt)) : it.date;
      out.push({ day, type: it.type, subject: it.subject, early: it.type === 'homework' && day < it.date });
    }
  }
  for (const t of S.tips) {
    if (t.who !== who || t.deleted || t.kind === 'goal') continue;
    (t.doneDates || []).forEach(d => out.push({ day: d, type: 'tip', subject: t.subject }));
  }
  return out;
}
function stats(who) {
  const c = completions(who);
  const bonus = Object.values(S.bank).reduce((s, e) => s + (e[1] === who && e[2] === 'bonus' ? (+e[6] || 0) : 0), 0);
  const xp = bonus + c.reduce((s, x) => s + (x.type === 'tip' ? TIP_XP : TYPES[x.type].xp) + (x.early ? EARLY_BONUS : 0), 0);
  const days = new Set(c.map(x => x.day));
  let streak = 0, d = todayStr();
  if (!days.has(d)) d = addDays(d, -1);
  while (days.has(d)) { streak++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = null;
  [...days].sort().forEach(x => { run = prev && addDays(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; });
  const perDay = {};
  c.forEach(x => { perDay[x.day] = (perDay[x.day] || 0) + 1; });
  const count = f => c.filter(f).length;
  const subj = name => x => (x.subject || '').toLowerCase().includes(name);
  return {
    c, xp, streak, best, count, subj,
    maxDay: Math.max(0, ...Object.values(perDay)),
    planned: live().filter(i => i.who === who && i.type === 'work').length,
    level: Math.floor(xp / XP_PER_LEVEL) + 1,
    into: xp % XP_PER_LEVEL,
  };
}
const levelName = lv => LEVELS[Math.min(lv - 1, LEVELS.length - 1)];

const BADGES = [
  { id: 'first',   e: '🌱', n: 'First Sprout',     d: 'Finish your very first task',        t: s => s.c.length >= 1 },
  { id: 'hat3',    e: '🎩', n: 'Hat Trick',         d: 'Finish 3 things in one day',          t: s => s.maxDay >= 3 },
  { id: 'five',    e: '🖐️', n: 'High Five',         d: 'Finish 5 things in one day',          t: s => s.maxDay >= 5 },
  { id: 'streak3', e: '🔥', n: 'On Fire',           d: '3 days in a row',                     t: s => s.best >= 3 },
  { id: 'streak7', e: '🌋', n: 'Volcano Week',      d: '7 days in a row',                     t: s => s.best >= 7 },
  { id: 'streak14',e: '☄️', n: 'Unstoppable',       d: '14 days in a row',                    t: s => s.best >= 14 },
  { id: 'hw10',    e: '📚', n: 'Homework Hero',     d: 'Finish 10 homework tasks',            t: s => s.count(x => x.type === 'homework') >= 10 },
  { id: 'hw25',    e: '🦸', n: 'Homework Legend',   d: 'Finish 25 homework tasks',            t: s => s.count(x => x.type === 'homework') >= 25 },
  { id: 'early',   e: '🐦', n: 'Early Bird',        d: 'Finish homework before its due day',  t: s => s.count(x => x.early) >= 1 },
  { id: 'early5',  e: '🦅', n: 'Way Ahead',         d: 'Finish 5 homework tasks early',       t: s => s.count(x => x.early) >= 5 },
  { id: 'planner', e: '🗓️', n: 'Master Planner',    d: 'Plan 5 homework work-times',          t: s => s.planned >= 5 },
  { id: 'chore10', e: '🧹', n: 'Chore Champ',       d: 'Finish 10 chores',                    t: s => s.count(x => x.type === 'chore') >= 10 },
  { id: 'lesson5', e: '🎶', n: 'Practice Pro',      d: 'Finish 5 lessons',                    t: s => s.count(x => x.type === 'lesson') >= 5 },
  { id: 'sci',     e: '🔬', n: 'Lab Explorer',      d: 'Finish 5 science tasks',              t: s => s.count(s.subj('science')) >= 5 },
  { id: 'art',     e: '🎨', n: 'Art Star',          d: 'Finish 5 visual arts tasks',          t: s => s.count(s.subj('art')) >= 5 },
  { id: 'fr',      e: '🥐', n: 'Bonjour!',          d: 'Finish 5 French tasks',               t: s => s.count(s.subj('french')) >= 5 },
  { id: 'eng',     e: '📖', n: 'Bookworm',          d: 'Finish 5 English tasks',              t: s => s.count(s.subj('english')) >= 5 },
  { id: 'tip1',    e: '🚀', n: 'Level Up!',         d: 'Practise a Level Up tip',             t: s => s.count(x => x.type === 'tip') >= 1 },
  { id: 'tip10',   e: '💪', n: 'Growth Mindset',    d: 'Practise Level Up tips 10 times',     t: s => s.count(x => x.type === 'tip') >= 10 },
  { id: 'xp500',   e: '💎', n: 'Jungle Gem',        d: 'Earn 500 XP',                         t: s => s.xp >= 500 },
  { id: 'xp1000',  e: '👑', n: 'Jungle Royalty',    d: 'Earn 1,000 XP',                       t: s => s.xp >= 1000 },
];
const earnedBadges = who => { const s = stats(who); return BADGES.filter(b => b.t(s)); };

/* Show a party popup for any newly earned badge / level. */
function checkRewards(who, quiet) {
  if (!person(who).kid) return;
  const s = stats(who);
  const earned = BADGES.filter(b => b.t(s)).map(b => b.id);
  const seen = S.seenBadges[who] || [];
  const fresh = earned.filter(id => !seen.includes(id));
  const lvlBefore = S.seenLevel[who] || 1;
  S.seenBadges[who] = earned;
  S.seenLevel[who] = s.level;
  save('seenBadges', 'seenLevel');
  if (quiet) return;
  const p = person(who);
  if (fresh.length) {
    const b = BADGES.find(x => x.id === fresh[fresh.length - 1]);
    setTimeout(() => {
      confetti([b.e, p.emoji, '⭐', '🎉']);
      openSheet(`<div class="celebrate" style="${pStyle(p)}">
        <div class="bigbadge">${b.e}</div>
        <h2>New badge${fresh.length > 1 ? 's' : ''}!</h2>
        <p><b>${esc(p.name)}</b> earned <b>${esc(b.n)}</b><br><small>${esc(b.d)}</small></p>
        ${fresh.length > 1 ? `<p>Plus: ${fresh.slice(0, -1).map(id => BADGES.find(x => x.id === id)).map(x => x.e + ' ' + esc(x.n)).join(', ')}</p>` : ''}
        <button class="btn primary big" data-act="closeSheet">Woo-hoo! 🎉</button></div>`);
      if (S.display) setTimeout(closeSheet, 8000);
    }, 450);
  } else if (s.level > lvlBefore) {
    setTimeout(() => {
      confetti(['⬆️', p.emoji, '🌟', '🎊']);
      openSheet(`<div class="celebrate" style="${pStyle(p)}">
        <div class="bigbadge">${p.emoji}</div>
        <h2>Level ${s.level}!</h2>
        <p><b>${esc(p.name)}</b> is now a <b>${levelName(s.level)}</b></p>
        <button class="btn primary big" data-act="closeSheet">Let's go! 🚀</button></div>`);
      if (S.display) setTimeout(closeSheet, 8000);
    }, 450);
  }
}

/* =========================================================
   CELEBRATIONS: confetti, sound, toast
   ========================================================= */
function confetti(emojis = ['🎉', '⭐']) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = $('#confetti'), ctx = cv.getContext('2d'), dpr = window.devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const colors = ['#ffc93c', '#2e9e4f', '#e07b1a', '#7b52c7', '#3aa0e8', '#ff6b8a'];
  const parts = Array.from({ length: 70 }, (_, i) => ({
    x: innerWidth / 2 + (Math.random() - .5) * 80, y: innerHeight * .55,
    vx: (Math.random() - .5) * 14, vy: -Math.random() * 16 - 6,
    r: Math.random() * Math.PI, vr: (Math.random() - .5) * .3,
    e: i % 3 === 0 ? emojis[i % emojis.length] : null,
    c: colors[i % colors.length], s: 18 + Math.random() * 14,
  }));
  const t0 = performance.now();
  (function frame(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.vy += .45; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.vx *= .99;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      if (p.e) { ctx.font = `${p.s}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", serif`; ctx.fillText(p.e, -p.s / 2, p.s / 2); }
      else { ctx.fillStyle = p.c; ctx.fillRect(-5, -3, 10, 6); }
      ctx.restore();
    }
    if (t - t0 < 2600) requestAnimationFrame(frame); else ctx.clearRect(0, 0, innerWidth, innerHeight);
  })(t0);
}
/* The app is silent on purpose (no sounds in class). */

let toastTimer;
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.innerHTML = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/* =========================================================
   CHANGING DATA
   ========================================================= */
function touch(it) { it.updatedAt = nowISO(); it.dirty = true; }

function toggleDone(id, d) {
  const it = S.items.find(i => i.id === id);
  if (!it) return;
  let nowDone;
  if (isRepeat(it)) {
    it.doneDates = it.doneDates || [];
    const k = it.doneDates.indexOf(d);
    if (k >= 0) { it.doneDates.splice(k, 1); nowDone = false; } else { it.doneDates.push(d); nowDone = true; }
  } else {
    it.done = !it.done; it.doneAt = it.done ? nowISO() : null; nowDone = it.done;
  }
  touch(it); save('items');
  if (nowDone) {
    const p = person(it.who);
    const early = it.type === 'homework' && !isRepeat(it) && todayStr() < it.date;
    const xp = TYPES[it.type].xp + (early ? EARLY_BONUS : 0);
    confetti([p.emoji, TYPES[it.type].emoji, '⭐']);
    toast(`${CHEERS[Math.floor(Math.random() * CHEERS.length)]} +${xp} XP${early ? ' 🐦 early bonus!' : ''}`);
    checkRewards(it.who);
  } else {
    S.seenLevel[it.who] = stats(it.who).level; save('seenLevel');
  }
  render(); scheduleSync();
}

function deleteItem(id) {
  const it = S.items.find(i => i.id === id);
  if (!it) return;
  // remove planned work-times that belong to this homework as well
  const kids = S.items.filter(i => i.parentId === id);
  for (const x of [it, ...kids]) {
    if (x.gcalId) { x.deleted = true; touch(x); }
    else S.items = S.items.filter(i => i !== x);
  }
  save('items'); closeSheet(); render(); scheduleSync();
  toast('Deleted 🗑️');
}

function toggleTip(id) {
  const t = S.tips.find(x => x.id === id);
  if (!t) return;
  const d = todayStr();
  t.doneDates = t.doneDates || [];
  const k = t.doneDates.indexOf(d);
  if (k >= 0) t.doneDates.splice(k, 1);
  else {
    t.doneDates.push(d);
    confetti(['🚀', person(t.who).emoji, '💪']);
    toast(`Leveling up! +${TIP_XP} XP 🚀`);
    setTimeout(() => checkRewards(t.who), 10);
  }
  t.doneDates = t.doneDates.slice(-90);
  t.updatedAt = nowISO(); save('tips'); render(); scheduleSync();
}

/* =========================================================
   RENDERING
   ========================================================= */
function render() {
  if (!S.me) {
    $('#top').innerHTML = '';
    $('#view').innerHTML = `<div class="card empty"><span class="big">📚</span><h2>Homework Hustle</h2><p>Who’s using the app?</p>
      <button class="btn primary big" data-act="switch">Pick your animal</button></div>`;
    return;
  }
  document.body.classList.toggle('kiosk', !!S.display);
  if (S.display) { $('#top').innerHTML = ''; $('#view').innerHTML = viewDisplay(); return; }
  const p = person(S.me);
  document.body.style.setProperty('--pc', p.color);
  document.body.style.setProperty('--ps', p.soft);
  renderHeader();
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === S.view));
  const v = { home: viewHome, tasks: viewTasks, calendar: viewCalendar, levelup: viewLevelUp, badges: viewBadges }[S.view] || viewHome;
  $('#view').innerHTML = v();
  if (S.view === 'calendar') scrollTimeline();
}

function renderHeader() {
  const p = person(S.me);
  const syncIcon = { off: '', ok: '🔄', syncing: '🔄', signin: '🔑', error: '⚠️' }[S.syncState];
  $('#top').innerHTML = `
    <button class="avatar-btn" data-act="switch" style="${pStyle(p)}" aria-label="Switch person">
      <span class="av">${p.kid ? p.emoji : '👀'}</span>${p.kid ? esc(p.name) : 'Parent'}</button>
    <div class="scope" role="group" aria-label="Whose tasks">
      ${p.kid ? `<button data-act="scope" data-v="me" class="${S.scope === 'me' ? 'on' : ''}">Just me</button>
      <button data-act="scope" data-v="all" class="${S.scope === 'all' ? 'on' : ''}">Everyone</button>`
      : [['all', 'Both'], ...kids().map(k => [k.id, k.emoji])].map(([v, l]) => `<button data-act="scope" data-v="${v}" class="${(viewKid() || 'all') === v ? 'on' : ''}" aria-label="${v === 'all' ? 'Both kids' : esc(person(v).name)}">${l}</button>`).join('')}
    </div>
    ${syncIcon ? `<button class="icon-btn ${S.syncState === 'syncing' ? 'spin' : ''}" data-act="sync" aria-label="Sync with Google Calendar"><span>${syncIcon}</span></button>` : ''}
    <button class="icon-btn" data-act="settings" aria-label="Settings">⚙️</button>`;
}

/* ---------- a single task row ---------- */
function taskRow(it, d, opts = {}) {
  const p = person(it.who);
  const done = isDone(it, d);
  const late = !isRepeat(it) && !it.done && it.date < todayStr() && (it.type === 'homework' || it.type === 'chore');
  const tags = [];
  if (!viewKid() && !opts.noWho) tags.push(`<span class="tag who">${p.emoji} ${esc(p.name)}</span>`);
  if (it.subject) tags.push(`<span class="tag">${subjEmoji(it.subject)} ${esc(it.subject)}</span>`);
  if (it.type === 'homework' && !opts.hideDue) {
    const n = diffDays(todayStr(), it.date);
    tags.push(`<span class="tag ${late ? 'warn' : n <= 1 && !done ? 'warn' : ''}">${late ? '⚠️ was due ' : 'due '}${fmtDay(it.date)}</span>`);
  }
  if (it.time) tags.push(`<span class="tag">⏰ ${fmtTime(it.time)}</span>`);
  if (isRepeat(it)) tags.push(`<span class="tag">🔁</span>`);
  if (it.type === 'homework' && !done) {
    const ss = sessionsFor(it.id).filter(s => s.date >= todayStr());
    if (ss.length) tags.push(`<span class="tag good">⏱️ ${fmtDay(ss[0].date)} ${fmtTime(ss[0].time)}</span>`);
  }
  const showPlan = it.type === 'homework' && !done && !opts.noPlan && !sessionsFor(it.id).some(s => s.date >= todayStr());
  return `<div class="task ${done ? 'done' : ''} ${late ? 'overdue' : ''}" style="${pStyle(p)}">
    <button class="check" data-act="toggle" data-id="${it.id}" data-d="${d}" aria-label="${done ? 'Mark not done' : 'Mark done'}">${done ? '✓' : ''}</button>
    <div class="task-body" data-act="open" data-id="${it.id}" data-d="${d}">
      <div class="task-title">${TYPES[it.type].emoji} ${esc(label(it))}</div>
      <div class="task-meta">${tags.join('')}</div>
    </div>
    ${showPlan ? `<button class="mini-btn" data-act="plan" data-id="${it.id}">Plan ⏱️</button>` : ''}
  </div>`;
}
function eventRow(e) {
  return `<div class="task event" ${e.link ? `data-act="openEvent" data-id="${esc(e.id)}"` : ''}>
    <span class="check">📅</span>
    <div class="task-body"><div class="task-title">${esc(e.title)}</div>
    <div class="task-meta">${e.time ? `<span class="tag">⏰ ${fmtTime(e.time)}</span>` : '<span class="tag">All day</span>'}
    ${e.location ? `<span class="tag">📍 ${esc(e.location)}</span>` : ''}<span class="tag">Family calendar</span></div></div></div>`;
}

/* ---------- HOME ---------- */
function viewHome() {
  const me = person(S.me), st = stats(S.me), t = todayStr();
  const mode = S.homeMode === 'chores' ? 'chores' : 'hw';
  const isHw = i => i.type === 'homework' || i.type === 'work';
  const pick = mode === 'hw' ? isHw : (i => !isHw(i));
  let h = '';

  if (S.gcal.clientId && S.gcal.calendarId && S.syncState === 'signin')
    h += `<div class="banner">🔑 Sign in to sync with the family Google Calendar <button class="btn primary" data-act="sync">Sync</button></div>`;

  if (isParent()) {
    h += `<div class="family">` + kids().map(k => {
      const s = stats(k.id);
      const left = live().filter(i => i.who === k.id && (i.type === 'homework' || i.type === 'work') && occursOn(i, t) && !isDone(i, t)).length
        + live().filter(i => i.who === k.id && i.type === 'homework' && !i.done && i.date < t).length;
      return `<button class="fam ${viewKid() === k.id ? 'on' : ''}" style="${pStyle(k)}" data-act="scope" data-v="${viewKid() === k.id ? 'all' : k.id}">
        <div class="e">${k.emoji}</div><b>${esc(k.name)}</b><div class="muted">Lvl ${s.level} · 🔥${s.streak}</div>
        <div>${left ? `📚 ${left} homework left` : '🎉 Homework done'}</div></button>`;
    }).join('') + `</div>`;
  } else
  // slim header: who, level, XP
  h += `<section class="hero mini" style="${pStyle(me)}">
    <div class="hero-row"><div class="pet">${me.emoji}</div>
      <div style="flex:1"><h1>${esc(me.name)} · Lvl ${st.level}</h1>
      <div class="xpbar" aria-label="${st.into} of ${XP_PER_LEVEL} XP to next level"><i style="width:${st.into}%"></i></div>
      <div class="lvl">⭐ ${st.xp} XP · 🔥 ${st.streak} day streak</div></div></div></section>`;

  // Homework | Chores & lessons switch
  h += `<div class="seg" role="tablist">
    <button role="tab" class="${mode === 'hw' ? 'on' : ''}" data-act="homeMode" data-v="hw">📚 Homework</button>
    <button role="tab" class="${mode === 'chores' ? 'on' : ''}" data-act="homeMode" data-v="chores">🧹 Chores &amp; lessons</button></div>`;

  // in "Everyone" view, rows are grouped under each person
  const rows = (list, dFor) => {
    if (viewKid()) return list.map(i => taskRow(i, dFor(i))).join('');
    return kids().map(p => {
      const mine = list.filter(i => i.who === p.id);
      return mine.length ? `<div class="person-head" style="${pStyle(p)}">${p.emoji} ${esc(p.name)}</div>` + mine.map(i => taskRow(i, dFor(i), { noWho: true })).join('') : '';
    }).join('');
  };
  const dOf = i => isRepeat(i) ? t : i.date;

  const od = overdue().filter(pick).sort((a, b) => a.date < b.date ? -1 : 1);
  const todayAll = itemsOn(t).filter(pick).sort(sortByTime);
  const todo = todayAll.filter(i => !isDone(i, t));
  const doneT = todayAll.filter(i => isDone(i, t));

  h += `<div class="card">`;
  if (od.length) h += `<div class="section-label">⚠️ Catch up</div>` + rows(od, i => i.date);
  h += `<div class="section-label">🌞 Today</div>`;
  h += todo.length ? rows(todo, dOf)
    : `<div class="empty"><span class="big">${mode === 'hw' ? '🎉' : '🏝️'}</span>${mode === 'hw' ? 'No homework left today!' : 'No chores or lessons left today!'}</div>`;

  if (mode === 'hw') {
    const up = live().filter(inScope).filter(i => i.type === 'homework' && !i.done && i.date > t && i.date <= addDays(t, 7))
      .sort((a, b) => a.date < b.date ? -1 : 1);
    if (up.length) {
      const shown = S.showUp ? up : up.slice(0, 3);
      h += `<div class="section-label">🔭 Due this week</div>` + rows(shown, i => i.date);
      if (up.length > 3) h += `<button class="btn" style="width:100%;margin-top:4px" data-act="toggleUp">${S.showUp ? '▲ Show less' : `▼ Show ${up.length - 3} more this week`}</button>`;
    }
  }
  if (doneT.length) {
    h += `<button class="section-label done-toggle" data-act="toggleDoneList" aria-expanded="${S.showDone}">
      ✅ Done today (${doneT.length}) <span>${S.showDone ? '▲ Hide' : '▼ Show'}</span></button>`;
    if (S.showDone) h += rows(doneT, dOf);
  }
  h += `</div>`;
  return h;
}

/* ---------- TASKS ---------- */
function viewTasks() {
  const t = todayStr();
  const f = S.taskFilter;
  const pass = i => f === 'all' || i.type === f || (f === 'homework' && i.type === 'work');
  const all = live().filter(inScope).filter(pass);
  const oneOff = all.filter(i => !isRepeat(i) && i.type !== 'work');
  const rep = all.filter(isRepeat);

  let h = `<div class="chips">${[['all', '🌈 All'], ['homework', '📚 Homework'], ['chore', '🧹 Chores'], ['lesson', '🎵 Lessons']]
    .map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-act="filter" data-v="${k}">${l}</button>`).join('')}</div>`;

  const sec = (title, list, dFor) => list.length ? `<div class="section-label">${title}</div>` + list.map(i => taskRow(i, dFor ? dFor(i) : i.date)).join('') : '';
  const od = oneOff.filter(i => !i.done && i.date < t && i.type !== 'lesson');
  // checked-off items leave the lists above and go into the collapsible "Done" section below
  const open = oneOff.filter(i => !i.done);
  const todayL = [...open.filter(i => i.date === t), ...rep.filter(i => occursOn(i, t) && !isDone(i, t))].sort(sortByTime);
  const tom = open.filter(i => i.date === addDays(t, 1));
  const week = open.filter(i => i.date > addDays(t, 1) && i.date <= addDays(t, 7)).sort((a, b) => a.date < b.date ? -1 : 1);
  const later = open.filter(i => i.date > addDays(t, 7)).sort((a, b) => a.date < b.date ? -1 : 1);
  const doneL = [...rep.filter(i => occursOn(i, t) && isDone(i, t)).map(i => ({ i, d: t, at: '9' })),
    ...oneOff.filter(i => i.done).map(i => ({ i, d: i.date, at: i.doneAt || i.date }))]
    .sort((a, b) => b.at < a.at ? -1 : 1).slice(0, 15);

  let body = sec('⚠️ Catch up', od) + sec('🌞 Today', todayL, i => isRepeat(i) ? t : i.date) + sec('🌙 Tomorrow', tom) +
    sec('📆 This week', week) + sec('🔭 Later', later);
  if (rep.length) {
    body += `<div class="section-label">🔁 Repeating</div>` + rep.map(i => {
      const p = person(i.who);
      return `<div class="task" style="${pStyle(p)}"><span class="check" style="border-style:dashed;color:var(--pc)">🔁</span>
        <div class="task-body" data-act="open" data-id="${i.id}" data-d="${t}"><div class="task-title">${TYPES[i.type].emoji} ${esc(i.title)}</div>
        <div class="task-meta">${!viewKid() ? `<span class="tag who">${p.emoji} ${esc(p.name)}</span>` : ''}<span class="tag">${repeatText(i)}</span>${i.time ? `<span class="tag">⏰ ${fmtTime(i.time)}</span>` : ''}</div></div></div>`;
    }).join('');
  }
  if (doneL.length) {
    body += `<button class="section-label done-toggle" data-act="toggleDoneList" aria-expanded="${S.showDone}">
      ✅ Done (${doneL.length}) <span>${S.showDone ? '▲ Hide' : '▼ Show'}</span></button>`;
    if (S.showDone) body += doneL.map(x => taskRow(x.i, x.d)).join('');
  }
  h += body || `<div class="card empty"><span class="big">🦥</span>No tasks yet. Tap <b>＋</b> to add homework, a chore or a lesson.</div>`;
  return h;
}

/* ---------- CALENDAR ---------- */
const START_H = 7, END_H = 22, ROW = 28; // 30-minute rows
function viewCalendar() {
  const t = todayStr();
  if (!S.calMonth) S.calMonth = t.slice(0, 7);
  const [y, m] = S.calMonth.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const start = addDays(ds(first), -first.getDay());
  let grid = DAY_SHORT.map(d => `<div class="wd">${d[0]}</div>`).join('');
  for (let k = 0; k < 42; k++) {
    const d = addDays(start, k);
    const its = itemsOn(d).filter(i => !(isRepeat(i) && i.type === 'chore'));
    const cols = [...new Set(its.map(i => person(i.who).color))].slice(0, 3);
    const ev = eventsOn(d).length;
    grid += `<button class="day ${d.slice(0, 7) !== S.calMonth ? 'out' : ''} ${d === t ? 'today' : ''} ${d === S.calDay ? 'sel' : ''}" data-act="pickDay" data-d="${d}">
      ${+d.slice(8)}<span class="dots">${cols.map(c => `<i style="--c:${c}"></i>`).join('')}${ev ? '<i style="--c:#9aa5a0"></i>' : ''}</span></button>`;
  }
  const monthName = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  // the selected day
  const d = S.calDay;
  const its = itemsOn(d);
  const evs = eventsOn(d);
  const inRange = x => x.time && toMins(x.time) >= START_H * 60 && toMins(x.time) < END_H * 60;
  const allDayEv = evs.filter(e => !inRange(e));
  const blocks = [
    ...its.filter(inRange).map(i => ({ kind: 'item', it: i, start: toMins(i.time), end: toMins(i.time) + Math.max(20, +i.duration || 30) })),
    ...evs.filter(inRange).map(e => ({ kind: 'ev', e, start: toMins(e.time), end: toMins(e.time) + Math.max(20, e.duration || 30) })),
  ];
  layoutBlocks(blocks);

  let tl = '';
  for (let r = 0; r < (END_H - START_H) * 2; r++) {
    const mins = START_H * 60 + r * 30, time = `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
    tl += `<div class="slot ${r % 2 === 0 ? 'hr' : ''}" style="top:${r * ROW}px" data-act="slot" data-t="${time}">${r % 2 === 0 ? `<span class="hl">${fmtTime(time)}</span>` : ''}</div>`;
  }
  for (const b of blocks) {
    const top = (b.start - START_H * 60) / 30 * ROW;
    const ht = Math.max(24, Math.min(b.end, END_H * 60) - b.start) / 30 * ROW - 2;
    const left = `calc(48px + (100% - 50px) * ${b.col / b.ncol})`, width = `calc((100% - 50px) / ${b.ncol} - 3px)`;
    if (b.kind === 'item') {
      const p = person(b.it.who), done = isDone(b.it, d);
      tl += `<div class="blk ${done ? 'done' : ''}" style="${pStyle(p)};top:${top}px;height:${ht}px;left:${left};width:${width}" data-act="open" data-id="${b.it.id}" data-d="${d}">
        ${p.emoji} ${TYPES[b.it.type].emoji} ${esc(label(b.it))}<small>${fmtTime(b.it.time)} · ${fmtDur(b.it.duration)}</small></div>`;
    } else {
      tl += `<div class="blk ev" style="top:${top}px;height:${ht}px;left:${left};width:${width}" ${b.e.link ? `data-act="openEvent" data-id="${esc(b.e.id)}"` : ''}>📅 ${esc(b.e.title)}<small>${fmtTime(b.e.time)}</small></div>`;
    }
  }
  if (d === t) {
    const nm = nowMins();
    if (nm >= START_H * 60 && nm < END_H * 60) tl += `<div class="now-line" style="top:${(nm - START_H * 60) / 30 * ROW}px"></div>`;
  }

  return `<div class="card">
    <div class="cal-head"><button class="icon-btn" data-act="month" data-v="-1" aria-label="Previous month">◀</button>
      <h3>${monthName}</h3><button class="icon-btn" data-act="month" data-v="1" aria-label="Next month">▶</button></div>
    <div class="cal-grid">${grid}</div>
    <div class="btn-row"><button class="btn" data-act="pickDay" data-d="${t}">Jump to today</button></div>
  </div>
  <div class="card">
    <div class="card-title"><h3>${fmtDay(d)}</h3><small>${parseD(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</small></div>
    ${allDayEv.length ? `<div class="allday">${allDayEv.map(eventRow).join('')}</div>` : ''}
    <div class="hint">👆 Tap an empty time to plan homework time</div>
    <div class="timeline" id="timeline" style="height:${(END_H - START_H) * 2 * ROW}px">${tl}</div>
  </div>`;
}
function layoutBlocks(blocks) {
  blocks.sort((a, b) => a.start - b.start || b.end - a.end);
  const groups = []; let cur = [], curEnd = -1;
  for (const b of blocks) {
    if (cur.length && b.start >= curEnd) { groups.push(cur); cur = []; }
    cur.push(b); curEnd = Math.max(curEnd, b.end);
  }
  if (cur.length) groups.push(cur);
  for (const g of groups) {
    const cols = [];
    for (const b of g) {
      let c = cols.findIndex(end => end <= b.start);
      if (c < 0) { c = cols.length; cols.push(0); }
      cols[c] = b.end; b.col = c;
    }
    g.forEach(b => { b.ncol = cols.length; });
  }
}
function scrollTimeline() {
  const tl = $('#timeline');
  if (!tl || scrollTimeline.done === S.calDay) return;
  scrollTimeline.done = S.calDay;
}

/* ---------- LEVEL UP ---------- */
function viewLevelUp() {
  const me = person(S.me);
  if (!S.lvlKid) S.lvlKid = me.kid ? me.id : kids()[0].id;
  if (S.scope === 'me' && me.kid) S.lvlKid = me.id;
  if (isParent() && viewKid()) S.lvlKid = viewKid();
  const k = person(S.lvlKid);
  const t = todayStr();
  let h = '';
  if (!(S.scope === 'me' && me.kid)) {
    h += `<div class="chips">${kids().map(p => `<button class="chip ${p.id === k.id ? 'on' : ''}" style="${pStyle(p)}" data-act="lvlKid" data-v="${p.id}">${p.emoji} ${esc(p.name)}</button>`).join('')}</div>`;
  }
  h += `<div class="card" style="${pStyle(k)}"><div class="card-title"><h3>🚀 ${esc(k.name)}'s Level Up Plan</h3></div>
    <p class="muted" style="margin:0">Met with your teacher? Write down what they said will help you improve. Every time you practise a tip, tap ✅ to earn <b>+${TIP_XP} XP</b>. Tap ⭐ to mark a focus subject.</p></div>`;
  const subs = [...k.subjects].sort((a, b) => (k.focus.includes(b) ? 1 : 0) - (k.focus.includes(a) ? 1 : 0));
  if (!subs.length) h += `<div class="card empty">Add subjects in ⚙️ Settings first.</div>`;
  for (const s of subs) {
    const focus = k.focus.includes(s);
    const tips = tipsFor(k.id, s);
    const goal = goalFor(k.id, s);
    h += `<div class="card subj ${focus ? 'focus' : ''}">
      <div class="subj-head"><span class="se">${subjEmoji(s)}</span><h3>${esc(s)}${focus ? ' <small>🎯 focus</small>' : ''}</h3>
        <button class="star" data-act="focus" data-v="${esc(s)}" aria-label="Toggle focus">${focus ? '⭐' : '☆'}</button></div>
      ${goal ? `<div class="goal" data-act="editGoal" data-v="${esc(s)}">🎯 My goal: ${esc(goal.text)} <small>(tap to change)</small></div>`
        : `<button class="mini-btn" style="margin-top:8px" data-act="editGoal" data-v="${esc(s)}">🎯 Set a goal</button>`}
      ${tips.map(tp => {
        const did = (tp.doneDates || []).includes(t);
        return `<div class="tip"><button class="check" style="${pStyle(k)};width:34px;height:34px;border-radius:50%;border:3px solid var(--pc);background:${did ? 'var(--pc)' : '#fff'};color:#fff;font-weight:800" data-act="tip" data-id="${tp.id}" aria-label="Practised today">${did ? '✓' : ''}</button>
          <div class="t">${esc(tp.text)}<div class="n">Practised ${(tp.doneDates || []).length} time${(tp.doneDates || []).length === 1 ? '' : 's'}</div></div>
          <button class="mini-btn" data-act="delTip" data-id="${tp.id}" aria-label="Remove tip">✕</button></div>`;
      }).join('')}
      ${!tips.length && focus ? '<div class="muted" style="margin-top:8px">No tips yet — add what your teacher suggests 👇</div>' : ''}
      <div class="add-row"><input type="text" id="tip-${esc(s).replace(/\W/g, '_')}" placeholder="Add a tip, e.g. “Show all my steps”" data-enter="addTip" data-v="${esc(s)}">
        <button class="btn primary" data-act="addTip" data-v="${esc(s)}">Add</button></div>
    </div>`;
  }
  return h;
}

/* ---------- BADGES ---------- */
function viewBadges() {
  const me = person(S.me);
  if (isParent()) S.badgeWho = viewKid() || (person(S.badgeWho).kid ? S.badgeWho : kids()[0].id);
  else if (!S.badgeWho || S.scope === 'me' || !person(S.badgeWho).kid) S.badgeWho = S.me;
  const p = person(S.badgeWho);
  const s = stats(p.id);
  const earned = new Set(earnedBadges(p.id).map(b => b.id));
  let h = '';
  if (!viewKid()) h += `<div class="chips">${kids().map(x => `<button class="chip ${x.id === p.id ? 'on' : ''}" style="${pStyle(x)}" data-act="badgeWho" data-v="${x.id}">${x.emoji} ${esc(x.name)}</button>`).join('')}</div>`;
  h += `<section class="hero" style="${pStyle(p)}"><div class="hero-row"><div class="pet">${p.emoji}</div>
    <div><h1>${esc(p.name)}'s Trophy Case</h1><div class="lvl">Level ${s.level} · ${levelName(s.level)}</div></div></div>
    <div class="xpbar"><i style="width:${s.into}%"></i></div>
    <div class="hero-stats"><span class="pill">⭐ ${s.xp} XP</span><span class="pill">${XP_PER_LEVEL - s.into} XP to level ${s.level + 1}</span>
    <span class="pill">🏆 ${earned.size}/${BADGES.length}</span><span class="pill">🔥 best streak ${s.best}</span></div></section>`;
  h += `<div class="badges">${BADGES.map(b => `<div class="badge ${earned.has(b.id) ? '' : 'locked'}"><span class="be">${b.e}</span><b>${esc(b.n)}</b><small>${esc(b.d)}</small></div>`).join('')}</div>`;
  h += `<div class="card" style="margin-top:14px"><h3>How to earn XP</h3><p class="muted" style="margin:6px 0 0">
    📚 Homework +${TYPES.homework.xp} · 🐦 done early +${EARLY_BONUS} bonus · 🧹 Chore +${TYPES.chore.xp} · 🎵 Lesson +${TYPES.lesson.xp} ·
    ⏱️ Work time +${TYPES.work.xp} · 🚀 Level Up tip +${TIP_XP}. Every ${XP_PER_LEVEL} XP = a new level!</p></div>`;
  return h;
}

/* =========================================================
   SHEETS (pop-up panels)
   ========================================================= */
function openSheet(html) {
  $('#sheet').innerHTML = `<button class="x" data-act="closeSheet" aria-label="Close">✕</button>` + html;
  $('#sheetWrap').classList.add('open');
  $('#sheetWrap').setAttribute('aria-hidden', 'false');
  $('#sheet').scrollTop = 0;
}
function closeSheet() {
  $('#sheetWrap').classList.remove('open');
  $('#sheetWrap').setAttribute('aria-hidden', 'true');
  $('#sheet').innerHTML = '';
  F = null; P = null;
}
function askConfirm(msg, yesLabel, onYes) {
  askConfirm.cb = onYes;
  openSheet(`<h2>Are you sure?</h2><p>${msg}</p><div class="btn-row">
    <button class="btn" data-act="closeSheet">Cancel</button><button class="btn danger" data-act="confirmYes">${yesLabel}</button></div>`);
}

/* ---------- who's using the app ---------- */
function openSwitch(first) {
  openSheet(`<h2>${first ? '📚 Welcome to Homework Hustle!' : 'Who’s using the app?'}</h2>
    ${first ? '<p class="muted">Track homework, chores and lessons, earn XP and collect badges. Who are you?</p>' : ''}
    <div class="pick">${kids().map(p => `<button style="${pStyle(p)}" class="${p.id === S.me ? 'on' : ''}" data-act="pickMe" data-v="${p.id}">
      <span class="e">${p.emoji}</span><span><b>${esc(p.name)}</b><small>See my quests</small></span></button>`).join('')}
      ${S.people.filter(p => !p.kid).slice(0, 1).map(p => `<button style="--pc:#5b6b60;--ps:#eef0ee" class="${p.id === S.me ? 'on' : ''}" data-act="pickMe" data-v="${p.id}">
      <span class="e">👀</span><span><b>Parent</b><small>See both kids’ homework, chores and badges</small></span></button>`).join('')}</div>`);
}

/* ---------- add / edit form ---------- */
let F = null; // the item being edited
function openAdd(prefill = {}) {
  const me = person(S.me);
  F = { id: null, who: me.kid ? me.id : (viewKid() || kids()[0].id), type: 'homework', title: '', subject: '', date: todayStr(), time: '',
    duration: 30, repeat: 'none', days: [], notes: '', ...prefill };
  if (F.type === 'homework' && !prefill.date) F.date = addDays(todayStr(), 1);
  renderForm();
}
function openEdit(id) {
  const it = S.items.find(i => i.id === id);
  if (!it) return;
  F = JSON.parse(JSON.stringify(it));
  F.days = F.days || [];
  renderForm();
}
function readForm() {
  const f = $('#itemForm');
  if (!f || !F) return;
  F.title = f.elements.title.value.trim();
  F.date = f.elements.date.value;
  if (f.elements.time) F.time = f.elements.time.value;
  if (f.elements.duration) F.duration = +f.elements.duration.value || 30;
  F.notes = f.elements.notes.value.trim();
  if (f.elements.subjectOther && f.elements.subjectOther.value.trim()) F.subject = f.elements.subjectOther.value.trim();
}
function renderForm() {
  const p = person(F.who);
  const types = F.type === 'work' ? ['work'] : ['homework', 'chore', 'lesson'];
  const ph = { homework: 'e.g. Lab report on plant cells', chore: 'e.g. Empty the dishwasher', lesson: 'e.g. Swim lesson', work: 'Work time' }[F.type];
  const showSubj = F.type === 'homework' || F.type === 'work' || F.type === 'lesson';
  const showTime = F.type !== 'homework';
  const subjList = [...new Set([...(p.subjects || []), ...(F.subject && !(p.subjects || []).includes(F.subject) ? [F.subject] : [])])];
  const durs = [15, 30, 45, 60, 90, 120];
  if (!durs.includes(+F.duration)) durs.push(+F.duration);
  openSheet(`<h2>${F.id ? '✏️ Edit' : '➕ Add'} ${TYPES[F.type].label.toLowerCase()}</h2>
  <form id="itemForm" onsubmit="return false">
    <label class="l">Who is it for?</label>
    <div class="chips">${kids().map(x => `<button type="button" class="chip ${F.who === x.id ? 'on' : ''}" style="${pStyle(x)}" data-act="fset" data-k="who" data-v="${x.id}">${x.emoji} ${esc(x.name)}</button>`).join('')}</div>
    ${F.type === 'work' ? '' : `<label class="l">What kind?</label>
    <div class="chips">${types.map(k => `<button type="button" class="chip ${F.type === k ? 'on' : ''}" data-act="fset" data-k="type" data-v="${k}">${TYPES[k].emoji} ${TYPES[k].label}</button>`).join('')}</div>`}
    <label class="l" for="f-title">What is it?</label>
    <input type="text" id="f-title" name="title" value="${esc(F.title)}" placeholder="${ph}" maxlength="120" autocomplete="off">
    ${showSubj ? `<label class="l">Subject</label>
    <div class="chips">${subjList.map(s => `<button type="button" class="chip sm ${F.subject === s ? 'on' : ''}" data-act="fset" data-k="subject" data-v="${esc(s)}">${subjEmoji(s)} ${esc(s)}</button>`).join('')}
      <button type="button" class="chip sm ${!F.subject ? 'on' : ''}" data-act="fset" data-k="subject" data-v="">None</button></div>
    <input type="text" name="subjectOther" placeholder="…or type another subject" maxlength="40">` : ''}
    <div class="${showTime ? 'row2' : ''}">
      <div><label class="l" for="f-date">${F.type === 'homework' ? 'Due date' : isRepeat(F) ? 'Starting' : 'Date'}</label><input type="date" id="f-date" name="date" value="${F.date}"></div>
      ${showTime ? `<div><label class="l" for="f-time">Time <small>(optional)</small></label><input type="time" id="f-time" name="time" value="${F.time || ''}"></div>` : ''}
    </div>
    ${showTime ? `<label class="l" for="f-dur">How long?</label><select id="f-dur" name="duration">${durs.sort((a, b) => a - b).map(d => `<option value="${d}" ${+F.duration === d ? 'selected' : ''}>${fmtDur(d)}</option>`).join('')}</select>` : ''}
    ${F.type === 'work' ? '' : `<label class="l">Repeat</label>
    <div class="chips">${[['none', 'Just once'], ['daily', 'Every day'], ['weekdays', 'School days'], ['weekly', 'Certain days']]
      .map(([k, l]) => `<button type="button" class="chip sm ${F.repeat === k ? 'on' : ''}" data-act="fset" data-k="repeat" data-v="${k}">${l}</button>`).join('')}</div>
    ${F.repeat === 'weekly' ? `<div class="chips">${DAY_SHORT.map((d, i) => `<button type="button" class="chip sm ${F.days.includes(i) ? 'on' : ''}" data-act="fday" data-v="${i}">${d}</button>`).join('')}</div>` : ''}`}
    <label class="l" for="f-notes">Notes <small>(optional)</small></label>
    <textarea id="f-notes" name="notes" placeholder="Anything to remember?" maxlength="1000">${esc(F.notes)}</textarea>
    <div class="btn-row"><button type="button" class="btn primary big" data-act="saveItem">💾 Save</button></div>
  </form>`);
}
function saveItem() {
  readForm();
  if (!F.title) { toast('Give it a name first ✏️'); $('#f-title')?.focus(); return; }
  if (!F.date) { toast('Pick a date 📅'); return; }
  if (F.type === 'homework') { F.time = ''; F.repeat = F.repeat || 'none'; }
  if (F.type === 'chore') F.subject = '';
  if (F.repeat === 'weekly' && !F.days.length) F.days = [dow(F.date)];
  if (F.repeat !== 'weekly') F.days = [];
  const isNew = !F.id;
  if (isNew) {
    const it = { ...F, id: uid(), done: false, doneAt: null, doneDates: [], createdAt: nowISO() };
    touch(it); S.items.push(it);
  } else {
    const idx = S.items.findIndex(i => i.id === F.id);
    const it = { ...S.items[idx], ...F };
    if (!isRepeat(it)) it.doneDates = [];
    touch(it); S.items[idx] = it;
  }
  const saved = { ...F };
  save('items'); closeSheet(); render(); scheduleSync();
  const tips = saved.subject ? tipsFor(saved.who, saved.subject) : [];
  if (isNew && saved.type === 'homework') toast(tips.length ? `Added! 🚀 Remember: ${esc(tips[0].text)}` : 'Added! Tap “Plan ⏱️” to pick a time to work on it', 4200);
  else toast(isNew ? 'Added! 🌟' : 'Saved! ✅');
}

/* ---------- item details ---------- */
function openItem(id, d) {
  const it = S.items.find(i => i.id === id);
  if (!it) return;
  const p = person(it.who);
  d = d || (isRepeat(it) ? todayStr() : it.date);
  const done = isDone(it, d);
  const facts = [];
  facts.push(`<li>${p.emoji} For ${esc(p.name)}</li>`);
  if (it.subject) facts.push(`<li>${subjEmoji(it.subject)} ${esc(it.subject)}</li>`);
  facts.push(`<li>📅 ${it.type === 'homework' ? 'Due ' : ''}${fmtDay(it.date)}${it.time ? ` at ${fmtTime(it.time)} · ${fmtDur(it.duration)}` : ''}</li>`);
  if (isRepeat(it)) facts.push(`<li>🔁 ${repeatText(it)}</li>`);
  if (it.notes) facts.push(`<li>📝 ${esc(it.notes).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>')}</li>`);
  if (it.type === 'work' && it.parentId) {
    const hw = S.items.find(i => i.id === it.parentId);
    if (hw) facts.push(`<li data-act="open" data-id="${hw.id}" style="cursor:pointer">📚 Part of: <u>${esc(hw.title)}</u></li>`);
  }
  let extra = '';
  const tips = it.subject && p.kid ? tipsFor(it.who, it.subject) : [];
  if (tips.length) extra += `<div class="tipcard"><div class="lbl">🚀 Level Up reminders for ${esc(it.subject)}</div>
    <ul style="margin:6px 0 0;padding-left:20px;font-weight:700">${tips.map(t => `<li>${esc(t.text)}</li>`).join('')}</ul></div>`;
  if (it.type === 'homework') {
    const ss = sessionsFor(it.id);
    extra += `<div class="set-sec"><h3>⏱️ Work time</h3>${ss.length ? ss.map(s => `<div class="task ${s.done ? 'done' : ''}" style="${pStyle(p)}">
      <button class="check" data-act="toggle" data-id="${s.id}" data-d="${s.date}" data-keep="1">${s.done ? '✓' : ''}</button>
      <div class="task-body"><div class="task-title">${fmtDay(s.date)} · ${fmtTime(s.time)}</div><div class="task-meta">${fmtDur(s.duration)}</div></div>
      <button class="mini-btn" data-act="delWork" data-id="${s.id}" data-parent="${it.id}">✕</button></div>`).join('')
      : '<p class="muted" style="margin:4px 0">No work time planned yet.</p>'}
      <button class="btn" style="width:100%;margin-top:6px" data-act="plan" data-id="${it.id}">➕ Plan work time</button></div>`;
  }
  openSheet(`<div class="detail-head" style="${pStyle(p)}"><div class="e">${TYPES[it.type].emoji}</div>
    <div><h2>${esc(label(it))}</h2><small>${TYPES[it.type].label}</small></div></div>
    <ul class="facts">${facts.join('')}</ul>${extra}
    <div class="btn-row">
      <button class="btn ${done ? '' : 'primary'}" data-act="toggle" data-id="${it.id}" data-d="${d}" data-close="1">${done ? '↩️ Not done yet' : '✅ Done!'}</button>
      ${it.gtask ? '' : `<button class="btn" data-act="edit" data-id="${it.id}">✏️ Edit</button>
      <button class="btn danger" data-act="del" data-id="${it.id}">🗑️</button>`}
    </div>${it.gtask ? '<p class="help">☑️ From Google Tasks: change or delete it there. Ticking it off here ticks it off in Google too.</p>' : ''}`);
}

/* ---------- plan homework work-time ---------- */
let P = null;
function openPlan(opts = {}) {
  const me = person(S.me);
  P = { hwId: opts.hwId || null, date: opts.date || todayStr(), time: opts.time || '16:00', duration: 30,
    who: opts.hwId ? S.items.find(i => i.id === opts.hwId).who : (me.kid ? me.id : (viewKid() || kids()[0].id)) };
  renderPlan();
}
function renderPlan() {
  const open = live().filter(i => i.type === 'homework' && !i.done && i.who === P.who).sort((a, b) => a.date < b.date ? -1 : 1);
  if (!P.hwId && open.length === 1) P.hwId = open[0].id;
  const hw = P.hwId && S.items.find(i => i.id === P.hwId);
  openSheet(`<h2>⏱️ Plan work time</h2>
    ${hw ? `<p>Working on <b>${TYPES.homework.emoji} ${esc(hw.title)}</b> <small>(due ${fmtDay(hw.date)})</small></p>` : ''}
    ${!P.fixed ? `<label class="l">Who?</label><div class="chips">${kids().map(x => `<button class="chip ${P.who === x.id ? 'on' : ''}" style="${pStyle(x)}" data-act="pset" data-k="who" data-v="${x.id}">${x.emoji} ${esc(x.name)}</button>`).join('')}</div>` : ''}
    <label class="l">Which homework?</label>
    <div class="hw-pick">${open.length ? open.map(i => `<button class="${P.hwId === i.id ? 'on' : ''}" data-act="pset" data-k="hwId" data-v="${i.id}">${subjEmoji(i.subject)} ${esc(i.title)} <small>· due ${fmtDay(i.date)}</small></button>`).join('')
      : '<p class="muted">No open homework. <a href="#" data-act="addFromPlan">Add some first</a>.</p>'}</div>
    <div class="row2"><div><label class="l" for="p-date">Day</label><input type="date" id="p-date" value="${P.date}"></div>
      <div><label class="l" for="p-time">Start</label><input type="time" id="p-time" value="${P.time}"></div></div>
    <label class="l">How long?</label>
    <div class="chips">${[15, 30, 45, 60, 90].map(m => `<button class="chip ${P.duration === m ? 'on' : ''}" data-act="pset" data-k="duration" data-v="${m}">${fmtDur(m)}</button>`).join('')}</div>
    <button class="btn primary big" data-act="savePlan" ${open.length ? '' : 'disabled'}>📌 Add to my calendar</button>
    <div class="btn-row"><button class="btn" data-act="addFromPlan">…or add something else at this time</button></div>`);
}
function readPlan() { if (!P) return; const d = $('#p-date'), t = $('#p-time'); if (d) P.date = d.value; if (t) P.time = t.value; }
function savePlan() {
  readPlan();
  const hw = S.items.find(i => i.id === P.hwId);
  if (!hw) { toast('Pick which homework 📚'); return; }
  if (!P.date || !P.time) { toast('Pick a day and time ⏰'); return; }
  const it = { id: uid(), who: hw.who, type: 'work', title: hw.title, subject: hw.subject, date: P.date, time: P.time,
    duration: P.duration, repeat: 'none', days: [], notes: '', parentId: hw.id, done: false, doneAt: null, doneDates: [], createdAt: nowISO() };
  touch(it); S.items.push(it); save('items');
  const who = hw.who;
  closeSheet(); render(); scheduleSync();
  toast(`📌 Planned for ${fmtDay(it.date)} at ${fmtTime(it.time)}!`);
  checkRewards(who);
}

/* ---------- settings ---------- */
function openSettings() {
  const g = S.gcal;
  const connected = gcalReady();
  openSheet(`<h2>⚙️ Settings</h2>
  <div class="set-sec"><h3>👨‍👩‍👦‍👦 Family</h3>
    ${kids().map(p => `<div style="margin-bottom:12px">
      <div class="prof-row"><input type="text" class="emo" id="pe-${p.id}" value="${p.emoji}" maxlength="4" aria-label="Emoji">
        <input type="text" id="pn-${p.id}" value="${esc(p.name)}" maxlength="24" aria-label="Name"></div>
      ${p.kid ? `<input type="text" id="ps-${p.id}" value="${esc(p.subjects.join(', '))}" aria-label="Subjects"><div class="help">Subjects, separated by commas</div>` : ''}
    </div>`).join('')}
    <button class="btn primary" data-act="saveFamily">Save family</button></div>

  <div class="set-sec"><h3>📅 Google Calendar sync</h3>
    <p class="help">Tasks show up on your shared Google Calendar, and family events and tagged Google Tasks show up here.</p>
    <button class="btn sun big" style="margin:6px 0 4px" data-act="pasteSetup">📋 Paste setup link</button>
    <p class="help" style="margin-top:0">Copy the setup link (from a text, email or this chat), then tap the button above.</p>
    <label class="l" for="g-proxy">✨ Automatic sync link <small>(from your Apps Script: no sign-in ever)</small></label>
    <input type="text" id="g-proxy" value="${esc(g.proxy || '')}" placeholder="https://script.google.com/macros/s/…/exec  (or paste a setup link)" autocomplete="off">
    <label class="l" for="g-key">Sync key</label>
    <input type="password" id="g-key" value="${esc(g.proxyKey || '')}" placeholder="the key in your script" autocomplete="off">
    <details style="margin-top:8px"><summary class="help" style="cursor:pointer">Or sign in with Google instead (asks again every hour)</summary>
    <label class="l" for="g-client">Google OAuth Client ID</label>
    <input type="text" id="g-client" value="${esc(g.clientId)}" placeholder="1234-abc.apps.googleusercontent.com" autocomplete="off"></details>
    <label class="l" for="g-cal">Shared calendar ID</label>
    <input type="text" id="g-cal" value="${esc(g.calendarId)}" placeholder="abc123@group.calendar.google.com" autocomplete="off">
    <div id="calPick"></div>
    <div class="btn-row">
      <button class="btn primary" data-act="saveGoogle">Save &amp; sync</button>
      <button class="btn" data-act="findCals">Find my calendars</button>
    </div>
    <p class="help">${connected ? `Status: <b>${{ ok: '✅ synced', syncing: '🔄 syncing…', signin: '🔑 needs sign-in', error: '⚠️ last sync had a problem', off: 'not signed in yet' }[S.syncState]}</b>${g.lastSync ? ` · last sync ${new Date(g.lastSync).toLocaleString()}` : ''}` : 'Not set up yet.'}</p>
    ${connected && PROXY() ? `<div class="btn-row"><button class="btn" data-act="copySetup">📋 Copy setup link for other devices</button></div><div id="setupOut"></div>` : ''}
    ${connected ? `<button class="btn danger" data-act="disconnect">Turn off sync on this device</button>` : ''}
  </div>

  ${syncCheckHtml()}

  <div class="set-sec"><h3>💾 Backup</h3>
    <p class="help">Save a copy of everything (tasks, tips, badges) or move it to another device.</p>
    <div class="btn-row"><button class="btn" data-act="export">⬇️ Download backup</button>
      <label class="btn" style="text-align:center">⬆️ Restore backup<input type="file" accept=".json,application/json" id="importFile" hidden></label></div>
    <div class="btn-row"><label class="btn" style="text-align:center">➕ Add tasks from a plan file<input type="file" accept=".json,application/json" id="planFile" hidden></label></div>
    <p class="help">A plan file adds new tasks and keeps everything that's already here.</p>
    ${S.items.some(i => i.sample) || S.tips.some(t => t.sample) ? `<div class="btn-row"><button class="btn" data-act="clearSamples">🧽 Remove the sample tasks</button></div>` : ''}
    <div class="btn-row"><button class="btn danger" data-act="reset">Erase everything on this device</button></div>
  </div>
  <div class="set-sec"><h3>🖥️ Kitchen display</h3>
    <p class="help">Turns this screen into a wall display: clock, weather, the family calendar and both kids' checklists. Made for the kitchen touch screen.</p>
    <label class="l" for="w-city">Weather city</label>
    <div class="add-row" style="margin-top:0"><input type="text" id="w-city" value="${esc(S.weather && S.weather.name || '')}" placeholder="e.g. New Westminster">
      <button class="btn" data-act="saveCity">Save</button></div>
    <div class="btn-row"><button class="btn ${S.display ? 'danger' : 'primary'}" data-act="toggleDisplay">${S.display ? 'Turn off kitchen display' : 'Turn on kitchen display'}</button></div>
  </div>
  <p class="help" style="text-align:center">Homework Hustle 📚 v${APP_VERSION}</p>`);
}

function syncCheckHtml() {
  if (!gcalReady()) return '';
  const D = S.diag || {}, mine = live().filter(i => i.gtask);
  const row = (ok, txt) => `<li>${ok === true ? '✅' : ok === false ? '❌' : '⚪'} ${txt}</li>`;
  const tasksTxt = { ok: `This phone can read Google Tasks (${D.lists || 0} list${D.lists === 1 ? '' : 's'}, ${D.found || 0} open task${D.found === 1 ? '' : 's'})`,
    'no-permission': 'This phone can’t read Google Tasks. That’s fine for the boys’ phones, since they get tasks from another device. With automatic sync this goes away.',
    error: 'Google Tasks problem: ' + esc(D.tasksErr || ''), checking: 'Checking Google Tasks…' }[D.tasks] || 'Not checked yet: tap 🔄';
  return `<div class="set-sec"><h3>🔍 Sync check</h3><ul class="facts" style="font-size:.9rem">
    ${row(true, 'App version ' + APP_VERSION)}
    ${row(hasAuth(), PROXY() ? 'Automatic sync is on (no sign-in needed)' : gToken ? 'Signed in to Google' : 'Not signed in right now: tap 🔑')}
    ${row(D.at ? true : null, D.at ? 'Last sync ' + new Date(D.at).toLocaleString() : 'Hasn’t synced yet')}
    ${row(D.tasks === 'ok' ? true : D.tasks === 'error' ? false : null, tasksTxt)}
    ${row(mine.length ? true : null, `Shared Google Tasks on this phone: ${mine.length}`)}
  </ul>
  ${mine.length ? `<div class="help">${mine.slice(0, 20).map(i => `${person(i.who).emoji} ${esc(i.title)}${i.done ? ' ✓' : ''}`).join('<br>')}</div>` : ''}
  ${D.tasks === 'ok' && D.tagged && D.tagged.length ? `<div class="help"><b>Tagged in Google Tasks:</b><br>${D.tagged.map(esc).join('<br>')}</div>` : ''}
  ${D.tasks === 'ok' && D.untagged && D.untagged.length ? `<div class="help"><b>Not tagged (ignored):</b><br>${D.untagged.map(esc).join('<br>')}</div>` : ''}
  </div>`;
}

/* =========================================================
   GOOGLE CALENDAR SYNC
   Tasks are stored as events on the shared calendar with
   hidden "extended properties", so every device sees them.
   ========================================================= */
const GCAL = 'https://www.googleapis.com/calendar/v3';
const TASKS_SCOPE = 'https://www.googleapis.com/auth/tasks';
const SCOPES = 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly ' + TASKS_SCOPE;
const GTASKS = 'https://tasks.googleapis.com/tasks/v1';
const FOOTER = '— Added with Homework Hustle 📚';
const OLD_FOOTERS = ['— Added with Jungle Quest 🌴'];
let gToken = null, gTokenExp = 0, gTasksOK = false, syncing = false, syncTimer = null, tasksWarned = false;
// tokens from before Google Tasks support (no scope saved) are dropped so the next sign-in asks for Tasks too
try { const t = JSON.parse(sessionStorage.getItem('jq.token') || 'null'); if (t && t.exp > Date.now() && t.scope) { gToken = t.token; gTokenExp = t.exp; gTasksOK = t.scope.includes(TASKS_SCOPE); } } catch (e) { }

/* Automatic sync: a small Google Apps Script running in the parent's Google account forwards the
   app's Calendar/Tasks requests, so no device ever has to sign in (Google sign-ins in a browser last 1 hour). */
const PROXY = () => !!(S.gcal.proxy && S.gcal.proxyKey);
const gcalReady = () => !!((S.gcal.clientId || PROXY()) && S.gcal.calendarId);
const hasAuth = () => PROXY() || !!gToken;
const calPath = () => `/calendars/${encodeURIComponent(S.gcal.calendarId)}`;
function setSync(st) { S.syncState = st; if (S.me) renderHeader(); }

function loadGIS() {
  return new Promise((res, rej) => {
    if (window.google && google.accounts && google.accounts.oauth2) return res();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => res();
    s.onerror = () => rej(new Error('Could not load Google sign-in. Sync only works once the app is on its own website (e.g. GitHub Pages).'));
    document.head.appendChild(s);
  });
}
async function getToken(interactive) {
  if (PROXY()) { gTasksOK = true; return 'proxy'; }
  if (gToken && Date.now() < gTokenExp - 60000) return gToken;
  if (!interactive) return null;
  await loadGIS();
  return new Promise((res, rej) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: S.gcal.clientId, scope: SCOPES,
      callback: r => {
        if (r.error) return rej(new Error(r.error_description || r.error));
        gToken = r.access_token; gTokenExp = Date.now() + (r.expires_in || 3600) * 1000;
        gTasksOK = (r.scope || '').includes(TASKS_SCOPE);
        try { sessionStorage.setItem('jq.token', JSON.stringify({ token: gToken, exp: gTokenExp, scope: r.scope || '' })); } catch (e) { }
        res(gToken);
      },
      error_callback: e => rej(new Error((e && e.message) || 'Google sign-in was closed')),
    });
    client.requestAccessToken({ prompt: S.gcal.consented ? '' : 'consent' });
  });
}
async function api(path, opts = {}) {
  if (PROXY()) {
    const url = (path.startsWith('https://') ? '' : GCAL) + path;
    let o;
    try {
      const r = await fetch(S.gcal.proxy, { method: 'POST', body: JSON.stringify({ key: S.gcal.proxyKey, method: opts.method || 'GET', url, body: opts.body || null }) });
      o = await r.json();
    } catch (e) { throw new Error('Couldn’t reach the sync script. Check the internet connection, or the sync link in ⚙️'); }
    if (o.status === 403 && o.body === 'wrong key') throw new Error('The sync key doesn’t match the script. Check ⚙️ → Automatic sync');
    if (opts.method === 'DELETE' && (o.status === 404 || o.status === 410)) return null;
    if (o.status >= 400) { const er = new Error(`Google said ${o.status}: ${String(o.body).slice(0, 160)}`); er.status = o.status; throw er; }
    return o.body ? JSON.parse(o.body) : null;
  }
  const r = await fetch((path.startsWith('https://') ? '' : GCAL) + path, { ...opts, headers: { Authorization: 'Bearer ' + gToken, 'Content-Type': 'application/json' } });
  if (r.status === 401) { gToken = null; try { sessionStorage.removeItem('jq.token'); } catch (e) { } const er = new Error('AUTH'); throw er; }
  if (opts.method === 'DELETE' && (r.status === 404 || r.status === 410)) return null;
  if (!r.ok) { const txt = await r.text(); const er = new Error(`Google said ${r.status}: ${txt.slice(0, 160)}`); er.status = r.status; throw er; }
  return r.status === 204 ? null : r.json();
}
async function listAll(params) {
  let out = [], pageToken = '';
  do {
    const q = new URLSearchParams({ ...params, maxResults: '2500' });
    if (pageToken) q.set('pageToken', pageToken);
    const r = await api(`${calPath()}/events?${q}`);
    out = out.concat(r.items || []); pageToken = r.nextPageToken;
  } while (pageToken);
  return out;
}

function scheduleSync() {
  if (!gcalReady() || !hasAuth()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => sync(false), 2500);
}
async function sync(interactive) {
  if (!gcalReady()) { if (interactive) openSettings(); return; }
  if (syncing) return;
  syncing = true; setSync('syncing');
  try {
    const tok = await getToken(interactive);
    if (!tok) { setSync('signin'); return; }
    if (!S.gcal.consented) { S.gcal.consented = true; save('gcal'); }
    let adopted = await adoptTaggedEvents();
    adopted += await pullItems();
    migrateLessons();
    await pushItems();
    await syncMeta();
    await pullFamilyEvents();
    const before = new Set(live().filter(i => i.gtask).map(i => i.id));
    await syncTasksMirror();
    adopted += live().filter(i => i.gtask && !before.has(i.id)).length;
    S.diag.mirror = live().filter(i => i.gtask).length;
    S.diag.tasks = gTasksOK ? 'checking' : 'no-permission';
    if (gTasksOK) {
      try { adopted += await syncGoogleTasks(); await syncTasksMirror(); S.diag.tasks = 'ok'; S.diag.mirror = live().filter(i => i.gtask).length; }
      catch (e) {
        if (e.message === 'AUTH') throw e;
        S.diag.tasks = 'error'; S.diag.tasksErr = String(e.message).slice(0, 200);
        console.warn('Google Tasks', e);
        if (!tasksWarned) { tasksWarned = true;
          toast(/has not been used|disabled|SERVICE_DISABLED/i.test(e.message) ? '⚠️ To bring in Google Tasks, turn on the “Google Tasks API” in Google Cloud' : '⚠️ Google Tasks: ' + esc(e.message), 7000); }
      }
    }
    S.gcal.lastSync = nowISO(); save('gcal');
    seedPlans();
    S.diag.at = nowISO(); save('diag');
    setSync('ok');
    if (adopted) toast(`📥 Added ${adopted} task${adopted === 1 ? '' : 's'} from Google`, 4000);
    else if (interactive) toast('Synced with Google ✅');
    checkRewards(S.me);
  } catch (e) {
    console.error(e);
    if (e.message === 'AUTH') { setSync('signin'); if (interactive) toast('Please tap 🔑 to sign in again'); }
    else {
      setSync('error');
      const netHiccup = /Couldn’t reach the sync script|Failed to fetch|NetworkError/i.test(e.message) || !navigator.onLine;
      // a dropped connection (e.g. the kitchen Pi starting before its Wi-Fi is up) just retries quietly
      if (netHiccup) { clearTimeout(sync.retry); sync.retry = setTimeout(() => sync(false), 45000); if (interactive) toast('⚠️ ' + esc(e.message), 6000); }
      else if (!S.display || interactive) toast('⚠️ ' + esc(e.message), 6000);
    }
  } finally {
    syncing = false; render();
  }
}

const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
function itemToEvent(it) {
  const p = person(it.who);
  const tz = TZ;
  const doneMark = !isRepeat(it) && it.done ? '✅ ' : '';
  const subj = it.subject && !it.title.toLowerCase().startsWith(it.subject.toLowerCase()) ? it.subject + ': ' : '';
  const label = it.type === 'work' ? `Work on ${subj}${it.title}` : `${subj}${it.title}${it.type === 'homework' && !/\bdue\b/i.test(it.title) ? ' (due)' : ''}`;
  const ev = {
    summary: `${doneMark}${p.emoji} ${TYPES[it.type].emoji} ${label}`,
    description: (it.notes ? it.notes + '\n\n' : '') + FOOTER,
    colorId: p.gcolor, status: 'confirmed',
    ...(it.location ? { location: it.location } : {}),
    extendedProperties: { shared: {
      jqApp: '1', jqId: it.id, jqWho: it.who, jqType: it.type, jqTitle: it.title.slice(0, 900), jqSubj: it.subject || '',
      jqParent: it.parentId || '', jqDone: it.done ? '1' : '0', jqDoneAt: it.doneAt || '',
      jqDoneDates: (it.doneDates || []).slice(-60).map(d => d.replace(/-/g, '')).join(','), jqDur: String(it.duration || 30),
    } },
  };
  if (it.time) {
    const e = parseD(it.date); const [h, m] = it.time.split(':').map(Number); e.setHours(h, m + (+it.duration || 30), 0, 0);
    ev.start = { dateTime: `${it.date}T${it.time}:00`, timeZone: tz };
    ev.end = { dateTime: `${ds(e)}T${hhmm(e)}:00`, timeZone: tz };
  } else {
    ev.start = { date: it.date }; ev.end = { date: addDays(it.date, 1) };
    ev.transparency = 'transparent';
  }
  if (isRepeat(it)) {
    const rule = it.repeat === 'daily' ? 'RRULE:FREQ=DAILY'
      : it.repeat === 'weekdays' ? 'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'
      : 'RRULE:FREQ=WEEKLY;BYDAY=' + (it.days && it.days.length ? it.days : [dow(it.date)]).map(d => CODES[d]).join(',');
    ev.recurrence = [rule];
  }
  return ev;
}
function eventToItem(ev) {
  const x = ev.extendedProperties.shared;
  let date, time = '', duration = +x.jqDur || 30;
  if (ev.start.date) date = ev.start.date;
  else {
    const s = new Date(ev.start.dateTime), e = new Date(ev.end.dateTime);
    date = zds(s); time = zhm(s); duration = Math.max(5, Math.round((e - s) / 60000));
  }
  let repeat = 'none', days = [];
  const rr = (ev.recurrence || []).find(r => r.startsWith('RRULE:'));
  if (rr) {
    if (/FREQ=DAILY/.test(rr)) repeat = 'daily';
    else if (/FREQ=WEEKLY/.test(rr)) {
      const m = rr.match(/BYDAY=([A-Z,]+)/);
      days = (m ? m[1].split(',') : [CODES[dow(date)]]).map(c => CODES.indexOf(c)).filter(n => n >= 0);
      repeat = days.length === 5 && [1, 2, 3, 4, 5].every(d => days.includes(d)) ? 'weekdays' : 'weekly';
      if (repeat === 'weekdays') days = [];
    }
  }
  const notes = [FOOTER, ...OLD_FOOTERS].reduce((t, f) => t.replace(f, ''), ev.description || '').trim();
  return {
    id: x.jqId, who: x.jqWho || 'jacob', type: TYPES[x.jqType] ? x.jqType : 'chore', title: x.jqTitle || ev.summary || '',
    subject: x.jqSubj || '', date, time, duration, repeat, days, notes, parentId: x.jqParent || '', location: ev.location || '',
    done: x.jqDone === '1', doneAt: x.jqDoneAt || null,
    doneDates: (x.jqDoneDates || '').split(',').filter(Boolean).map(d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`),
    updatedAt: ev.updated, gcalId: ev.id, dirty: false,
  };
}
/* Events someone typed straight into Google Calendar with a family emoji in the title
   (🐍 Jacob, 🐒 James, …) become app tasks for that person. We only add hidden
   properties to the event — its title, time and colour stay as they were. */
const PICTO_RE = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}️‍]/gu;
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function guessType(text, timed) {
  if (LESSONISH.test(cleanTitle(text))) return 'lesson';
  if (/📚|⏱️|homework|\bhw\b|assignment|worksheet|quiz|test|exam|project|study|due/i.test(text)) return 'homework';
  if (/🎵|🎹|🏊|⚽|lesson|practice|class|tutor|piano|swim|music|soccer|hockey|dance|karate/i.test(text)) return 'lesson';
  if (/🧹|chore|clean|tidy|dishes|dishwasher|laundry|garbage|trash|recycling|vacuum|feed|walk the dog|make (my |the )?bed/i.test(text)) return 'chore';
  return timed ? 'lesson' : 'homework';
}
const ALIASES = { james: ['🐵', '🙈', '🙉', '🙊'] }; // other monkey emojis count for James too
const emojisFor = p => [p.emoji, ...(ALIASES[p.id] || [])].filter(Boolean);
function peopleIn(text) {
  return kids().map(p => ({ p, i: Math.min(...emojisFor(p).map(e => { const k = text.indexOf(e); return k < 0 ? Infinity : k; })) }))
    .filter(x => x.i !== Infinity).sort((a, b) => a.i - b.i);
}
const cleanTitle = t => (t || '').replace(PICTO_RE, '').replace(/\(due\)/i, '').replace(/\s+/g, ' ').trim().replace(/^[-–—:·|]+\s*/, '');
const findSubject = (p, title) => (p.subjects || []).find(sj => new RegExp('\\b' + escRe(sj) + '\\b', 'i').test(title)) || '';
const stripSubject = (title, subject) => subject ? (title.replace(new RegExp('^' + escRe(subject) + '\\s*[:\\-–]\\s*', 'i'), '') || title) : title;
/* Basa, Math and the French video plan count as lessons (after-school work), not school homework. */
const LESSONISH = /basa|\bmath(s|ematics)?\b|^french (video|lesson)\b/i;
function migrateLessons() {
  let n = 0;
  for (const i of S.items) {
    if (i.deleted || i.type !== 'homework') continue;
    if (!(LESSONISH.test(i.title || '') || LESSONISH.test(i.subject || '') || String(i.planKey || '').startsWith('fr-videos'))) continue;
    i.type = 'lesson';
    if (i.gcalId) touch(i); // updates its Google Calendar entry on the next sync
    n++;
  }
  if (n) save('items');
  return n;
}
const SIMPLE_RRULE = /^RRULE:FREQ=(DAILY|WEEKLY)(;WKST=[A-Z]{2})?(;BYDAY=[A-Z,]+)?(;WKST=[A-Z]{2})?$/;
async function adoptTaggedEvents() {
  const t = todayStr();
  const evs = await listAll({ timeMin: parseD(addDays(t, -35)).toISOString(), timeMax: parseD(addDays(t, 120)).toISOString() });
  let n = 0;
  for (const ev of evs) {
    if (ev.status === 'cancelled' || ev.recurringEventId || !ev.start) continue;
    const sh = (ev.extendedProperties && ev.extendedProperties.shared) || {};
    if (sh.jqApp || sh.jqMeta || sh.jqTasks) continue;
    const sum = ev.summary || '';
    const hit = peopleIn(sum)[0];
    if (!hit) continue;
    // repeating events the app can't represent exactly (monthly, "until", every-other-week…) are left alone
    if ((ev.recurrence || []).length && !(ev.recurrence.length === 1 && SIMPLE_RRULE.test(ev.recurrence[0]))) continue;
    const who = hit.p;
    const subject = findSubject(who, cleanTitle(sum));
    const title = stripSubject(cleanTitle(sum), subject);
    const shared = { jqApp: '1', jqId: uid(), jqWho: who.id, jqType: guessType(sum, !!ev.start.dateTime),
      jqTitle: (title || 'Task').slice(0, 900), jqSubj: subject, jqParent: '', jqDone: sum.trim().startsWith('✅') ? '1' : '0',
      jqDoneAt: '', jqDoneDates: '', jqDur: '30' };
    try {
      await api(`${calPath()}/events/${encodeURIComponent(ev.id)}`, { method: 'PATCH', body: JSON.stringify({ extendedProperties: { shared } }) });
      n++;
    } catch (e) { if (e.message === 'AUTH') throw e; console.warn('Could not import', sum, e); }
  }
  return n;
}
/* ---------- Google Tasks (the check-circle to-dos shown in Google Calendar) ----------
   Google Tasks belong to one Google account and can't be shared like a calendar. So every phone
   that CAN see tagged tasks copies them into a hidden "mirror" event on the family calendar, and
   every phone (whatever account it uses) reads them from there. Ticks made on any phone travel
   through the mirror, and a phone with access to that Google account ticks them off in Google Tasks.
   A task tagged for two kids is ticked off in Google once both have done it.
   Titles and dates come from Google Tasks; they're edited there, not in the app. */
const MIRROR_TITLE = '📚 Homework Hustle Google Tasks (please don’t delete)';
const packG = i => i.deleted ? [i.id, 0, i.updatedAt || nowISO()]
  : [i.id, 1, i.updatedAt || '', i.who, i.type, i.title, i.subject || '', i.date, (i.notes || '').slice(0, 200), i.done ? 1 : 0, i.doneAt || '', i.gtask.list, i.gtask.id];
const unpackG = a => a[1] === 0 ? { id: a[0], deleted: true, updatedAt: a[2], gtask: { list: '', id: '' } }
  : { id: a[0], updatedAt: a[2], who: a[3], type: a[4], title: a[5], subject: a[6], date: a[7], notes: a[8], done: !!a[9], doneAt: a[10] || null,
      gtask: { list: a[11], id: a[12] }, time: '', duration: 30, repeat: 'none', days: [], parentId: '', doneDates: [], dirty: false };

async function syncTasksMirror() {
  const evs = await listAll({ sharedExtendedProperty: 'jqTasks=1' });
  const ev = evs.find(e => e.status !== 'cancelled');
  let remote = [];
  if (ev) { try { remote = (JSON.parse(ev.description || '{}').t || []).map(unpackG); } catch (e) { remote = []; } }
  for (const r of remote) {
    const idx = S.items.findIndex(i => i.id === r.id);
    if (idx < 0) S.items.push(r);
    else if ((r.updatedAt || '') > (S.items[idx].updatedAt || '')) S.items[idx] = r;
  }
  bankXP();
  // tidy: forget tombstones after 30 days and finished tasks after 21 days (their XP stays in the bank)
  const cut30 = new Date(Date.now() - 30 * 864e5).toISOString(), cut21 = new Date(Date.now() - 21 * 864e5).toISOString();
  S.items = S.items.filter(i => !i.gtask || !(i.deleted ? (i.updatedAt || '') < cut30 : (i.done && (i.doneAt || i.updatedAt || '') < cut21)));
  save('items');
  const payload = JSON.stringify({ v: 1, t: S.items.filter(i => i.gtask && !i.sample).map(packG) });
  if (ev && ev.description === payload) return;
  if (!ev && payload === '{"v":1,"t":[]}') return;
  const body = JSON.stringify({ summary: MIRROR_TITLE, description: payload, start: { date: '2020-01-01' }, end: { date: '2020-01-02' },
    transparency: 'transparent', extendedProperties: { shared: { jqTasks: '1' } } });
  if (ev) await api(`${calPath()}/events/${encodeURIComponent(ev.id)}`, { method: 'PUT', body });
  else await api(`${calPath()}/events`, { method: 'POST', body });
}

async function syncGoogleTasks() {
  const lists = []; let lp = '';
  do {
    const r = await api(`${GTASKS}/users/@me/lists?maxResults=100${lp ? '&pageToken=' + encodeURIComponent(lp) : ''}`);
    lists.push(...(r.items || [])); lp = r.nextPageToken;
  } while (lp);
  const listIds = new Set(lists.map(l => l.id));
  S.diag.lists = lists.length; S.diag.found = 0; S.diag.tagged = []; S.diag.untagged = [];
  const seen = new Set(), t0 = todayStr();
  let added = 0;
  for (const L of lists) {
    let tp = '';
    do {
      const q = new URLSearchParams({ showCompleted: 'true', showHidden: 'true', maxResults: '100' });
      if (tp) q.set('pageToken', tp);
      const r = await api(`${GTASKS}/lists/${encodeURIComponent(L.id)}/tasks?${q}`);
      for (const t of r.items || []) {
        if (t.deleted) continue;
        const hits = peopleIn(t.title || '');
        if (t.status !== 'completed') S.diag.found++;
        if (!hits.length) { if (t.status !== 'completed' && S.diag.untagged.length < 8) S.diag.untagged.push(t.title || ''); continue; }
        if (S.diag.tagged.length < 30) S.diag.tagged.push(`${t.title} → ${hits.map(h => h.p.name).join(' + ')}${t.status === 'completed' ? ' (done)' : ''}`);
        if (t.status === 'completed' && t.completed && Date.now() - new Date(t.completed) > 21 * 864e5) continue;
        const clean = cleanTitle(t.title);
        const ids = hits.map(({ p }) => 'gt_' + t.id + (hits.length > 1 ? '_' + p.id : ''));
        ids.forEach(id => seen.add(id));
        const locals = ids.map(id => { const l = S.items.find(i => i.id === id); return l && !l.deleted ? l : null; });
        const content = (p, l) => {
          const subject = findSubject(p, clean);
          return { who: p.id, type: guessType(t.title, false), title: stripSubject(clean, subject) || 'Task', subject,
            date: t.due ? t.due.slice(0, 10) : (l && (l.done || l.date >= t0) ? l.date : t0),
            notes: (t.notes || '').trim(), time: '', duration: 30, repeat: 'none', days: [], parentId: '', doneDates: [],
            gtask: { list: L.id, id: t.id } };
        };
        let remoteDone = t.status === 'completed';
        const newest = locals.filter(Boolean).map(l => l.updatedAt || '').sort().pop() || '';
        if (locals.every(Boolean) && newest > (t.updated || '')) {
          // a tick made in the app (on any phone) is newer than Google: send it to Google Tasks
          const want = locals.every(l => l.done);
          if (want !== remoteDone) {
            await api(`${GTASKS}/lists/${encodeURIComponent(L.id)}/tasks/${encodeURIComponent(t.id)}`, { method: 'PATCH',
              body: JSON.stringify(want ? { status: 'completed' } : { status: 'needsAction', completed: null }) });
          }
          hits.forEach(({ p }, k) => Object.assign(locals[k], content(p, locals[k])));
        } else {
          // Google is newer (or the task is new): take Google's version
          hits.forEach(({ p }, k) => {
            const l = locals[k];
            const done = remoteDone || (hits.length > 1 && l ? l.done : false); // shared task: keep each kid's own tick until both are done
            const item = { ...(l || {}), ...content(p, l), id: ids[k], done,
              doneAt: done ? ((l && l.doneAt) || t.completed || nowISO()) : null, updatedAt: t.updated || nowISO(), dirty: false };
            delete item.deleted;
            const idx = S.items.findIndex(i => i.id === ids[k]);
            if (idx >= 0) S.items[idx] = item; else S.items.push(item);
            if (!l) added++;
          });
        }
      }
      tp = r.nextPageToken;
    } while (tp);
  }
  bankXP();
  // tasks deleted (or long finished) in this Google account: leave a tombstone so other phones drop them too
  S.items = S.items.map(i => (i.gtask && !i.deleted && listIds.has(i.gtask.list) && !seen.has(i.id))
    ? { id: i.id, deleted: true, updatedAt: nowISO(), gtask: { list: '', id: '' } } : i);
  save('items');
  return added;
}
async function pullItems() {
  const evs = await listAll({ sharedExtendedProperty: 'jqApp=1' });
  const seen = new Set();
  let split = 0;
  for (const ev of evs) {
    const x = ev.extendedProperties && ev.extendedProperties.shared;
    if (!x || !x.jqId || ev.status === 'cancelled') continue;
    seen.add(x.jqId);
    split += await splitShared(ev, x);
    const idx = S.items.findIndex(i => i.id === x.jqId);
    const local = S.items[idx];
    const remote = eventToItem(ev);
    if (!local) S.items.push(remote);
    else if (!local.dirty || ev.updated > local.updatedAt) S.items[idx] = remote;
  }
  bankXP();
  // anything that was on the calendar before but got deleted there
  S.items = S.items.filter(i => !(i.gcalId && !i.dirty && !seen.has(i.id)));
  save('items');
  return split;
}
/* An event tagged with more than one family emoji (e.g. "🐍🐒 Science project") is shared:
   the event stays with the first person, and everyone else gets their own copy of the task
   (its own check-off, XP and calendar entry). */
async function splitShared(ev, x) {
  const sum = ev.summary || '';
  const others = kids().filter(p => p.id !== x.jqWho && emojisFor(p).some(e => sum.includes(e) && !(x.jqTitle || '').includes(e)));
  if (!others.length) return 0;
  for (const o of others) {
    const copy = eventToItem({ ...ev, recurrence: ev.recurrence, extendedProperties: { shared: {
      ...x, jqId: uid(), jqWho: o.id, jqParent: '',
      jqSubj: (o.subjects || []).some(sj => sj.toLowerCase() === (x.jqSubj || '').toLowerCase()) ? x.jqSubj : '' } } });
    copy.gcalId = null; copy.dirty = true; copy.updatedAt = nowISO();
    S.items.push(copy);
  }
  let rest = sum;
  others.forEach(o => emojisFor(o).forEach(e => { rest = rest.split(e).join(''); }));
  rest = rest.replace(/\s+/g, ' ').trim();
  const r = await api(`${calPath()}/events/${encodeURIComponent(ev.id)}`, { method: 'PATCH', body: JSON.stringify({ summary: rest }) });
  ev.summary = rest; if (r && r.updated) ev.updated = r.updated;
  return others.length;
}
async function pushItems() {
  for (const it of [...S.items]) {
    if (it.sample || it.gtask || !it.dirty) continue;
    try {
      if (it.deleted) {
        if (it.gcalId) await api(`${calPath()}/events/${encodeURIComponent(it.gcalId)}`, { method: 'DELETE' });
        S.items = S.items.filter(i => i !== it);
        continue;
      }
      const body = JSON.stringify(itemToEvent(it));
      let ev;
      if (it.gcalId) {
        try { ev = await api(`${calPath()}/events/${encodeURIComponent(it.gcalId)}`, { method: 'PUT', body }); }
        catch (e) { if (e.status === 404 || e.status === 410) ev = await api(`${calPath()}/events`, { method: 'POST', body }); else throw e; }
      } else ev = await api(`${calPath()}/events`, { method: 'POST', body });
      it.gcalId = ev.id; it.updatedAt = ev.updated; it.dirty = false;
    } catch (e) {
      if (e.message === 'AUTH') throw e;
      console.warn('Could not send', it.title, e);
    }
  }
  save('items');
}
/* Level Up tips + family settings live in one hidden "app data" event (dated 2020-01-01). */
const META_TITLE = '📚 Homework Hustle app data (please don’t delete)';
async function syncMeta() {
  const evs = await listAll({ sharedExtendedProperty: 'jqMeta=1' });
  const ev = evs.find(e => e.status !== 'cancelled');
  let remote = {};
  if (ev) { try { remote = JSON.parse(ev.description || '{}'); } catch (e) { remote = {}; } }
  const map = new Map();
  for (const t of remote.tips || []) map.set(t.id, t);
  for (const t of S.tips) {
    if (t.sample) continue;
    const r = map.get(t.id);
    if (!r || (t.updatedAt || '') > (r.updatedAt || '')) map.set(t.id, t);
  }
  S.tips = [...S.tips.filter(t => t.sample), ...map.values()];
  if (remote.people && (remote.peopleUpdated || 0) > (S.peopleUpdated || 0)) { S.people = remote.people; S.peopleUpdated = remote.peopleUpdated; }
  // XP bank: keep every phone's banked tasks (except ones un-ticked on a task this phone still has)
  bankXP();
  for (const [k, e] of Object.entries(remote.bank || {})) if (!S.bank[k] && Array.isArray(e) && bankStillDone(k, e)) S.bank[k] = e;
  // one-time gift (Dec 2026): XP lost before the bank existed — top each kid back up to level 4.
  // Worked out once by the first synced device and shared, so every screen shows the same level.
  if (S.gcal.lastSync) for (const k of kids()) {
    const key = 'bonus-lvl4-' + k.id;
    if (S.bank[key]) continue;
    const need = Math.max(0, 3 * XP_PER_LEVEL - stats(k.id).xp);
    S.bank[key] = ['bonus', k.id, 'bonus', todayStr(), '', 0, need];
  }
  save('tips', 'people', 'peopleUpdated', 'bank');
  const payload = JSON.stringify({ v: 1, tips: S.tips.filter(t => !t.sample), people: S.people, peopleUpdated: S.peopleUpdated, bank: S.bank });
  if (ev && ev.description === payload && ev.summary === META_TITLE) return;
  const body = JSON.stringify({
    summary: META_TITLE, description: payload,
    start: { date: '2020-01-01' }, end: { date: '2020-01-02' }, transparency: 'transparent',
    extendedProperties: { shared: { jqMeta: '1' } },
  });
  if (ev) await api(`${calPath()}/events/${encodeURIComponent(ev.id)}`, { method: 'PUT', body });
  else await api(`${calPath()}/events`, { method: 'POST', body });
}
async function pullFamilyEvents() {
  const t = todayStr();
  const evs = await listAll({ singleEvents: 'true', orderBy: 'startTime',
    timeMin: parseD(addDays(t, -35)).toISOString(), timeMax: parseD(addDays(t, 120)).toISOString() });
  S.events = evs.filter(e => e.status !== 'cancelled' && !(e.extendedProperties && e.extendedProperties.shared &&
    (e.extendedProperties.shared.jqApp || e.extendedProperties.shared.jqMeta || e.extendedProperties.shared.jqTasks))).map(e => {
    if (e.start.date) return { id: e.id, title: e.summary || '(busy)', date: e.start.date, endDate: addDays(e.end.date, -1), time: '', duration: 0, location: e.location || '', link: e.htmlLink || '', color: e.colorId || '' };
    const s = new Date(e.start.dateTime), en = new Date(e.end.dateTime);
    return { id: e.id, title: e.summary || '(busy)', date: zds(s), endDate: zds(s), time: zhm(s), duration: Math.round((en - s) / 60000), location: e.location || '', link: e.htmlLink || '', color: e.colorId || '' };
  });
  save('events');
  try { const c = await api(`/users/me/calendarList/${encodeURIComponent(S.gcal.calendarId)}`); if (c && c.backgroundColor) { S.gcal.calColor = c.backgroundColor; save('gcal'); } } catch (e) { }
}
async function findCalendars() {
  readGoogleInputs();
  if (!S.gcal.clientId && !PROXY()) { toast('Paste your sync link and key first'); return; }
  try {
    await getToken(true);
    const r = await api('/users/me/calendarList?minAccessRole=writer');
    const opts = (r.items || []).map(c => `<option value="${esc(c.id)}" ${c.id === S.gcal.calendarId ? 'selected' : ''}>${esc(c.summaryOverride || c.summary)}${c.primary ? ' (main)' : ''}</option>`).join('');
    $('#calPick').innerHTML = `<label class="l" for="g-pick">Pick your shared calendar</label><select id="g-pick" onchange="document.getElementById('g-cal').value=this.value"><option value="">— choose —</option>${opts}</select>`;
  } catch (e) { toast('⚠️ ' + esc(e.message), 6000); }
}
function readGoogleInputs() {
  const px = $('#g-proxy'), pk = $('#g-key');
  // the whole setup link can be pasted into the "sync link" box (handy in iPhone home-screen apps)
  const sm = px && px.value.match(/#setup=([A-Za-z0-9+/]+)/);
  if (sm) {
    try { const d = JSON.parse(decodeURIComponent(escape(atob(sm[1])))); px.value = d.p; if (pk) pk.value = d.k; const kc = $('#g-cal'); if (kc) kc.value = d.c; } catch (e) { }
  }
  if (px) S.gcal.proxy = px.value.trim().replace(/[.,;)\s]+$/, '');
  if (S.gcal.proxy && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec$/.test(S.gcal.proxy)) {
    toast('⚠️ That sync link isn’t complete. Paste the full /exec address from Apps Script, or the whole setup link.', 6000);
    S.gcal.proxy = ''; if (px) px.focus();
  }
  if (pk) S.gcal.proxyKey = pk.value.trim();
  if (PROXY()) S.gcal.consented = true;
  const c = $('#g-client'), k = $('#g-cal');
  if (c) S.gcal.clientId = c.value.trim();
  if (k) S.gcal.calendarId = k.value.trim();
  save('gcal');
}

/* =========================================================
   SAMPLE DATA (never synced to Google)
   ========================================================= */
function addSamples() {
  const t = todayStr(), mk = (o) => ({ id: uid(), time: '', duration: 30, repeat: 'none', days: [], notes: '', subject: '', parentId: '',
    done: false, doneAt: null, doneDates: [], sample: true, updatedAt: nowISO(), ...o });
  const lab = mk({ who: 'jacob', type: 'homework', title: 'Lab report: plant cells', subject: 'Science', date: addDays(t, 2), notes: 'Include a labelled diagram' });
  const items = [
    lab,
    mk({ who: 'jacob', type: 'work', title: lab.title, subject: 'Science', date: t, time: '16:30', duration: 45, parentId: lab.id }),
    mk({ who: 'jacob', type: 'homework', title: 'Sketchbook: 3 still-life drawings', subject: 'Visual Arts', date: addDays(t, 4) }),
    mk({ who: 'jacob', type: 'homework', title: 'Study vocab list 6', subject: 'French', date: addDays(t, 1), done: true, doneAt: nowISO() }),
    mk({ who: 'jacob', type: 'homework', title: 'Read chapter 5', subject: 'English', date: t }),
    mk({ who: 'jacob', type: 'chore', title: 'Empty the dishwasher', date: addDays(t, -6), repeat: 'daily', doneDates: [addDays(t, -2), addDays(t, -1)] }),
    mk({ who: 'jacob', type: 'lesson', title: 'Swim lesson', date: addDays(t, -7), time: '18:00', duration: 60, repeat: 'weekly', days: [2, 4] }),
    mk({ who: 'james', type: 'homework', title: 'Spelling words', subject: 'English', date: addDays(t, 1) }),
    mk({ who: 'james', type: 'homework', title: 'Bug poster', subject: 'Science', date: addDays(t, 5) }),
    mk({ who: 'james', type: 'chore', title: 'Make my bed', date: addDays(t, -6), repeat: 'daily', doneDates: [addDays(t, -1)] }),
    mk({ who: 'james', type: 'chore', title: 'Feed the fish', date: t, time: '07:30', duration: 15, repeat: 'weekdays' }),
    mk({ who: 'james', type: 'lesson', title: 'Piano lesson', date: addDays(t, -7), time: '17:00', duration: 45, repeat: 'weekly', days: [3] }),
    mk({ who: 'mom', type: 'chore', title: 'Sign field-trip form', date: t }),
  ];
  S.items.push(...items);
  const tip = (subject, text) => ({ id: uid(), who: 'jacob', subject, text, kind: 'tip', doneDates: [], sample: true, updatedAt: nowISO() });
  S.tips.push(tip('Science', 'Show every step in my lab reports'), tip('Science', 'Review my notes for 10 min after class'),
    tip('Visual Arts', 'Sketch for 10 minutes every day'), { ...tip('Science', 'Get a B or better this term'), kind: 'goal' });
  save('items', 'tips');
}

/* =========================================================
   ACTIONS (every button has data-act="...")
   ========================================================= */
const ACT = {
  nav: el => { S.view = el.dataset.v; closeSheet(); render(); scrollTo(0, 0); },
  scope: el => { S.scope = el.dataset.v; save('scope'); render(); },
  switch: () => openSwitch(false),
  pickMe: el => {
    const first = !S.me;
    S.me = el.dataset.v; save('me');
    S.scope = person(S.me).kid ? 'me' : 'all'; save('scope');
    S.lvlKid = null; S.badgeWho = null;
    closeSheet(); render();
    if (first && !store.get('welcomed', false)) {
      store.set('welcomed', true);
      if (!S.items.length) openSheet(`<h2>🌱 Want to see an example?</h2><p>I can add a few sample tasks so you can try checking things off and see how it works. You can remove them any time in ⚙️ Settings.</p>
        <div class="btn-row"><button class="btn" data-act="closeSheet">Start empty</button><button class="btn primary" data-act="samples">Yes, add samples</button></div>`);
    } else checkRewards(S.me, false);
  },
  samples: () => { addSamples(); closeSheet(); S.people.forEach(p => checkRewards(p.id, true)); render(); toast('Sample tasks added! Try checking one off ✅'); },
  clearSamples: () => { S.items = S.items.filter(i => !i.sample); S.tips = S.tips.filter(t => !t.sample); save('items', 'tips'); closeSheet(); render(); toast('Samples removed 🧽'); },
  toggle: el => {
    if (S.display) { kJustDone[el.dataset.id] = Date.now(); setTimeout(() => { if (S.display) render(); }, 2600); } const keep = el.dataset.keep, close = el.dataset.close; toggleDone(el.dataset.id, el.dataset.d);
    if (close) closeSheet(); else if (keep && F === null && P === null) { const s = S.items.find(i => i.id === el.dataset.id); if (s && s.parentId) openItem(s.parentId); } },
  open: el => openItem(el.dataset.id, el.dataset.d),
  openEvent: el => { const e = S.events.find(x => x.id === el.dataset.id); if (e && e.link) window.open(e.link, '_blank', 'noopener'); },
  add: () => { if (S.view === 'levelup') { toast('Type a tip in a subject box below 👇'); return; } openAdd(S.view === 'calendar' ? { date: S.calDay } : {}); },
  edit: el => openEdit(el.dataset.id),
  del: el => askConfirm('Delete this task for good?', '🗑️ Delete', () => deleteItem(el.dataset.id)),
  delWork: el => { const id = el.dataset.id, parent = el.dataset.parent; deleteItem(id); openItem(parent); },
  confirmYes: () => { const cb = askConfirm.cb; askConfirm.cb = null; closeSheet(); cb && cb(); },
  closeSheet: () => closeSheet(),
  fset: el => { readForm(); const k = el.dataset.k; let v = el.dataset.v;
    if (k === 'type' && v === 'homework' && F.type !== 'homework' && F.date === todayStr()) F.date = addDays(todayStr(), 1);
    F[k] = v; if (k === 'who') { const p = person(v); if (F.subject && !p.subjects.includes(F.subject)) F.subject = ''; }
    renderForm(); },
  fday: el => { readForm(); const d = +el.dataset.v; F.days = F.days.includes(d) ? F.days.filter(x => x !== d) : [...F.days, d].sort(); renderForm(); },
  saveItem: () => saveItem(),
  plan: el => openPlan({ hwId: el.dataset.id }),
  slot: el => openPlan({ date: S.calDay, time: el.dataset.t }),
  pset: el => { readPlan(); const k = el.dataset.k; P[k] = k === 'duration' ? +el.dataset.v : el.dataset.v; if (k === 'who') P.hwId = null; renderPlan(); },
  savePlan: () => savePlan(),
  addFromPlan: () => { readPlan(); const pre = { date: P.date, time: P.time, type: 'chore', who: P.who }; closeSheet(); openAdd(pre); },
  filter: el => { S.taskFilter = el.dataset.v; render(); },
  toggleUp: () => { S.showUp = !S.showUp; render(); },
  homeMode: el => { S.homeMode = el.dataset.v; render(); },
  toggleDoneList: () => { S.showDone = !S.showDone; save('showDone'); render(); },
  pickDay: el => { S.calDay = el.dataset.d; S.calMonth = S.calDay.slice(0, 7); render(); },
  month: el => { const [y, m] = S.calMonth.split('-').map(Number); const d = new Date(y, m - 1 + +el.dataset.v, 1); S.calMonth = ds(d).slice(0, 7); render(); },
  lvlKid: el => { S.lvlKid = el.dataset.v; render(); },
  badgeWho: el => { S.badgeWho = el.dataset.v; render(); },
  tip: el => toggleTip(el.dataset.id),
  addTip: el => {
    const s = el.dataset.v, inp = document.getElementById('tip-' + s.replace(/\W/g, '_'));
    const text = inp && inp.value.trim();
    if (!text) { toast('Type the tip first ✏️'); inp && inp.focus(); return; }
    S.tips.push({ id: uid(), who: S.lvlKid, subject: s, text, kind: 'tip', doneDates: [], updatedAt: nowISO() });
    save('tips'); render(); scheduleSync(); toast('Tip added! 🚀');
  },
  delTip: el => askConfirm('Remove this tip?', 'Remove', () => {
    const t = S.tips.find(x => x.id === el.dataset.id); if (t) { t.deleted = true; t.updatedAt = nowISO(); } save('tips'); render(); scheduleSync(); }),
  editGoal: el => {
    const s = el.dataset.v, g = goalFor(S.lvlKid, s);
    openSheet(`<h2>🎯 ${esc(s)} goal</h2><p class="muted">What are you aiming for? e.g. “Get a B by report cards”</p>
      <input type="text" id="goalText" value="${esc(g ? g.text : '')}" maxlength="120">
      <div class="btn-row"><button class="btn primary" data-act="saveGoal" data-v="${esc(s)}">Save goal</button></div>`);
    setTimeout(() => $('#goalText')?.focus(), 50);
  },
  saveGoal: el => {
    const s = el.dataset.v, text = $('#goalText').value.trim();
    let g = goalFor(S.lvlKid, s);
    if (g) { if (text) g.text = text; else g.deleted = true; g.updatedAt = nowISO(); }
    else if (text) S.tips.push({ id: uid(), who: S.lvlKid, subject: s, text, kind: 'goal', doneDates: [], updatedAt: nowISO() });
    save('tips'); closeSheet(); render(); scheduleSync();
  },
  focus: el => {
    const k = person(S.lvlKid), s = el.dataset.v;
    k.focus = k.focus.includes(s) ? k.focus.filter(x => x !== s) : [...k.focus, s];
    S.peopleUpdated = Date.now(); save('people', 'peopleUpdated'); render(); scheduleSync();
  },
  settings: () => openSettings(),
  saveFamily: () => {
    for (const p of kids()) {
      const e = $('#pe-' + p.id).value.trim(), n = $('#pn-' + p.id).value.trim(), s = $('#ps-' + p.id);
      if (e) p.emoji = e; if (n) p.name = n;
      if (s) { p.subjects = s.value.split(',').map(x => x.trim()).filter(Boolean); p.focus = p.focus.filter(f => p.subjects.includes(f)); }
    }
    S.peopleUpdated = Date.now(); save('people', 'peopleUpdated'); render(); scheduleSync(); toast('Family saved ✅');
  },
  pasteSetup: async () => {
    let txt = '';
    try { txt = await navigator.clipboard.readText(); } catch (e) { }
    const m = (txt || '').match(/#setup=([A-Za-z0-9+/]+)/);
    if (!m) { toast('No setup link copied yet. Copy the whole link first, then tap Paste again', 5000); return; }
    try {
      const d = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
      if (!d.p || !d.k || !d.c) throw new Error('incomplete');
      Object.assign(S.gcal, { proxy: d.p, proxyKey: d.k, calendarId: d.c, consented: true }); save('gcal');
      closeSheet(); toast('✨ Set up! Syncing…', 3000); sync(true);
    } catch (e) { toast('That link looks incomplete. Copy the whole setup link and try again', 5000); }
  },
  copySetup: () => {
    const link = setupLink();
    const out = $('#setupOut');
    if (out) out.innerHTML = `<p class="help">Open this link on each phone or iPad (send it by text or email). It sets up sync in one tap. Keep it private, since it gives access to your calendar.</p><textarea readonly style="font-size:.75rem;min-height:90px" onclick="this.select()">${esc(link)}</textarea>`;
    try { navigator.clipboard.writeText(link).then(() => toast('📋 Setup link copied'), () => { }); } catch (e) { }
  },
  saveGoogle: () => { readGoogleInputs(); if (!gcalReady()) { toast('Fill in both boxes first'); return; } closeSheet(); sync(true); },
  findCals: () => findCalendars(),
  disconnect: () => askConfirm('Stop syncing on this device? Your tasks stay here and on Google Calendar.', 'Turn off', () => {
    if (gToken && window.google && google.accounts) try { google.accounts.oauth2.revoke(gToken, () => { }); } catch (e) { }
    gToken = null; try { sessionStorage.removeItem('jq.token'); } catch (e) { }
    S.gcal = { clientId: S.gcal.clientId, calendarId: '', lastSync: null, consented: false, proxy: '', proxyKey: '' }; save('gcal'); setSync('off'); render();
  }),
  sync: () => sync(true),
  export: () => {
    const data = JSON.stringify({ app: 'homework-hustle', v: 1, exported: nowISO(), people: S.people, items: S.items, tips: S.tips }, null, 1);
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      a.download = `homework-hustle-backup-${todayStr()}.json`; document.body.appendChild(a); a.click(); a.remove();
      toast('Backup downloaded 💾');
    } catch (e) {
      navigator.clipboard && navigator.clipboard.writeText(data).then(() => toast('Backup copied to clipboard 📋'), () => toast('Could not save backup'));
    }
  },
  doUpdate: () => { location.replace(location.pathname + '?v=' + encodeURIComponent(checkUpdate.latest || Date.now())); },
  reset: () => askConfirm('This erases all tasks, tips and badges <b>on this device</b>. (Anything already on Google Calendar stays there.)', 'Erase', () => {
    store.clear(); try { sessionStorage.clear(); } catch (e) { } location.reload(); }),
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  if (el.tagName === 'A' || el.tagName === 'BUTTON') e.preventDefault();
  e.stopPropagation();
  fn(el, e);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#sheetWrap').classList.contains('open')) closeSheet();
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.enter) { e.preventDefault(); ACT[e.target.dataset.enter](e.target); }
});
document.addEventListener('change', e => {
  if (e.target.id !== 'planFile' || !e.target.files[0]) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if ((d.app !== 'homework-hustle' && d.app !== 'jungle-quest') || d.kind !== 'plan' || !Array.isArray(d.items)) throw new Error('not a plan file');
      const have = new Set(S.items.filter(i => !i.deleted && i.planKey).map(i => i.planKey));
      let added = 0;
      d.items.forEach(x => {
        if (!x || !x.title || !x.date || (x.planKey && have.has(x.planKey))) return;
        const it = { id: uid(), who: S.people.some(p => p.id === x.who) ? x.who : kids()[0].id, type: TYPES[x.type] ? x.type : 'homework',
          title: String(x.title).slice(0, 120), subject: x.subject || '', date: x.date, time: x.time || '', duration: +x.duration || 30,
          repeat: 'none', days: [], notes: String(x.notes || '').slice(0, 1000), parentId: '', planKey: x.planKey || '',
          done: false, doneAt: null, doneDates: [], createdAt: nowISO() };
        touch(it); S.items.push(it); added++;
      });
      save('items'); closeSheet(); render(); scheduleSync();
      toast(added ? `Added ${added} tasks from “${esc(d.name || 'the plan')}” 🎉` : 'Those tasks are already here 👍', 4200);
    } catch (err) { toast('⚠️ That file didn’t work: ' + esc(err.message)); }
  };
  r.readAsText(e.target.files[0]);
  e.target.value = '';
});
document.addEventListener('change', e => {
  if (e.target.id !== 'importFile' || !e.target.files[0]) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if (d.app !== 'homework-hustle' && d.app !== 'jungle-quest') throw new Error('not a Homework Hustle backup');
      S.people = d.people || S.people; S.items = d.items || []; S.tips = d.tips || [];
      S.items.forEach(i => { i.dirty = true; });
      S.peopleUpdated = Date.now();
      save('people', 'items', 'tips', 'peopleUpdated'); closeSheet(); render(); scheduleSync(); toast('Backup restored ✅');
    } catch (err) { toast('⚠️ That file didn’t work: ' + esc(err.message)); }
  };
  r.readAsText(e.target.files[0]);
});

/* =========================================================
   START
   ========================================================= */
function setupLink() {
  const data = btoa(unescape(encodeURIComponent(JSON.stringify({ p: S.gcal.proxy, k: S.gcal.proxyKey, c: S.gcal.calendarId }))));
  return location.origin + location.pathname + '#setup=' + data.replace(/=+$/, '');
}
function readSetupLink() {
  const m = location.hash.match(/^#setup=(.+)$/);
  if (!m) return;
  try {
    const d = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
    if (d.p && d.k && d.c) {
      Object.assign(S.gcal, { proxy: d.p, proxyKey: d.k, calendarId: d.c, consented: true }); save('gcal');
      setTimeout(() => toast('✨ Automatic sync is set up on this device', 4000), 800);
    }
  } catch (e) { }
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
}
function start() {
  readSetupLink();
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('display') === '1') { S.display = true; save('display'); }
    if (q.get('display') === '0') { S.display = false; save('display'); }
  } catch (e) { }
  if (S.display && !S.me) { S.me = (S.people.find(p => !p.kid) || S.people[0]).id; save('me'); }
  if (S.display) displayBoot();
  // make sure older saved family data has every field
  S.people = S.people.map(p => ({ ...(DEFAULT_PEOPLE.find(d => d.id === p.id) || {}), ...p, subjects: p.subjects || [], focus: p.focus || [] }));
  if (gcalReady()) {
    loadGIS().catch(() => { });
    setSync(hasAuth() ? 'ok' : 'signin');
  }
  if (gcalReady()) setTimeout(seedPlans, 20000); else seedPlans();
  migrateLessons();
  render();
  if (!S.me) { openSwitch(true); return; }
  if (hasAuth() && gcalReady()) sync(false);
  else checkRewards(S.me);
}
/* ---------- built-in plans: added once on every device (phones too) ----------
   Each plan item gets a fixed id, so when Google sync is on every device ends up with the
   same task. Seeded items aren't sent to Google until someone edits or checks them off.
   A device that already has a task with the same person, date and title skips it. */
const PLANS = [
  { key: 'fr-videos-2026-11', items: [{"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: Marie et Médor à Paris #1", "date": "2026-11-30", "notes": "Alice Ayel – watch video 1 of the Marie et Médor à Paris series.\nhttps://www.youtube.com/results?search_query=Alice+Ayel+Marie+et+Medor+a+Paris\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: A1 playlist #1", "date": "2026-12-01", "notes": "French Comprehensible Input – watch video 1 in the A1 playlist.\nhttps://www.youtube.com/playlist?list=PLXweyiR2fMMf-ZrjCNNKWoeq8L6tlSFUV\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French lesson: Greetings (bonjour, ça va ?)", "date": "2026-12-02", "notes": "Learn French with Vincent – pick his video on this topic.\nhttps://www.youtube.com/results?search_query=Learn+French+with+Vincent+greetings\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: Marie et Médor à Paris #2", "date": "2026-12-03", "notes": "Alice Ayel – watch video 2 of the Marie et Médor à Paris series.\nhttps://www.youtube.com/results?search_query=Alice+Ayel+Marie+et+Medor+a+Paris\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: A1 playlist #2", "date": "2026-12-04", "notes": "French Comprehensible Input – watch video 2 in the A1 playlist.\nhttps://www.youtube.com/playlist?list=PLXweyiR2fMMf-ZrjCNNKWoeq8L6tlSFUV\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French lesson: Numbers 1–20", "date": "2026-12-05", "notes": "Learn French with Vincent – pick his video on this topic.\nhttps://www.youtube.com/results?search_query=Learn+French+with+Vincent+numbers\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: Marie et Médor à Paris #3", "date": "2026-12-06", "notes": "Alice Ayel – watch video 3 of the Marie et Médor à Paris series.\nhttps://www.youtube.com/results?search_query=Alice+Ayel+Marie+et+Medor+a+Paris\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: Marie et Médor à Paris #4", "date": "2026-12-07", "notes": "Alice Ayel – watch video 4 of the Marie et Médor à Paris series.\nhttps://www.youtube.com/results?search_query=Alice+Ayel+Marie+et+Medor+a+Paris\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: A1 playlist #3", "date": "2026-12-08", "notes": "French Comprehensible Input – watch video 3 in the A1 playlist.\nhttps://www.youtube.com/playlist?list=PLXweyiR2fMMf-ZrjCNNKWoeq8L6tlSFUV\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French lesson: The verb être (to be)", "date": "2026-12-09", "notes": "Learn French with Vincent – pick his video on this topic.\nhttps://www.youtube.com/results?search_query=Learn+French+with+Vincent+verb+etre\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: Marie et Médor à Paris #5", "date": "2026-12-10", "notes": "Alice Ayel – watch video 5 of the Marie et Médor à Paris series.\nhttps://www.youtube.com/results?search_query=Alice+Ayel+Marie+et+Medor+a+Paris\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: A1 playlist #4", "date": "2026-12-11", "notes": "French Comprehensible Input – watch video 4 in the A1 playlist.\nhttps://www.youtube.com/playlist?list=PLXweyiR2fMMf-ZrjCNNKWoeq8L6tlSFUV\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French lesson: The verb avoir (to have)", "date": "2026-12-12", "notes": "Learn French with Vincent – pick his video on this topic.\nhttps://www.youtube.com/results?search_query=Learn+French+with+Vincent+verb+avoir\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: Marie et Médor à Paris #6", "date": "2026-12-13", "notes": "Alice Ayel – watch video 6 of the Marie et Médor à Paris series.\nhttps://www.youtube.com/results?search_query=Alice+Ayel+Marie+et+Medor+a+Paris\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: Marie et Médor à Paris #7", "date": "2026-12-14", "notes": "Alice Ayel – watch video 7 of the Marie et Médor à Paris series.\nhttps://www.youtube.com/results?search_query=Alice+Ayel+Marie+et+Medor+a+Paris\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: A1 playlist #5", "date": "2026-12-15", "notes": "French Comprehensible Input – watch video 5 in the A1 playlist.\nhttps://www.youtube.com/playlist?list=PLXweyiR2fMMf-ZrjCNNKWoeq8L6tlSFUV\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French lesson: Days of the week & months", "date": "2026-12-16", "notes": "Learn French with Vincent – pick his video on this topic.\nhttps://www.youtube.com/results?search_query=Learn+French+with+Vincent+days+of+the+week+months\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: Marie et Médor à Paris #8", "date": "2026-12-17", "notes": "Alice Ayel – watch video 8 of the Marie et Médor à Paris series.\nhttps://www.youtube.com/results?search_query=Alice+Ayel+Marie+et+Medor+a+Paris\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: A1 playlist #6", "date": "2026-12-18", "notes": "French Comprehensible Input – watch video 6 in the A1 playlist.\nhttps://www.youtube.com/playlist?list=PLXweyiR2fMMf-ZrjCNNKWoeq8L6tlSFUV\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French lesson: Colours", "date": "2026-12-19", "notes": "Learn French with Vincent – pick his video on this topic.\nhttps://www.youtube.com/results?search_query=Learn+French+with+Vincent+colors\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: Marie et Médor à Paris #9", "date": "2026-12-20", "notes": "Alice Ayel – watch video 9 of the Marie et Médor à Paris series.\nhttps://www.youtube.com/results?search_query=Alice+Ayel+Marie+et+Medor+a+Paris\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: Marie et Médor à Paris #10", "date": "2026-12-21", "notes": "Alice Ayel – watch video 10 of the Marie et Médor à Paris series.\nhttps://www.youtube.com/results?search_query=Alice+Ayel+Marie+et+Medor+a+Paris\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: A1 playlist #7", "date": "2026-12-22", "notes": "French Comprehensible Input – watch video 7 in the A1 playlist.\nhttps://www.youtube.com/playlist?list=PLXweyiR2fMMf-ZrjCNNKWoeq8L6tlSFUV\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French lesson: Family members", "date": "2026-12-23", "notes": "Learn French with Vincent – pick his video on this topic.\nhttps://www.youtube.com/results?search_query=Learn+French+with+Vincent+family\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: Marie et Médor à Paris #11", "date": "2026-12-24", "notes": "Alice Ayel – watch video 11 of the Marie et Médor à Paris series.\nhttps://www.youtube.com/results?search_query=Alice+Ayel+Marie+et+Medor+a+Paris\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: A1 playlist #8", "date": "2026-12-25", "notes": "French Comprehensible Input – watch video 8 in the A1 playlist.\nhttps://www.youtube.com/playlist?list=PLXweyiR2fMMf-ZrjCNNKWoeq8L6tlSFUV\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French lesson: Food & ordering", "date": "2026-12-26", "notes": "Learn French with Vincent – pick his video on this topic.\nhttps://www.youtube.com/results?search_query=Learn+French+with+Vincent+food\nWrite down 3 new words!"}, {"who": "jacob", "type": "lesson", "subject": "French", "title": "French video: Marie et Médor à Paris #12", "date": "2026-12-27", "notes": "Alice Ayel – watch video 12 of the Marie et Médor à Paris series.\nhttps://www.youtube.com/results?search_query=Alice+Ayel+Marie+et+Medor+a+Paris\nWrite down 3 new words!"}] },
];
function seedPlans() {
  const seeded = store.get('plansSeeded', []);
  let added = 0;
  for (const pl of PLANS) {
    if (seeded.includes(pl.key)) continue;
    pl.items.forEach((x, n) => {
      const id = `${pl.key}-${n + 1}`;
      if (!S.people.some(p => p.id === x.who)) return;
      if (S.items.some(i => i.id === id || (!i.deleted && i.who === x.who && i.date === x.date && i.title === x.title))) return;
      S.items.push({ id, who: x.who, type: x.type, title: x.title, subject: x.subject || '', date: x.date, time: '', duration: 30,
        repeat: 'none', days: [], notes: x.notes || '', parentId: '', planKey: id, done: false, doneAt: null, doneDates: [],
        createdAt: nowISO(), updatedAt: '2000-01-01T00:00:00.000Z', dirty: false });
      added++;
    });
    seeded.push(pl.key);
  }
  store.set('plansSeeded', seeded);
  if (added) { migrateLessons(); save('items'); render(); }
}
/* ---------- update check: shows a banner when a newer version is published ---------- */
async function checkUpdate() {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const { version } = await r.json();
    if (version && version !== APP_VERSION) { checkUpdate.latest = version; if (S.display) ACT.doUpdate(); else $('#updateBar').hidden = false; }
  } catch (e) { /* offline — try again later */ }
}
setInterval(() => { if (document.visibilityState === 'visible') checkUpdate(); }, 60 * 1000);
setInterval(() => { if (document.visibilityState === 'visible' && hasAuth() && gcalReady()) sync(false); }, 5 * 60 * 1000);
setTimeout(checkUpdate, 3000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  checkUpdate();
  if (!S.me) return;
  if (hasAuth() && gcalReady()) sync(false); else render();
});
/* =========================================================
   KITCHEN DISPLAY (wall touch screen, replaces Dakboard)
   Open with ?display=1 or Settings → Kitchen display.
   ========================================================= */
const WX = c => c === 0 ? ['☀️', 'Clear'] : c <= 2 ? ['🌤️', 'Partly cloudy'] : c === 3 ? ['☁️', 'Cloudy'] : c <= 48 ? ['🌫️', 'Fog']
  : c <= 57 ? ['🌦️', 'Drizzle'] : c <= 67 ? ['🌧️', 'Rain'] : c <= 77 ? ['🌨️', 'Snow'] : c <= 82 ? ['🌧️', 'Showers'] : c <= 86 ? ['🌨️', 'Snow showers'] : ['⛈️', 'Thunderstorms'];

function clockHtml() {
  const n = new Date();
  return `<div class="k-time">${+zhm(n).slice(0, 2)}:${zhm(n).slice(3)}</div><div class="k-date">${n.toLocaleDateString(undefined, { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric' })}</div>`;
}

function weatherHtml() {
  const w = S.weather;
  if (!w || !w.lat) return `<div class="k-wx-empty">⚙️ Add your city in Settings to show the weather</div>`;
  if (!w.data || !w.data.daily || !w.data.daily.precipitation_probability_max) { if (!loadWeather.busy) loadWeather(); return `<div class="k-wx-empty">Loading weather…</div>`; }
  const d = w.data, [ic, txt] = WX(d.current.weather_code);
  const days = d.daily.time.slice(0, 5).map((day, k) => `<div class="k-wx-day"><b>${k ? DAY_SHORT[parseD(day).getDay()] : 'Today'}</b>
    <span class="k-wx-dic">${WX(d.daily.weather_code[k])[0]}</span><small>💧 ${d.daily.precipitation_probability_max[k] ?? 0}%</small>
    <div>${Math.round(d.daily.temperature_2m_max[k])}° <small>${Math.round(d.daily.temperature_2m_min[k])}°</small></div></div>`).join('');
  return `<div class="k-wx-now"><div class="k-wx-temp">${Math.round(d.current.temperature_2m)}°</div><div><div class="k-wx-ic">${ic}</div><div class="k-wx-txt">${txt}</div></div></div>
    <div class="k-wx-days">${days}</div>`;
}

async function loadWeather() {
  const w = S.weather;
  if (!w || !w.lat) return;
  loadWeather.busy = true;
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${w.lat}&longitude=${w.lon}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`);
    if (!r.ok) return;
    w.data = await r.json(); w.at = Date.now(); save('weather');
    const el = $('#kWeather'); if (el) el.innerHTML = weatherHtml();
  } catch (e) { /* offline: keep last forecast */ }
  loadWeather.busy = false;
}
const GCOLORS = { 1: '#7986cb', 2: '#33b679', 3: '#8e24aa', 4: '#e67c73', 5: '#f6bf26', 6: '#f4511e', 7: '#039be5', 8: '#616161', 9: '#3f51b5', 10: '#0b8043', 11: '#d50000' };
const evColor = e => GCOLORS[e.color] || S.gcal.calColor || '#039be5';
function weekHtml() {
  const t = todayStr(), nowM = nowMins();
  let h = '';
  for (let n = 0; n < 7; n++) {
    const d = addDays(t, n), pd = parseD(d);
    const evs = eventsOn(d);
    const allDay = evs.filter(e => !e.time);
    // timed things: family events plus the kids' timed lessons/chores (those live in the app, not as plain events)
    const timed = [...evs.filter(e => e.time).map(e => ({ time: e.time, end: toMins(e.time) + (e.duration || 30), title: e.title, color: evColor(e) })),
      ...live().filter(i => kids().some(k => k.id === i.who) && i.time && occursOn(i, d))
        .map(i => ({ time: i.time, end: toMins(i.time) + (+i.duration || 30), title: `${person(i.who).emoji} ${label(i)}`, color: person(i.who).color, done: isDone(i, d) }))]
      .sort((a, b) => a.time < b.time ? -1 : 1);
    h += `<div class="k-wd ${n === 0 ? 'today' : ''}" style="--dc:${['#c9b8ff', '#a8e6cf', '#ffd3b6', '#fff1a8', '#b5dcff', '#ffc4dd', '#d4c1f5'][pd.getDay()]}">
      <div class="k-wd-h"><span>${DAY_SHORT[pd.getDay()]}</span><b>${pd.getDate()}</b></div>
      ${allDay.map(e => `<div class="k-bar" style="--ec:${evColor(e)}">${esc(e.title)}</div>`).join('')}
      ${timed.map(e => `<div class="k-wev ${(n === 0 && e.end < nowM) || e.done ? 'past' : ''}" style="--ec:${e.color}"><b>${fmtTime(e.time)}</b> ${esc(e.title)}</div>`).join('')}
    </div>`;
  }
  return h;
}

function kRow(it, d) {
  const done = isDone(it, d);
  const late = !isRepeat(it) && !it.done && it.date < todayStr();
  const meta = [it.subject ? `${subjEmoji(it.subject)} ${esc(it.subject)}` : '', it.time ? `⏰ ${fmtTime(it.time)}` : '',
    late ? `<b class="warn">was due ${fmtDay(it.date)}</b>` : ''].filter(Boolean).join(' · ');
  return `<button class="k-task ${done ? 'done' : ''} ${late ? 'late' : ''}" data-act="toggle" data-id="${it.id}" data-d="${d}">
    <span class="k-check">${done ? '✓' : ''}</span><span class="k-tt">${TYPES[it.type].emoji} ${esc(label(it))}${meta ? `<small>${meta}</small>` : ''}</span></button>`;
}
function kidColumn(k) {
  const t = todayStr(), s = stats(k.id);
  const isHw = i => i.type === 'homework' || i.type === 'work';
  const mine = live().filter(i => i.who === k.id);
  const order = (a, b) => (isDone(a, t) - isDone(b, t)) || sortByTime(a, b);
  const late = mine.filter(i => !isRepeat(i) && !i.done && (i.type === 'homework' || i.type === 'chore') && i.date < t);
  const today = mine.filter(i => occursOn(i, t));
  const hw = [...late.filter(isHw), ...today.filter(isHw).sort(order)];
  const after = [...late.filter(i => !isHw(i)), ...today.filter(i => !isHw(i)).sort(order)];
  const tom = mine.filter(i => i.type === 'homework' && !i.done && i.date === addDays(t, 1));
  const left = [...hw, ...after].filter(i => !isDone(i, isRepeat(i) ? t : i.date)).length;
  const dOf = i => isRepeat(i) ? t : i.date;
  // finished items leave the screen (after a short moment to enjoy the tick); a "done" line lets you bring them back to undo
  const showDone = (S.kShowDone || {})[k.id];
  const visible = i => !isDone(i, dOf(i)) || showDone || (kJustDone[i.id] && Date.now() - kJustDone[i.id] < 2500);
  const doneN = [...hw, ...after].filter(i => isDone(i, dOf(i))).length;
  const rows = list => list.filter(visible).map(i => kRow(i, dOf(i))).join('');
  const hwOpen = hw.filter(visible), afterOpen = after.filter(visible);
  return `<section class="k-kid" style="${pStyle(k)}">
    <header class="k-kid-h"><span class="k-pet">${k.emoji}</span><div style="flex:1"><h2>${esc(k.name)}</h2>
      <div class="xpbar"><i style="width:${s.into}%"></i></div>
      <div class="k-kid-s">Lvl ${s.level} · ⭐ ${s.xp} XP · 🔥 ${s.streak}</div></div>
      <div class="k-left">${left ? `<b>${left}</b>to do` : '<b>🎉</b>all done'}</div></header>
    <div class="k-list">
      <div class="k-sec">📚 Homework</div>${hwOpen.length ? rows(hw) : `<div class="k-none">${hw.length ? '🎉 Homework all done!' : 'No homework today'}</div>`}
      <div class="k-sec">🧹 After school</div>${afterOpen.length ? rows(after) : `<div class="k-none">${after.length ? '🎉 All done!' : 'Nothing after school'}</div>`}
      ${doneN ? `<button class="k-donebtn" data-act="kShowDone" data-v="${k.id}">✅ ${doneN} done today · ${showDone ? 'hide' : 'show'}</button>` : ''}
      ${tom.length ? `<div class="k-sec">🌙 Due tomorrow</div>${tom.map(i => `<div class="k-tom">${subjEmoji(i.subject)} ${esc(i.title)}</div>`).join('')}` : ''}
    </div></section>`;
}
const kJustDone = {};
function viewDisplay() {
  const icon = { off: '', ok: '🔄', syncing: '🔄', signin: '🔑', error: '⚠️' }[S.syncState];
  return `<div class="k-grid">
    <header class="k-top">
      <div class="k-brand">📚<b>Homework<br>Hustle</b></div>
      <div class="k-weather" id="kWeather">${weatherHtml()}</div>
      <div class="k-clock" id="kClock">${clockHtml()}</div>
    </header>
    <section class="k-week">${weekHtml()}</section>
    ${kids().map(kidColumn).join('')}
  </div>
  <div class="k-corner">
    ${S.syncState === 'signin' ? '<button class="k-reconnect" data-act="sync">🔑 Tap to reconnect Google</button>' : ''}
    ${icon ? `<button class="icon-btn ${S.syncState === 'syncing' ? 'spin' : ''}" data-act="sync" aria-label="Sync"><span>${icon}</span></button>` : ''}
    <button class="icon-btn" data-act="settings" aria-label="Settings">⚙️</button></div>`;
}

/* keep the wall display awake, current and signed in */
let wakeLock = null, lastSilentAuth = 0, lastDay = todayStr();
async function keepAwake() {
  try { if (S.display && 'wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { }
}
async function keepSignedIn() {
  // Google sign-ins last about an hour. On the kiosk (Chromium started with --disable-popup-blocking)
  // a new one is fetched quietly a few minutes before the old one runs out.
  if (!S.display || !gcalReady() || !S.gcal.consented || PROXY()) return;
  if (gToken && Date.now() < gTokenExp - 5 * 60000) return;
  if (Date.now() - lastSilentAuth < 10 * 60000) return;
  lastSilentAuth = Date.now();
  gToken = null;
  try { await getToken(true); sync(false); } catch (e) { setSync('signin'); render(); }
}
function displayBoot() {
  keepAwake();
  loadWeather();
}
setInterval(() => {
  if (!S.display) return;
  const c = $('#kClock'); if (c) c.innerHTML = clockHtml();
  if (todayStr() !== lastDay) { lastDay = todayStr(); render(); }
}, 15000);
setInterval(() => { if (S.display) { render(); keepSignedIn(); } }, 60000);
setInterval(() => { if (S.display) loadWeather(); }, 30 * 60000);
document.addEventListener('visibilitychange', () => { if (S.display && document.visibilityState === 'visible') keepAwake(); });
window.addEventListener('online', () => { if (hasAuth() && gcalReady()) sync(false); });

Object.assign(ACT, {
  kShowDone: el => { S.kShowDone = S.kShowDone || {}; S.kShowDone[el.dataset.v] = !S.kShowDone[el.dataset.v]; render(); },
  toggleDisplay: () => {
    S.display = !S.display; save('display');
    closeSheet();
    if (S.display) { if (!person(S.me).kid) S.scope = 'all'; displayBoot(); toast('Kitchen display on: ⚙️ in the corner turns it off', 4000); }
    render();
  },
  saveCity: async () => {
    const name = ($('#w-city') || {}).value;
    if (!name || !name.trim()) { S.weather = null; save('weather'); toast('Weather turned off'); render(); return; }
    try {
      const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name.trim())}&count=1&language=en`);
      const g = (await r.json()).results;
      if (!g || !g.length) { toast('Couldn’t find that city. Try another spelling.'); return; }
      S.weather = { name: `${g[0].name}${g[0].admin1 ? ', ' + g[0].admin1 : ''}`, lat: g[0].latitude, lon: g[0].longitude };
      save('weather'); toast(`🌤️ Weather set to ${esc(S.weather.name)}`); $('#w-city').value = S.weather.name;
      await loadWeather(); render();
    } catch (e) { toast('Couldn’t look up the city right now'); }
  },
});

bankXP(); // bank XP for finished tasks already on this device
start();
