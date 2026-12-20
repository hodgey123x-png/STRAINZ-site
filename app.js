/* STRAINZ front end. No build step needed.
   Talks to Supabase with the public (anon) key only. All access is controlled by
   row-level security in supabase/schema.sql, so this file contains no secrets. */
(() => {
'use strict';
const CFG = window.STRAINZ_CONFIG || {};
const OK = !!CFG.SUPABASE_URL && !!CFG.SUPABASE_ANON_KEY && !/YOUR-/.test(CFG.SUPABASE_URL + CFG.SUPABASE_ANON_KEY);
const remembered = () => { try { return localStorage.getItem('strainz.remember') !== 'no'; } catch { return true; } };
const authStore = {
  getItem(k) { try { return localStorage.getItem(k) ?? sessionStorage.getItem(k); } catch { return null; } },
  setItem(k, v) { try { if (remembered()) { localStorage.setItem(k, v); sessionStorage.removeItem(k); } else { sessionStorage.setItem(k, v); localStorage.removeItem(k); } } catch { /* storage blocked */ } },
  removeItem(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch { /* storage blocked */ } },
};
const sb = OK && window.supabase ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { global: { fetch: (u, o) => fetch(u, { ...o, cache: 'no-store' }) }, auth: { storage: authStore } }) : null;
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = v => (v == null ? null : Number(v));
const fmtD = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const okMail = e => /^[^\s@.][^\s@]*@[^\s@.]+(\.[^\s@.]+)+$/.test(e) && !/\.\./.test(e) && /\.[A-Za-z]{2,}$/.test(e);
const stars = r => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));
const hash = s => [...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0);
const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } } };
const imgUrl = path => `${CFG.SUPABASE_URL}/storage/v1/object/public/photos-public/${String(path).split('/').map(encodeURIComponent).join('/')}`;
const addMonths = (d, m) => { const x = new Date(d); x.setMonth(x.getMonth() + m); return x; };
// One review per product per member every REVIEW_GAP_DAYS days (the database enforces the same gap).
const REVIEW_GAP_DAYS = 7, nextReview = d => new Date(new Date(d).getTime() + REVIEW_GAP_DAYS * 864e5);

const S = { session: null, user: null, profile: null, products: [], cults: [], formats: [], effects: [], levels: [], act: {}, prices: {}, sphoto: {}, smood: {}, favs: new Set(), tried: new Set(), consents: new Set(), pts: { approved: 0, pending: 0 }, cmp: [], ex: { q: '', fmts: [], sizes: [], cults: [], tastes: [], bals: [], min: 0, sort: 'reviews' }, tab: 'reviews' };
S.ptags = {}; S.snotes = {};
const A = {}, F = {}, I = {}, CH = {};
A.reload = () => location.reload();
const isStaff = () => !!S.profile && ['moderator', 'admin'].includes(S.profile.role);
const q = async p => { const { data, error } = await p; if (error) throw error; return data; };
const why = (e, d) => (e && /rate_limited/.test(e.message || '') ? e.hint || 'You have done that a lot recently. Please try again later.' : d);
const fail = e => { console.error(e); toast(why(e, 'Something went wrong. Please try again.')); };

/* ---------- UI helpers ---------- */
function toast(t) { let e = $('#toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.className = 'toast'; e.setAttribute('role', 'status'); document.body.append(e); } e.textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => e.remove(), 3200); }
function modal(html) { $('#overlay').innerHTML = `<div class="gate" data-a="closeBg"><div class="panel modal" role="dialog" aria-modal="true"><button class="x" data-a="close" aria-label="Close">×</button>${html}</div></div>`; const f = $('#overlay input, #overlay button.btn'); if (f) f.focus(); }
const closeM = () => { $('#overlay').innerHTML = ''; };
const needLogin = msg => { if (S.user) return false; authModal('in', msg); return true; };
/* Photo priority: approved patient photo, then an openly licensed illustrative photo (strain for flower, format otherwise), then a placeholder. */
/* ---------- generated strain artwork (used when there is no photo) ---------- */
const ART_G = '#7FD39A';
const ART_M = {
  moon: (L, A) => `<path d="M62 14a36 36 0 1 0 24 56A30 30 0 0 1 62 14z" fill="${L}"/>`,
  star: L => `<path d="M50 8l11 27 29 2-22 19 7 28-25-15-25 15 7-28-22-19 29-2z" fill="${L}"/>`,
  sparkle: L => `<path d="M50 8c4 28 14 38 42 42-28 4-38 14-42 42-4-28-14-38-42-42 28-4 38-14 42-42z" fill="${L}"/>`,
  sun: (L, A) => `<circle cx="50" cy="50" r="22" fill="${L}"/><g stroke="${L}" stroke-width="6" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(r => `<path d="M50 14v-6" transform="rotate(${r} 50 50)"/>`).join('')}</g>`,
  cloud: L => `<g fill="${L}"><circle cx="36" cy="56" r="18"/><circle cx="56" cy="44" r="23"/><circle cx="74" cy="60" r="15"/><rect x="18" y="56" width="70" height="20" rx="10"/></g>`,
  flame: (L, A) => `<path d="M50 6c6 18 28 30 28 54a28 28 0 0 1-56 0c0-15 9-24 13-32 2 10 6 15 10 17-2-15 0-27 5-39z" fill="${A}"/><path d="M50 48c5 9 13 13 13 24a13 13 0 0 1-26 0c0-9 7-13 13-24z" fill="${L}"/>`,
  drop: (L, A) => `<path d="M50 8C40 30 22 46 22 64a28 28 0 0 0 56 0C78 46 60 30 50 8z" fill="${L}"/><path d="M36 64a14 14 0 0 0 14 14" stroke="${A}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  lemon: (L, A) => `<ellipse cx="50" cy="54" rx="34" ry="25" fill="${L}" transform="rotate(-25 50 54)"/><path d="M80 30l6-6M20 78l-6 6" stroke="${L}" stroke-width="7" stroke-linecap="round"/><path d="M58 22c8-10 20-10 26-7-5 9-15 11-26 7z" fill="${ART_G}"/>`,
  citrus: (L, A) => `<circle cx="50" cy="50" r="38" fill="${L}"/><circle cx="50" cy="50" r="31" fill="${A}"/><g stroke="${L}" stroke-width="3">${[0, 60, 120].map(r => `<path d="M50 19v62" transform="rotate(${r} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="4" fill="${L}"/>`,
  grapes: (L, A) => `<path d="M54 20c0-6 4-10 10-12" stroke="${ART_G}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M56 18c8-6 18-4 22 0-6 6-14 6-22 0z" fill="${ART_G}"/><g fill="${L}">${[[36, 34], [54, 32], [72, 36], [44, 50], [62, 50], [36, 66], [54, 66], [46, 82]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10"/>`).join('')}</g>`,
  cherry: L => `<path d="M32 62Q40 34 58 14M68 58Q64 34 58 14" stroke="${ART_G}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M58 14c10-6 22-2 26 4-8 6-18 6-26-4z" fill="${ART_G}"/><circle cx="32" cy="70" r="16" fill="${L}"/><circle cx="68" cy="66" r="16" fill="${L}"/>`,
  berry: (L, A) => `<g fill="${L}"><circle cx="34" cy="58" r="18"/><circle cx="66" cy="58" r="18"/><circle cx="50" cy="34" r="18"/></g><g stroke="${A}" stroke-width="3" stroke-linecap="round"><path d="M31 55l6 6M37 55l-6 6M63 55l6 6M69 55l-6 6M47 31l6 6M53 31l-6 6"/></g>`,
  strawberry: (L, A) => `<path d="M50 90C26 72 16 52 20 38c4-12 56-12 60 0 4 14-6 34-30 52z" fill="${L}"/><path d="M28 34c6-10 14-6 22-14 8 8 16 4 22 14-15 6-29 6-44 0z" fill="${ART_G}"/><g fill="${A}">${[[38, 50], [56, 48], [46, 62], [62, 62], [34, 64], [52, 76]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="3"/>`).join('')}</g>`,
  apple: (L, A) => `<path d="M50 30c-10-8-32-6-32 20 0 22 14 38 24 38 4 0 6-2 8-2s4 2 8 2c10 0 24-16 24-38 0-26-22-28-32-20z" fill="${L}"/><path d="M50 30c0-8 4-16 10-20" stroke="${A}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M54 22c6-8 16-8 22-6-4 8-14 10-22 6z" fill="${ART_G}"/>`,
  banana: (L, A) => `<path d="M16 26c4 32 28 54 60 52 10 0 14-7 9-9-30 0-47-19-55-46-2-7-14-5-14 3z" fill="${L}"/><path d="M14 24l-2-8" stroke="${A}" stroke-width="5" stroke-linecap="round"/>`,
  fruit: (L, A) => `<path d="M50 22c22 0 34 18 32 36-2 20-18 32-34 32S16 78 18 56c2-20 12-34 32-34z" fill="${L}"/><path d="M48 24c-6 14-6 40 2 64" stroke="${A}" stroke-width="3" opacity=".35" fill="none"/><path d="M52 22c6-10 18-12 24-9-5 9-15 12-24 9z" fill="${ART_G}"/>`,
  pineapple: (L, A) => `<path d="M50 30L38 8l10 10 2-14 4 14 10-10-12 22z" fill="${ART_G}"/><ellipse cx="50" cy="62" rx="24" ry="30" fill="${L}"/><g stroke="${A}" stroke-width="2.5" opacity=".6"><path d="M32 46l36 36M28 62l26 26M40 36l30 30M68 46L32 82M72 62L46 88M60 36L30 66"/></g>`,
  cookie: (L, A) => `<circle cx="50" cy="52" r="36" fill="${L}"/><g fill="${A}">${[[36, 40], [58, 34], [66, 56], [42, 62], [54, 74], [30, 56]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join('')}</g>`,
  cake: (L, A) => `<rect x="16" y="42" width="68" height="44" rx="6" fill="${L}"/><path d="M16 50c0-5 3-8 8-8h52c5 0 8 3 8 8 0 8-6 8-8 0-2 10-8 10-10 0-2 10-10 10-12 0-2 10-10 10-12 0-2 10-8 10-10 0-2 8-8 8-8 0z" fill="${A}"/><rect x="16" y="66" width="68" height="4" fill="${A}" opacity=".45"/><circle cx="50" cy="32" r="8" fill="${A}"/><path d="M50 24c2-6 6-8 10-8" stroke="${ART_G}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  icecream: (L, A) => `<path d="M32 52l18 42 18-42z" fill="#E2B077"/><path d="M36 58l26 12M34 66l20 14M64 58L40 70" stroke="#B9844E" stroke-width="2"/><circle cx="50" cy="40" r="20" fill="${L}"/><circle cx="36" cy="52" r="10" fill="${L}"/><circle cx="64" cy="52" r="10" fill="${L}"/><circle cx="56" cy="20" r="5" fill="${A}"/>`,
  candy: (L, A) => `<path d="M30 50L10 36v28zM70 50l20-14v28z" fill="${L}" opacity=".75"/><circle cx="50" cy="50" r="22" fill="${L}"/><path d="M50 32a18 18 0 0 1 0 36M42 38a12 12 0 0 1 16 0M38 50a12 12 0 0 0 24 0" stroke="${A}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  mint: (L, A) => `<path d="M50 90C20 72 18 34 50 10c32 24 30 62 0 80z" fill="${L}"/><path d="M50 18v68M50 40l-12-8M50 54l14-10M50 68l-12-8" stroke="${A}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  mountain: (L, A) => `<path d="M4 86l32-54 14 22 12-16 34 48z" fill="${L}"/><path d="M36 32l-9 15 9-5 6 6z" fill="#fff" opacity=".8"/><path d="M62 38l-7 10 7-3 5 4z" fill="#fff" opacity=".8"/>`,
  ufo: (L, A) => `<path d="M30 52a20 20 0 0 1 40 0z" fill="${L}" opacity=".75"/><ellipse cx="50" cy="56" rx="42" ry="12" fill="${L}"/><g fill="${A}"><circle cx="28" cy="57" r="3.5"/><circle cx="50" cy="60" r="3.5"/><circle cx="72" cy="57" r="3.5"/></g><path d="M36 70L28 92h44l-8-22z" fill="${L}" opacity=".22"/>`,
  planet: (L, A) => `<circle cx="50" cy="50" r="26" fill="${L}"/><ellipse cx="50" cy="52" rx="46" ry="12" fill="none" stroke="${A}" stroke-width="5" transform="rotate(-18 50 50)"/>`,
  bolt: L => `<path d="M58 6L20 56h24l-8 38 42-52H54z" fill="${L}"/>`,
  gem: (L, A) => `<path d="M28 22h44l18 20-40 48-40-48z" fill="${L}"/><path d="M10 42h80M28 22l10 20 12-20 12 20 10-20M38 42l12 48 12-48" stroke="${A}" stroke-width="2.5" fill="none" opacity=".55"/>`,
  snow: L => `<g stroke="${L}" stroke-width="5" stroke-linecap="round" fill="none">${[0, 60, 120].map(r => `<g transform="rotate(${r} 50 50)"><path d="M50 10v80M50 22l-8-8M50 22l8-8M50 78l-8 8M50 78l8 8"/></g>`).join('')}</g>`,
  note: L => `<path d="M40 72V24l38-10v50" stroke="${L}" stroke-width="6" fill="none"/><ellipse cx="31" cy="74" rx="11" ry="8" fill="${L}"/><ellipse cx="69" cy="66" rx="11" ry="8" fill="${L}"/>`,
  crown: (L, A) => `<path d="M12 72l6-44 18 20 14-30 14 30 18-20 6 44z" fill="${L}"/><rect x="12" y="74" width="76" height="10" rx="3" fill="${L}"/><g fill="${A}"><circle cx="18" cy="26" r="4"/><circle cx="50" cy="16" r="4"/><circle cx="82" cy="26" r="4"/></g>`,
  heart: L => `<path d="M50 86C20 64 12 48 14 34c2-14 22-20 36-4 14-16 34-10 36 4 2 14-6 30-36 52z" fill="${L}"/>`,
  garlic: (L, A) => `<path d="M50 12c2 10 8 14 18 22 14 12 14 34 0 44-10 8-26 8-36 0-14-10-14-32 0-44 10-8 16-12 18-22z" fill="${L}"/><path d="M50 30c-7 14-9 34 0 54M50 30c7 14 9 34 0 54" stroke="${A}" stroke-width="2.5" fill="none" opacity=".45"/>`,
  burger: (L, A) => `<path d="M16 46c0-18 16-28 34-28s34 10 34 28z" fill="#E2A45E"/><rect x="12" y="50" width="76" height="8" rx="4" fill="${ART_G}"/><rect x="14" y="60" width="72" height="12" rx="6" fill="${A}"/><path d="M16 74h68v4c0 6-4 10-10 10H26c-6 0-10-4-10-10z" fill="#E2A45E"/>`,
};
const ART_WORDS = [
  [/moon|hour|night/, 'moon'], [/lights?\b/, 'moon'], [/cosmic|planet/, 'planet'], [/star/, 'star'], [/sun|morning|dawn|hawaiian/, 'sun'],
  [/haze|dream|mellow|ghost|train|cough/, 'cloud'], [/fire|inferno|blaze|hot|devil|dante/, 'flame'],
  [/fuel|diesel|gas|petroleum|octane|jet|lazer|varnish|marker|chem|vapou?r/, 'drop'],
  [/lemon|gelonade/, 'lemon'], [/lime|citrus|grapefruit|tangerine|orange|faanta|fanta/, 'citrus'], [/grape/, 'grapes'],
  [/strawberr/, 'strawberry'], [/cherr/, 'cherry'], [/berr|acai/, 'berry'], [/banan|banoffee/, 'banana'],
  [/pineapple/, 'pineapple'], [/apple|fritter/, 'apple'], [/mango|peach|apricot|guava|georgia|tropical/, 'fruit'],
  [/cookie|biscotti|oreo|boofscotti|zookie|waffle|bites/, 'cookie'],
  [/cake|pie|tart|cupcake|muffin|doughnut|puff|velvet|crumble|sourdough|butter/, 'cake'],
  [/gelato|sherb|scoops|cone|milkshake|mochi|cream|milk|gogurt/, 'icecream'],
  [/runtz|candy|zkittlez|gum|gush|pop|rocks|pebble|fruz|yum|jelly|barz|munyunz|drip/, 'candy'],
  [/mint|soap/, 'mint'], [/kush|hindu|critical|alaskan|sierra|topanga|oaxacan/, 'mountain'], [/alien/, 'ufo'],
  [/thunder|bomba|atomic|bang|slap|crash|funk|twist/, 'bolt'], [/diamond|platinum|gold|opal|caviar|silver|money|tiger|harlequin/, 'gem'],
  [/frost|frozen|snow|jack|ice|white/, 'snow'], [/note/, 'note'], [/king|jefe|society|superman|god|pippen|boss/, 'crown'],
  [/wedding|cinderella|libra|halle|pink/, 'heart'], [/garlic|gmo/, 'garlic'], [/burger/, 'burger'],
];
const ART_PAL = {
  green: ['#0E3B2E', '#1F6B52', '#BFE8D2', '#3FA67F'], purple: ['#2A1F4D', '#5B3F9A', '#DCD0F7', '#8E6FD6'],
  pink: ['#4A1530', '#A33A64', '#FFC9DD', '#E2588D'], red: ['#3D0F10', '#A3301F', '#FFD4BC', '#F06A3A'],
  amber: ['#3A2A0C', '#9C6B14', '#FFE7A3', '#F2B233'], blue: ['#0E2347', '#2D5FA8', '#D3E3FF', '#6E9BEA'],
  mint: ['#0B3A38', '#1E7F78', '#CBF5ED', '#45C4B0'], fuel: ['#15191C', '#3A4650', '#D9E5EC', '#7FA3B5'],
  ice: ['#1B2E44', '#5D88A8', '#EEF7FF', '#A9D3F0'], cream: ['#3A2418', '#8A5A3C', '#F7E2C6', '#D69B6A'],
  black: ['#0C0C10', '#2B2740', '#E6DEF8', '#9F8BD8'],
};
const ART_COL = [
  [/purple|grape|lavender|ape\b|planet|acai|libra/, 'purple'], [/pink|strawberr|velvet|wedding|cinderella|halle|guava/, 'pink'],
  [/cherr|red\b|fire|inferno|blaze|devil|hot|dante|bomba|lobster/, 'red'], [/blue|huckleberr/, 'blue'],
  [/lemon|mango|pineapple|banan|banoffee|gold|sun|morning|citrus|tangerine|orange|apricot|peach|faanta|hawaiian|georgia|apple/, 'amber'],
  [/mint|soap|lime|tropical|zkittlez|alien/, 'mint'], [/fuel|diesel|gas|petroleum|octane|varnish|chem|marker|jet|lazer|modified|thunder/, 'fuel'],
  [/frost|frozen|snow|white|jack|platinum|silver|ice/, 'ice'],
  [/cookie|cake|gelato|sherb|cream|biscotti|waffle|doughnut|muffin|pie|tart|butter|coffee|fritter|milk|scoops|cone|oreo|burger|garlic|sourdough/, 'cream'],
  [/black|caviar|opal|ghost|night|moon|cosmic|hour/, 'black'],
];
const fnv = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; };
let ART_N = 0;
function artFor(name, mood) {
  const n = String(name || '').toLowerCase(), h = fnv(n);
  const found = [];
  for (const w of n.split(/[^a-z0-9]+/).filter(Boolean)) for (const [re, m] of ART_WORDS) if (re.test(w) && !found.includes(m)) { found.push(m); break; }
  const motifs = found.length ? found.slice(0, 2) : ['sparkle'];
  const ck = (ART_COL.find(([re]) => re.test(n)) || [])[1] || ['green', 'purple', 'blue', 'mint', 'cream'][h % 5];
  let [b1, b2, L, A] = ART_PAL[ck];
  if (mood === 'night') { b1 = '#070C22'; b2 = '#1E2A63'; }
  const id = `ag${h.toString(36)}${ART_N++}`, rnd = i => fnv(n + i) % 1000 / 1000;
  const use = (m, x, y, s, r = 0, o = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s}) translate(-50 -50)" opacity="${o}">${ART_M[m](L, A)}</g>`;
  let bits = '';
  for (let i = 0; i < 9; i++) bits += use(motifs[i % motifs.length], Math.round(rnd(i) * 400), Math.round(rnd(i + 20) * 500), 0.42 + rnd(i + 40) * 0.25, Math.round(rnd(i + 60) * 60 - 30), 0.12);
  let moodBits = '';
  if (mood === 'night') moodBits = `<g fill="#fff">${[...Array(16)].map((_, i) => `<circle cx="${Math.round(rnd(i + 80) * 400)}" cy="${Math.round(rnd(i + 100) * 300)}" r="${(1 + rnd(i + 120) * 1.8).toFixed(1)}" opacity="${(0.4 + rnd(i + 140) * 0.6).toFixed(2)}"/>`).join('')}</g>${motifs.includes('moon') ? '' : use('moon', 330, 70, 0.75, 0, 0.95).replace(/fill="[^"]+"/, 'fill="#F4ECC8"')}`;
  if (mood === 'day') moodBits = `<circle cx="70" cy="70" r="150" fill="url(#${id}s)"/>`;
  const main = motifs.length === 2 ? use(motifs[0], 170, 190, 2.1, -6) + use(motifs[1], 290, 275, 1.15, 10) : use(motifs[0], 200, 200, 2.4, -4);
  return `<svg class="art" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b1}"/><stop offset="1" stop-color="${b2}"/></linearGradient><radialGradient id="${id}s"><stop offset="0" stop-color="#FFD27A" stop-opacity=".55"/><stop offset="1" stop-color="#FFD27A" stop-opacity="0"/></radialGradient></defs><rect width="400" height="500" fill="url(#${id})"/>${moodBits}${bits}${main}</svg>`;
}
const oilInfo = p => { const t = num(p.thc) || 0, c = num(p.cbd) || 0, k = !c || t / c >= 3 ? 'thc' : !t || c / t >= 3 ? 'cbd' : 'bal'; const v = x => String(x || '–').replace(/\s*mg\/ml/i, ''); return { k, title: String(p.name).split(/\s+(?:THC|T\d)/)[0].trim() || p.cultivator_name, sub: `THC ${v(p.thc)} : CBD ${v(p.cbd)}${/peppermint/i.test(p.name) ? ' · Peppermint' : ''}`, mint: /peppermint|mint/i.test(p.name) }; };
/* Cartridge names (7 Dec): long listing names like "4C Labs GGV T807 Grapey Grape Vape Cartridge" become
   "Grapey Grape" with "THC 81%" under it, the same way oils show "Circle" with "THC 20 : CBD <3". */
const CART_TYPES = [['live resin', 'Live resin'], ['hash rosin', 'Hash rosin'], ['liquid diamonds', 'Liquid diamonds'], ['cdt distillate', 'Distillate'], ['distillate', 'Distillate'], ['rosin', 'Rosin'], ['resin', 'Resin'], ['liquid vape', 'Liquid']];
const CART_KEEP = /^(OG|UK|GMO|BBQ)$/;
const cartInfo = p => {
  const name = String(p.name || ''), brand = String(p.cultivator_name || '').trim(), bw = brand.split(/\s+/)[0] || '';
  let s = name;
  if (brand && s.toLowerCase().startsWith(brand.toLowerCase() + ' ')) s = s.slice(brand.length); else if (bw && s.toLowerCase().startsWith(bw.toLowerCase() + ' ')) s = s.slice(bw.length);
  s = s.replace(/\bx\s*[\d.]+\s*(g|ml)\b/ig, ' ').replace(/\b(vape\s+)?cartridge\b/ig, ' ');
  let type = '';
  for (const [w, l] of CART_TYPES) { const r = new RegExp(`\\b${w}\\b`, 'i'); if (r.test(s)) { type = type || l; s = s.replace(r, ' '); } }
  s = s.replace(/\bT\d+(?::C\d+)?\b/g, ' ').replace(/\bvape\b/ig, ' ');
  const sn = String(p.strain_name || ''), strain = sn && new RegExp(`\\b${sn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(name) ? sn : '';
  const title = strain || s.split(/\s+/).filter(w => w && !(/^[A-Z0-9]{2,5}$/.test(w) && /[A-Z]/.test(w) && !CART_KEEP.test(w))).join(' ').trim() || brand || name;
  const pc = x => /%/.test(String(x || '')) ? String(x) : '', t = pc(p.thc), c = pc(p.cbd);
  const pot = t ? `THC\u00a0${t}${c && !/^<?[01]%$/.test(c) ? ` :\u00a0CBD\u00a0${c}` : ''}` : '';
  const size = sizeTxt(p);
  return { title, sub: [type.replace(/ /g, '\u00a0'), size, pot].filter(Boolean).join(' · ') };
};
function oilArt(p) {
  const o = oilInfo(p), [b1, b2, L, A] = ART_PAL[{ thc: 'amber', cbd: 'blue', bal: 'mint' }[o.k]], h = fnv(p.name), id = `ao${h.toString(36)}${ART_N++}`, rnd = i => fnv(p.name + i) % 1000 / 1000;
  const bit = (m, x, y, sc, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${sc}) translate(-50 -50)" opacity=".13">${ART_M[m](L, A)}</g>`;
  let bits = ''; for (let i = 0; i < 9; i++) bits += bit(o.mint ? 'mint' : 'drop', Math.round(rnd(i) * 400), Math.round(rnd(i + 20) * 500), 0.38 + rnd(i + 40) * 0.25, Math.round(rnd(i + 60) * 50 - 25));
  const bottle = `<g transform="translate(200 175) rotate(-6) scale(.78)"><rect x="-26" y="-150" width="52" height="64" rx="14" fill="#1C1C1C"/><rect x="-10" y="-186" width="20" height="40" rx="9" fill="#2A2A2A"/><rect x="-36" y="-92" width="72" height="18" rx="5" fill="#1C1C1C"/><path d="M-58 -70h116c10 0 16 8 16 18v168c0 16-10 26-26 26h-96c-16 0-26-10-26-26v-168c0-10 6-18 16-18z" fill="${A}"/><path d="M-58 -70h116c10 0 16 8 16 18v168c0 16-10 26-26 26h-96c-16 0-26-10-26-26v-168c0-10 6-18 16-18z" fill="#000" opacity=".18"/><rect x="-54" y="-8" width="108" height="92" rx="8" fill="${L}"/><rect x="-40" y="14" width="80" height="8" rx="4" fill="${A}" opacity=".7"/><rect x="-40" y="32" width="56" height="8" rx="4" fill="${A}" opacity=".45"/><rect x="-40" y="50" width="68" height="8" rx="4" fill="${A}" opacity=".45"/><path d="M-50 -60v150" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".25"/></g><path d="M268 250c-5 10-12 17-12 25a12 12 0 0 0 24 0c0-8-7-15-12-25z" fill="${L}"/>${o.mint ? `<g transform="translate(298 92) rotate(20) scale(.75) translate(-50 -50)">${ART_M.mint(L, A)}</g>` : ''}`;
  return `<svg class="art" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b1}"/><stop offset="1" stop-color="${b2}"/></linearGradient></defs><rect width="400" height="500" fill="url(#${id})"/>${bits}${bottle}</svg>`;
}
/* ---------- taste illustrations (style B, chosen 3 Dec): drawn from what reviewers and descriptions say it tastes like ---------- */
Object.assign(ART_M, {
  herb: (L, A) => `<path d="M50 94V26" stroke="${A}" stroke-width="4" stroke-linecap="round"/>${[[50, 30, 0], [50, 46, -42], [50, 46, 42], [50, 64, -46], [50, 64, 46], [50, 82, -50], [50, 82, 50]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y - 14}" rx="8" ry="16" fill="${L}" transform="rotate(${r} ${x} ${y})"/>`).join('')}`,
  pine: (L, A) => `<path d="M50 6v14" stroke="${A}" stroke-width="5" stroke-linecap="round"/><ellipse cx="50" cy="56" rx="25" ry="37" fill="${L}"/><path d="M29 40q21 11 42 0M27 54q23 11 46 0M29 68q21 11 42 0M34 82q16 8 32 0" stroke="${A}" stroke-width="3" fill="none"/>`,
  coffee: (L, A) => `<g transform="rotate(25 50 50)"><ellipse cx="50" cy="50" rx="26" ry="37" fill="${L}"/><path d="M44 16c14 16 0 46 12 68" stroke="${A}" stroke-width="4" fill="none" stroke-linecap="round"/></g>`,
  flower: (L, A) => `${[0, 72, 144, 216, 288].map(r => `<ellipse cx="50" cy="28" rx="13" ry="21" fill="${L}" transform="rotate(${r} 50 50)"/>`).join('')}<circle cx="50" cy="50" r="11" fill="${A}"/>`,
  cheese: (L, A) => `<path d="M10 74L80 30l12 18v26z" fill="${L}"/><path d="M10 74L80 30l12 18z" fill="${A}" opacity=".45"/><g fill="${A}"><circle cx="38" cy="66" r="6"/><circle cx="64" cy="62" r="4.5"/><circle cx="78" cy="68" r="4"/></g>`,
  pepper: (L, A) => `<path d="M32 32c-6 30 4 54 44 60 6 1 8-5 3-8C52 70 46 52 48 32z" fill="${L}"/><path d="M40 30c-2-10 6-18 14-18" stroke="${A}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M30 33c5-7 15-7 19 0z" fill="${A}"/>`,
  melon: (L, A) => `<path d="M8 38a42 42 0 0 0 84 0z" fill="${A}"/><path d="M15 38a35 35 0 0 0 70 0z" fill="${L}"/><g fill="#2B2B2B">${[[34, 50], [50, 56], [66, 50], [42, 64], [58, 64]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="3.6"/>`).join('')}</g>`,
});
// note: [motif, background, main colour, accent colour, word]
const TASTE = {
  blueberry: ['berry', '#E6EEF9', '#3B5FB0', '#DCE6F7', 'Blueberry'], berry: ['berry', '#FCE6EC', '#C2375E', '#F8D3DE', 'Berry'],
  strawberry: ['strawberry', '#FDE6EA', '#E0445C', '#FFF1D0', 'Strawberry'], grape: ['grapes', '#F1EAF8', '#6C4499', '#E3D6F2', 'Grape'],
  lemon: ['lemon', '#FFF6D6', '#E8BD17', '#F5D24A', 'Lemon'], lime: ['citrus', '#EAF7DC', '#7CC242', '#4F9A2A', 'Lime'],
  orange: ['citrus', '#FFEBD9', '#F08A2B', '#FFC48A', 'Citrus'], cherry: ['cherry', '#FCE4E4', '#C8323A', '#F6C6C6', 'Cherry'],
  banana: ['banana', '#FFF4CC', '#E8BE2A', '#8A6A10', 'Banana'], pineapple: ['pineapple', '#FFF1C9', '#E3A81C', '#9A6A0C', 'Pineapple'],
  tropical: ['fruit', '#FDE8DC', '#F0874E', '#C0562A', 'Tropical'], peach: ['fruit', '#FDE6DA', '#F29A62', '#D9693F', 'Peach'],
  apple: ['apple', '#EAF6DF', '#6FB43F', '#3E7A20', 'Apple'], melon: ['melon', '#FDE8EA', '#E8505B', '#3F9A4F', 'Melon'],
  mint: ['mint', '#E3F3EA', '#2F9A6A', '#E3F3EA', 'Mint'], pine: ['pine', '#E4F0E7', '#2D6B45', '#1C4A2E', 'Pine'],
  fuel: ['drop', '#E8EDF0', '#3A4650', '#9DB0BE', 'Diesel'], coffee: ['coffee', '#F1E8E0', '#6B4428', '#C9A27E', 'Coffee'],
  cream: ['icecream', '#FBF0E4', '#E9B98A', '#D9693F', 'Creamy'], floral: ['flower', '#EFEAF8', '#8A6BC9', '#F2C94C', 'Floral'],
  cheese: ['cheese', '#FFF5D6', '#F2C14E', '#C98A12', 'Cheesy'], garlic: ['garlic', '#F7F3EC', '#D9CBB0', '#9C8A68', 'Garlic'],
  cookie: ['cookie', '#F6EBDD', '#C98F55', '#6B4428', 'Cookie'], spice: ['pepper', '#F6E9E1', '#C8452C', '#3E7A20', 'Spicy'],
  sweet: ['candy', '#FCE7F3', '#E05A9C', '#FFFFFF', 'Sweet'], earthy: ['herb', '#E9F1E6', '#4E8A4A', '#2F5E2C', 'Earthy'],
};
const TAG_NOTE = { Citrus: 'orange', Fruity: 'berry', Sweet: 'sweet', Earthy: 'earthy', Gassy: 'fuel', Spicy: 'spice', Fresh: 'mint' };
const MOTIF_NOTE = { lemon: 'lemon', citrus: 'orange', grapes: 'grape', strawberry: 'strawberry', cherry: 'cherry', berry: 'berry', banana: 'banana', pineapple: 'pineapple', apple: 'apple', fruit: 'tropical', cookie: 'cookie', cake: 'cookie', icecream: 'cream', candy: 'sweet', mint: 'mint', drop: 'fuel', garlic: 'garlic' };
const GENERIC = ['sweet', 'earthy', 'cream'];
function notesFor(p) {
  const out = [], add = n => { if (n && TASTE[n] && !out.includes(n)) out.push(n); };
  if (/peppermint|\bmint\b/i.test(p.name || '')) add('mint');
  (S.ptags[p.id] || []).forEach(t => add(TAG_NOTE[t.tag]));
  (S.snotes[p.strain_id] || []).forEach(add);
  if (!out.length) { const n = String(p.strain_name || p.name || '').toLowerCase(); for (const w of n.split(/[^a-z0-9]+/).filter(Boolean)) for (const [re, m] of ART_WORDS) if (re.test(w)) { add(MOTIF_NOTE[m]); break; } }
  return out;
}
const tasteKey = p => { const n = notesFor(p); return n.find(x => !GENERIC.includes(x)) || n[0] || 'earthy'; };
function tasteArt(p) {
  const notes = notesFor(p), main = tasteKey(p), acc = notes.find(n => n !== main && TASTE[n][0] !== TASTE[main][0]);
  let [m, bg, L, A] = TASTE[main];
  const seed = String(p.name || p.id || ''), rnd = i => fnv(seed + i) % 1000 / 1000;
  const use = (mm, LL, AA, x, y, s, r = 0, o = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s}) translate(-50 -50)" opacity="${o}">${ART_M[mm](LL, AA)}</g>`;
  let bits = ''; for (let i = 0; i < 6; i++) bits += use(m, L, A, Math.round(rnd(i) * 400), Math.round(rnd(i + 20) * 500), 0.32 + rnd(i + 40) * 0.2, Math.round(rnd(i + 60) * 60 - 30), 0.08);
  const f = p.format_slug || '', accent = acc ? use(TASTE[acc][0], TASTE[acc][2], TASTE[acc][3], 312, 118, 0.95, 12) : '';
  let hero;
  if (f === 'oil') {
    const k = p.thc !== undefined ? oilInfo(p).k : 'thc', [obg, ol] = { thc: ['#FFF3DC', '#D9962B'], cbd: ['#E6EEF9', '#3B6FC4'], bal: ['#E3F3EA', '#2F9A6A'] }[k];
    bg = notes.includes('mint') ? TASTE.mint[1] : obg; bits = '';
    hero = `<g transform="rotate(-5 200 200)"><rect x="181" y="64" width="38" height="52" rx="11" fill="#13231C"/><rect x="167" y="114" width="66" height="18" rx="6" fill="#13231C"/><rect x="146" y="130" width="108" height="176" rx="26" fill="${ol}"/><rect x="164" y="182" width="72" height="74" rx="9" fill="#FFFFFF" opacity=".88"/><rect x="176" y="200" width="48" height="7" rx="3" fill="${ol}" opacity=".6"/><rect x="176" y="216" width="34" height="7" rx="3" fill="${ol}" opacity=".4"/></g>${notes.includes('mint') ? use('mint', TASTE.mint[2], TASTE.mint[3], 300, 150, 0.9, 18) : ''}`;
  } else if (/cart|vape/.test(f)) {
    hero = `<g transform="translate(200 56) scale(.9) translate(-200 -62)"><rect x="182" y="62" width="36" height="48" rx="9" fill="#13231C"/><rect x="164" y="108" width="72" height="158" rx="13" fill="#FFFFFF" opacity=".75" stroke="#13231C" stroke-width="4"/><rect x="171" y="168" width="58" height="92" rx="8" fill="${L}"/><rect x="168" y="264" width="64" height="46" rx="7" fill="#13231C"/></g>${use(m, L, A, 302, 140, 0.9, 12)}`;
  } else hero = use(m, L, A, 192, 196, 2.25, -6) + accent;
  return { bg, words: [main, ...notes.filter(n => n !== main)].slice(0, 2).map(n => TASTE[n][4]), svg: `<svg class="art" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${bits}${hero}</svg>` };
}
const moodOf = sid => (sid && S.smood[sid]) || '';
const stockFor = p => (p.format_slug === 'oil' ? null : p.format_slug === 'flower' ? (p.strain_id && S.sphoto[p.strain_id]) || null : (S.formats.find(f => f.slug === p.format_slug && f.photo_url) || null));
const ph = p => { const u = p.cover_path ? imgUrl(p.cover_path) : null, st = !u && stockFor(p), nm = p.strain_name || p.name; const ov = (u || st) && p.format_slug === 'oil' && p.thc !== undefined ? oilInfo(p) : (u || st) && p.format_slug === 'cartridge' ? cartInfo(p) : null, cap = ov ? `<span class="an onph">${esc(ov.title)}<small>${esc(ov.sub)}</small></span>` : ''; if (u) return `<div class="ph g${hash(p.id) % 3}${ov ? ' hasan' : ''}"><img src="${esc(u)}" alt="${esc(p.name)}" loading="lazy">${cap}</div>`; if (st) return `<div class="ph g${hash(p.id) % 3}${ov ? ' hasan' : ''}"><img src="${esc(st.photo_url)}" alt="Illustrative photo for ${esc(p.name)}" loading="lazy" referrerpolicy="no-referrer"><span class="tagp sk">Illustrative photo</span>${cap}</div>`; const o = p.format_slug === 'oil' && p.thc !== undefined ? oilInfo(p) : p.format_slug === 'cartridge' ? cartInfo(p) : null, t = tasteArt(p), title = o ? o.title : nm, sub = [o ? o.sub : t.words.join(' · '), 'No\u00a0photo\u00a0yet'].filter(Boolean).join(' · '); return `<div class="ph g${hash(p.id) % 3}"><div class="artw tb" style="background:${t.bg}" role="img" aria-label="Illustration for ${esc(title)}. No photo yet.">${t.svg}<span class="an">${esc(title)}<small>${esc(sub)}</small></span></div></div>`; };
const credit = (p, what) => { if (p.cover_path) return ''; const st = stockFor(p); if (!st) return `<p class="mu cred">No photo yet, so this is a STRAINZ illustration of what ${p.format_slug === 'oil' ? 'this product' : 'it'} tastes and smells like, from patient reviews and published descriptions. It doesn't show the product. Patient photos replace it once approved.</p>`; return `<p class="mu cred">Illustrative photo of ${esc(what)}, not the UK product. <a href="${esc(st.photo_page)}" target="_blank" rel="noopener">${esc(st.photo_credit || 'Unknown author')}</a>, ${st.photo_licence_url ? `<a href="${esc(st.photo_licence_url)}" target="_blank" rel="noopener">${esc(st.photo_licence)}</a>` : esc(st.photo_licence)}, via Wikimedia Commons. Patient photos replace this once approved.</p>`; };
const card = p => { const f = S.favs.has(p.id); return `<article class="cardw"><a class="card" href="/product/${esc(p.slug)}">${ph(p)}<div class="cb"><h3>${esc(p.name)}</h3><div class="mu">${cLogo(p.cultivator_id)}${esc(p.cultivator_name)} · ${esc(p.format_name)}</div>${p.n ? `<div><span class="st">${stars(p.mean)}</span> <b>${N(p.mean).toFixed(1)}</b> <span class="mu">(${p.n})</span></div>` : '<div class="mu">No reviews yet</div>'}${priceOf(p) ? `<div class="mu prl">${gbp(priceOf(p).price_pence)} · checked ${fmtD(priceOf(p).checked_on)}</div>` : ''}</div></a><button class="heart ${f ? 'on' : ''}" data-a="fav" data-id="${esc(p.id)}" aria-label="${f ? 'Remove from' : 'Save to'} favourites" aria-pressed="${f}">${f ? '♥' : '♡'}</button></article>`; };
const logoM = c => (c.logo_url ? `<div class="logo-m li"><img src="${esc(c.logo_url)}" alt="${esc(c.name)} logo" loading="lazy" referrerpolicy="no-referrer"></div>` : `<div class="logo-m" style="background:hsl(${(hash(c.id) * 37) % 360} 35% 32%)" aria-hidden="true">${esc(c.name.trim()[0] || '?')}</div>`);
const cLogo = id => { const c = S.cults.find(x => x.id === id); return c && c.logo_url ? `<img class="clg" src="${esc(c.logo_url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''; };
A.logoM = d => { const c = S.cults.find(x => x.id === d.id); modal(`<h2>Set logo</h2><p class="mu">${esc(c.name)}. Use the logo from the company's own website, so it's shown only to identify them. Leave the link empty to remove the logo.</p><form data-form="logo" data-id="${esc(c.id)}" novalidate><label>Link to the logo image<input name="url" type="url" value="${esc(c.logo_url || '')}" placeholder="https://"></label><label>Company website it came from<input name="src" type="url" value="${esc(c.logo_source || '')}" placeholder="https://"></label><p id="le" class="err" role="alert"></p><button class="btn wide">Save logo</button></form>`); };
F.logo = async (f, d) => { const u = (d.get('url') || '').trim(), s2 = (d.get('src') || '').trim(); if (u && !/^https:\/\//.test(u)) { $('#le').textContent = 'The logo link must start with https://'; return; } if (u && !/^https:\/\//.test(s2)) { $('#le').textContent = "Add the company website the logo came from."; return; } try { await q(sb.from('cultivators').update({ logo_url: u || null, logo_source: u ? s2 : null }).eq('id', f.dataset.id)); closeM(); await loadCatalogue(true); toast(u ? 'Logo saved' : 'Logo removed'); route(true); } catch (e) { fail(e); } };
const ICON = { flower: '<circle cx="14" cy="9" r="4.5"/><circle cx="9" cy="17.5" r="4.5"/><circle cx="19" cy="17.5" r="4.5"/>', oil: '<path d="M14 3.5c4 5 7 8.4 7 12.2a7 7 0 0 1-14 0C7 11.9 10 8.5 14 3.5z"/>', edible: '<rect x="3.5" y="9" width="21" height="10" rx="5"/><path d="M14 9v10"/>', cartridge: '<rect x="9" y="3.5" width="10" height="5" rx="1.5"/><rect x="7.5" y="8.5" width="13" height="16" rx="3.5"/><path d="M11 15h6"/>', extract: '<rect x="6" y="4" width="16" height="5" rx="1.5"/><rect x="4.5" y="9" width="19" height="15" rx="4.5"/><path d="M10 16.5h8"/>' };
const PLUS = '<svg class="pl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const sgCard = name => `<button class="sgc" data-a="suggest" data-name="${esc(name || '')}"><span class="sgi">${PLUS}</span><b>Can't find your product?</b><span class="mu">Tell us what's missing. We'll check the details and add it.</span></button>`;
const ico = slug => `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[slug] || ICON.extract}</svg>`;
const SHOW_PRICES = CFG.SHOW_PRICES !== false;
const gbp = pence => `£${(pence / 100).toFixed(2)}`;
const PRICE_NOTE = "Prices change often and can differ between pharmacies. This is the published price when we last checked it, not a guarantee of what you'll pay. STRAINZ doesn't sell or supply anything.";
const priceOf = p => (SHOW_PRICES ? S.prices[p.id] : null);
const perUnit = r => (r.pack_size ? `${gbp(Math.round(r.price_pence / Number(r.pack_size)))} per ${esc(r.pack_unit || 'unit').replace(/s$/, '')}` : '');
const priceTxt = p => { const r = priceOf(p); return r ? `${gbp(r.price_pence)}${r.pack_size ? ` for ${Number(r.pack_size)} ${r.pack_unit || ''}` : ''}` : 'Not checked yet'; };
const lvlIdx = pts => S.levels.reduce((a, l, i) => (pts >= l.min_points ? i : a), 0);
/* ---------- profile pictures (4 Dec): 10 free, plus one per level that unlocks with points ---------- */
const AV_LEAF = (fill, cx = 32, cy = 46, s = 1) => { const fin = [[-78, 13], [-52, 18], [-26, 23], [0, 27], [26, 23], [52, 18], [78, 13]]; return `<g transform="translate(${cx} ${cy}) scale(${s})" fill="${fill}">${fin.map(([a, l]) => `<path transform="rotate(${a})" d="M0 0C3.6 -${(l * .3).toFixed(1)} 4.2 -${(l * .72).toFixed(1)} 0 -${l}C-4.2 -${(l * .72).toFixed(1)} -3.6 -${(l * .3).toFixed(1)} 0 0Z"/>`).join('')}<path d="M0 0v10" stroke="${fill}" stroke-width="2.6" stroke-linecap="round"/></g>`; };
const AVATARS = [
  { k: 'leaf', name: 'Leaf', bg: '#DDF1E5', svg: AV_LEAF('#1F7A5C', 32, 45) },
  { k: 'bud', name: 'Bud', bg: '#EDE6F7', svg: `<g fill="#5E8C4A"><circle cx="32" cy="24" r="9"/><circle cx="24" cy="32" r="9"/><circle cx="40" cy="32" r="9"/><circle cx="27" cy="41" r="8.5"/><circle cx="37" cy="41" r="8.5"/></g><g fill="#7FAF5E"><circle cx="29" cy="27" r="4"/><circle cx="37" cy="35" r="4"/><circle cx="27" cy="38" r="3.4"/></g><g stroke="#E58A3A" stroke-width="1.8" stroke-linecap="round" fill="none"><path d="M24 26q-4-3-3-7"/><path d="M41 27q5-2 5-6"/><path d="M33 35q1-4 5-5"/><path d="M26 44q-4 1-6-2"/></g><path d="M32 49v7" stroke="#3E6B2F" stroke-width="3" stroke-linecap="round"/>` },
  { k: 'seedling', name: 'Seedling', bg: '#FFF4DC', svg: `<path d="M12 50q20-8 40 0v6H12z" fill="#8A5A3B"/><path d="M32 48V30" stroke="#3E8A4E" stroke-width="3" stroke-linecap="round"/><path d="M32 32C24 32 18 26 18 18c8 0 14 5 14 14z" fill="#4FAF63"/><path d="M32 30c0-9 6-15 15-15 0 9-6 15-15 15z" fill="#3E8A4E"/>` },
  { k: 'pot', name: 'Potted plant', bg: '#E3F0F7', svg: `${AV_LEAF('#2F8A57', 32, 36, .82)}<path d="M19 38h26l-3.5 17a3 3 0 0 1-3 2.5H25.5a3 3 0 0 1-3-2.5z" fill="#C96B3C"/><rect x="17" y="35" width="30" height="6" rx="2" fill="#A9552C"/>` },
  { k: 'sunleaf', name: 'Sunny leaf', bg: '#FFE9A8', svg: `<circle cx="32" cy="30" r="15" fill="#F7B733"/><g stroke="#F7B733" stroke-width="3" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path transform="rotate(${a} 32 30)" d="M32 8v-3"/>`).join('')}</g>${AV_LEAF('#1F7A5C', 32, 50, .85)}` },
  { k: 'dropper', name: 'Oil dropper', bg: '#F6EBDD', svg: `<rect x="27" y="8" width="10" height="9" rx="4" fill="#13231C"/><rect x="25" y="16" width="14" height="5" rx="1.5" fill="#13231C"/><path d="M22 24a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v28a5 5 0 0 1-5 5H27a5 5 0 0 1-5-5z" fill="#C9822B"/><rect x="25" y="31" width="14" height="14" rx="2" fill="#FFF7EA"/>${AV_LEAF('#1F7A5C', 32, 42, .3)}<path d="M47 37q3 5 0 7q-3-2 0-7z" fill="#C9822B"/>` },
  { k: 'pastille', name: 'Pastille', bg: '#FCE3EE', svg: `<rect x="15" y="17" width="34" height="30" rx="10" fill="#E05A9C"/><rect x="15" y="17" width="34" height="24" rx="10" fill="#EE7DB2"/><g fill="#fff" opacity=".85"><circle cx="23" cy="25" r="1.6"/><circle cx="31" cy="22" r="1.3"/><circle cx="40" cy="26" r="1.6"/><circle cx="27" cy="32" r="1.3"/><circle cx="37" cy="33" r="1.6"/><circle cx="44" cy="22" r="1.1"/></g>` },
  { k: 'jar', name: 'Jar', bg: '#E4EBF0', svg: `<rect x="19" y="12" width="26" height="8" rx="2.5" fill="#13231C"/><path d="M18 22a3 3 0 0 1 3-3h22a3 3 0 0 1 3 3v29a5 5 0 0 1-5 5H23a5 5 0 0 1-5-5z" fill="#fff" opacity=".7" stroke="#9DB0BE" stroke-width="2"/><g fill="#5E8C4A"><circle cx="28" cy="44" r="6"/><circle cx="36" cy="43" r="6.5"/><circle cx="32" cy="36" r="6"/></g><g stroke="#E58A3A" stroke-width="1.4" fill="none" stroke-linecap="round"><path d="M29 36q-2-3 0-5"/><path d="M37 41q3-2 4-1"/></g><path d="M22 26v18" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>` },
  { k: 'crystal', name: 'Trichome', bg: '#1C3A30', svg: `<g fill="#BFE6D0"><path d="M30 56V30h4v26z" opacity=".75"/><circle cx="32" cy="24" r="10"/></g><circle cx="29" cy="21" r="3" fill="#fff" opacity=".8"/><g fill="#BFE6D0" opacity=".55"><path d="M16 50V38h2v12z"/><circle cx="17" cy="35" r="4"/><path d="M46 52V42h2v10z"/><circle cx="47" cy="39" r="3.5"/></g>` },
  { k: 'lemon', name: 'Lemon', bg: '#FFF6C9', svg: `<circle cx="32" cy="32" r="20" fill="#F2C531"/><circle cx="32" cy="32" r="16.5" fill="#FBE27A"/><g fill="#F7D24C">${[0, 60, 120, 180, 240, 300].map(a => `<path transform="rotate(${a} 32 32)" d="M32 31.5L28 17.5a14.5 14.5 0 0 1 8 0z"/>`).join('')}</g><circle cx="32" cy="32" r="2.5" fill="#FFF6C9"/>` },
  // one for each level, unlocked by points
  { k: 'lv1', name: 'Newbie sprout', lvl: 1, bg: '#F3E3D3', ring: '#B9773D', svg: `<ellipse cx="32" cy="44" rx="11" ry="8" fill="#8A5A3B"/><path d="M32 40V26" stroke="#3E8A4E" stroke-width="3" stroke-linecap="round"/><path d="M32 28c-7 0-11-5-11-11 7 0 11 4 11 11z" fill="#4FAF63"/><path d="M32 26c0-7 4-11 11-11 0 7-4 11-11 11z" fill="#3E8A4E"/>` },
  { k: 'lv2', name: 'Botanist', lvl: 2, bg: '#DDF1E5', ring: '#1F7A5C', svg: `${AV_LEAF('#2F8A57', 28, 42, .78)}<circle cx="38" cy="30" r="10" fill="#fff" fill-opacity=".45" stroke="#13231C" stroke-width="3.5"/><path d="M45 37l7 7" stroke="#13231C" stroke-width="5" stroke-linecap="round"/>` },
  { k: 'lv3', name: 'Connoisseur', lvl: 3, bg: '#E9EEF2', ring: '#8C9AA6', svg: `<path d="M24 38l-5 18 7-4 4 6 3-17z" fill="#C2375E"/><path d="M40 38l5 18-7-4-4 6-3-17z" fill="#A82E50"/><circle cx="32" cy="30" r="15" fill="#C7D0D8" stroke="#8C9AA6" stroke-width="2.5"/>${AV_LEAF('#1F7A5C', 32, 36, .48)}` },
  { k: 'lv4', name: 'High Roller', lvl: 4, bg: '#EFE6FA', ring: '#7B4FC9', svg: `<path d="M18 24l7-9h14l7 9-14 26z" fill="#9C74E0"/><path d="M18 24h28L32 50z" fill="#7B4FC9"/><path d="M25 15l-1 9 8 26 8-26-1-9" fill="none" stroke="#C9B3F2" stroke-width="1.5"/>${AV_LEAF('#BFE6D0', 32, 33, .32)}` },
  { k: 'lv5', name: 'Master Toker', lvl: 5, bg: '#FFF1C4', ring: '#D4A015', svg: `<path d="M17 24l7 6 8-12 8 12 7-6-3 15H20z" fill="#E8B923"/><g fill="#C2375E"><circle cx="32" cy="16" r="2.5"/><circle cx="17" cy="22" r="2"/><circle cx="47" cy="22" r="2"/></g><rect x="20" y="37" width="24" height="4" rx="1.5" fill="#D4A015"/>${AV_LEAF('#1F7A5C', 32, 53, .48)}` },
  // one of a kind: only the profile whose `special` matches can use it (checked again in set_avatar)
  { k: 'theone', name: 'The One', only: true, bg: '#06110D', ring: '#E8B923', svg: `<g stroke="#E8B923" stroke-width="1.4" stroke-linecap="round" opacity=".28">${Array.from({ length: 16 }, (_, i) => `<path transform="rotate(${i * 22.5} 32 34)" d="M32 ${i % 2 ? 12 : 8}v-4"/>`).join('')}</g><circle cx="32" cy="34" r="20" fill="#1F7A5C" opacity=".35"/><circle cx="32" cy="34" r="13" fill="#3FBF8A" opacity=".28"/><g transform="translate(32 47)">${[[-80, 12], [-54, 17], [-27, 23], [0, 28], [27, 23], [54, 17], [80, 12]].map(([a, l]) => `<g transform="rotate(${a})"><path d="M0 0C3 -${(l * .3).toFixed(1)} 3.3 -${(l * .7).toFixed(1)} 0 -${l}C-3.3 -${(l * .7).toFixed(1)} -3 -${(l * .3).toFixed(1)} 0 0Z" fill="#A6F3CD"/><path d="M0 -1V-${(l * .82).toFixed(1)}" stroke="#2E9C6E" stroke-width=".7" stroke-linecap="round"/></g>`).join('')}<path d="M0 0v9" stroke="#A6F3CD" stroke-width="2.4" stroke-linecap="round"/></g><ellipse cx="32" cy="12" rx="11" ry="3.2" fill="none" stroke="#F7D35C" stroke-width="2.4"/><circle cx="46" cy="46" r="8" fill="#E8B923" stroke="#06110D" stroke-width="1.6"/><path d="M43.6 43.4l2.9-2h.9v9.4M43.6 50.8h6.4" fill="none" stroke="#06110D" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>${[[14, 20, 3.2, '#F7D35C', 1], [51, 22, 2.2, '#BFF2D6', .9], [16, 44, 1.6, '#BFF2D6', .7]].map(([x, y, r, c, o]) => `<path d="M${x} ${y - r}Q${x + r * .18} ${y - r * .18} ${x + r} ${y}Q${x + r * .18} ${y + r * .18} ${x} ${y + r}Q${x - r * .18} ${y + r * .18} ${x - r} ${y}Q${x - r * .18} ${y - r * .18} ${x} ${y - r}Z" fill="${c}" opacity="${o}"/>`).join('')}<circle cx="32" cy="32" r="26.5" fill="none" stroke="#E8B923" stroke-width=".8" opacity=".6"/>` },
];
const avOf = k => AVATARS.find(a => a.k === k) || AVATARS[0];
// One picture: free ones on their colour, level ones with a ring in the level's metal.
const avSvg = (k, size = 32) => { const a = avOf(k); return `<svg class="pfp${a.only ? ' pfp-one' : ''}" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><circle cx="32" cy="32" r="32" fill="${a.bg}"/>${a.svg}${a.ring ? `<circle cx="32" cy="32" r="30" fill="none" stroke="${a.ring}" stroke-width="4"/>` : ''}</svg>`; };
const gMean = () => { let s = 0, n = 0; S.products.forEach(p => { if (p.n > 0) { s += N(p.mean) * p.n; n += p.n; } }); return n ? s / n : 0; };
const bay = (p, C) => (p.n / (p.n + 10)) * N(p.mean) + (10 / (p.n + 10)) * C;
const trow = (p, i, sub) => `<a class="tr" href="/product/${esc(p.slug)}"><span class="rank">${i + 1}</span><div class="tm"><b>${esc(p.name)}</b><div class="mu">${esc(p.cultivator_name)} · ${esc(p.format_name)}</div><div class="mu">${sub}</div></div><div class="th">${ph(p)}</div></a>`;
/* ---------- strains: flower is grouped by strain, other formats stay as products ---------- */
const isFlower = p => p.format_slug === 'flower' && p.strain_id;
const UNK = 'unknown-cultivator', isUnk = p => p.cultivator_slug === UNK, known = a => a.filter(p => !isUnk(p));
const num = t => (t && !/^</.test(t) ? parseFloat(t) : null);
function groupItems(list) {
  const g = new Map(), out = [];
  list.forEach(p => {
    if (!isFlower(p)) { out.push({ kind: 'product', p }); return; }
    if (!g.has(p.strain_id)) { const o = { kind: 'strain', id: p.strain_id, slug: p.strain_slug, name: p.strain_name, items: [] }; g.set(p.strain_id, o); out.push(o); }
    g.get(p.strain_id).items.push(p);
  });
  return out;
}
function agg(items) {
  const n = items.reduce((a, p) => a + p.n, 0), mean = n ? items.reduce((a, p) => a + (N(p.mean) || 0) * p.n, 0) / n : null;
  const thc = items.map(p => num(p.thc)).filter(x => x != null), pr = items.map(p => priceOf(p)).filter(Boolean).map(r => r.price_pence);
  const types = [...new Set(items.map(p => p.type).filter(Boolean))];
  return { n, mean, thcMin: thc.length ? Math.min(...thc) : null, thcMax: thc.length ? Math.max(...thc) : null, pMin: pr.length ? Math.min(...pr) : null, pMax: pr.length ? Math.max(...pr) : null, types, cover: (items.find(p => p.cover_path) || {}).cover_path || null, created: items.map(p => String(p.created_at)).sort().pop() };
}
const range = (a, b, f) => (a == null ? '' : a === b ? f(a) : `${f(a)}–${f(b)}`);
const strainCard = g => { const a = agg(g.items), k = new Set(known(g.items).map(p => p.cultivator_id)).size; return `<article class="cardw"><a class="card" href="/strain/${esc(g.slug)}">${ph({ id: g.id, name: g.name, cover_path: a.cover, format_slug: 'flower', strain_id: g.id })}<div class="cb"><h3>${esc(g.name)}</h3><div class="mu">${k ? `Flower · ${k} UK grower${k === 1 ? '' : 's'}` : 'Flower · Not prescribed in the UK yet'}</div>${a.n ? `<div><span class="st">${stars(a.mean)}</span> <b>${a.mean.toFixed(1)}</b> <span class="mu">(${a.n})</span></div>` : '<div class="mu">No reviews yet</div>'}${a.thcMin != null ? `<div class="mu">THC ${range(a.thcMin, a.thcMax, x => x + '%')}</div>` : ''}${a.pMin != null ? `<div class="mu prl">${range(a.pMin, a.pMax, gbp)} · last checked</div>` : ''}</div></a></article>`; };
const itemCard = it => (it.kind === 'strain' ? strainCard(it) : card(it.p));
const itemMetrics = it => (it.kind === 'strain' ? (() => { const a = agg(it.items); return { n: a.n, mean: a.mean, created: a.created, name: it.name }; })() : { n: it.p.n, mean: N(it.p.mean), created: String(it.p.created_at), name: it.p.name });
const UNWANTED = new Set(['anxiety', 'dry_mouth', 'dizziness', 'red_eyes', 'concentration']);
function sayWhat(stats, items) {
  if (!stats.length) return '';
  const lvl = m => (m >= 2 ? 'strong' : m >= 1.2 ? 'often' : m >= 0.6 ? 'some' : null);
  const lab = e => e.label.toLowerCase().replace(' / tiredness', '').replace(' / hunger', '');
  const list = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
  const good = stats.filter(e => !UNWANTED.has(e.key)).sort((a, b) => b.mean_level - a.mean_level), bad = stats.filter(e => UNWANTED.has(e.key)).sort((a, b) => b.mean_level - a.mean_level);
  const top = good.filter(e => ['strong', 'often'].includes(lvl(e.mean_level))).map(lab), some = good.filter(e => lvl(e.mean_level) === 'some').map(lab), side = bad.filter(e => lvl(e.mean_level)).map(lab);
  const out = [];
  const sl = stats.find(e => e.key === 'sleepiness'), en = stats.find(e => e.key === 'energised');
  if (sl && en && lvl(sl.mean_level) && lvl(en.mean_level)) out.push('Experiences vary: some people feel sleepy, others feel energised.');
  if (top.length) out.push(`People most often report ${list(top)}.`);
  if (some.length) out.push(`${list(some).replace(/^./, c => c.toUpperCase())} ${some.length > 1 ? 'come' : 'comes'} up for some people.`);
  if (side.length) out.push(`Commonly reported unwanted effects: ${list(side)}.`);
  const rated = known(items).filter(p => p.n >= 5);
  if (rated.length >= 2 && rated.every(p => N(p.mean) >= 4.2)) out.push('Whoever grows it, reviewers rate this strain highly.');
  else if (rated.length >= 2 && rated.every(p => N(p.mean) <= 2.5)) out.push('Across growers, reviewers consistently rate this strain poorly.');
  return out.join(' ');
}
const empty = (t, link) => `<div class="empty">${t}${link ? ` <a href="${link[0]}">${link[1]}</a>` : ''}</div>`;

/* ---------- data ---------- */
/* Catalogue cache (8 Dec): the product list, growers, prices and strain photos change at most daily, so they are kept in the
   browser for 24 hours (localStorage) instead of being downloaded from the database on every visit. Ratings, photos on cards,
   activity and tags change with every approved review, so those small lists are always fetched fresh and laid over the saved copy.
   Admin changes, and a logo click on the home page, fetch everything fresh. If storage is blocked or full, it just loads normally. */
const CAT_KEY = 'strainz.cat.v2', CAT_TTL = 24 * 3600 * 1000;
const catGet = () => { try { const c = JSON.parse(localStorage.getItem(CAT_KEY) || 'null'); return c && c.v === 2 && Date.now() - c.t < CAT_TTL && Array.isArray(c.d.p) ? c.d : null; } catch { return null; } };
const catPut = d => { try { localStorage.setItem(CAT_KEY, JSON.stringify({ v: 2, t: Date.now(), d })); } catch { try { localStorage.removeItem(CAT_KEY); } catch { /* storage blocked */ } } };
async function loadCatalogue(fresh) {
  let d = fresh ? null : catGet(); const cached = !!d; let partial = false; const opt = pr => pr.catch(e => { console.warn(e); partial = true; return []; });
  if (!d) {
    const [p0, c0, f0, e0, l0, pr0, sp0, mo0, cs0] = await Promise.all([
      q(sb.from('product_cards').select('*')), q(sb.from('cultivators').select('*').order('name')), q(sb.from('product_formats').select('*').order('name')),
      opt(q(sb.from('effect_definitions').select('*').order('display_order'))), opt(q(sb.from('levels').select('*').order('rank'))), SHOW_PRICES ? opt(q(sb.from('latest_prices').select('*'))) : [],
      opt(q(sb.from('strains').select('id,popular_rank,notes,photo_url,photo_page,photo_credit,photo_licence,photo_licence_url').or('photo_url.not.is.null,popular_rank.not.is.null,notes.not.is.null'))),
      opt(q(sb.from('strain_effect_stats').select('strain_id,key,mean_level').in('key', ['sleepiness', 'energised']))),
      q(sb.from('product_specs').select('product_id,spec_key,value_text').in('spec_key', ['cart_size', 'irradiation'])).catch(() => [])]);
    d = { p: p0, c: c0, f: f0, e: e0, l: l0, pr: pr0, sp: sp0, mo: mo0, cs: cs0 }; if (!partial) catPut(d);
  }
  const [live, a, ts] = await Promise.all([cached ? q(sb.from('product_cards').select('id,n,mean,c1,c2,c3,c4,c5,cover_path').or('n.gt.0,cover_path.not.is.null')).catch(() => null) : null,
    opt(q(sb.from('product_activity').select('*'))), opt(q(sb.from('product_tag_stats').select('product_id,tag,n')))]);
  let p = d.p; const { c, f, e, l, pr, sp, mo } = d;
  if (live) { const lv = Object.fromEntries(live.map(x => [x.id, x])), none = { n: 0, mean: null, c1: 0, c2: 0, c3: 0, c4: 0, c5: 0, cover_path: null }; p = p.map(x => ({ ...x, ...(lv[x.id] || (Number(x.n) > 0 || x.cover_path ? none : {})) })); }
  S.csize = Object.fromEntries((d.cs || []).filter(x => x.spec_key === 'cart_size').map(x => [x.product_id, x.value_text]));
  S.irr = Object.fromEntries((d.cs || []).filter(x => x.spec_key === 'irradiation' && x.value_text).map(x => [x.product_id, x.value_text]));
  S.products = p.map(x => ({ ...x, n: Number(x.n || 0) })); S.cults = c.filter(x => x.slug !== UNK); S.formats = [...f].sort((a, b) => (b.slug === 'flower') - (a.slug === 'flower')); /* Flower first, then A to Z (owner, 15 Dec) */ S.effects = e; S.levels = l;
  S.act = Object.fromEntries(a.map(x => [x.product_id, Number(x.reviews_month)]));
  S.prices = Object.fromEntries(pr.map(x => [x.product_id, x]));
  S.products.forEach(x => cartPct(x, S.prices[x.id]));
  if (!S.cmp.length) { try { const ids = JSON.parse(sessionStorage.getItem('strainz.cmp') || '[]'); S.cmp = [...new Set(Array.isArray(ids) ? ids : [])].filter(id => S.products.some(p => p.id === id)).slice(0, 4); } catch { /* storage blocked */ } }
  S.sphoto = Object.fromEntries(sp.filter(x => x.photo_url).map(x => [x.id, x])); S.srank = Object.fromEntries(sp.filter(x => x.popular_rank).map(x => [x.id, x.popular_rank]));
  S.snotes = Object.fromEntries(sp.filter(x => x.notes && x.notes.length).map(x => [x.id, x.notes]));
  S.ptags = {}; for (const t of ts) (S.ptags[t.product_id] ||= []).push({ tag: t.tag, n: t.n }); for (const k in S.ptags) S.ptags[k].sort((m, n) => n.n - m.n);
  S.smood = {}; const mm = {}; for (const r of mo) (mm[r.strain_id] ||= {})[r.key] = Number(r.mean_level);
  for (const [k, v] of Object.entries(mm)) { const sl = v.sleepiness || 0, en = v.energised || 0; if (sl >= 1.2 && sl > en + 0.4) S.smood[k] = 'night'; else if (en >= 1.2 && en > sl + 0.4) S.smood[k] = 'day'; }
}
/* ---------- review promotion (15 Dec): £1 for every 5 valid reviews, max 25 per person, 30 days or 2,500 reviews (changed 16 Dec) ---------- */
S.promo = null; S.myPromo = null;
async function loadPromo() { try { S.promo = await q(sb.rpc('promo_current')); } catch (e) { console.error(e); S.promo = null; } }
const pOpen = () => !!(S.promo && S.promo.open);
const pMoney = pence => (pence % 100 ? gbp(pence) : `£${pence / 100}`);
const pEnd = p => new Date(new Date(p.ends_at).getTime() - 60000);
const pMine = () => { const m = S.myPromo, p = S.promo; if (!m || !p) return null; const rows = m.rows.filter(r => r.promo_id === p.id), c = k => rows.filter(r => r.status === k).length, valid = c('valid'), checking = c('checking'); return { joined: m.entries.some(e => e.promo_id === p.id), rows, valid, checking, invalid: c('invalid'), used: valid + checking, earned: Math.floor(Math.min(valid, p.max_per_person) / p.per_reviews) * p.reward_pence, paid: m.paid.filter(x => x.promo_id === p.id).reduce((a, x) => a + x.amount_pence, 0) }; };
async function loadMe() {
  S.user = S.session ? S.session.user : null; S.myPromo = null; S.profile = null; S.favs = new Set(); S.tried = new Set(); S.consents = new Set(); S.pts = { approved: 0, pending: 0 }; S.alerts = { prices: true, stock: true }; S.myClinic = null; S.myRevs = [];
  if (!S.user) return;
  try {
    const [pr, f, t, pp, cs] = await Promise.all([
      q(sb.from('profiles').select('username,role,avatar,special').eq('id', S.user.id).maybeSingle()), q(sb.from('favourites').select('product_id')), q(sb.from('tried_products').select('product_id')),
      q(sb.from('user_points').select('approved,pending').maybeSingle()), q(sb.from('consents').select('purpose').is('withdrawn_at', null))]);
    S.profile = pr; S.favs = new Set(f.map(x => x.product_id)); S.tried = new Set(t.map(x => x.product_id)); S.consents = new Set(cs.map(x => x.purpose));
    if (pp) S.pts = { approved: Number(pp.approved), pending: Number(pp.pending) };
  } catch (e) { fail(e); }
  try { const ap = await q(sb.from('alert_prefs').select('prices,stock').maybeSingle()); if (ap) S.alerts = ap; } catch (e) { console.error(e); }
  try { S.myRevs = await q(sb.from('reviews').select('product_id,rating,status,created_at').eq('user_id', S.user.id).neq('status', 'withdrawn').not('product_id', 'is', null).order('created_at', { ascending: false }).limit(200)); } catch (e) { console.error(e); }
  try { S.myClinic = await q(sb.from('member_clinic').select('choice,clinic_id,other_name').maybeSingle()); } catch (e) { console.error(e); }
  try { const [pe, pr, po] = await Promise.all([q(sb.from('promo_entries').select('promo_id,joined_at')), q(sb.from('promo_reviews').select('promo_id,status,product_id,created_at')), q(sb.from('promo_payouts').select('promo_id,amount_pence,paid_at'))]); S.myPromo = { entries: pe || [], rows: pr || [], paid: po || [] }; } catch (e) { console.error(e); }
}
S.notes = [];
async function loadNotes() { S.notes = []; if (!S.user) return; try { S.notes = await q(sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(30)); } catch (e) { console.error(e); } await loadQueue(); }
/* staff: what is waiting for approval (counts only), shown in the bell and on the Admin tabs */
S.queue = [];
const cnt = t => sb.from(t).select('id', { count: 'exact', head: true });
const QUEUE = [
  ['reviews', 'Reviews to check', () => cnt('reviews').eq('status', 'pending')],
  ['photos', 'Photos to check', () => cnt('product_images').eq('status', 'pending').or('check_status.is.null,check_status.not.in.(checking,running)')],
  ['requests', 'Product suggestions', () => cnt('product_requests').eq('status', 'new')],
  ['updates', '"Help us update" reports', () => cnt('info_reports').eq('status', 'new')],
  ['promo', 'Promotion reviews to check', () => cnt('promo_reviews').eq('status', 'checking')],
  ['inbox', 'Contact messages', () => cnt('contact_messages').eq('status', 'new')],
  ['inbox', 'Reported reviews', () => cnt('reports').eq('status', 'open')]
];
async function loadQueue() {
  if (!isStaff()) { S.queue = []; return; }
  S.queue = (await Promise.all(QUEUE.map(async ([k, t, f]) => { try { const { count, error } = await f(); if (error) throw error; return { k, t, n: count || 0 }; } catch (e) { console.error(e); return { k, t, n: 0 }; } }))).filter(x => x.n > 0);
}
const queued = k => S.queue.filter(x => !k || x.k === k).reduce((a, x) => a + x.n, 0);
const unread = () => S.notes.filter(n => !n.read_at).length + Object.keys(drafts()).length + queued();
const BELL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
function renderBell() { const b = $('#bell'); if (!b) return; const n = unread(); b.innerHTML = `${BELL}<span class="vh">${n ? `Notifications, ${n} new` : 'Notifications'}</span>${n ? `<span class="bdg" aria-hidden="true">${n > 9 ? '9+' : n}</span>` : ''}`; }
A.notes = async () => {
  const ds = Object.entries(drafts()).map(([pid, o]) => ({ p: S.products.find(x => x.id === pid), o })).filter(x => x.p);
  modal(`<h2>Notifications</h2>${S.queue.length ? `<h3 style="margin:14px 0 6px">Needs your approval</h3>${S.queue.map(x => `<div class="note new"><div><span class="nk">Admin</span>${esc(x.t)}: <b>${x.n}</b></div><button class="btn s" data-a="toAdmin" data-k="${esc(x.k)}">Open</button></div>`).join('')}` : ''}${ds.length ? `<h3 style="margin:14px 0 6px">Unfinished reviews</h3>${ds.map(({ p, o }) => `<div class="note"><div><b>${esc(p.name)}</b><div class="mu" style="font-size:13px">Started ${fmtD(new Date(o.ts))}</div></div><span class="row" style="margin:0"><button class="btn s" data-a="review" data-id="${esc(p.id)}">Finish</button><button class="btn s o" data-a="dropDraft" data-id="${esc(p.id)}">Discard</button></span></div>`).join('')}` : ''}${S.notes.length ? `<h3 style="margin:14px 0 6px">Updates</h3>${S.notes.map(n => `<div class="note ${n.read_at ? '' : 'new'}"><div><span class="nk">${esc(({ price_change: 'Price change', back_in_stock: 'Back in stock', review_live: 'Review', review_rejected: 'Review', photo_live: 'Photo', photo_rejected: 'Photo', suggestion_added: 'Suggestion' })[n.kind] || 'Update')}</span>${esc(n.title)}<div class="mu" style="font-size:13px">${fmtD(n.created_at)}</div></div>${n.link ? `<a class="btn s o" href="${esc(n.link)}" data-a="close">View</a>` : ''}</div>`).join('')}` : ''}${!ds.length && !S.notes.length && !S.queue.length ? '<p class="mu">Nothing new. We\'ll let you know here when your reviews and photos have been checked, and when products in your favourites change price or come back in stock.</p>' : ''}<p class="mu" style="font-size:13px;margin:14px 0 0">Price and stock alerts are for products in your favourites. <a href="/account" data-a="close">Change alert settings</a></p>`);
  const ids = S.notes.filter(n => !n.read_at).map(n => n.id);
  if (ids.length) { try { await q(sb.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids)); S.notes.forEach(n => { if (!n.read_at) n.read_at = new Date().toISOString(); }); renderBell(); } catch (e) { console.error(e); } }
};
A.dropDraft = d => { dropDraft(d.id); A.notes(); };
A.toAdmin = d => { closeM(); S.tab = d.k; go('/admin'); };
function draftNudge() {
  if (!S.user) return; let seen = false; try { seen = sessionStorage.getItem('strainz.nudged') === '1'; } catch { /* storage blocked */ }
  const ds = Object.keys(drafts()).map(pid => S.products.find(x => x.id === pid)).filter(Boolean);
  if (seen || !ds.length) return; try { sessionStorage.setItem('strainz.nudged', '1'); } catch { /* storage blocked */ }
  const el = document.createElement('div'); el.className = 'nudge'; el.setAttribute('role', 'status');
  el.innerHTML = `<span>You have ${ds.length === 1 ? `an unfinished review of <b>${esc(ds[0].name)}</b>` : `${ds.length} unfinished reviews`}.</span><span class="row" style="margin:0"><button class="btn s" data-a="${ds.length === 1 ? 'review' : 'notes'}" data-id="${esc(ds[0].id)}">${ds.length === 1 ? 'Finish it' : 'View'}</button><button class="btn s o" data-a="nudgeX">Later</button></span>`;
  document.body.appendChild(el);
}
A.nudgeX = () => { const n = document.querySelector('.nudge'); if (n) n.remove(); };
const refresh = async fresh => { await Promise.all([loadCatalogue(fresh), loadMe(), loadPromo()]); await loadNotes(); renderChrome(); };

/* ---------- header and footer ---------- */
function renderChrome() {
  const cur = (location.pathname || '/').replace(/^\/cultivator\//, '/cultivators/').replace(/^\/clinic\//, '/clinics/').replace(/^\/strain\//, '/strains/').replace(/^\/product\//, '/explore/');
  const link = (h, t) => `<a href="${h}" class="${cur === h || (h !== '/' && cur.startsWith(h)) ? 'on' : ''}"${cur === h ? ' aria-current="page"' : ''}><span>${t}</span></a>`;
  $('#hd').innerHTML = `<div class="hd"><div class="hl"><button class="btn s add" data-a="suggest" title="Can't find a product? Suggest it">${PLUS}<span>Suggest a product</span></button><a class="btn o s" href="/compare">Compare${S.cmp.length ? ` (${S.cmp.length})` : ''}</a></div><a class="logo" href="/" aria-label="STRAINZ home"><svg class="lm" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="15" fill="#13231C"/><path d="M20 20.5H44L20 43.5H44" fill="none" stroke="#BFE6D0" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg><span>STRAIN<i>Z</i></span></a><nav aria-label="Main">${link('/', 'Home')}${link('/explore', 'Explore')}${link('/strains', 'Strains')}${link('/trending', 'Trending')}${link('/cultivators', 'Cultivators')}${link('/clinics', 'Clinics')}${S.cmp.length ? link('/compare', `Compare (${S.cmp.length})`).replace('<a ', '<a data-mo="1" ') : ''}${S.user ? link('/my-reviews', 'My reviews') : ''}${link('/about', 'About')}${isStaff() ? link('/admin', 'Admin') : ''}</nav><div class="hr">${S.user ? `<button class="bell" id="bell" data-a="notes" title="Notifications"></button><a class="btn s acb" href="/account">${S.profile ? avSvg(S.profile.avatar, 22) : ''}<span class="acn">${esc(S.profile ? S.profile.username : 'Account')}</span><span class="pts">${S.pts.approved} pts</span></a>` : '<button class="btn s o" data-a="auth" data-mode="in">Log in</button><button class="btn s" data-a="auth" data-mode="up">Sign up</button>'}</div></div>`;
  $('#ft').innerHTML = '<div class="wrap"><b>STRAINZ does not sell, supply, distribute or prescribe cannabis, and does not give medical advice.</b> Reviews are individual, subjective experiences, not clinical evidence or treatment recommendations.<div class="fl"><a href="/about">Contact</a><a href="/privacy">Privacy notice</a><a href="/terms">Terms</a><a href="/cookies">Cookie policy</a>' + (S.promo && S.promo.starts_at ? '<a href="/promotion">Promotion terms</a>' : '') + '<button class="lk" data-a="cookies">Cookie settings</button><span>© STRAINZ</span></div></div>';
  renderBell();
}

/* ---------- pages ---------- */
async function home() {
  const trend = groupItems([...S.products].sort((a, b) => (S.act[b.id] || 0) - (S.act[a.id] || 0) || b.n - a.n)).slice(0, 4);
  // Recently reviewed (20 Dec): products with the newest approved reviews, one card per product
  let newest = [];
  try {
    const rr = await q(sb.from('public_reviews').select('product_id,created_at').not('product_id', 'is', null).order('created_at', { ascending: false }).limit(80));
    const byId = new Map(S.products.map(p => [p.id, p])), seen = new Set();
    for (const r of rr) { if (seen.has(r.product_id)) continue; seen.add(r.product_id); const p = byId.get(r.product_id); if (p) newest.push({ kind: 'product', p }); if (newest.length >= 8) break; }
  } catch (e) { console.error(e); }
  return `<section class="hero"><div class="wm" aria-hidden="true">STRAINZ</div><div class="wrap hc"><h1>See what other patients say.</h1><p>Reviews and photos of prescribed cannabis products in the UK, from the people taking them. We don't sell anything.</p><form class="sb" data-form="hsearch" autocomplete="off" role="search"><input name="q" data-input="hs" placeholder="Search products, strains or cultivators" aria-label="Search"><div id="sug"></div></form><div class="chips">${S.formats.map(f => `<a class="chip" href="/explore" data-a="fmt" data-f="${esc(f.slug)}">${esc(f.name)}</a>`).join('')}</div></div></section>
${promoBanner()}<section style="padding-bottom:0"><div class="wrap"><h2>Browse by category</h2><div class="tiles">${S.formats.map(f => { const n = S.products.filter(p => p.format_slug === f.slug).length; return `<a class="tile" href="/explore" data-a="fmt" data-f="${esc(f.slug)}">${ico(f.slug)}<b>${esc(f.name)}</b><span class="mu">${n ? `${n} product${n > 1 ? 's' : ''}` : 'Coming soon'}</span></a>`; }).join('')}</div></div></section>
<section><div class="wrap"><h2>Trending this month</h2>${trend.length ? `<div class="grid">${trend.map(itemCard).join('')}</div>` : empty('No products yet.')}</div></section>
<section style="padding-top:0"><div class="wrap"><div class="panel sgb"><button class="sgi" data-a="suggest" aria-label="Suggest a product" title="Suggest a product">${PLUS}</button><div style="flex:1;min-width:220px"><h3 style="font-size:22px">Is something missing?</h3><p class="mu" style="margin:4px 0 0">If a product you've been prescribed isn't on STRAINZ yet, tell us about it. We check every detail before it goes live.</p></div><button class="btn" data-a="suggest">Suggest a product</button></div></div></section>
${newest.length ? `<section style="padding-top:0"><div class="wrap"><h2>Recently reviewed</h2><div class="grid">${newest.map(itemCard).join('')}</div></div></section>` : ''}
<section style="padding-top:0"><div class="wrap two"><div class="panel"><span class="tag">Community</span><h3 style="margin:12px 0 8px;font-size:24px">Tried something? Say how it went.</h3><p class="mu">Sign up with an anonymous username, add your review and earn points.</p>${S.user ? '<a class="btn" href="/explore">Find a product</a>' : '<button class="btn" data-a="auth" data-mode="up">Sign up</button>'}</div><div class="panel"><span class="tag">Compare</span><h3 style="margin:12px 0 8px;font-size:24px">Compare products</h3><p class="mu">Put up to four next to each other and see where the specs and patient reports differ.</p><a class="btn" href="/compare">Compare products</a></div></div></section>`;
}
const rankOf = it => (it.kind === 'strain' && S.srank && S.srank[it.id]) || 99999;
const ukOf = it => (it.kind === 'strain' ? (known(it.items).length ? 1 : 0) : 1);
/* ---------- Explore (layout v2: filter sidebar) ---------- */
const TASTE_FILTER = { Citrus: ['lemon', 'lime', 'orange'], Fruity: ['blueberry', 'berry', 'strawberry', 'grape', 'cherry', 'banana', 'pineapple', 'tropical', 'peach', 'apple', 'melon'], Sweet: ['sweet', 'cream', 'cookie'], Earthy: ['earthy', 'pine', 'coffee'], Gassy: ['fuel'], Spicy: ['spice', 'garlic', 'cheese'], Fresh: ['mint', 'pine'] };
/* Cartridges (8 Dec): the size comes from, in order, a size we've checked (product_specs "cart_size", from pharmacy
   listings), the listing name ("x 1g"), or the pharmacy pack size. Strength listed per gram or ml (e.g. 807 mg/g) is a
   concentration, so it's simply divided by 10. Strength listed as a total (e.g. 850 mg) is divided by the size; with no
   size known, the owner's 3 Dec rule applies: up to 500 mg in total means a 0.5 g cartridge, more means 1 g. */
const parseSize = v => { const m = String(v || '').match(/([\d.]+)\s*(g|ml)\b/i); return m && +m[1] > 0 && +m[1] <= 5 ? { v: +m[1], u: m[2].toLowerCase() } : null; };
const cartSize = (p, r) => (S.csize && parseSize(S.csize[p.id])) || parseSize((String(p.name || '').match(/x\s*[\d.]+\s*(?:g|ml)\b/i) || [])[0]) || (r && /^(g|ml)$/i.test(r.pack_unit || '') ? parseSize(`${r.pack_size}${r.pack_unit}`) : null);
const sizeTxt = p => (p.cart_g ? `${p.cart_g}${p.cart_u || 'g'}` : '');
function cartPct(p, r) {
  if (p.format_slug !== 'cartridge' || !/mg/i.test(String(p.thc || ''))) return;
  const mg = x => { const m = String(x || '').match(/(<)?\s*([\d.]+)\s*mg/i); return m ? { lt: !!m[1], v: Number(m[2]) } : null; };
  const t = mg(p.thc), c = mg(p.cbd); if (!t) return;
  const sz = cartSize(p, r), perG = /mg\s*\/\s*(g|ml)/i.test(String(p.thc));
  const size = sz ? sz.v : perG ? null : (t.v + (c && !c.lt ? c.v : 0) <= 500 ? 0.5 : 1);
  const pct = x => { const v = perG || !size ? x.v / 10 : x.v <= size * 1000 ? x.v / (size * 1000) * 100 : x.v / 10; return `${x.lt ? '<' : ''}${v < 1 && v > 0 ? 1 : Math.round(v)}%`; };
  p.thc_mg = p.thc; p.cbd_mg = p.cbd; p.cart_g = size; p.cart_u = sz ? sz.u : 'g'; p.thc = pct(t); if (c) p.cbd = pct(c);
}
/* THC strength scales per type (3 Dec): each type is listed in its own unit, so each gets its own slider. */
const STRENGTH = {
  flower: { unit: '%', step: 1, re: /%/, note: 'Percentage of the flower\'s weight.' },
  cartridge: { unit: '%', step: 5, re: /%/, note: 'Worked out from the mg listed. A figure per gram (like 800 mg/g) is 80%. A total per cartridge is divided by the cartridge size.' },
  oil: { unit: ' mg/ml', step: 5, re: /mg\/ml/i, note: 'Milligrams of THC per ml of oil.' },
  edible: { unit: ' mg', step: 1, re: /mg/i, note: 'Milligrams of THC in each piece.' },
  suppository: { unit: ' mg', step: 1, re: /mg/i, note: 'Milligrams of THC in each one.' } };
// The product's strength in its type's own unit. "<5 mg/ml" counts as just under 5.
const thcVal = p => { const s = STRENGTH[p.format_slug], t = String(p.thc || ''), m = t.match(/[\d.]+/); if (!s || !m || !s.re.test(t)) return null; const n = parseFloat(m[0]); return isNaN(n) ? null : /</.test(t.slice(0, m.index)) ? n - 0.01 : n; };
const thcMax = f => { const s = STRENGTH[f]; if (!s) return 0; const top = Math.max(0, ...S.products.filter(p => p.format_slug === f).map(p => thcVal(p) || 0)); const blk = s.step * 5; return Math.max(blk, Math.ceil(top / blk) * blk); };
const thcShow = (f, v) => { const s = STRENGTH[f]; if (!s || !v) return 'any'; return `${Number(v).toLocaleString('en-GB')}${s.unit}`; };
// Two-handle THC range: S.ex.thc is the minimum, S.ex.thcx the maximum (0 means no maximum).
// Strength only filters when the chosen types share one scale (flower and cartridges are both %).
const thcFmt = () => { const f = S.ex.fmts || []; if (!f.length || !f.every(k => STRENGTH[k])) return null; return new Set(f.map(k => STRENGTH[k].unit)).size === 1 ? f[0] : null; };
const thcTop = () => Math.max(0, ...(S.ex.fmts || []).map(thcMax));
const thcRange = () => { const x = S.ex, f = thcFmt(), s = STRENGTH[f]; if (!s) return 'any'; const max = thcTop(), lo = x.thc || 0, hi = x.thcx || max, u = v => `${Number(v).toLocaleString('en-GB')}${s.unit}`; return !lo && hi >= max ? 'any' : lo === hi ? u(lo) : !lo ? `up to ${u(hi)}` : hi >= max ? `${u(lo)} and up` : `${u(lo)} to ${u(hi)}`; };
const thcFill = () => { const max = thcTop() || 1, lo = S.ex.thc || 0, hi = S.ex.thcx || max; return `left:${lo / max * 100}%;right:${100 - hi / max * 100}%`; };
const exThcInner = () => { const x = S.ex, f = thcFmt(), s = STRENGTH[f]; if (!s) return `<div class="xfl">THC strength</div><p class="mu xsm">${(x.fmts || []).length ? 'The types you picked are measured differently, so pick types that share a scale (flower and cartridges are both in %).' : 'Choose a type above to filter by strength. Each type is measured differently.'}</p>`; const max = thcTop(), lo = Math.min(x.thc || 0, max), hi = Math.min(x.thcx || max, max), notes = [...new Set(x.fmts.map(k => STRENGTH[k].note))].join(' '); return `<div class="xfl" id="exthcl">THC <b id="exthcv">${esc(thcRange())}</b></div><div class="dual"><span class="dualf" id="exthcf" style="${thcFill()}"></span><input id="exthc" type="range" min="0" max="${max}" step="${s.step}" value="${lo}" data-input="exthc" aria-label="Lowest THC" aria-valuetext="${esc(thcShow(f, lo))}"><input id="exthcx" type="range" min="0" max="${max}" step="${s.step}" value="${hi}" data-input="exthcx" aria-label="Highest THC" aria-valuetext="${esc(thcShow(f, hi))}"></div><div class="xrng mu"><span>0${s.unit === '%' ? '%' : ''}</span><span>${esc(thcShow(f, max))}</span></div><p class="mu xsm">${esc(notes)}</p>`; };
const onlyCarts = () => S.ex.fmts.length > 0 && S.ex.fmts.every(k => k === 'cartridge');
// Cartridges: size is the main filter, THC strength is optional (owner, 3 Dec).
const exThcBox = () => { const x = S.ex; if (!x.fmts.includes('cartridge')) return exThcInner(); const cs = S.products.filter(p => p.format_slug === 'cartridge'), n = g => cs.filter(p => (p.cart_g || 0) === g).length, lab = g => { if (!g) return 'Not listed'; const us = new Set(cs.filter(p => p.cart_g === g).map(p => p.cart_u || 'g')); return us.size > 1 ? `${g}g / ${g}ml` : `${g}${[...us][0] || 'g'}`; }, gs = [...new Set(cs.map(p => p.cart_g || 0))].sort((a, b) => (a || 99) - (b || 99)); const sizes = `<div class="xfl">Cartridge size</div><div class="xtags">${gs.map(g => `<button type="button" class="xt xsz ${x.sizes.includes(g) ? 'on' : ''}" data-a="exSize" data-g="${g}" aria-pressed="${x.sizes.includes(g)}">${lab(g)} <span class="mu">${n(g)}</span></button>`).join('')}</div><p class="mu xsm">Sizes come from pharmacy listings. Some makers don't publish a size, so those show as "Not listed".</p>`; return onlyCarts() ? `${sizes}<details class="xopt" ${x.thc || x.thcx ? 'open' : ''}><summary>THC strength (optional)</summary>${exThcInner()}</details>` : `${sizes}<div style="margin-top:14px">${exThcInner()}</div>`; };
/* THC:CBD balance (3 Dec). The usual way medical cannabis is described: by its THC:CBD ratio.
   Worked out from the share of CBD in THC + CBD; a "<" (trace) amount counts as none. */
const cbdShare = p => { const g = v => { const m = String(v || '').match(/(<)?\s*([\d.]+)/); return m ? (m[1] ? 0 : Number(m[2])) : null; }; const t = g(p.thc), c = g(p.cbd); if (t == null && c == null) return null; const tt = t || 0, cc = c || 0; return tt + cc ? cc / (tt + cc) : null; };
const BAL = [['thc', 'THC-dominant', 'Mostly THC, more than about 2 parts THC to 1 CBD', v => v < 0.3], ['1:1', 'Balanced', 'Similar amounts of THC and CBD', v => v >= 0.3 && v <= 0.7], ['cbd', 'CBD-dominant', 'Mostly CBD, more than about 2 parts CBD to 1 THC', v => v > 0.7]];
const balHit = (p, k) => { const b = BAL.find(x => x[0] === k), v = cbdShare(p); return !b || (v != null && b[3](v)); };
/* Irradiation (15 Dec): flower only. Known from a checked listing (product_specs "irradiation": "Irradiated" or
   "Not irradiated", optionally with the method, e.g. "Irradiated (gamma)"), or from the pharmacy listing name
   ("(Irradiated)", "Non-irradiated"). Anything else is "Not listed": we never guess. */
const IRR = [['yes', 'Irradiated', 'Treated with radiation to kill mould and bacteria'], ['no', 'Not irradiated', 'Not treated with radiation'], ['', 'Not listed', "We haven't found this in a pharmacy or maker's listing yet"]];
// Montu also shortens these in names: (IR) = irradiated; (NIR), (Non-IR), (NR) = not irradiated.
const IRR_NO = /\((non-?ir|nir|nr)\)|non[- ]?irradiated|not irradiated|unirradiated/i, IRR_YES = /\((ir|irradiated)\)|\birradiated\b/i;
const irrOf = p => { if (p.format_slug !== 'flower') return null; const v = String((S.irr || {})[p.id] || '').trim(), n = String(p.name || ''); if (/^(not|non)\b|non-?irradiated/i.test(v)) return 'no'; if (/irradiated/i.test(v)) return 'yes'; if (IRR_NO.test(n)) return 'no'; if (IRR_YES.test(n)) return 'yes'; return ''; };
const irrTxt = p => { const k = irrOf(p); if (k === null) return ''; const v = String((S.irr || {})[p.id] || ''); return k && v ? v : (IRR.find(x => x[0] === k) || [])[1]; };
const tasteHit = (p, t) => (S.ptags[p.id] || []).some(x => x.tag === t) || (S.snotes[p.strain_id] || []).some(n => TASTE_FILTER[t].includes(n));
const exFiltered = () => {
  const x = S.ex, ql = (x.q || '').toLowerCase(), cset = x.clinic && S.cids[x.clinic] ? new Set(S.cids[x.clinic]) : null;
  const a = S.products.filter(p => (!x.fmts.length || x.fmts.includes(p.format_slug)) && (!x.sizes.length || p.format_slug !== 'cartridge' || x.sizes.includes(p.cart_g || 0)) && (!x.cults.length || x.cults.includes(p.cultivator_id)) && (!ql || `${p.name} ${p.strain_name || ''} ${p.cultivator_name}`.toLowerCase().includes(ql)) && (!thcFmt() || (!x.thc && !x.thcx) || ((thcVal(p) ?? -1) >= (x.thc || 0) && (!x.thcx || (thcVal(p) ?? Infinity) <= x.thcx))) && (!x.bals.length || x.bals.some(k => balHit(p, k))) && (!(x.irr || []).length || (irrOf(p) !== null && x.irr.includes(irrOf(p)))) && (!x.tastes.length || x.tastes.some(t => tasteHit(p, t))) && (!x.photos || p.cover_path) && (!cset || cset.has(p.id)));
  const items = groupItems(a).map(it => ({ it, m: itemMetrics(it) })).filter(o => !x.min || (o.m.n && o.m.mean >= x.min));
  items.sort((A, B) => { const m = A.m, n = B.m; return x.sort === 'rating' ? (n.mean || 0) - (m.mean || 0) : x.sort === 'new' ? n.created.localeCompare(m.created) : x.sort === 'name' ? m.name.localeCompare(n.name) : n.n - m.n || ukOf(B.it) - ukOf(A.it) || rankOf(A.it) - rankOf(B.it) || m.name.localeCompare(n.name); });
  return items.map(o => o.it);
};
const exList = () => { const a = exFiltered(), ns = a.filter(i => i.kind === 'strain').length, np = a.length - ns, lim = S.ex.lim || 60; return `<p class="mu xcount">${[ns ? `${ns} strain${ns === 1 ? '' : 's'}` : '', np ? `${np} product${np === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ') || '0 results'}${ns ? ' · Flower is grouped by strain. Open one to see every grower.' : ''}</p>${a.length ? `<div class="grid xgrid">${a.slice(0, lim).map(itemCard).join('')}${a.length <= lim ? sgCard(S.ex.q) : ''}</div>${a.length > lim ? `<p style="text-align:center;margin:22px 0"><button class="btn o" data-a="exMore">Show more (${a.length - lim} left)</button></p>` : ''}` : `<div class="panel">No matches${S.ex.q ? ` for “${esc(S.ex.q)}”` : ''}. Try a different search, <button class="lk" data-a="clearEx">clear filters</button>, or <button class="lk" data-a="suggest" data-name="${esc(S.ex.q)}">suggest this product</button> if it isn't listed yet.</div>`}`; };
const exChips = () => { const x = S.ex, c = [], chip = (k, t) => c.push(`<button class="xa" data-a="exRm" data-k="${esc(k)}">${esc(t)} <span aria-hidden="true">×</span><span class="vh">Remove filter</span></button>`);
  if (x.q) chip('q', `“${x.q.length > 40 ? `${x.q.slice(0, 40)}…` : x.q}”`); x.fmts.forEach(k => { const f = S.formats.find(v => v.slug === k); if (f) chip('fmts:' + k, f.name); }); x.sizes.forEach(g => chip('sizes:' + g, g ? `${g}g cartridge` : 'Size not listed')); x.tastes.forEach(t => chip('tastes:' + t, t)); if ((x.thc || x.thcx) && thcFmt()) chip('thc', `THC ${thcRange()}`); x.bals.forEach(k => chip('bals:' + k, `THC:CBD ${(BAL.find(b => b[0] === k) || [])[1]}`)); (x.irr || []).forEach(k => chip('irr:' + k, k ? (IRR.find(b => b[0] === k) || [])[1] : 'Irradiation not listed')); x.cults.forEach(id => { const cu = S.cults.find(v => v.id === id); if (cu) chip('cults:' + id, cu.name); }); if (+x.min) chip('min', `${x.min}+ stars`); if (x.photos) chip('photos', 'Has patient photos'); if (x.clinic) { const cl = (S.clinics || []).find(v => v.id === x.clinic); if (cl) chip('clinic', `On ${cl.name}'s list`); }
  return c.length ? `${c.join('')}<button class="lk" data-a="clearEx">Clear all</button>` : ''; };
const exCount = () => { const x = S.ex; return x.fmts.length + x.sizes.length + x.tastes.length + x.bals.length + (x.irr || []).length + x.cults.length + [x.thc || x.thcx, +x.min, x.photos, x.clinic].filter(Boolean).length; };
document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('.xf > details')) S.xfOpen = e.target.open; }, true);
const exRefresh = () => { const sm = $('.xf > details > summary'); if (sm) sm.innerHTML = `Filters${exCount() ? ` <span class="xn">${exCount()}</span>` : ''}`; const l = $('#exl'), c = $('#exact'); if (l) l.innerHTML = exList(); if (c) c.innerHTML = exChips(); };
const exCultOpts = () => `<option value="">${S.ex.cults.length ? 'Add another grower' : 'All growers'}</option>${S.cults.filter(c => !S.ex.cults.includes(c.id)).map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}`;
const exCultPicked = () => S.ex.cults.map(id => { const c = S.cults.find(v => v.id === id); return c ? `<button type="button" class="xt on" data-a="exRm" data-k="cults:${esc(id)}" aria-label="Remove ${esc(c.name)}">${esc(c.name)} <span aria-hidden="true">×</span></button>` : ''; }).join('');
const exIrrBox = () => { const x = S.ex, fl = S.products.filter(p => p.format_slug === 'flower'); if (!fl.length || (x.fmts.length && !x.fmts.includes('flower'))) return ''; const n = k => fl.filter(p => irrOf(p) === k).length; return `<div class="xfg"><div class="xfl">Irradiation <span class="mu">(flower)</span></div><div class="xtags">${IRR.map(([k, l, d]) => `<button type="button" class="xt xir ${(x.irr || []).includes(k) ? 'on' : ''}" data-a="exIrr" data-k="${k}" aria-pressed="${(x.irr || []).includes(k)}" title="${esc(d)}">${esc(l)} <span class="mu">${n(k)}</span></button>`).join('')}</div><p class="mu xsm">From pharmacy and maker listings. Picking one shows flower only.</p></div>`; };
async function explore() {
  try { await loadClinics(); if (S.ex.clinic) { const cl = S.clinics.find(c => c.id === S.ex.clinic); if (cl) await clinicIds(cl); else S.ex.clinic = ''; } } catch (e) { console.error(e); S.ex.clinic = ''; }
  const x = S.ex, opt = (v, t, c) => `<option value="${esc(v)}" ${c ? 'selected' : ''}>${esc(t)}</option>`, cnt = slug => S.products.filter(p => p.format_slug === slug).length;
  const box = (v, t, n) => `<label class="xo"><input type="checkbox" value="${esc(v)}" data-change="exfmt" ${x.fmts.includes(v) ? 'checked' : ''}> <span>${esc(t)}</span><span class="mu">${n}</span></label>`;
  return `<section><div class="wrap"><div class="xhead"><h1>Explore</h1><label class="xsearch"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" data-input="exq" value="${esc(x.q)}" placeholder="Search products, strains or growers" aria-label="Search"></label></div>
<div class="xact" id="exact">${exChips()}</div>
<div class="xl"><aside class="xf" aria-label="Filters"><details ${S.xfOpen ?? (!window.matchMedia || matchMedia('(min-width:701px)').matches) ? 'open' : ''}><summary>Filters${exCount() ? ` <span class="xn">${exCount()}</span>` : ''}</summary>
<fieldset><legend>Type</legend>${S.formats.filter(f => cnt(f.slug)).map(f => box(f.slug, f.name, cnt(f.slug))).join('')}<p class="mu xsm">Pick as many as you like. None picked shows every type.</p></fieldset>
<div class="xfg" id="exthcbox">${exThcBox()}</div>
<div class="xfg"><div class="xfl">THC:CBD balance</div><div class="xtags">${BAL.map(([k, l, d]) => `<button type="button" class="xt xb ${x.bals.includes(k) ? 'on' : ''}" data-a="exBal" data-k="${esc(k)}" aria-pressed="${x.bals.includes(k)}" title="${esc(d)}">${esc(l)}</button>`).join('')}</div><p class="mu xsm">Based on each product's THC to CBD ratio. Balanced means roughly 1:1.</p></div>
<div id="exirr">${exIrrBox()}</div>
<div class="xfg"><div class="xfl">Taste and smell</div><div class="xtags">${Object.keys(TASTE_FILTER).map(t => `<button type="button" class="xt xtt ${x.tastes.includes(t) ? 'on' : ''}" data-a="exTaste" data-t="${t}" aria-pressed="${x.tastes.includes(t)}">${t}</button>`).join('')}</div><p class="mu xsm">From patient tags and our strain descriptions.</p></div>
${(S.clinics || []).some(c => c.products) ? `<div class="xfg"><label class="xfl" for="exclinic">Clinic</label><select id="exclinic" data-change="exclinic"><option value="">Any clinic</option>${clinicSorted(S.clinics.filter(c => c.products)).map(c => opt(c.id, `${c.name}${S.myClinic && S.myClinic.clinic_id === c.id ? ' (your clinic)' : ''}`, x.clinic === c.id)).join('')}</select><p class="mu xsm">Products on the clinic's own published list.</p></div>` : ''}
<div class="xfg"><label class="xfl" for="excult">Grower</label><select id="excult" data-change="excult">${exCultOpts()}</select><div class="xtags xsel" id="excults">${exCultPicked()}</div></div>
<label class="xfg xfl">Rating<select data-change="exmin">${[0, 3, 4].map(v => opt(v, v ? `${v} stars and up` : 'Any rating', +x.min === v)).join('')}</select></label>
<label class="xo"><input type="checkbox" data-change="exphoto" ${x.photos ? 'checked' : ''}> <span>Has patient photos</span></label>
</details></aside>
<div class="xr"><div class="xrh"><span class="mu">Showing the most useful first</span><label class="xsort">Sort by<select data-change="exsort">${opt('reviews', 'Most reviewed', x.sort === 'reviews')}${opt('rating', 'Highest rated', x.sort === 'rating')}${opt('new', 'Newest', x.sort === 'new')}${opt('name', 'A to Z', x.sort === 'name')}</select></label></div><div id="exl">${exList()}</div></div></div></div></section>`;
}

/* ---------- Product page (layout v2: option A) ---------- */
async function product(slug) {
  const p = S.products.find(x => x.slug === slug); if (!p) return empty('We could not find that product.', ['/explore', 'Browse all products']);
  const [specs, revs, eff, imgs, tg, sd] = await Promise.all([
    q(sb.from('product_specs').select('*').eq('product_id', p.id)), q(sb.from('public_reviews').select('*').eq('product_id', p.id).order('created_at', { ascending: false }).limit(100)),
    q(sb.from('product_effect_stats').select('*').eq('product_id', p.id).order('label')), q(sb.from('public_images').select('*').eq('product_id', p.id).order('position', { ascending: true, nullsFirst: false }).order('approved_at', { ascending: false }).limit(12)), q(sb.from('product_tag_stats').select('tag,n').eq('product_id', p.id)),
    p.strain_id ? q(sb.from('strains').select('description').eq('id', p.strain_id).maybeSingle()) : null]);
  if (S.rfor !== p.id) { S.rfor = p.id; S.rsort = 'new'; S.rall = false; }
  const inCmp = S.cmp.includes(p.id), fv = S.favs.has(p.id), tr = S.tried.has(p.id), dist = [5, 4, 3, 2, 1].map(i => [i, Number(p['c' + i]) || 0, p.n ? Math.round((Number(p['c' + i]) / p.n) * 100) : 0]);
  const srcName = { manufacturer: 'Manufacturer data', coa: 'Certificate of analysis', admin: 'STRAINZ (from public UK listings)', pharmacy: 'Pharmacy listing' };
  const SPK = { type: 'Type', terpenes: 'Terpenes', origin: 'Country of origin', extract: 'Extract', availability: 'Availability', cart_size: 'Cartridge size', irradiation: 'Irradiation' };
  const extra = specs.filter(s => !['thc', 'cbd'].includes(s.spec_key)), sv = k => { const s = specs.find(x => x.spec_key === k); return s ? s.value_text ?? `${s.value_numeric ?? ''} ${s.unit || ''}`.trim() : ''; };
  const r = SHOW_PRICES && !isUnk(p) ? S.prices[p.id] : null, typ = sv('type') || p.type, avail = sv('availability');
  const chips = [p.thc ? `<b>THC</b> ${esc(p.thc)}` : '', p.cbd ? `<b>CBD</b> ${esc(p.cbd)}` : '', typ ? esc(typ) : '', esc(p.format_name) + (r && r.pack_size ? ` · ${Number(r.pack_size)}${esc(r.pack_unit || '')}` : ''), avail ? esc(avail) : ''].filter(Boolean).map(x => `<span class="chip">${x}</span>`).join('');
  const k = isFlower(p) ? new Set(known(S.products.filter(x => x.strain_id === p.strain_id && isFlower(x))).map(x => x.cultivator_id)).size : 0;
  const growers = !isFlower(p) ? '' : isUnk(p) ? `<p class="panel" style="margin:0">${k ? `This is for reviews where you don't remember who grew your ${esc(p.strain_name)}. If you do know, please review that grower's version instead, as every grow is different. <a href="/strain/${esc(p.strain_slug)}">See the ${k} known grower${k === 1 ? '' : 's'}</a>` : `No UK grower lists ${esc(p.strain_name)} yet. Reviews here aren't linked to a particular grower.`}</p>` : k > 1 ? `<p class="mu" style="margin:0">Also grown by ${k - 1} other UK grower${k - 1 === 1 ? '' : 's'}. <a href="/strain/${esc(p.strain_slug)}">Compare all growers of ${esc(p.strain_name)} →</a></p>` : '';
  const sorted = [...revs].sort((m, n) => S.rsort === 'high' ? n.rating - m.rating || n.created_at.localeCompare(m.created_at) : S.rsort === 'low' ? m.rating - n.rating || n.created_at.localeCompare(m.created_at) : n.created_at.localeCompare(m.created_at)), shown = S.rall ? sorted : sorted.slice(0, 6);
  const sch = (v, t) => `<button class="sc ${S.rsort === v ? 'on' : ''}" data-a="rsort" data-v="${v}" aria-pressed="${S.rsort === v}">${t}</button>`;
  const rv = x => `<article class="rv2"><div class="rvh"><span class="av pf" aria-hidden="true">${avSvg(x.avatar, 32)}</span><b>${esc(x.username || 'Deleted user')}</b><span class="st" aria-label="${x.rating} out of 5 stars">${stars(x.rating)}</span><span class="mu rvd">${fmtD(x.created_at)}</span>${(x.promo ? '<span class="rvpm" title="This reviewer joined the STRAINZ review promotion (£1 for every 5 valid reviews). The reward never depends on the rating.">Entered in a STRAINZ promotion</span>' : '')}</div>${(x.tags || []).length ? `<div class="rtags">${x.tags.map(t => `<span class="rtag">${esc(t)}</span>`).join('')}</div>` : ''}${x.body ? `<p>${esc(x.body)}</p>` : ''}${S.user ? `<button class="lk mu rvr" data-a="report" data-id="${esc(x.id)}">Report</button>` : ''}</article>`;
  return `<section class="pv2"><div class="wrap">
<nav class="crumb" aria-label="Breadcrumb"><a href="/explore">Explore</a> › <span>${esc(p.format_name)}</span>${isFlower(p) ? ` › <a href="/strain/${esc(p.strain_slug)}">${esc(p.strain_name)}</a>` : ''}</nav>${edBtn('product', p.id)}
<div class="pp"><div class="ppg">${ph(p)}<div class="thumbs2">${imgs.map(i => `<button class="tb2" data-a="pimg" data-src="${esc(imgUrl(i.storage_path))}" aria-label="Show patient photo"><img src="${esc(imgUrl(i.storage_path))}" alt="" loading="lazy"></button>`).join('')}<button class="tb2 add" data-a="review" data-id="${esc(p.id)}">+ Add a photo</button></div>${credit(p, isFlower(p) ? `the ${p.strain_name} strain` : `a ${p.format_name.toLowerCase()}`)}</div>
<div class="ppi">${isUnk(p) ? '<span class="mu">Cultivator not known</span>' : `<a class="pgrow" href="/cultivator/${esc(p.cultivator_slug)}">${cLogo(p.cultivator_id)}${esc(p.cultivator_name)}</a>`}
<h1>${esc(p.name)}</h1>
<div class="rrow"><span class="rbig">${p.n ? N(p.mean).toFixed(1) : '–'}</span>${p.n ? `<span class="st" aria-label="${N(p.mean).toFixed(1)} out of 5 stars">${stars(p.mean)}</span>` : ''}<a href="#reviews">${p.n ? `${p.n} review${p.n === 1 ? '' : 's'}` : 'No reviews yet'}</a></div>
${chips || !p.n ? `<div class="chips">${chips || ''}${p.n ? '' : '<span class="fstc">Be the first to review</span>'}</div>` : ''}
${qrCard(p)}
${SHOW_PRICES && !isUnk(p) ? (r ? `<div class="pbox"><div><div class="mu xsm">Last listed price</div><div class="pv">${gbp(r.price_pence)}${perUnit(r) ? ` <span class="mu">· ${perUnit(r)}</span>` : ''}</div></div><div class="mu xsm" style="text-align:right">Checked ${fmtD(r.checked_on)}<br>${esc(r.source)}</div></div><p class="mu pnote">${PRICE_NOTE}</p>` : '<div class="pbox"><span class="mu">We haven\'t checked a price for this product yet.</span></div>') : ''}
<div class="acts"><button class="btn bigb" data-a="review" data-id="${esc(p.id)}">Write a review</button><button class="btn o" data-a="fav" data-id="${esc(p.id)}" aria-pressed="${fv}">${fv ? '♥ Saved' : '♡ Save'}</button><button class="btn o" data-a="cmp" data-id="${esc(p.id)}" aria-pressed="${inCmp}">${inCmp ? '✓ Comparing' : '+ Compare'}</button><button class="btn o" data-a="tried" data-id="${esc(p.id)}" aria-pressed="${tr}">${tr ? '✓ Tried' : "I've tried this"}</button></div>
${growers}</div></div>
<div class="tri"><div class="c2"><h2>Taste and smell</h2>${tagChips(tg, p.n)}</div>
<div class="c2"><h2>Ratings</h2>${p.n ? `<div class="dist">${dist.map(([i, c, v]) => `<span>${i}★</span><div class="bt"><b style="width:${v}%"></b></div><span class="mu">${c}</span>`).join('')}</div>` : '<p class="mu">No ratings yet.</p>'}${(() => { const a = revs.filter(x => x.would_again); return a.length >= 3 ? `<p class="wag"><b>${a.filter(x => x.would_again === 'yes').length} of ${a.length}</b> would ask for it again</p>` : ''; })()}</div>
<div class="c2"><h2>Patient-reported experiences</h2><p class="mu xsm">Subjective reports, not clinical effects. Average on a 0 to 3 scale, shown once at least 5 people have answered.</p>${eff.length ? eff.map(e => `<div class="bar"><span>${esc(e.label)}</span><div class="bt"><b style="width:${(N(e.mean_level) / 3) * 100}%"></b></div><span class="mu">${N(e.mean_level).toFixed(1)} · n=${e.n}</span></div>`).join('') : '<p class="mu">Not enough responses yet.</p>'}</div>
${isUnk(p) ? '' : `<div class="c2"><h2>Details</h2><dl class="dl"><dt>THC</dt><dd>${esc(p.thc || 'Not available')}${p.thc_mg ? ` <span class="mu">(listed as ${esc(p.thc_mg)}${p.cart_g ? `, ${sizeTxt(p)} cartridge` : ''})</span>` : ''}</dd><dt>CBD</dt><dd>${esc(p.cbd || 'Not available')}${p.cbd_mg ? ` <span class="mu">(listed as ${esc(p.cbd_mg)})</span>` : ''}</dd>${extra.map(s => `<dt>${esc(SPK[s.spec_key] || s.spec_key)}</dt><dd>${esc(s.value_text ?? `${s.value_numeric ?? ''} ${s.unit || ''}`)}</dd>`).join('')}${p.format_slug === 'flower' && !specs.some(s => s.spec_key === 'irradiation') ? `<dt>Irradiation</dt><dd>${esc(irrTxt(p))}${irrOf(p) ? ' <span class="mu">(from the pharmacy listing name)</span>' : ''}</dd>` : ''}</dl><p class="mu xsm">${specs.length ? `Source: ${esc([...new Set(specs.map(s => srcName[s.source] || s.source))].join(', '))}.` : 'Manufacturer details have not been added yet.'} Not confirmed by STRAINZ unless marked verified.</p></div>`}</div>
<div class="rvs" id="reviews"><div class="rvl"><div class="rvt"><h2>Reviews</h2>${revs.length > 1 ? `<div class="scs">${sch('new', 'Newest')}${sch('high', 'Highest rated')}${sch('low', 'Lowest rated')}</div>` : ''}</div>
${revs.length ? shown.map(rv).join('') : firstBanner(p)}
${revs.length > shown.length ? `<button class="btn o" data-a="rall">Show all ${revs.length} reviews</button>` : ''}</div>
<aside class="rva">${sd && sd.description ? `<h2>About ${esc(p.strain_name)}</h2><p>${esc(sd.description)}</p><a href="/strain/${esc(p.strain_slug)}">See the strain page →</a>` : `<h2>Every grow is different</h2><p>Reviews here are for this exact product. ${isFlower(p) ? `See how other growers' ${esc(p.strain_name)} compares.` : 'Compare it with similar products side by side.'}</p><a href="${isFlower(p) ? `/strain/${esc(p.strain_slug)}` : '/compare'}">${isFlower(p) ? 'Compare growers →' : 'Open compare →'}</a>`}</aside></div>
</div></section>`;
}
A.pimg = d => { const m = $('.ppg .ph'); if (m) m.innerHTML = `<img src="${esc(d.src)}" alt="Patient photo" loading="lazy">`; };
A.rsort = d => { S.rsort = d.v; route(true); };
A.rall = () => { S.rall = true; route(true); };

const vrow = (p, title) => { const r = priceOf(p); return `<a class="vr" href="/product/${esc(p.slug)}"><div class="th">${ph(p)}</div><div class="tm"><b>${title === p.cultivator_name ? cLogo(p.cultivator_id) : ''}${esc(title)}</b><div class="mu">${esc(p.name)}</div><div class="mu">THC ${esc(p.thc || '–')} · CBD ${esc(p.cbd || '–')}${p.type ? ` · ${esc(p.type)}` : ''}</div></div><div class="vs"><div>${p.n ? `<span class="st">${stars(p.mean)}</span> ${N(p.mean).toFixed(1)} <span class="mu">(${p.n})</span>` : '<span class="mu">No reviews</span>'}</div>${r ? `<div class="prl">${gbp(r.price_pence)}${r.pack_size ? ` <span class="mu">/ ${Number(r.pack_size)} ${esc(r.pack_unit || '')}</span>` : ''}</div><div class="mu" style="font-size:12px">Checked ${fmtD(r.checked_on)}</div>` : '<div class="mu">Price not checked</div>'}</div></a>`; };
/* ---------- Strain page (layout v2: taste header and grower table) ---------- */
async function strain(slug) {
  const items = S.products.filter(p => isFlower(p) && p.strain_slug === slug);
  if (!items.length) return empty('We could not find that strain.', ['/explore', 'Browse all strains']);
  const name = items[0].strain_name, a = agg(items), ids = items.map(p => p.id), sid = items[0].strain_id, unk = items.find(isUnk);
  if (S.sgfor !== sid) { S.sgfor = sid; S.sgrow = ''; }
  const groups = Object.values(known(items).reduce((m, p) => ((m[p.cultivator_id] ||= { c: p.cultivator_name, vs: [] }).vs.push(p), m), {})).map(g => ({ ...g, a: agg(g.vs), best: Math.max(...g.vs.map(p => N(p.mean) || 0)) }));
  const [stats, revs, about, stg] = await Promise.all([q(sb.from('strain_effect_stats').select('*').eq('strain_id', sid).order('label')), q(sb.from('public_reviews').select('*').in('product_id', ids).order('created_at', { ascending: false }).limit(40)), q(sb.from('strains').select('description').eq('id', sid).maybeSingle()), q(sb.from('product_tag_stats').select('product_id,tag,n').in('product_id', ids))]);
  const stags = Object.entries(stg.reduce((m, t) => ((m[t.tag] = (m[t.tag] || 0) + t.n), m), {})).map(([tag, n]) => ({ tag, n }));
  const ptop = pid => stg.filter(t => t.product_id === pid).sort((m, n) => n.n - m.n).slice(0, 2).map(t => t.tag).join(', ');
  const sort = S.ssort || 'cult', byId = Object.fromEntries(items.map(p => [p.id, p]));
  const rows = groups.sort((m, n) => sort === 'thc' ? (n.a.thcMax || 0) - (m.a.thcMax || 0) : sort === 'rating' ? n.best - m.best || n.a.n - m.a.n : sort === 'price' ? (m.a.pMin || 1e9) - (n.a.pMin || 1e9) : m.c.localeCompare(n.c)).flatMap(g => g.vs.sort((m, n) => (num(m.thc) || 0) - (num(n.thc) || 0)));
  const summary = sayWhat(stats, items), so = (v, t) => `<option value="${v}" ${sort === v ? 'selected' : ''}>${t}</option>`;
  const t = tasteArt({ id: sid, name, strain_id: sid, format_slug: 'flower' }), cover = { id: sid, name, cover_path: a.cover, format_slug: 'flower', strain_id: sid };
  const rshown = revs.filter(r => !S.sgrow || (byId[r.product_id] || {}).cultivator_id === S.sgrow || (S.sgrow === 'unk' && isUnk(byId[r.product_id] || {}))).slice(0, 12);
  const gch = (v, l) => `<button class="sc ${S.sgrow === v ? 'on' : ''}" data-a="sgrow" data-v="${esc(v)}" aria-pressed="${S.sgrow === v}">${esc(l)}</button>`;
  const growersWithReviews = [...new Map(revs.map(r => byId[r.product_id]).filter(p => p && !isUnk(p)).map(p => [p.cultivator_id, p.cultivator_name])).entries()];
  const row = p => { const r = priceOf(p); return `<tr><td><a class="tg2" href="/product/${esc(p.slug)}"><b>${cLogo(p.cultivator_id)}${esc(p.cultivator_name)}</b><span class="mu">${esc(p.name)}${irrOf(p) && !IRR_NO.test(p.name) && !IRR_YES.test(p.name) ? ` · ${esc(irrTxt(p))}` : ''}</span></a></td><td data-l="THC">${esc(p.thc || '–')}</td><td class="nw" data-l="Last listed price">${r ? `${perUnit(r) || gbp(r.price_pence)}<div class="mu xsm">Checked ${fmtD(r.checked_on)}</div>` : '<span class="mu">Not checked yet</span>'}</td><td class="nw" data-l="Rating">${p.n ? `<span class="st">★</span> ${N(p.mean).toFixed(1)} <span class="mu">(${p.n})</span>` : '<span class="mu">No reviews</span>'}</td><td data-l="Top tags">${esc(ptop(p.id)) || '<span class="mu">–</span>'}</td><td class="r"><a href="/product/${esc(p.slug)}">View</a></td></tr>`; };
  return `<section class="sh" style="background:${t.bg}"><div class="wrap shw"><div class="shl"><nav class="crumb" aria-label="Breadcrumb"><a href="/strains">Strains</a> › <span>${esc(name)}</span></nav>${edBtn('strain', sid)}
<div class="chips"><span class="chip">Strain · Flower</span>${a.types.length ? `<span class="chip">${esc(a.types.join(' / '))}</span>` : ''}</div>
<h1>${esc(name)}</h1>${about && about.description ? `<p class="shd">${esc(about.description)}</p><p class="mu xsm">Written by STRAINZ from widely published information on its parent strains, aroma and taste. Every grow is different, so the product you're prescribed may vary.</p>` : '<p class="shd mu">We haven\'t written a description for this strain yet.</p>'}
<div class="stiles"><div><span>Rating</span><b>${a.n ? a.mean.toFixed(1) : '–'}</b><small>${a.n ? `${a.n} review${a.n === 1 ? '' : 's'}` : 'No reviews yet'}</small></div><div><span>UK growers</span><b>${groups.length}</b></div><div><span>THC</span><b class="nw">${a.thcMin != null ? range(a.thcMin, a.thcMax, x => x + '%') : '–'}</b></div></div></div>
<div class="sha">${ph(cover)}${credit(cover, `the ${name} strain`)}</div></div></section>
<section class="sv2"><div class="wrap">
<div class="c2"><div class="cmh"><h2>Compare UK growers</h2><select data-change="ssort" aria-label="Sort growers">${so('cult', 'Grower A to Z')}${so('rating', 'Highest rated')}${so('thc', 'Highest THC')}${so('price', 'Lowest last checked price')}</select></div><p class="mu" style="margin:0 0 10px">Same strain, different grows. Pick the one you were prescribed.</p>
<div class="tblw"><table class="gt"><thead><tr><th>Grower and product</th><th>THC</th><th>Last listed price</th><th>Rating</th><th>Top tags</th><th><span class="vh">Open</span></th></tr></thead><tbody>${rows.map(row).join('') || '<tr><td colspan="6" class="mu">No UK growers listed yet.</td></tr>'}${unk ? `<tr class="unk"><td colspan="5"><b>Don't know the grower?</b> <span class="mu">You can still review ${esc(name)} under "Cultivator not known".</span></td><td class="r"><a href="/product/${esc(unk.slug)}">Review</a></td></tr>` : ''}</tbody></table></div>
${SHOW_PRICES ? `<p class="mu pnote" style="border:0;margin:10px 0 0">${PRICE_NOTE}</p>` : ''}</div>
<div class="two2"><div class="c2"><h2>Taste and smell, all growers</h2>${tagChips(stags, a.n)}</div>
<div class="c2"><h2>What people say</h2>${summary ? `<p>${esc(summary)}</p>` : '<p class="mu">Not enough reports yet to summarise what people say about this strain.</p>'}<p class="mu xsm">Written automatically from patient-reported experiences across all growers. Subjective reports, not clinical effects or medical advice.</p>${stats.length ? stats.map(e => `<div class="bar"><span>${esc(e.label)}</span><div class="bt"><b style="width:${(N(e.mean_level) / 3) * 100}%"></b></div><span class="mu">${N(e.mean_level).toFixed(1)} · n=${e.n}</span></div>`).join('') : ''}</div></div>
<div class="rvt"><h2>Recent reviews</h2>${growersWithReviews.length > 1 || (growersWithReviews.length && revs.some(r => isUnk(byId[r.product_id] || {}))) ? `<div class="scs">${gch('', 'All growers')}${growersWithReviews.map(([id, n]) => gch(id, n)).join('')}${revs.some(r => isUnk(byId[r.product_id] || {})) ? gch('unk', 'Grower not known') : ''}</div>` : ''}</div>
${rshown.length ? `<div class="rgrid">${rshown.map(r => { const p = byId[r.product_id] || {}; return `<article class="rv2"><div class="rvh"><span class="av pf" aria-hidden="true">${avSvg(r.avatar, 32)}</span><b>${esc(r.username || 'Deleted user')}</b><span class="st" aria-label="${r.rating} out of 5 stars">${stars(r.rating)}</span><span class="mu rvd">${fmtD(r.created_at)}</span>${(r.promo ? '<span class="rvpm" title="This reviewer joined the STRAINZ review promotion (£1 for every 5 valid reviews). The reward never depends on the rating.">Entered in a STRAINZ promotion</span>' : '')}</div><div class="mu xsm">${esc(isUnk(p) ? 'Cultivator not known' : p.cultivator_name || '')}</div>${(r.tags || []).length ? `<div class="rtags">${r.tags.map(x => `<span class="rtag">${esc(x)}</span>`).join('')}</div>` : ''}${r.body ? `<p>${esc(r.body)}</p>` : ''}</article>`; }).join('')}</div>` : '<p class="mu">No reviews yet. Open a grower above to write the first one, or choose "Don\'t know the grower?" if you don\'t remember who grew it.</p>'}
</div></section>`;
}
A.sgrow = d => { S.sgrow = d.v; route(true); };

CH.alerts = async el => { const prev = { ...S.alerts }; S.alerts = { ...S.alerts, [el.name]: el.checked }; try { await q(sb.from('alert_prefs').upsert({ user_id: S.user.id, prices: S.alerts.prices, stock: S.alerts.stock, updated_at: new Date().toISOString() })); toast('Alert settings saved.'); } catch (e) { S.alerts = prev; el.checked = prev[el.name]; fail(e); } };
CH.ssort = el => { S.ssort = el.value; route(true); };
async function trending() {
  const C = gMean(), ps = S.products;
  const most = [...ps].filter(p => (S.act[p.id] || 0) > 0).sort((a, b) => S.act[b.id] - S.act[a.id] || b.n - a.n).slice(0, 5);
  const top = ps.filter(p => p.n >= 10).sort((a, b) => bay(b, C) - bay(a, C)).slice(0, 5);
  return `<section><div class="wrap"><h1 class="h2l">Trending</h1><div class="two"><div class="panel"><h3 style="margin-bottom:6px">Most reviewed this month</h3>${most.length ? most.map((p, i) => trow(p, i, `${S.act[p.id]} new review${S.act[p.id] > 1 ? 's' : ''} this month`)).join('') : '<p class="mu">Nothing yet this month.</p>'}</div><div class="panel"><h3 style="margin-bottom:6px">Highest rated</h3>${top.length ? top.map((p, i) => trow(p, i, `Score ${bay(p, C).toFixed(2)} · ${p.n} ratings`)).join('') : '<p class="mu">Products need at least 10 ratings to appear here.</p>'}</div></div><p class="mu" style="margin-top:16px">Lists use a published formula based only on approved patient reviews, with no paid placements. <a href="/terms" data-a="formula">See how it works</a> in Schedule 1 of the Terms.</p></div></section>`;
}
async function cultivators() {
  if (!S.cults.length) return `<section><div class="wrap"><h1 class="pgh">Cultivators</h1>${empty('No cultivators yet.')}</div></section>`;
  const g = azGroups(S.cults), ks = Object.keys(g).sort((a, b) => a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b));
  const cardH = c => { const n = S.products.filter(p => p.cultivator_id === c.id).length; return `<a class="panel cl" href="/cultivator/${esc(c.slug)}" style="text-decoration:none">${logoM(c)}<div><h3>${esc(c.name)}</h3><div class="mu">${esc([c.region, c.country].filter(Boolean).join(', '))}</div><div class="mu">${n} product${n === 1 ? '' : 's'} listed</div></div></a>`; };
  return `<section><div class="wrap"><h1 class="pgh">Cultivators</h1>${azBar(g, 'Jump to cultivators by letter')}<div class="azc">${ks.map(L => `<div class="azg">${azHead(L)}<div class="grid cgd">${g[L].map(cardH).join('')}</div></div>`).join('')}</div></div></section>`;
}
/* ---------- Strains A–Z (10 Dec): every strain that has a product, grouped by first letter, with a quick filter ---------- */
const strainList = () => { const m = {}; S.products.forEach(p => { if (!p.strain_slug || !p.strain_name) return; const x = m[p.strain_slug] ||= { slug: p.strain_slug, name: p.strain_name, n: 0, r: 0, rs: 0, g: new Set() }; x.n++; if (Number(p.n) > 0) { x.r += Number(p.n); x.rs += N(p.mean) * Number(p.n); } if (p.cultivator_name && !/not known/i.test(p.name)) x.g.add(p.cultivator_id); }); return Object.values(m); };
async function strains() {
  const list = strainList(); if (!list.length) return `<section><div class="wrap"><h1 class="pgh">Strains</h1>${empty('No strains yet.')}</div></section>`;
  const g = azGroups(list), ks = Object.keys(g).sort((a, b) => a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b));
  const row = x => { const gr = x.g.size; return `<li data-n="${esc(x.name.toLowerCase())}"><a href="/strain/${esc(x.slug)}">${esc(x.name)}</a><span class="mu">${x.r ? `<span class="st" aria-hidden="true">★</span> ${(x.rs / x.r).toFixed(1)} · ` : ''}${gr ? `${gr} UK grower${gr === 1 ? '' : 's'}` : 'No UK grower listed yet'}</span></li>`; };
  return `<section><div class="wrap"><h1 class="pgh">Strains</h1><p class="mu" style="margin:-6px 0 14px">Every strain on STRAINZ, A to Z. ${list.length.toLocaleString('en-GB')} strain${list.length === 1 ? '' : 's'}. Open one to compare UK growers and read patient reviews.</p><label class="xsearch stq"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" data-input="strainq" placeholder="Filter by name, e.g. Blue Dream" aria-label="Filter strains" autocomplete="off"></label><p class="mu xsm" id="stqn" aria-live="polite" hidden></p>${azBar(g, 'Jump to strains by letter')}<div class="azc stz">${ks.map(L => `<div class="azg" data-l="${L}">${azHead(L)}<ul class="stl">${g[L].map(row).join('')}</ul></div>`).join('')}</div></div></section>`;
}
I.strainq = el => { const v = el.value.trim().toLowerCase(); let n = 0; document.querySelectorAll('.stz .azg').forEach(grp => { let k = 0; grp.querySelectorAll('li').forEach(li => { const on = !v || li.dataset.n.includes(v); li.hidden = !on; if (on) k++; }); grp.hidden = !k; n += k; }); const out = $('#stqn'); if (out) { out.hidden = !v; out.textContent = v ? (n ? `${n} strain${n === 1 ? '' : 's'} match` : 'No strains match. Try fewer letters.') : ''; } const bar = $('.az'); if (bar) bar.hidden = !!v; };
/* ---------- Clinics (5 Dec): patients rate the clinic that prescribes to them ---------- */
const CLINIC_TAGS = ['Easy to book', 'Quick prescriptions', 'Helpful support', 'Clear about costs', 'Good stock', 'Slow replies', 'Stock problems', 'Delivery delays'];
const loadClinics = async () => { if (!S.clinics) S.clinics = (await q(sb.from('clinic_cards').select('*').order('name'))).map(c => ({ ...c, n: Number(c.n || 0), products: Number(c.products || 0) })); return S.clinics; };
const feeTxt = (pence, none = 'Not published') => pence == null ? none : pence === 0 ? 'Free' : gbp(pence);
const subTxt = c => c.sub_pence == null ? (c.sub_note === 'Not published.' ? 'Not published' : c.sub_note ? 'See note' : 'None') : `${gbp(c.sub_pence)} a ${c.sub_period || 'month'}`;
const clinicStars = c => c.n ? `<span class="st" aria-label="${N(c.mean).toFixed(1)} out of 5 stars">${stars(N(c.mean))}</span> <b>${N(c.mean).toFixed(1)}</b> <span class="mu">(${c.n})</span>` : '<span class="mu">No reviews yet</span>';
/* ---------- A–Z jump bar (5 Dec): letters with entries are links, the rest are greyed out ---------- */
const azKey = n => { const ch = (n || '').trim().normalize('NFD').charAt(0).toUpperCase(); return /[A-Z]/.test(ch) ? ch : '#'; };
const azGroups = (list, name = x => x.name) => { const g = {}; [...list].sort((a, b) => name(a).localeCompare(name(b), 'en-GB', { sensitivity: 'base' })).forEach(x => (g[azKey(name(x))] ||= []).push(x)); return g; };
const azBar = (g, label) => `<nav class="az" aria-label="${esc(label)}">${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...(g['#'] ? ['#'] : [])].map(L => g[L] ? `<a href="#az-${L === '#' ? 'num' : L}" data-a="az" data-k="${L === '#' ? 'num' : L}">${L}</a>` : `<span aria-hidden="true">${L}</span>`).join('')}</nav>`;
const azHead = L => `<h2 class="azh" id="az-${L === '#' ? 'num' : L}">${L}</h2>`;
A.az = (d, el, e) => { if (e) e.preventDefault(); const t = document.getElementById('az-' + d.k); if (!t) return; const hd = $('#hd'), bar = $('.az'), off = (hd ? hd.offsetHeight : 0) + (bar && getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0) + 10; window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - off, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
// Clinic logos are wide wordmarks as often as square icons, so they get a tile that grows to fit.
const clinicLogo = c => c.logo_url ? `<div class="logo-m li cll${c.logo_dark ? ' dkl' : ''}"><img src="${esc(c.logo_url)}" alt="${esc(c.name)} logo" loading="lazy" referrerpolicy="no-referrer" data-fb="${esc(c.name.trim()[0] || '?')}"></div>` : logoM(c);
// If a clinic's logo file stops loading, show its first letter instead of a broken image.
document.addEventListener('error', e => { const i = e.target; if (!i || i.tagName !== 'IMG' || !i.dataset.fb || !i.parentElement) return; const t = i.parentElement; t.className = 'logo-m'; t.style.background = '#2E5A45'; t.textContent = i.dataset.fb; }, true);
/* Clinics list (13 Dec): one even grid with a sort, instead of A–Z groups in columns. Every card has the same
   parts in the same place, and a button straight to the products on that clinic's published list. */
const CSORT = [['name', 'A to Z'], ['rating', 'Highest rated'], ['fee', 'Cheapest first appointment'], ['products', 'Most products listed']];
const clinicSorted = list => { const nm = (x, y) => x.name.localeCompare(y.name, 'en-GB', { sensitivity: 'base' }), k = S.csort || 'name';
  return [...list].sort(k === 'rating' ? (x, y) => (y.n ? N(y.mean) : -1) - (x.n ? N(x.mean) : -1) || y.n - x.n || nm(x, y) : k === 'fee' ? (x, y) => (x.first_fee_pence ?? 1e9) - (y.first_fee_pence ?? 1e9) || nm(x, y) : k === 'products' ? (x, y) => y.products - x.products || nm(x, y) : nm); };
const memTxt = c => c.sub_pence == null ? (c.sub_note === 'Not published.' ? '–' : c.sub_note ? 'Plans vary' : c.fees_checked_on ? 'None' : '–') : subTxt(c);
const nProd = n => `${n.toLocaleString('en-GB')} product${n === 1 ? '' : 's'}`;
/* 14 Dec: what we're missing for a clinic, so its own team can send it in. */
const CLINIC_MAIL = 'hello@strainz.uk';
const notPub = x => /not published/i.test(x || '');
const clinicGaps = c => !c.fees_checked_on ? ['fees', ...(c.products ? [] : ['product list'])] : [!c.products && 'product list', c.first_fee_pence == null && 'first appointment fee', c.follow_fee_pence == null && (!c.follow_fee_note || notPub(c.follow_fee_note)) && 'follow-up fee', c.sub_pence == null && notPub(c.sub_note) && 'membership price'].filter(Boolean);
const andList = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
const clinicMail = c => `mailto:${CLINIC_MAIL}?subject=${encodeURIComponent(`Clinic information: ${c.name}`)}`;
const clinicCard = c => `<article class="clk"><a class="clkh" href="/clinic/${esc(c.slug)}"><span class="clkl">${clinicLogo(c)}</span><span class="clkn"><h3>${esc(c.name)}</h3><span class="clnr">${clinicStars(c)}</span></span></a><dl class="clkd"><div><dt>First appointment</dt><dd>${feeTxt(c.first_fee_pence, '–')}</dd></div><div><dt>Membership</dt><dd>${memTxt(c)}</dd></div><div><dt>Products listed</dt><dd>${c.products ? c.products.toLocaleString('en-GB') : '–'}</dd></div></dl><div class="clkf"><a class="btn s o" href="/clinic/${esc(c.slug)}">Fees and reviews</a>${c.products ? `<button class="btn s" data-a="clinicProducts" data-id="${esc(c.id)}">See ${nProd(c.products)}</button>` : ''}</div>${clinicGaps(c).length ? `<p class="clkm">Part of this clinic? <a href="${clinicMail(c)}">Email us</a> your ${andList(clinicGaps(c))}.</p>` : ''}</article>`;
const clinicGrid = () => clinicSorted(S.clinics || []).map(clinicCard).join('');
CH.csort = el => { S.csort = el.value; const g = $('#clx'); if (g) g.innerHTML = clinicGrid(); };
async function clinics() {
  const list = await loadClinics();
  return `<section><div class="wrap"><h1 class="pgh">Clinics</h1><p class="mu" style="max-width:720px;margin-top:-4px">Rate the clinic that prescribes to you, and compare what each one charges. Fees come from each clinic's own website. STRAINZ isn't connected to any clinic and doesn't recommend one.</p>
${list.length ? `<div class="clxh"><span class="mu">${list.length} clinic${list.length === 1 ? '' : 's'}</span><label class="xsort">Sort by<select data-change="csort">${CSORT.map(([v, t]) => `<option value="${v}" ${(S.csort || 'name') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div><div class="clx" id="clx">${clinicGrid()}</div>` : empty('No clinics yet.')}
${helpBox('Know a fee we\'re missing, or spotted something out of date? Tell us and we\'ll check it on the clinic\'s own website.', '')}
<p class="mu xsm" style="margin-top:18px">Fees change. Always check with the clinic before you book. "–" means we haven't confirmed it yet. "Products listed" are the products on the clinic's own published list.</p></div></section>`;
}
// Every product on a clinic's published list (the same list the "Products listed" count comes from).
S.cids = {};
const clinicIds = async c => { if (!S.cids[c.id]) S.cids[c.id] = (await q(sb.from('clinic_product_ids').select('product_id').eq('clinic_id', c.id).limit(5000))).map(x => x.product_id); return S.cids[c.id]; };
const EX0 = () => ({ q: '', fmts: [], sizes: [], cults: [], tastes: [], bals: [], irr: [], min: 0, sort: 'reviews', clinic: '' });
A.clinicProducts = async (d, el) => { const c = (await loadClinics()).find(x => x.id === d.id); if (!c) return; if (el) el.disabled = true; try { await clinicIds(c); S.ex = { ...EX0(), clinic: c.id }; go('/explore'); } catch (e) { if (el) el.disabled = false; fail(e); } };
// Average and lowest price per product type, from the products we know a clinic offers.
const clinicPrices = ids => {
  const g = {};
  ids.forEach(id => { const p = S.products.find(x => x.id === id), r = p && S.prices[id]; if (!r) return; const sz = Number(r.pack_size), u = (r.pack_unit || '').toLowerCase().replace(/s$/, ''); const per = sz && /^(g|ml)$/.test(u) ? r.price_pence / sz : r.price_pence; (g[p.format_slug] ||= { name: p.format_name, unit: sz && /^(g|ml)$/.test(u) ? u : 'pack', v: [] }).v.push(per); });
  return Object.values(g).map(x => ({ ...x, n: x.v.length, avg: x.v.reduce((a, b) => a + b, 0) / x.v.length, min: Math.min(...x.v) })).sort((a, b) => b.n - a.n);
};
async function clinic(slug) {
  const c = (await loadClinics()).find(x => x.slug === slug); if (!c) return empty('We could not find that clinic.', ['/clinics', 'See all clinics']);
  const [rv, extra] = await Promise.all([q(sb.from('public_clinic_reviews').select('*').eq('clinic_id', c.id).order('created_at', { ascending: false }).limit(50)), q(sb.from('clinic_products').select('product_id').eq('clinic_id', c.id))]);
  const ids = [...new Set([...(c.catalogue_source ? S.products.filter(p => S.prices[p.id] && S.prices[p.id].source === c.catalogue_source).map(p => p.id) : []), ...extra.map(x => x.product_id)])];
  const prs = SHOW_PRICES ? clinicPrices(ids) : [], top = ids.map(id => S.products.find(p => p.id === id)).filter(Boolean).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 8);
  const tc = {}; rv.forEach(r => (r.tags || []).forEach(t => (tc[t] = (tc[t] || 0) + 1)));
  const tags = Object.entries(tc).map(([tag, n]) => ({ tag, n }));
  const row = (k, v, note) => `<dt>${k}</dt><dd>${v}${note ? `<small>${esc(note)}</small>` : ''}</dd>`;
  const known = c.fees_checked_on;
  const fees = known ? `<dl class="fdl">${row('First appointment', feeTxt(c.first_fee_pence), c.first_fee_note)}${row('Follow-ups', feeTxt(c.follow_fee_pence, 'See note'), c.follow_fee_note)}${row('Membership', subTxt(c), c.sub_note === 'Not published.' ? null : c.sub_note)}${(c.other_fees || []).length ? row('Other fees', `<ul>${c.other_fees.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`) : ''}</dl><p class="mu xsm" style="margin:12px 0 0">From <a href="${esc(c.fees_source)}" target="_blank" rel="noopener nofollow">the clinic's pricing page</a>, checked ${fmtD(c.fees_checked_on)}. Fees don't include medicine. Check with the clinic before you book.</p>` : `<p class="mu" style="margin:0">We haven't confirmed this clinic's fees yet. See <a href="${esc(c.website)}" target="_blank" rel="noopener nofollow">its website</a> for current prices.</p>`;
  const meds = `${(c.med_price_notes || []).length ? `<ul class="mpl">${c.med_price_notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="mu xsm" style="margin:6px 0 12px">The clinic's own figures.</p>` : ''}${prs.length ? `<table class="mpt"><thead><tr><th scope="col">Type</th><th scope="col">Products</th><th scope="col">Average</th><th scope="col">From</th></tr></thead><tbody>${prs.map(x => `<tr><th scope="row">${esc(x.name)}</th><td>${x.n}</td><td>${gbp(Math.round(x.avg))}${x.unit === 'pack' ? '' : ` per ${x.unit}`}</td><td>${gbp(Math.round(x.min))}${x.unit === 'pack' ? '' : ` per ${x.unit}`}</td></tr>`).join('')}</tbody></table><p class="mu xsm" style="margin:8px 0 0">Worked out from the last listed prices of the ${ids.length.toLocaleString('en-GB')} product${ids.length === 1 ? '' : 's'} we know this clinic offers. ${esc(PRICE_NOTE)}</p>` : ''}${!(c.med_price_notes || []).length && !prs.length ? `<p class="mu" style="margin:0">We don't have medicine prices for this clinic yet.</p>` : ''}`;
  const rvh = rv.map(x => `<article class="rv2"><div class="rvh"><span class="av pf" aria-hidden="true">${avSvg(x.avatar, 32)}</span><b>${esc(x.username || 'Deleted user')}</b><span class="st" aria-label="${x.rating} out of 5 stars">${stars(x.rating)}</span><span class="mu rvd">${fmtD(x.created_at)}</span>${(x.promo ? '<span class="rvpm" title="This reviewer joined the STRAINZ review promotion (£1 for every 5 valid reviews). The reward never depends on the rating.">Entered in a STRAINZ promotion</span>' : '')}</div>${(x.tags || []).length ? `<div class="rtags">${x.tags.map(t => `<span class="rtag">${esc(t)}</span>`).join('')}</div>` : ''}${x.body ? `<p>${esc(x.body)}</p>` : ''}${S.user ? `<button class="lk mu rvr" data-a="report" data-id="${esc(x.id)}">Report</button>` : ''}</article>`).join('');
  return `<section class="ch"><div class="wrap chw"><div class="chlogo">${clinicLogo(c)}</div><div class="chm"><nav class="crumb" aria-label="Breadcrumb"><a href="/clinics">Clinics</a> › <span>${esc(c.name)}</span></nav>${edBtn('clinic', c.id)}<h1>${esc(c.name)}</h1><p>${c.overview ? `${esc(c.overview)} ` : ''}STRAINZ is not connected to any clinic.</p>${c.operator ? `<p class="xsm" style="opacity:.75;margin:4px 0 0">Run by ${esc(c.operator)}.${c.pharmacy ? ` Pharmacy: ${esc(c.pharmacy)}.` : ''}</p>` : c.pharmacy ? `<p class="xsm" style="opacity:.75;margin:4px 0 0">Pharmacy: ${esc(c.pharmacy)}.</p>` : ''}<p class="row" style="margin:14px 0 0"><button class="btn s" data-a="creview" data-id="${esc(c.id)}">Rate this clinic</button>${c.website ? `<a class="btn s o dkb" href="${esc(c.website)}" target="_blank" rel="noopener nofollow">Visit website ↗</a>` : ''}</p></div>
<div class="stiles dk"><div><span>Patient rating</span><b>${c.n ? N(c.mean).toFixed(1) : '–'}</b></div><div><span>Reviews</span><b>${c.n}</b></div><div><span>Products</span><b>${ids.length ? ids.length.toLocaleString('en-GB') : '–'}</b></div></div></div></section>
<section class="cv2"><div class="wrap">
<div class="two cl2"><div class="panel"><h2 class="pnh">Fees</h2>${fees}<button class="lk upd" data-a="info" data-id="${esc(c.id)}" data-t="fees">Fee wrong or missing? Tell us</button></div><div class="panel"><h2 class="pnh">Medicine prices</h2>${meds}${c.products_note ? `<p class="mu xsm" style="margin:10px 0 0">${esc(c.products_note)}</p>` : ''}<button class="lk upd" data-a="info" data-id="${esc(c.id)}" data-t="medicine">Know a price we don't? Tell us</button></div></div>
${clinicGaps(c).length ? `<div class="cmail"><div><h2>Are you part of the ${esc(c.name)} team?</h2><p>We don't have your ${andList(clinicGaps(c))} yet. Email us at <a href="${clinicMail(c)}">${CLINIC_MAIL}</a> and we'll add it once we've checked it on your own website.</p></div><a class="btn s" href="${clinicMail(c)}">Email us</a></div>` : ''}
${top.length ? `<div class="cmh" style="margin-top:28px"><h2 class="pnh" style="margin:0">Most reviewed products here</h2>${c.products ? `<button class="btn s" data-a="clinicProducts" data-id="${esc(c.id)}">See all ${nProd(c.products)}</button>` : ''}</div>${c.catalogue_source ? `<p class="mu xsm" style="margin:-6px 0 12px">From ${esc(c.catalogue_source.replace(/ published price$/i, ''))}'s catalogue</p>` : ''}<div class="grid">${top.map(card).join('')}</div>` : ''}
<div class="cmh" style="margin-top:28px"><h2 class="pnh" style="margin:0">Patient reviews</h2><button class="btn s o" data-a="creview" data-id="${esc(c.id)}">Write a review</button></div>
${tags.length ? tagChips(tags, rv.length) : ''}
${rv.length ? `<div class="rgrid">${rvh}</div>` : `<div class="panel"><p style="margin:0">No reviews of ${esc(c.name)} yet. If they prescribe to you, you could be the first.</p></div>`}
<p class="mu xsm" style="margin-top:18px">Reviews are one patient's experience of the clinic's service, checked by a person before they appear. They aren't medical advice, and STRAINZ doesn't recommend any clinic.</p>
</div></section>`;
}
A.creview = async d => {
  if (needLogin('Log in to rate a clinic.')) return;
  const c = (await loadClinics()).find(x => x.id === d.id); if (!c) return;
  let rn = 0;
  try {
    const mine = await q(sb.from('reviews').select('created_at,status').eq('clinic_id', c.id).eq('user_id', S.user.id));
    const last = mine.filter(r => r.status !== 'rejected').map(r => new Date(r.created_at)).sort((a, b) => b - a)[0];
    if (last && nextReview(last) > new Date()) { modal(`<h2>Review again later</h2><p>You reviewed <b>${esc(c.name)}</b> on ${fmtD(last)}. You can review the same clinic once a week, so you can next review it on <b>${fmtD(nextReview(last))}</b>.</p><button class="btn" data-a="close">OK</button>`); return; }
    const since = addMonths(new Date(), -3); rn = mine.filter(r => (r.status === 'pending' || r.status === 'approved') && new Date(r.created_at) >= since).length;
  } catch (e) { fail(e); return; }
  const pnote = rn ? `<p class="rpnote">You've reviewed this clinic ${rn === 1 ? 'once' : rn === 2 ? 'twice' : `${rn} times`} in the last 3 months, so this review earns ${rn === 1 ? 'half points' : rn === 2 ? 'a quarter of the usual points' : 'no points'}.</p>` : '';
  modal(`<h2>Rate ${esc(c.name)}</h2>${pnote}<form data-form="creview" data-cid="${esc(c.id)}" novalidate><div class="stin" role="radiogroup" aria-label="Star rating">${[5, 4, 3, 2, 1].map(i => `<input type="radio" name="rating" id="c${i}" value="${i}"><label for="c${i}" title="${i} star${i > 1 ? 's' : ''}">★</label>`).join('')}</div><fieldset class="tagpick"><legend>Quick tags <span class="mu">(optional, up to 4)</span></legend>${CLINIC_TAGS.map((t, i) => `<input type="checkbox" id="ct${i}" name="tag" value="${esc(t)}"><label for="ct${i}">${esc(t)}</label>`).join('')}</fieldset><label>Your review (optional)<textarea name="body" rows="4" maxlength="2000" placeholder="How was booking, your appointments, prescriptions and support? Please don't name staff or include personal or medical details."></textarea></label><p class="mu">A person checks every clinic review before it appears.</p><p id="re" class="err" role="alert"></p><button class="btn wide">Submit for moderation</button></form>`);
};
F.creview = async (f, d) => {
  const rating = Number(d.get('rating')), tags = d.getAll('tag'), err = m => { $('#re').textContent = m; };
  if (!(rating >= 1 && rating <= 5)) return err('Please choose a star rating.');
  if (tags.length > 4) return err('Pick up to 4 tags.');
  const btn = f.querySelector('button.wide'); btn.disabled = true;
  try { const { error } = await sb.rpc('submit_clinic_review', { p_clinic: f.dataset.cid, p_rating: rating, p_body: (d.get('body') || '').trim(), p_tags: tags }); if (error) throw error; closeM(); S.pts.pending += 20; renderChrome(); toast('Thanks! Your review will appear once a person has checked it.'); route(true); }
  catch (e) { btn.disabled = false; err(/rate_limited/.test(e.message) ? why(e) : /review_cooldown/.test(e.message) ? 'You can review this clinic once a week.' : 'Something went wrong. Please try again.'); }
};
/* ---------- "Help us update this" (5 Dec): members send missing or changed details; staff check them ---------- */
const INFO_TOPICS = [['fees', 'Fees or membership price'], ['medicine', 'Medicine prices'], ['products', 'Products they offer'], ['contact', 'Website or contact details'], ['missing', 'A clinic that isn\'t listed'], ['other', 'Something else']];
const helpBox = (txt, cid) => `<div class="hbox"><div><b>Help us keep this right</b><p class="mu">${esc(txt)}</p></div><button class="btn s" data-a="info" data-id="${esc(cid || '')}">Help us update</button></div>`;
A.info = d => {
  if (needLogin('Log in to send us an update. It helps us keep out spam.')) return;
  const cs = S.clinics || [], one = cs.find(c => c.id === d.id);
  const pick = one ? `<input type="hidden" name="clinic" value="${esc(one.id)}"><p class="mu" style="margin-top:-6px">About <b>${esc(one.name)}</b></p>` : `<label>Which clinic?<select name="clinic"><option value="">Not about one clinic</option>${[...cs].sort((a, b) => a.name.localeCompare(b.name)).map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>`;
  const tp = d.t || (one ? 'fees' : '');
  modal(`<h2>Help us update</h2><form data-form="info" novalidate>${pick}<p class="mu">Tell us what's missing or out of date, like a membership price or a new fee. We check every update on the clinic's own website before it goes on STRAINZ. If we use yours, you get 10 points.</p><label>What's it about?<select name="topic">${INFO_TOPICS.map(([k, n]) => `<option value="${k}"${k === tp ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label><label>What should it say?<textarea name="details" rows="4" maxlength="1000" placeholder="For example: Mamedica's membership is £X a month, and includes…"></textarea></label><label>Where did you see it? (optional)<input name="src" type="url" inputmode="url" maxlength="500" placeholder="A link to the clinic's own page, starting https://"></label><p class="mu xsm">Please don't include anything about your health, prescription or account. Updates are private and only our team sees them.</p><p class="err" id="ie" role="alert"></p><button class="btn wide">Send update</button></form>`);
};
F.info = async (f, d) => {
  const det = (d.get('details') || '').trim(), src = (d.get('src') || '').trim(), err = m => { $('#ie').textContent = m; };
  if (det.length < 10) return err('Please tell us a little more (at least 10 characters).');
  if (src && !/^https:\/\/[^\s]+\.[^\s]+/i.test(src)) return err('Links need to start with https://');
  const btn = f.querySelector('button.btn'); btn.disabled = true;
  try { const { error } = await sb.rpc('submit_info_report', { p_clinic: d.get('clinic') || null, p_topic: d.get('topic') || 'other', p_details: det, p_source: src || null }); if (error) throw error; closeM(); toast('Thanks! We\'ll check it and update the page.'); }
  catch (e) { btn.disabled = false; err(/rate_limited/.test(e.message) ? 'You\'ve sent a lot of updates today. Please try again tomorrow.' : /bad_link/.test(e.message) ? 'Links need to start with https://' : 'Something went wrong. Please try again.'); }
};
/* ---------- Cultivator page (layout v2: dark header, stats, type tabs) ---------- */
async function cultivator(slug) {
  const c = S.cults.find(x => x.slug === slug); if (!c) return empty('We could not find that cultivator.', ['/cultivators', 'See all cultivators']);
  if (S.cfor !== c.id) { S.cfor = c.id; S.cf = ''; S.csort = S.csort || 'reviews'; }
  const all = S.products.filter(p => p.cultivator_id === c.id), rs = all.reduce((a, p) => a + p.n, 0), av = rs ? all.reduce((a, p) => a + (N(p.mean) || 0) * p.n, 0) / rs : null;
  const fmts = S.formats.map(f => [f, all.filter(p => p.format_slug === f.slug).length]).filter(([, n]) => n);
  const ps = all.filter(p => !S.cf || p.format_slug === S.cf).sort((m, n) => S.csort === 'rating' ? (N(n.mean) || 0) - (N(m.mean) || 0) || n.n - m.n : S.csort === 'name' ? m.name.localeCompare(n.name) : S.csort === 'thc' ? (thcVal(n) || 0) - (thcVal(m) || 0) : n.n - m.n || m.name.localeCompare(n.name));
  const top = [...all].sort((m, n) => n.n - m.n)[0], tc = {};
  all.forEach(p => (S.ptags[p.id] || []).forEach(t => (tc[t.tag] = (tc[t.tag] || 0) + t.n)));
  const tags = Object.entries(tc).map(([tag, n]) => ({ tag, n })).sort((m, n) => n.n - m.n).slice(0, 5);
  const tab = (v, l, n) => `<button class="sc ${S.cf === v ? 'on' : ''}" data-a="cfmt" data-f="${esc(v)}" aria-pressed="${S.cf === v}">${esc(l)} ${n}</button>`, so = (v, t) => `<option value="${v}" ${S.csort === v ? 'selected' : ''}>${t}</option>`;
  const loc = [c.region, c.country].filter(Boolean).join(', ');
  return `<section class="ch"><div class="wrap chw"><div class="chlogo">${logoM(c)}</div><div class="chm"><nav class="crumb" aria-label="Breadcrumb"><a href="/cultivators">Cultivators</a> › <span>${esc(c.name)}</span></nav>${edBtn('grower', c.id)}<h1>${esc(c.name)}</h1><p>${loc ? `${esc(loc)}. ` : ''}Products listed in the UK, reviewed by patients who were prescribed them. STRAINZ is not connected to any grower.</p>${/^https:\/\//.test(c.website || '') ? `<p style="margin:10px 0 0"><a class="btn s o" href="${esc(c.website)}" target="_blank" rel="noopener nofollow">Visit their website<span class="vh"> (opens in a new tab)</span> ↗</a></p>` : ''}${c.logo_url && c.logo_source ? `<p class="xsm" style="opacity:.75">Logo from <a href="${esc(c.logo_source)}" target="_blank" rel="noopener">the company's website</a>, shown to identify them only.</p>` : ''}${isStaff() ? `<p style="margin:8px 0 0"><button class="btn s o" data-a="logoM" data-id="${esc(c.id)}">${c.logo_url ? 'Change logo' : 'Set logo'}</button></p>` : ''}</div>
<div class="stiles dk"><div><span>Products</span><b>${all.length}</b></div><div><span>Reviews</span><b>${rs}</b></div><div><span>Average</span><b>${av ? av.toFixed(1) : '–'}</b></div></div></div></section>
<section class="cv2"><div class="wrap">
${c.description || c.founded_year || c.operations ? `<div class="c2 cinfo">${c.description ? `<p style="margin:0 0 6px">${esc(c.description)}</p><p class="mu xsm" style="margin:0 0 10px">Summary written by STRAINZ from ${c.info_source ? esc(c.info_source) : "the company's own website"}${c.info_checked_on ? `, checked ${fmtD(c.info_checked_on)}` : ''}.</p>` : ''}<dl class="dl">${c.founded_year ? `<dt>Founded</dt><dd>${esc(c.founded_year)}</dd>` : ''}${c.operations ? `<dt>Operations</dt><dd>${esc(c.operations)}</dd>` : ''}</dl></div>` : ''}
<div class="cmh"><div class="scs">${tab('', 'All', all.length)}${fmts.map(([f, n]) => tab(f.slug, f.name, n)).join('')}</div><label class="xsort">Sort by<select data-change="csort">${so('reviews', 'Most reviewed')}${so('rating', 'Highest rated')}${so('thc', 'Highest THC')}${so('name', 'A to Z')}</select></label></div>
${top && top.n ? `<div class="c2 cstrip"><div><div class="mu xsm">Most reviewed</div><a href="/product/${esc(top.slug)}"><b>${esc(top.name)}</b></a> <span class="mu">${top.n} review${top.n === 1 ? '' : 's'}</span></div>${tags.length ? `<div><div class="mu xsm">What patients pick most across ${esc(c.name)}'s products</div>${tagChips(tags, 0)}</div>` : ''}</div>` : ''}
${ps.length ? `<div class="grid">${ps.map(card).join('')}</div>` : empty('No products listed yet.')}
<p class="mu xsm" style="margin-top:18px">STRAINZ does not sell, supply or promote any product.</p>
</div></section>`;
}
A.cfmt = d => { S.cf = d.f; route(true); };
CH.csort = el => { S.csort = el.value; route(true); };
/* ---------- compare (4 Dec): search to add, up to 4 columns, aligned spec table ---------- */
const CMP_MAX = 4;
const cmpSave = () => { try { sessionStorage.setItem('strainz.cmp', JSON.stringify(S.cmp)); } catch { /* storage blocked */ } };
// a patient photo if there is one, then the strain's illustrative photo, then the taste artwork used across the site
const cmpThumb = (p, cls = 'cth') => { if (p.cover_path) return `<span class="${cls}"><img src="${esc(imgUrl(p.cover_path))}" alt="" loading="lazy"></span>`; const st = stockFor(p); if (st) return `<span class="${cls}"><img src="${esc(st.photo_url)}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>`; const t = tasteArt(p); return `<span class="${cls} art" style="background:${t.bg}">${t.svg}</span>`; };
const cmpMeta = p => [p.cultivator_name, p.format_name, p.thc ? `THC ${p.thc}` : ''].filter(Boolean).join(' · ');
// Products matching every word typed, best matches first (name starts with it, then most reviewed).
const cmpFind = v => { const w = v.toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) return [];
  return known(S.products).map(p => { const nm = p.name.toLowerCase(), hay = `${nm} ${p.cultivator_name || ''} ${p.strain_name || ''} ${p.format_name || ''}`.toLowerCase();
    if (!w.every(x => hay.includes(x))) return null; return [nm.startsWith(w[0]) ? 0 : nm.includes(w[0]) ? 1 : 2, -(p.n || 0), p]; })
    .filter(Boolean).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 8).map(x => x[2]); };
const cmpOpt = (p, i) => { const on = S.cmp.includes(p.id), full = !on && S.cmp.length >= CMP_MAX;
  return `<button type="button" role="option" class="cso${i === 0 ? ' act' : ''}" data-a="cmpAdd" data-id="${esc(p.id)}" aria-selected="${i === 0}" ${on || full ? 'disabled' : ''}>${cmpThumb(p)}<span class="csm"><b>${esc(p.name)}</b><small>${esc(cmpMeta(p))}</small></span><span class="csa">${on ? 'Added' : full ? 'Full' : 'Add'}</span></button>`; };
I.cmpq = el => { const box = $('#cmpsug'), v = el.value.trim(); if (!box) return; if (!v) { box.innerHTML = ''; el.setAttribute('aria-expanded', 'false'); return; }
  const m = cmpFind(v); el.setAttribute('aria-expanded', 'true');
  box.innerHTML = `<div class="sug cmpl" role="listbox">${m.map(cmpOpt).join('') || `<p class="mu cse">No products match “${esc(v)}”.</p>`}${S.cmp.length >= CMP_MAX ? '<p class="mu cse">You have 4 products. Remove one to add another.</p>' : ''}<button type="button" class="csg" data-a="suggest" data-name="${esc(v)}"><span>Can't find it? Suggest “${esc(v)}”</span><small>Suggest</small></button></div>`; };
document.addEventListener('keydown', e => { if (e.target.id !== 'cmpq') return; const o = [...document.querySelectorAll('#cmpsug .cso:not([disabled])')], i = o.findIndex(x => x.classList.contains('act'));
  const mv = n => { o.forEach(x => { x.classList.remove('act'); x.setAttribute('aria-selected', 'false'); }); if (o[n]) { o[n].classList.add('act'); o[n].setAttribute('aria-selected', 'true'); o[n].scrollIntoView({ block: 'nearest' }); } };
  if (e.key === 'ArrowDown') { e.preventDefault(); mv(Math.min(o.length - 1, i + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); mv(Math.max(0, i - 1)); }
  else if (e.key === 'Enter') { e.preventDefault(); (o[i] || o[0])?.click(); } else if (e.key === 'Escape') { e.target.value = ''; I.cmpq(e.target); } });
document.addEventListener('click', e => { const b = $('#cmpsug'); if (b && b.innerHTML && !e.target.closest('.cmps')) b.innerHTML = ''; });
const cmpRefocus = async () => { await route(true); const el = $('#cmpq'); if (el) el.focus({ preventScroll: true }); };
A.cmpAdd = d => { if (S.cmp.includes(d.id)) return; if (S.cmp.length >= CMP_MAX) return toast('You can compare up to four products.'); S.cmp.push(d.id); cmpSave(); cmpRefocus(); };
A.cmpClear = () => { S.cmp = []; cmpSave(); route(true); };
A.cmpFocus = () => { const el = $('#cmpq'); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true }); } };
I.cmpdiff = el => { S.cmpDiff = el.checked; const t = $('.cmpt'); if (t) t.classList.toggle('only-diff', el.checked); };

async function compare(param) {
  if (param) { S.cmp = [...new Set(param.split(',').map(s => (S.products.find(p => p.slug === s) || {}).id).filter(Boolean))].slice(0, CMP_MAX); cmpSave(); history.replaceState(null, '', '/compare'); }
  const ps = S.cmp.map(id => S.products.find(p => p.id === id)).filter(Boolean), n = ps.length;
  const st = n > 1 ? await q(sb.from('product_effect_stats').select('*').in('product_id', ps.map(p => p.id))) : [];
  const ef = (p, k) => st.find(s => s.product_id === p.id && s.key === k && s.n >= 5);
  // the cards across the top: one column per product, then empty "add" slots
  const slot = p => `<th scope="col" class="cslot"><div class="csc"><button type="button" class="csx" data-a="cmp" data-id="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">×</button><a href="/product/${esc(p.slug)}" class="csi" tabindex="-1">${cmpThumb(p, 'cbig')}</a><small class="mu">${esc(p.cultivator_name || '')} · ${esc(p.format_name || '')}</small><a class="csn" href="/product/${esc(p.slug)}">${esc(p.name)}</a><div class="csr">${p.n ? `<span class="st">${stars(N(p.mean))}</span> <b>${N(p.mean).toFixed(1)}</b> <span class="mu">(${p.n})</span>` : '<span class="mu">No reviews yet</span>'}</div>${priceOf(p) ? `<div class="csp">${gbp(priceOf(p).price_pence)}<small class="mu"> last listed</small></div>` : ''}</div></th>`;
  const empty = i => `<th scope="col" class="cslot ce"><button type="button" class="cadd" data-a="cmpFocus">${PLUS}<b>Add a product</b><span class="mu">${i === 0 && n === 0 ? 'Search above to start' : 'Search above'}</span></button></th>`;
  const head = `<thead><tr><th class="cl"><b>${n} of ${CMP_MAX}</b><span class="mu">products picked</span>${n > 1 ? `<label class="cdiff"><input type="checkbox" data-input="cmpdiff" ${S.cmpDiff ? 'checked' : ''}> Only show differences</label>` : ''}</th>${ps.map(slot).join('')}${Array.from({ length: CMP_MAX - n }, (_, i) => empty(i)).join('')}</tr></thead>`;
  // spec rows: [label, product => [text used to spot differences, html shown]]
  const T = v => [String(v ?? ''), esc(v ?? '–')];
  const sections = [
    ['Overview', [
      ['Grower', p => [p.cultivator_name, `<a href="/cultivator/${esc(p.cultivator_slug)}">${esc(p.cultivator_name)}</a>`]],
      ['Type', p => T(p.format_name)],
      ['Strain', p => p.strain_name ? [p.strain_name, isFlower(p) ? `<a href="/strain/${esc(p.strain_slug)}">${esc(p.strain_name)}</a>` : esc(p.strain_name)] : T('Not listed')],
      ['Genetics', p => T(p.type || 'Not listed')]]],
    ['Strength', [
      ['THC', p => T(p.thc || 'Not listed')],
      ['CBD', p => T(p.cbd || 'Not listed')],
      ['THC:CBD balance', p => { const v = cbdShare(p), b = v == null ? null : BAL.find(x => x[3](v)); return T(b ? b[1] : 'Not known'); }],
      ...(ps.some(p => p.format_slug === 'flower') ? [['Irradiation', p => T(irrOf(p) === null ? '–' : irrTxt(p))]] : []),
      ...(ps.some(p => p.format_slug === 'cartridge') ? [['Cartridge size', p => T(p.cart_g ? sizeTxt(p) : p.format_slug === 'cartridge' ? 'Not listed' : '–')]] : [])]],
    ['Patient ratings', [
      ['Rating', p => p.n ? [N(p.mean).toFixed(1), `<span class="st">${stars(N(p.mean))}</span> ${N(p.mean).toFixed(1)}`] : T('No reviews yet')],
      ['Reviews', p => T(p.n || 0)],
      ['Most picked tags', p => { const t = (S.ptags[p.id] || []).slice(0, 3).map(x => x.tag); return [t.join(','), t.length ? t.map(x => `<span class="rtag">${esc(x)}</span>`).join(' ') : '<span class="mu">None yet</span>']; }]]],
    ...(SHOW_PRICES ? [['Price', [
      ['Last listed price', p => T(priceTxt(p))],
      ['Price per unit', p => { const r = priceOf(p); const u = r ? perUnit(r) : ''; return [u, u || '–']; }],
      ['Checked', p => T(priceOf(p) ? fmtD(priceOf(p).checked_on) : '–')]]]] : []),
    ['Patient-reported experiences', S.effects.filter(e => ps.some(p => ef(p, e.key))).map(e => [e.label, p => { const r = ef(p, e.key); return r ? [N(r.mean_level).toFixed(1), `<span class="ebar"><i style="width:${Math.round(N(r.mean_level) / 3 * 100)}%"></i></span> ${N(r.mean_level).toFixed(1)} <span class="mu">of 3 · ${r.n}</span>`] : ['', '<span class="mu">Not enough reports</span>']; }])],
  ];
  const pad = Array.from({ length: CMP_MAX - n }, () => '<td class="ce"></td>').join('');
  const body = n > 1 ? sections.map(([title, rows]) => `<tbody><tr class="csec"><th colspan="${CMP_MAX + 1}">${esc(title)}</th></tr>${rows.length ? rows.map(([l, f]) => { const v = ps.map(f), d = new Set(v.map(x => x[0])).size > 1; if (v.every(x => ['', '–', 'Not listed', 'Not known'].includes(x[0]))) return '';
      return `<tr class="${d ? 'diff' : 'same'}"><th scope="row">${esc(l)}</th>${v.map(x => `<td class="${d ? 'd' : ''}">${x[1]}</td>`).join('')}${pad}</tr>`; }).join('') : `<tr class="same"><td colspan="${CMP_MAX + 1}" class="mu">Not enough patient reports yet for these products. Each one needs at least 5.</td></tr>`}</tbody>`).join('') : '';
  // ideas to add: similar products once one is picked, otherwise the most reviewed
  const p0 = ps[0], pool = known(S.products).filter(p => !S.cmp.includes(p.id));
  const ideas = (p0 ? pool.map(p => [(p.strain_id && p.strain_id === p0.strain_id ? 0 : 3) + (p.format_slug === p0.format_slug ? 0 : 2) + (p.cultivator_slug === p0.cultivator_slug ? 0 : 1), -(p.n || 0), p]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]) : [...pool].sort((a, b) => (b.n || 0) - (a.n || 0))).slice(0, 6);
  const ideaBox = n < 2 && ideas.length ? `<div class="cidea"><h3>${p0 ? `Add something to compare with ${esc(p0.name)}` : 'Popular to compare'}</h3><div class="cidg">${ideas.map(p => `<button type="button" class="cid" data-a="cmpAdd" data-id="${esc(p.id)}">${cmpThumb(p)}<span class="csm"><b>${esc(p.name)}</b><small>${esc(cmpMeta(p))}</small></span><span class="csa">${PLUS}</span></button>`).join('')}</div></div>` : '';
  return `<section class="cmpp"><div class="wrap">
<div class="cmph"><div><h1>Compare</h1><p class="mu">Put up to ${CMP_MAX} products side by side. Facts and patient reports only: STRAINZ never recommends a product.</p></div>${n ? `<div class="row" style="margin:0"><button class="btn o s" data-a="share"${n < 2 ? ' disabled' : ''}>Copy share link</button><button class="btn o s" data-a="cmpClear">Clear all</button></div>` : ''}</div>
<div class="cmps" role="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="cmpq" type="search" data-input="cmpq" placeholder="${n >= CMP_MAX ? 'Remove a product to add another' : 'Search a product, strain or grower to add'}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="cmpsug" aria-label="Search products to compare"${n >= CMP_MAX ? ' disabled' : ''}><div id="cmpsug"></div></div>
<div class="ov cmpw"><table class="cmpt${S.cmpDiff ? ' only-diff' : ''}">${head}${body}</table></div>
${n === 1 ? '<p class="mu" style="margin-top:14px">Add at least one more product to see them side by side.</p>' : ''}${ideaBox}
${n > 1 ? `<p class="mu cnote">Highlighted cells differ between the products. Strength comes from the product listing; ratings, tags and experiences come from approved patient reviews.${SHOW_PRICES ? ` ${PRICE_NOTE}` : ''}</p>` : ''}
</div></section>`;
}
// Profile picture picker: everyone gets the free ones; each level unlocks its own picture.
const pfpPicker = pa => { const cur = (S.profile && S.profile.avatar) || 'leaf', li = lvlIdx(pa); return `<h2 style="font-size:26px">Profile picture</h2><div class="panel" style="margin-bottom:28px"><p class="mu" style="margin-top:0">Shown next to your reviews. Each level unlocks a picture of its own.</p><div class="pfps">${AVATARS.filter(a => !a.only || (S.profile && S.profile.special === a.k)).sort((a, b) => !!b.only - !!a.only).map(a => { const lv = a.lvl ? S.levels[a.lvl - 1] : null, open = !a.lvl || (lv && pa >= lv.min_points), on = a.k === cur; return `<button type="button" class="pfpb ${on ? 'on' : ''} ${open ? '' : 'lock'}" ${open ? `data-a="setAv" data-k="${a.k}"` : 'disabled'} aria-pressed="${on}" title="${esc(open ? a.name : `Unlocks at ${lv ? lv.name : 'a higher level'} (${lv ? lv.min_points : '?'} points)`)}">${avSvg(a.k, 56)}<span>${esc(a.name)}</span>${a.only ? '<small class="one">Only yours</small>' : ''}${open ? '' : `<small>${esc(lv ? `${lv.name} · ${lv.min_points} pts` : '')}</small>`}</button>`; }).join('')}</div></div>`; };
A.setAv = async d => { if (!S.user) return; try { const { error } = await sb.rpc('set_avatar', { p_avatar: d.k }); if (error) throw error; if (S.profile) S.profile.avatar = d.k; renderChrome(); route(true); toast('Profile picture updated'); } catch (e) { console.error(e); toast(/locked/.test(e.message || '') ? 'You need more points to use that picture.' : why(e, 'We could not change your picture. Please try again.')); } };
async function account() {
  if (!S.user) return '<section><div class="wrap"><div class="panel"><h1 class="h2l">My account</h1><p>Log in to see your lists and points.</p><button class="btn" data-a="auth" data-mode="in">Log in</button></div></div></section>';
  try { await loadClinics(); } catch (e) { console.error(e); }
  const [led, sug] = await Promise.all([q(sb.from('points_ledger').select('reason,points,status,created_at').order('created_at', { ascending: false }).limit(50)), q(sb.from('product_requests').select('product_name,cultivator_name,status,created_at').eq('user_id', S.user.id).order('created_at', { ascending: false }))]);
  const pa = S.pts.approved, li = lvlIdx(pa), nx = S.levels[li + 1], pp = nx ? Math.round(((pa - S.levels[li].min_points) / (nx.min_points - S.levels[li].min_points)) * 100) : 100, rn = { review: 'Review', effects: 'Reported experiences', photo: 'Photo', info: 'Page update' };
  const list = set => S.products.filter(p => set.has(p.id));
  return `<section><div class="wrap"><div class="acch">${avSvg(S.profile && S.profile.avatar, 64)}<h1 class="h2l">${esc(S.profile ? S.profile.username : 'My account')}</h1></div>${rewardsSection(pa, li, nx, pp)}
${pfpPicker(pa)}
<h2 style="font-size:26px">Alerts</h2><div class="panel" style="margin-bottom:28px"><p class="mu" style="margin-top:0">For products in your favourites, we can tell you in your notifications when the public listing changes.</p><div class="swl"><label class="swr"><span><b>Price changes</b><small>When the listed price of a saved product goes up or down</small></span><input type="checkbox" role="switch" class="sw" data-change="alerts" name="prices" ${S.alerts.prices ? 'checked' : ''}></label><label class="swr"><span><b>Back in stock</b><small>When a saved product that was out of stock is listed again</small></span><input type="checkbox" role="switch" class="sw" data-change="alerts" name="stock" ${S.alerts.stock ? 'checked' : ''}></label></div></div>
${myClinicPanel()}
<h2 style="font-size:26px">Favourites</h2>${S.favs.size ? `<div class="grid">${list(S.favs).map(card).join('')}</div>` : '<p class="mu">Tap the heart on any product to save it here. Only you can see this list.</p>'}
<h2 style="font-size:26px;margin-top:32px">Products I've tried</h2>${S.tried.size ? `<div class="grid">${list(S.tried).map(card).join('')}</div>` : '<p class="mu">Mark products as tried from their page. Only you can see this list.</p>'}
<h2 style="font-size:26px;margin-top:32px">My product suggestions</h2><div class="panel">${sug.length ? sug.map(r => `<p style="display:flex;justify-content:space-between;gap:10px;margin:6px 0"><span>${esc(r.product_name)} <span class="mu">· ${esc(r.cultivator_name)} · ${fmtD(r.created_at)}</span></span><span class="tag ${r.status === 'added' ? '' : 'w'}">${esc({ new: 'Being checked', added: 'Added', declined: "Couldn't verify" }[r.status] || r.status)}</span></p>`).join('') : '<p class="mu" style="margin:0">None yet. <button class="lk" data-a="suggest">Suggest a product</button> that isn\'t listed.</p>'}</div>
<h2 style="font-size:26px;margin-top:32px">Points history</h2><div class="panel">${led.length ? led.map(l => `<p style="display:flex;justify-content:space-between;margin:6px 0"><span>${esc(rn[l.reason] || l.reason)} <span class="mu">· ${fmtD(l.created_at)} · ${esc(l.status)}</span></span><b>${l.status === 'reversed' ? '–' : '+'}${l.points}</b></p>`).join('') : '<p class="mu">No points yet.</p>'}</div>
<h2 style="font-size:26px;margin-top:32px">Your data</h2><div class="panel"><div class="row" style="margin:0"><button class="btn o s" data-a="export">Download my data</button>${S.consents.has('health_data_lists') ? '<button class="btn o s" data-a="withdraw" data-p="health_data_lists">Withdraw consent for saved and tried lists</button>' : ''}${S.consents.has('health_data_effects') ? '<button class="btn o s" data-a="withdraw" data-p="health_data_effects">Withdraw consent for reported experiences</button>' : ''}${S.consents.has('health_data_clinic') ? '<button class="btn o s" data-a="withdraw" data-p="health_data_clinic">Withdraw consent for your clinic</button>' : ''}<button class="btn o s" data-a="cookies">Cookie settings</button><button class="btn o s" data-a="logout">Log out</button><button class="btn o s" data-a="delAcct">Delete my account</button></div><p class="mu">Withdrawing consent deletes the related data.</p></div></div></section>`;
}
async function myReviews() {
  if (!S.user) return '<section><div class="wrap"><div class="panel"><h1 class="h2l">My reviews</h1><p>Log in to see your reviews.</p><button class="btn" data-a="auth" data-mode="in">Log in</button></div></div></section>';
  const rs = await q(sb.from('reviews').select('id,rating,body,status,created_at,clinic_id,products(name,slug),clinics(name,slug)').eq('user_id', S.user.id).neq('status', 'withdrawn').order('created_at', { ascending: false }));
  const lab = { approved: 'Published', pending: 'Awaiting moderation', rejected: 'Not published' };
  return `<section><div class="wrap"><div class="rvt" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:14px"><h1 class="h2l" style="margin:0">My reviews</h1><a class="btn s" href="/rate">Rate what you've been prescribed</a></div>${rs.length ? rs.map(r => { const nx = nextReview(r.created_at), cl = r.clinic_id, pr = cl ? (r.clinics || { name: 'Clinic no longer listed', slug: '' }) : (r.products || { name: 'Product no longer listed', slug: '' }); return `<div class="panel" style="margin-bottom:14px"><h3><a href="/${cl ? 'clinic' : 'product'}/${esc(pr.slug)}">${esc(pr.name)}</a>${cl ? ' <span class="tag">Clinic</span>' : ''}</h3><div class="mu">${fmtD(r.created_at)}</div><div style="margin:6px 0"><span class="st">${stars(r.rating)}</span> <span class="tag ${r.status === 'approved' ? '' : 'w'}">${esc(lab[r.status] || r.status)}</span></div><p style="margin:6px 0">${r.body ? esc(r.body) : '<span class="mu">No written review</span>'}</p><p class="mu" style="margin:0">You can review this ${cl ? 'clinic' : 'product'} again ${nx <= new Date() ? 'now' : 'on ' + fmtD(nx)}</p>${r.status === 'rejected' ? '' : `<div class="row"><button class="btn s o" data-a="withdrawReview" data-id="${esc(r.id)}">Withdraw review</button></div>`}</div>`; }).join('') : '<div class="panel"><p>You have not written any reviews yet.</p><a class="btn" href="/explore">Find a product to review</a></div>'}</div></section>`;
}
async function about() { return '<section><div class="wrap two"><div><h1 class="h2l">About STRAINZ</h1><p>STRAINZ is an independent information platform for prescribed UK medical cannabis products. It does not sell, supply, distribute or prescribe cannabis, and nothing here is medical advice.</p><p class="mu">Reviews and reported experiences are individual, subjective accounts, not clinical evidence or treatment recommendations.</p></div><div class="panel"><h3 style="font-size:24px">Contact us</h3><p class="mu">Help, requests, complaints or data requests.</p><form data-form="contact" novalidate><label>Type<select name="kind"><option value="help">Help with my account</option><option value="request">Customer request</option><option value="complaint">Complaint</option><option value="report">Report a review or photo</option><option value="data">Data request (access or delete my data)</option></select></label><label>Name (optional)<input name="name" maxlength="100"></label><label>Email (so we can reply)<input name="email" type="email" maxlength="200"></label><label>Message<textarea name="message" rows="4" maxlength="4000" placeholder="How can we help? Please don\'t include medical or personal details."></textarea></label><p id="ce" class="err" role="alert"></p><button class="btn wide">Send message</button></form></div></div></section>'; }
async function legal(k) { const t = { terms: 'Terms of use', privacy: 'Privacy notice', cookies: 'Cookie policy' }[k]; return `<section><div class="wrap legal" style="max-width:780px"><h1 class="h2l">${t}</h1>${window.LEGAL[k]}</div></section>`; }

/* ---------- admin ---------- */
async function admin() {
  if (!isStaff()) return empty('You do not have access to this page.');
  loadQueue().then(renderBell);
  const TG = [['To check', [['reviews', 'Reviews'], ['photos', 'Photos'], ['requests', 'Suggestions'], ['updates', 'Updates'], ['promo', 'Promotion'], ['inbox', 'Inbox']]], ['Manage the site', [['edit', 'Edit pages'], ['catalogue', 'Add new & prices'], ['terms', 'Flag words']]], ['Records', [['history', 'History']]]], tabs = TG.flatMap(g => g[1]);
  let body = '';
  if (S.tab === 'reviews') {
    const rows = await q(sb.from('reviews').select('id,rating,body,created_at,flag_reasons,tags,profiles(username),products(name),clinics(name)').eq('status', 'pending').order('created_at'));
    rows.sort((a, b) => b.flag_reasons.length - a.flag_reasons.length);
    body = rows.length ? rows.map(r => `<div class="item"><b>${esc(r.clinics ? r.clinics.name : r.products ? r.products.name : 'Unknown')}</b>${r.clinics ? ' <span class="tag">Clinic</span>' : ''} · <span class="st">${stars(r.rating)}</span> · ${esc(r.profiles ? r.profiles.username : '?')} · <span class="mu">${fmtD(r.created_at)}</span><div style="margin:6px 0">${r.flag_reasons.map(f => `<span class="flag">${esc(f)}</span>`).join('')}</div>${(r.tags || []).length ? `<div class="rtags">${r.tags.map(t => `<span class="rtag">${esc(t)}</span>`).join('')}</div>` : ''}<p>${r.body ? esc(r.body) : '<span class="mu">No text</span>'}</p><div class="chkl">${r.clinics ? 'Clinic review. Check: about the patient\'s own experience of the service · no staff names or personal details · no allegations stated as fact that we couldn\'t back up · no promotion of another clinic · no medical advice.' : 'Check: no offers to sell, swap or supply · no clinic or brand promotion · no names, numbers or links · no medical advice · honest first-hand experience.'}</div><div class="row"><button class="btn s" data-a="decide" data-id="${esc(r.id)}" data-s="approved">Approve</button><button class="btn s o" data-a="decide" data-id="${esc(r.id)}" data-s="rejected">Reject</button></div></div>`).join('') : '<p class="mu">Nothing waiting.</p>';
  } else if (S.tab === 'photos') {
    const all = await q(sb.from('product_images').select('id,storage_path,created_at,check_status,check_detail,products!product_images_product_id_fkey(name)').eq('status', 'pending').order('created_at'));
    // photos only reach the inbox once the originality check has run (photo-worker); flagged ones come first
    const busy = all.filter(r => r.check_status === 'checking' || r.check_status === 'running').length;
    const rank = r => ({ found_online: 0, duplicate: 0, error: 1 })[r.check_status] ?? 2;
    const rows = all.filter(r => r.check_status !== 'checking' && r.check_status !== 'running').sort((a, b) => rank(a) - rank(b));
    const urls = rows.length ? await q(sb.storage.from('photos-private').createSignedUrls(rows.map(r => r.storage_path), 300)) : [];
    body = (busy ? `<p class="mu">${busy} new photo${busy > 1 ? 's are' : ' is'} still being checked for originality and will appear here in a minute or two.</p>` : '') + (rows.length ? rows.map((r, i) => `<div class="item"><b>${esc(r.products.name)}</b> <span class="mu">${fmtD(r.created_at)}</span>${imgCheck(r)}<div style="margin:10px 0">${urls[i] && urls[i].signedUrl ? `<img src="${esc(urls[i].signedUrl)}" alt="Pending photo" style="max-width:100%;max-height:420px;border-radius:12px">` : '<span class="mu">Could not load.</span>'}</div><div class="chkl">Reject if unsure. Look for: faces or people · names, addresses, phone numbers · prescription labels or documents · screens or reflections · anything personal.</div><div class="row"><button class="btn s" data-a="imgOk" data-id="${esc(r.id)}" data-path="${esc(r.storage_path)}">Approve</button><button class="btn s o" data-a="imgNo" data-id="${esc(r.id)}">Reject</button></div></div>`).join('') : (busy ? '' : '<p class="mu">Nothing waiting.</p>'));
  } else if (S.tab === 'requests') {
    const rows = await q(sb.from('product_requests').select('*,profiles(username)').order('created_at', { ascending: false }).limit(100));
    const fm = Object.fromEntries(S.formats.map(f => [f.slug, f.name]));
    body = `<p class="mu">Products people say are missing. Check the details, add it in Catalogue, then mark it added.</p>${rows.map(r => `<div class="item"><b>${esc(r.product_name)}</b> · ${esc(r.cultivator_name)} <span class="mu">· ${esc(fm[r.format_slug] || 'Format not given')}${r.strain_name ? ' · ' + esc(r.strain_name) : ''} · ${esc(r.profiles ? r.profiles.username : 'Deleted user')} · ${fmtD(r.created_at)}</span> <span class="tag ${r.status === 'new' ? '' : 'w'}">${esc(r.status)}</span>${r.details ? `<p>${esc(r.details)}</p>` : ''}${r.status === 'new' ? `<div class="row"><button class="btn s" data-a="reqSet" data-id="${esc(r.id)}" data-s="added">Mark added</button><button class="btn s o" data-a="reqSet" data-id="${esc(r.id)}" data-s="declined">Couldn't verify</button></div>` : ''}</div>`).join('') || '<p class="mu">No suggestions yet.</p>'}`;
  } else if (S.tab === 'updates') {
    const rows = await q(sb.from('info_reports').select('*,profiles(username),clinics(name,slug)').order('status').order('created_at', { ascending: false }).limit(100));
    const tn = Object.fromEntries(INFO_TOPICS);
    body = `<p class="mu">Updates people sent from the Clinics pages. Check each one on the clinic's own website before you change anything. "Used it" gives the member 10 points.</p>${rows.map(r => `<div class="item"><b>${esc(r.clinics ? r.clinics.name : 'No clinic chosen')}</b> · ${esc(tn[r.topic] || r.topic)} <span class="mu">· ${esc(r.profiles ? r.profiles.username : 'Deleted user')} · ${fmtD(r.created_at)}</span> <span class="tag ${r.status === 'new' ? '' : 'w'}">${esc(r.status)}</span><p>${esc(r.details)}</p>${r.source_url && /^https:\/\//.test(r.source_url) ? `<p class="xsm"><a href="${esc(r.source_url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(r.source_url.replace(/^https:\/\//, '').slice(0, 80))} ↗</a></p>` : ''}${r.status === 'new' ? `<div class="row"><button class="btn s" data-a="infoSet" data-id="${esc(r.id)}" data-s="used">Used it</button><button class="btn s o" data-a="infoSet" data-id="${esc(r.id)}" data-s="dismissed">Dismiss</button></div>` : ''}</div>`).join('') || '<p class="mu">No updates yet.</p>'}`;
  } else if (S.tab === 'catalogue') {
    const ps = await q(sb.from('products').select('id,name,status,cultivators(name)').order('created_at', { ascending: false }));
    const opt = (a, f) => a.map(x => `<option value="${esc(x.id)}">${esc(f(x))}</option>`).join('');
    body = `<div class="two"><div class="panel"><h3>Add a cultivator</h3><form data-form="cult"><label>Name<input name="name" required></label><label>Country<input name="country"></label><label>Region<input name="region"></label><label>Founded (year)<input name="year" type="number" min="1900" max="2100"></label><label>Operations<input name="ops"></label><label>Description<textarea name="desc" rows="3"></textarea></label><button class="btn">Add cultivator</button></form></div>
<div class="panel"><h3>Add a product</h3><form data-form="prod"><label>Name<input name="name" required></label><label>Cultivator<select name="cult" required>${opt(S.cults, c => c.name)}</select></label><label>Format<select name="fmt" required>${opt(S.formats, f => f.name)}</select></label><label>Strain (optional)<input name="strain"></label><label>THC value and unit<span class="row" style="margin:0"><input name="thc" type="number" step="any" placeholder="22"><input name="thcu" placeholder="% or mg/ml"></span></label><label>CBD value and unit<span class="row" style="margin:0"><input name="cbd" type="number" step="any" placeholder="1"><input name="cbdu" placeholder="% or mg/ml"></span></label><label>Specification source<select name="src"><option value="manufacturer">Manufacturer data</option><option value="coa">Certificate of analysis</option><option value="admin">STRAINZ</option></select></label><label>Source reference (link or document)<input name="ref"></label><details><summary>Add a published price (optional)</summary><label>Price (£)<input name="price" type="number" step="0.01" min="0" placeholder="e.g. 85.00"></label><label>Pack size and unit<span class="row" style="margin:0"><input name="pack" type="number" step="any" placeholder="10"><input name="packu" placeholder="g, ml or pastilles"></span></label><label>Where the price came from<input name="psrc" placeholder="e.g. Published list price, [pharmacy or manufacturer]"></label><label>Date checked<input name="pdate" type="date"></label></details><label class="chk"><input type="checkbox" name="pub"> Publish now</label><button class="btn">Add product</button></form></div></div>
<h3 style="margin:28px 0 10px">All products</h3>${ps.map(p => `<div class="item" style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><span><b>${esc(p.name)}</b> <span class="mu">${esc(p.cultivators.name)} · ${esc(p.status)}</span></span><span class="row" style="margin:0"><button class="btn s o" data-a="priceM" data-id="${esc(p.id)}" data-n="${esc(p.name)}">Update price</button><button class="btn s o" data-a="pubToggle" data-id="${esc(p.id)}" data-s="${p.status === 'published' ? 'draft' : 'published'}">${p.status === 'published' ? 'Unpublish' : 'Publish'}</button></span></div>`).join('') || '<p class="mu">No products yet.</p>'}`;
  } else if (S.tab === 'edit') {
    body = `<div class="edt"><div class="edsb"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input class="edq" type="search" data-input="edq" placeholder="${esc(edPh())}" value="${esc(S.edq || '')}" aria-label="Search pages by name" autocomplete="off"></div><div class="chips edch">${[['all', 'All'], ...Object.entries(ED).map(([key, e]) => [key, e.n])].map(([key, t]) => `<button class="xt ${S.edk === key ? 'on' : ''}" data-a="edk" data-k="${key}">${t}</button>`).join('')}</div><div id="edl">${await edList()}</div><p class="mu xsm" style="margin-top:18px">Tip: when you're signed in as staff, every product, strain, grower and clinic page also has an "Edit this page" button.</p></div>`;
  } else if (S.tab === 'promo') {
    body = await adminPromo();
  } else if (S.tab === 'inbox') {
    const [m, rp] = await Promise.all([q(sb.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(50)), q(sb.from('reports').select('id,reason,status,created_at,reviews(body,products(name))').order('created_at', { ascending: false }).limit(50))]);
    body = `<h3>Reported content</h3>${rp.map(r => `<div class="item"><b>${esc(r.reviews && r.reviews.products ? r.reviews.products.name : '')}</b> <span class="mu">${fmtD(r.created_at)} · ${esc(r.status)}</span><p>Reason: ${esc(r.reason || 'none given')}</p><p class="mu">${esc(r.reviews ? r.reviews.body : '')}</p>${r.status === 'open' ? `<button class="btn s o" data-a="done" data-t="reports" data-id="${esc(r.id)}">Mark done</button>` : ''}</div>`).join('') || '<p class="mu">None.</p>'}<h3 style="margin-top:24px">Messages</h3>${m.map(r => `<div class="item"><b>${esc(r.kind)}</b> · ${esc(r.name || '')} · <a href="mailto:${esc(r.email)}">${esc(r.email)}</a> <span class="mu">${fmtD(r.created_at)} · ${esc(r.status)}</span><p>${esc(r.message)}</p>${r.status === 'new' ? `<button class="btn s o" data-a="done" data-t="contact_messages" data-id="${esc(r.id)}">Mark done</button>` : ''}</div>`).join('') || '<p class="mu">None.</p>'}`;
  } else if (S.tab === 'history') {
    body = await historyTab();
  } else {
    const t = await q(sb.from('moderation_terms').select('term').order('term'));
    body = `<p class="mu">Reviews containing these words, or links, emails, phone numbers or prices, are moved to the top of the queue with the reason shown. Every review is still checked by a person.</p><form data-form="term" class="row" style="margin:0 0 16px"><input name="term" placeholder="Add a word or phrase" style="max-width:280px"><button class="btn s">Add</button></form><div>${t.map(x => `<span class="flag" style="background:var(--sg);color:var(--ink)">${esc(x.term)} <button class="lk" data-a="termDel" data-t="${esc(x.term)}" aria-label="Remove ${esc(x.term)}">×</button></span>`).join('')}</div>`;
  }
  return `<section><div class="wrap"><h1 class="h2l">Admin</h1><div class="admg">${TG.map(([g, ts]) => `<div class="admgr"><span class="admgl">${g}</span><div class="adm">${ts.map(([k, t]) => `<a href="/admin" class="${S.tab === k ? 'on' : ''}" data-a="tab" data-k="${k}">${t}${queued(k) ? ` <span class="bdg2">${queued(k)}</span>` : ''}</a>`).join('')}</div></div>`).join('')}</div>${body}</div></section>`;
}

/* ---------- promotion pages ---------- */
function promoBanner() {
  if (!pOpen()) return ''; const p = S.promo, left = Math.max(0, p.max_total - p.entered);
  return `<section style="padding-bottom:0"><div class="wrap"><a class="pmban" href="/promotion"><b>${pMoney(p.reward_pence)} for every ${p.per_reviews} reviews</b><span>Honest reviews of products you've been prescribed. ${p.ends_at ? `Until ${fmtD(pEnd(p))}, ` : ''}${left.toLocaleString('en-GB')} places left. See how it works →</span></a></div></section>`;
}
function promoNote(prod) {
  if (!pOpen() || !S.user) return ''; const p = S.promo, m = pMine();
  if (!m || !m.joined) return `<p class="pmnote">${pMoney(p.reward_pence)} for every ${p.per_reviews} reviews: <a href="/promotion" data-a="close">join the promotion</a> first if you'd like this review to count.</p>`;
  if (m.rows.some(r => r.product_id === prod.id && (r.status === 'checking' || r.status === 'valid'))) return `<p class="pmnote">You've already entered a review of this product in the promotion, so this one won't count towards it.</p>`;
  if (m.used >= p.max_per_person) return `<p class="pmnote">You've entered the most reviews allowed in the promotion (${p.max_per_person}).</p>`;
  return `<p class="pmnote">With a few words (20 characters or more), this review will be entered in the promotion (${m.used} of ${p.max_per_person} used). A person checks it before it counts. Good or bad, the reward is the same.</p>`;
}
function promoProgress(p, m) {
  const max = p.max_per_person;
  return `<div class="panel pmprog"><h3 style="margin-top:0">Your progress</h3><div class="pmbar" role="img" aria-label="${m.used} of ${max} reviews entered"><i style="width:${Math.min(100, (m.used / max) * 100)}%"></i></div><p><b>${m.valid}</b> counted · <b>${m.checking}</b> being checked${m.invalid ? ` · ${m.invalid} not valid` : ''} · up to ${max}</p><p><b>${pMoney(m.earned)}</b> earned so far${m.paid ? ` · ${pMoney(m.paid)} sent` : ''}. ${m.valid % p.per_reviews ? `${p.per_reviews - (m.valid % p.per_reviews)} more counted review${p.per_reviews - (m.valid % p.per_reviews) > 1 ? 's' : ''} to your next ${pMoney(p.reward_pence)}.` : ''}</p>${pOpen() && m.used < max ? '<a class="btn s" href="/rate">Rate what you\'ve been prescribed</a>' : ''}</div>`;
}
function promoPanel() {
  const p = S.promo, m = pMine(); if (!p || !m || !m.joined) return '';
  return `<h2 style="font-size:26px">Review promotion</h2>${promoProgress(p, m)}<p class="mu" style="margin:-14px 0 28px"><a href="/promotion">Promotion terms</a></p>`;
}
async function promoPage() {
  await loadPromo(); const p = S.promo;
  if (!p || !p.starts_at) return `<section><div class="wrap legal" style="max-width:780px"><h1>Review promotion</h1><p>There's no promotion running at the moment. When there is, you'll see it on the home page.</p></div></section>`;
  const m = pMine(), left = Math.max(0, p.max_total - p.entered), top = pMoney(Math.floor(p.max_per_person / p.per_reviews) * p.reward_pence);
  const status = p.open ? `<p class="pmst on">${p.ends_at ? `Running until 11:59pm on ${fmtD(pEnd(p))} (UK time), or until ${p.max_total.toLocaleString('en-GB')} reviews have been entered, whichever comes first.` : `No end date: running until ${p.max_total.toLocaleString('en-GB')} reviews have been entered.`} <b>${left.toLocaleString('en-GB')}</b> places left.</p>` : `<p class="pmst">This promotion has ended.${m && m.joined ? ' Rewards are sent within 30 days of the end.' : ''}</p>`;
  let act = '';
  if (!S.user) act = p.open ? '<p><button class="btn" data-a="auth" data-mode="up">Join STRAINZ to take part</button> <button class="btn o" data-a="auth" data-mode="in">Log in</button></p>' : '';
  else if (m && m.joined) act = promoProgress(p, m);
  else if (p.open) act = `<form data-form="pjoin" class="panel" novalidate><label class="chk"><input type="checkbox" name="ok"> <span>I'm 18 or over, I live in the UK, I have a current UK prescription for a cannabis-based medicine, and I accept the promotion terms below.</span></label><p class="err" id="pje" role="alert"></p><button class="btn">Join the promotion</button></form>`;
  return `<section><div class="wrap legal" style="max-width:780px"><span class="tag">Promotion</span><h1 style="margin-top:10px">${pMoney(p.reward_pence)} for every ${p.per_reviews} reviews</h1><p>Write honest reviews of products you've been prescribed, in your own words. For every ${p.per_reviews} reviews that a person has checked and found valid, you get ${pMoney(p.reward_pence)}, up to ${top} (${p.max_per_person} reviews). Good or bad, the reward is the same.</p><p><b>Paid by email, your way.</b> Rewards are paid on 16 January 2027, then on the 1st of every month. Each time, everyone with a reward to come gets an email from our rewards provider, Tremendous, with several payout options: a prepaid virtual card, an e-gift card from UK shops such as Tesco, Sainsbury's, M&amp;S, Boots or Costa, or, for larger rewards, a charity donation.</p>${status}${act}<h2 style="margin-top:36px">Promotion terms</h2>${window.LEGAL.promo(p)}</div></section>`;
}
F.pjoin = async (f, d) => {
  if (!d.get('ok')) { $('#pje').textContent = 'Please confirm you meet the conditions and accept the promotion terms.'; return; }
  const b = f.querySelector('button'); b.disabled = true;
  try { await q(sb.rpc('promo_join', { p_promo: S.promo.id })); await loadMe(); toast("You've joined the promotion"); route(true); }
  catch (e) { b.disabled = false; $('#pje').textContent = /promo_closed/.test(e.message) ? 'Sorry, this promotion has ended.' : 'Something went wrong. Please try again.'; }
};
async function adminPromo() {
  await loadPromo(); const p = S.promo;
  if (!p) return '<p class="mu">No promotion is set up yet. Run supabase/promotion.sql in the SQL editor first.</p>';
  const [rows, pay] = await Promise.all([q(sb.from('promo_reviews').select('review_id,created_at,reviews(rating,body,tags,status,products(name,slug)),profiles(username)').eq('promo_id', p.id).eq('status', 'checking').order('created_at').limit(50)), q(sb.rpc('promo_payout_list', { p_promo: p.id }))]);
  const tot = k => pay.reduce((a, x) => a + (x[k] || 0), 0), owed = tot('earned_pence') - tot('paid_pence');
  const head = !p.starts_at ? `<div class="panel"><h3 style="margin-top:0">${esc(p.title)}</h3><p>Not started. When you start it, it runs for ${p.days} days (until 11:59pm UK time on day ${p.days}) or until ${p.max_total.toLocaleString('en-GB')} reviews are entered. Members must join on <a href="/promotion">/promotion</a> first.</p><button class="btn" data-a="pStart">Start the promotion now</button></div>`
    : `<div class="panel"><h3 style="margin-top:0">${esc(p.title)} <span class="tag ${p.open ? '' : 'w'}">${p.open ? 'Running' : 'Ended'}</span></h3><p>Started ${fmtD(p.starts_at)} · ${p.ends_at ? `${p.open ? 'ends' : 'end date was'} 11:59pm on ${fmtD(pEnd(p))}` : `no end date (ends at ${p.max_total.toLocaleString('en-GB')} reviews)`}${p.closed_at ? ` · closed ${fmtD(p.closed_at)}` : ''}</p><p><b>${p.entered.toLocaleString('en-GB')}</b> of ${p.max_total.toLocaleString('en-GB')} reviews entered · <b>${tot('valid')}</b> counted · <b>${tot('checking')}</b> to check · earned ${pMoney(tot('earned_pence'))} · sent ${pMoney(tot('paid_pence'))}</p>${p.open ? '<button class="btn s o" data-a="pClose">End the promotion early</button>' : ''}</div>`;
  const chk = rows.length ? rows.map(r => { const v = r.reviews || {}, pr = v.products || {}; return `<div class="item"><b>${pr.slug ? `<a href="/product/${esc(pr.slug)}">${esc(pr.name)}</a>` : esc(pr.name || 'Review deleted')}</b> · <span class="st">${stars(v.rating || 0)}</span> · ${esc(r.profiles ? r.profiles.username : 'Deleted user')} · <span class="mu">${fmtD(r.created_at)}${v.status === 'pending' ? ' · also waiting in Reviews' : ''}</span>${(v.tags || []).length ? `<div class="rtags">${v.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}<p>${v.body ? esc(v.body) : '<span class="mu">No written review, stars and tags only.</span>'}</p><div class="row" style="margin:0"><button class="btn s" data-a="pChk" data-id="${esc(r.review_id)}" data-v="1">Valid</button><button class="btn s o" data-a="pBad" data-id="${esc(r.review_id)}">Not valid</button></div></div>`; }).join('') : '<p class="mu">Nothing to check.</p>';
  const tbl = pay.length ? `<div class="pmtbl"><table><tr><th>Member</th><th>Email</th><th>Counted</th><th>Checking</th><th>Earned</th><th>Sent</th><th></th></tr>${pay.map(x => `<tr><td>${esc(x.username || 'Deleted user')}</td><td>${esc(x.email || '')}</td><td>${x.valid}</td><td>${x.checking}</td><td>${pMoney(x.earned_pence)}</td><td>${pMoney(x.paid_pence)}</td><td>${x.earned_pence > x.paid_pence && x.user_id ? `<button class="btn s o" data-a="pPaid" data-u="${esc(x.user_id)}" data-n="${esc(x.username || '')}" data-amt="${x.earned_pence - x.paid_pence}">Mark ${pMoney(x.earned_pence - x.paid_pence)} sent</button>` : ''}</td></tr>`).join('')}</table></div><p class="mu">${owed > 0 ? `${pMoney(owed)} still to send. ` : ''}Send rewards on 16 January 2027, then on the 1st of each month (the terms promise these dates), to the email shown. Emails are private: don't copy them anywhere else.</p>` : '<p class="mu">No one has a counted review yet.</p>';
  return `${head}<h3 style="margin:24px 0 10px">Reviews to check (oldest first)</h3><p class="mu">Valid: an honest, original review of a product the member has used (Terms 5a). Not valid removes the review from the site and it never counts. The rating makes no difference.</p>${chk}<h3 style="margin:28px 0 10px">Rewards</h3>${tbl}`;
}
A.pStart = () => { const p = S.promo, end = new Date(); end.setDate(end.getDate() + p.days - 1); const late = end >= new Date('2027-01-16T00:00:00'); modal(`<h2>Start the promotion?</h2>${late ? '<p class="err" style="font-weight:600">Warning: started today it would end on or after 16 January 2027, the payout date in the terms. Change the terms first, or start it sooner.</p>' : ''}<p>It starts now and runs until 11:59pm UK time on ${fmtD(end)}, or until ${p.max_total.toLocaleString('en-GB')} reviews are entered. The home page banner and the promotion page go live straight away.</p><p class="mu">Make sure the promotion terms have been checked by your solicitor first.</p><div class="row"><button class="btn" data-a="pStartYes">Start now</button><button class="btn o" data-a="close">Cancel</button></div>`); };
A.pStartYes = async () => { try { await q(sb.rpc('promo_start', { p_promo: S.promo.id })); closeM(); await loadPromo(); toast('Promotion started'); route(true); } catch (e) { fail(e); } };
A.pClose = () => modal('<h2>End the promotion early?</h2><p>New reviews stop being entered straight away. Reviews already entered can still be checked and rewards already earned are still paid.</p><div class="row"><button class="btn" data-a="pCloseYes">End it now</button><button class="btn o" data-a="close">Cancel</button></div>');
A.pCloseYes = async () => { try { await q(sb.rpc('promo_close', { p_promo: S.promo.id })); closeM(); await loadPromo(); toast('Promotion ended'); route(true); } catch (e) { fail(e); } };
A.pChk = async d => { try { await q(sb.rpc('promo_check', { p_review: d.id, p_valid: d.v === '1' })); closeM(); await loadQueue(); renderBell(); route(true); } catch (e) { fail(e); } };
A.pBad = d => modal(`<h2>Not a valid review?</h2><p>It will be removed from the site, its points reversed, and it won't count towards the promotion. The member is told it wasn't published.</p><div class="row"><button class="btn" data-a="pChk" data-id="${esc(d.id)}" data-v="0">Remove it</button><button class="btn o" data-a="close">Cancel</button></div>`);
A.pPaid = d => modal(`<h2>Mark ${pMoney(+d.amt)} as sent</h2><p>To <b>${esc(d.n || 'this member')}</b>. Only do this once you've sent the reward.</p><form data-form="ppaid" data-u="${esc(d.u)}" data-amt="${esc(d.amt)}"><label>How you sent it<input name="method" maxlength="120" placeholder="For example: gift card by email" required></label><button class="btn wide">Mark as sent</button></form>`);
F.ppaid = async (f, d) => { try { await q(sb.rpc('promo_mark_paid', { p_promo: S.promo.id, p_user: f.dataset.u, p_amount_pence: +f.dataset.amt, p_method: (d.get('method') || '').trim() })); closeM(); toast('Marked as sent'); route(true); } catch (e) { fail(e); } };


/* ---------- quick reviews (15 Dec): one-tap rating card, 3-step review, "What have you been prescribed?", rewards ---------- */
const PROMO_MIN = 20, RWORD = ['Tap a star', 'Poor', 'Not great', 'OK', 'Good', 'Excellent'];
const AGAIN = [['yes', 'Yes'], ['not_sure', 'Not sure'], ['no', 'No']];
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z"/></svg>';
S.qr = null; S.rq = {}; S.rateExtra = [];
const myRev = pid => (S.myRevs || []).filter(r => r.product_id === pid && r.status !== 'rejected').sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
const recentlyRated = pid => { const r = myRev(pid); return r && nextReview(r.created_at) > new Date() ? r : null; };
const promoApplies = () => { const m = pMine(); return !!(pOpen() && m && m.joined && m.used < S.promo.max_per_person); };
const qStars = (p, r, ctx) => `<div class="qst" role="group" aria-label="Rate ${esc(p.name)}">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="${n <= r ? 'on' : ''}" data-a="qrPick" data-ctx="${ctx}" data-id="${esc(p.id)}" data-r="${n}" aria-label="${n} star${n > 1 ? 's' : ''}" aria-pressed="${n === r}">${STAR}</button>`).join('')}</div>`;
const promoLine = () => (pOpen() ? `<p class="qrpm"><span>Promotion</span>Every ${S.promo.per_reviews} checked reviews earns ${pMoney(S.promo.reward_pence)}, up to ${S.promo.max_per_person} reviews per account. Reviews need a few words to count. Same reward whatever you rate.</p>` : '');
const wordsHint = len => (promoApplies() ? (len >= PROMO_MIN ? 'This review will count towards the promotion once a person has checked it.' : `Add ${PROMO_MIN - len} more character${PROMO_MIN - len === 1 ? '' : 's'} for this review to count towards the promotion. Star-only ratings don't count.`) : '');

/* product page card (#1) */
function qrCard(p) {
  const mine = S.user && recentlyRated(p.id);
  if (mine) return `<section class="qr done" id="qr"><div class="qrh"><h2>You rated this <span class="qrs" aria-label="${mine.rating} out of 5 stars">${'★'.repeat(mine.rating)}</span></h2><span class="mu xsm">${mine.status === 'approved' ? 'Posted' : 'Being checked'} · ${fmtD(mine.created_at)}</span></div><p class="mu" style="margin:0">You can review it again from ${fmtD(nextReview(mine.created_at))}. <a href="/my-reviews">My reviews</a></p></section>`;
  const r = S.qr && S.qr.id === p.id ? S.qr.r : 0, b = (step, t) => `<button type="button" class="btn o s" data-a="review" data-id="${esc(p.id)}" data-r="${r}" data-step="${step}">${t}</button>`;
  return `<section class="qr" id="qr"><div class="qrh"><h2>Been prescribed this? Rate it.</h2><span class="mu xsm">Takes about 10 seconds</span></div><div class="qrrow">${qStars(p, r, 'card')}<span class="qrw" aria-live="polite">${RWORD[r]}</span></div>${r ? `<div class="qrnext"><button type="button" class="btn" data-a="qrPost" data-id="${esc(p.id)}">Post ${r}-star rating</button><span class="mu xsm">or add:</span>${b(2, '+ Taste and smell')}${b(3, '+ A few words')}${b(3, '+ Photo')}</div>` : ''}${promoLine()}</section>`;
}
const firstBanner = p => `<div class="fstb"><div><h2>No one has reviewed this yet</h2><p>Your review is the first thing the next patient prescribed ${esc(p.strain_name || p.name)} will read.</p></div><button class="btn" data-a="review" data-id="${esc(p.id)}">Write the first review</button></div>`;
A.qrPick = d => {
  if (needLogin('Log in to rate it. It takes about 10 seconds.')) return;
  const p = S.products.find(x => x.id === d.id); if (!p) return;
  if (d.ctx === 'rate') { S.rq[p.id] = +d.r; const el = $(`#rq-${p.id}`); if (el) { el.outerHTML = rqRow(p); const t = $(`#rq-${p.id} textarea`); if (t) t.focus(); } return; }
  S.qr = { id: p.id, r: +d.r }; const el = $('#qr'); if (el) el.outerHTML = qrCard(p); const nb = $('#qr .qrnext .btn'); if (nb) nb.focus();
};
async function postRating(pid, rating, body, again) {
  const rid = await q(sb.rpc('submit_review', { p_product: pid, p_rating: rating, p_body: body || '', p_effects: [], p_tags: [] }));
  if (again) { try { await q(sb.rpc('set_review_again', { p_review: rid, p_again: again })); } catch (e) { console.error(e); } }
  return rid;
}
const postErr = e => (/rate_limited/.test(e.message) ? why(e) : /review_cooldown/.test(e.message) ? 'You can review this product once a week.' : 'Something went wrong. Please try again.');
A.qrPost = async (d, el) => {
  const p = S.products.find(x => x.id === d.id); if (!p || !S.qr || S.qr.id !== p.id) return; el.disabled = true;
  try { await postRating(p.id, S.qr.r, ''); S.qr = null; dropDraft(p.id); await refresh(); thanksModal(p, ''); route(true); }
  catch (e) { el.disabled = false; toast(postErr(e)); }
};

/* after posting (#2): progress and what to rate next */
function rateCands() {
  const seen = new Set(), out = [], add = (id, why2) => { if (seen.has(id)) return; seen.add(id); const p = S.products.find(x => x.id === id); if (p && !recentlyRated(id)) out.push([p, why2]); };
  S.rateExtra.forEach(id => add(id, 'You added this')); S.tried.forEach(id => add(id, "On your tried list")); S.favs.forEach(id => add(id, 'You saved this')); (S.cmp || []).forEach(id => add(id, "You're comparing this"));
  Object.keys(drafts()).forEach(id => add(id, 'Draft saved'));
  return out;
}
function promoBox(dark) {
  const p = S.promo, m = pMine(); if (!pOpen() || !m || !m.joined) return '';
  const toNext = p.per_reviews - (m.used % p.per_reviews);
  return `<div class="pmbx${dark ? ' dk' : ''}"><div class="pmbt"><b>${m.used % p.per_reviews} of ${p.per_reviews} towards your next ${pMoney(p.reward_pence)}</b><span>${m.used} of ${p.max_per_person} used</span></div><div class="pmbb"><i style="width:${((m.used % p.per_reviews) / p.per_reviews) * 100}%"></i></div>${m.used >= p.max_per_person ? '<span class="xsm">You\'ve used all your promotion reviews.</span>' : `<span class="xsm">${toNext} more written review${toNext > 1 ? 's' : ''} for the next ${pMoney(p.reward_pence)}, once checked.</span>`}</div>`;
}
function thanksModal(p, body, note) {
  const words = (body || '').trim().length >= PROMO_MIN, m = pMine(), joined = pOpen() && m && m.joined;
  const nx = rateCands().filter(([x]) => x.id !== p.id).slice(0, 3);
  modal(`<div class="tks"><div class="tkc" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div><h2>Thanks, it's posted</h2><p class="mu">${note || 'It will appear shortly, unless it needs a quick check first.'}</p>${joined ? (words ? promoBox() : `<p class="pmnote">This one doesn't count towards the promotion because it has no written review. Add a few words next time and it will.</p>${promoBox()}`) : ''}${nx.length ? `<h3>Rate another you've been prescribed</h3><div class="tkn">${nx.map(([x, w]) => `<button class="tknr" data-a="review" data-id="${esc(x.id)}"><span><b>${esc(x.name)}</b><span class="mu xsm">${esc(w)}</span></span><span class="tkg">Rate</span></button>`).join('')}</div>` : ''}<div class="row"><a class="btn o" href="/rate" data-a="close">Rate several at once</a><button class="btn o" data-a="close">Done</button></div></div>`);
}

/* the review form in 3 steps (#2) */
const rStep = (f, n) => { f.dataset.step = n; f.querySelectorAll('.rstep').forEach(s => { s.hidden = s.dataset.s !== String(n); }); const h = $('.rshd'); if (h) { h.dataset.s = n; h.querySelector('.rsn b').textContent = n; } const t = f.querySelector(`.rstep[data-s="${n}"] h2`); if (t) { t.setAttribute('tabindex', '-1'); t.focus(); } };
A.rsGo = (d, el) => { const f = el.closest('form'); if (!f) return; if (+d.s > 1 && !f.querySelector('input[name=rating]:checked')) { $('#re').textContent = 'Please choose a star rating first.'; return; } $('#re').textContent = ''; rStep(f, +d.s); };
CH.rstar = el => { const w = el.closest('form').querySelector('.rsw'); if (w) w.textContent = RWORD[+el.value] || ''; $('#re').textContent = ''; };
I.rbody = el => { const h = $('#rbc'); if (h) h.textContent = wordsHint(el.value.trim().length); };

/* "What have you been prescribed?" (#3) */
const rqThumb = p => `<span class="rqi" style="background:hsl(${(hash(p.id) * 37) % 360} 45% 92%)" aria-hidden="true"></span>`;
function rqRow(p, why2) {
  const r = S.rq[p.id] || 0, w = why2 || (rateCands().find(([x]) => x.id === p.id) || [])[1] || '';
  return `<div class="rqr" id="rq-${esc(p.id)}"><div class="rqt">${rqThumb(p)}<span><a href="/product/${esc(p.slug)}"><b>${esc(p.name)}</b></a><span class="mu xsm">${esc(isUnk(p) ? p.format_name : `${p.cultivator_name} · ${p.format_name}`)}${w ? ` · ${esc(w)}` : ''}</span></span></div>${qStars(p, r, 'rate')}${r ? `<form data-form="rq" data-pid="${esc(p.id)}" class="rqf" novalidate><label>A few words <span class="mu">(optional${promoApplies() ? ', needed for the promotion' : ''})</span><textarea name="body" rows="2" maxlength="2000" data-input="rqb" placeholder="e.g. Dense buds, smells of citrus. Smoother than the last batch."></textarea></label><p class="mu xsm rqh">${wordsHint(0)}</p><p class="err" role="alert"></p><div class="row" style="margin:0"><button class="btn s">Post ${r}-star review</button><button type="button" class="lk" data-a="review" data-id="${esc(p.id)}" data-r="${r}" data-step="2">More options: tags, photo</button></div></form>` : ''}</div>`;
}
I.rqb = el => { const h = el.closest('form').querySelector('.rqh'); if (h) h.textContent = wordsHint(el.value.trim().length); };
F.rq = async (f, d) => {
  const pid = f.dataset.pid, r = S.rq[pid], b = f.querySelector('button.btn'), e = f.querySelector('.err'); if (!r) return; b.disabled = true;
  try { const body = (d.get('body') || '').trim(); await postRating(pid, r, body); delete S.rq[pid]; S.rateExtra = S.rateExtra.filter(x => x !== pid); dropDraft(pid); await refresh(); const p = S.products.find(x => x.id === pid); toast(`Posted your ${r}-star review of ${p ? p.name : 'this product'}`); route(true); }
  catch (x) { b.disabled = false; e.textContent = postErr(x); }
};
I.rqs = el => {
  const v = el.value.trim().toLowerCase(), box = $('#rqsug'); if (!box) return; if (v.length < 2) { box.innerHTML = ''; return; }
  const hits = S.products.filter(p => p.name.toLowerCase().includes(v) || (p.strain_name || '').toLowerCase().includes(v)).slice(0, 6);
  box.innerHTML = hits.length ? hits.map(p => `<button type="button" class="rqsr" data-a="rqAdd" data-id="${esc(p.id)}"><b>${esc(p.name)}</b><span class="mu xsm">${esc(isUnk(p) ? p.format_name : p.cultivator_name)}</span></button>`).join('') : '<p class="mu xsm" style="margin:8px 4px">No match. <button class="lk" data-a="suggest">Suggest a product</button></p>';
};
A.rqAdd = d => { if (!S.rateExtra.includes(d.id)) S.rateExtra.unshift(d.id); route(true); };
async function ratePage() {
  if (!S.user) return `<section><div class="wrap"><div class="panel"><h2>Rate what you've been prescribed</h2><p>Log in to rate products you've been prescribed, several at once.</p><button class="btn" data-a="auth" data-mode="in">Log in</button> <button class="btn o" data-a="auth" data-mode="up">Join STRAINZ</button></div></div></section>`;
  const c = rateCands(), done = (S.myRevs || []).filter(r => r.product_id && r.status !== 'rejected' && recentlyRated(r.product_id)).slice(0, 6), m = pMine();
  const intro = pOpen() && !(m && m.joined) ? `<p class="rqj">${pMoney(S.promo.reward_pence)} for every ${S.promo.per_reviews} written reviews: <a href="/promotion">join the promotion</a> first if you'd like these to count.</p>` : '';
  return `<section class="rqhd"><div class="wrap"><p class="rqw">Welcome, ${esc(S.profile ? S.profile.username : '')}</p><h1>What have you been prescribed?</h1><p>Tap the stars for each one. A few words make it much more useful${promoApplies() ? ', and written reviews count towards the promotion' : ''}.</p>${promoBox(true)}${intro}</div></section>
<section><div class="wrap rqw2"><label class="rqs">${'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>'}<span class="vh">Find a product</span><input type="search" data-input="rqs" placeholder="Add a product you've been prescribed" autocomplete="off"></label><div id="rqsug" class="rqsug"></div>
${done.map(r => { const p = S.products.find(x => x.id === r.product_id); return p ? `<div class="rqr dn"><div class="rqt"><span class="rqi ok" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span><b>${esc(p.name)}</b><span class="mu xsm">You rated it ${r.rating} ★ · ${r.status === 'approved' ? 'posted' : 'being checked'}</span></span></div></div>` : ''; }).join('')}
${c.length ? c.map(([p, w]) => rqRow(p, w)).join('') : `<div class="panel"><p style="margin:0">Search above for a product you've been prescribed. Products you save with the heart, mark as tried or compare also appear here.</p></div>`}
<p class="mu xsm" style="text-align:center">Same reward whether a review is good or bad. Every review is checked by a person.</p></div></section>`;
}

/* rewards and promotions in My account (#5) */
function rewardsSection(pa, li, nx, pp) {
  const p = S.promo, m = pMine(), lv = S.levels[li];
  const level = `<div class="rwc"><div class="rwl"><span class="rwn">${li + 1}</span><span><b>Level ${li + 1} · ${esc(lv ? lv.name : '')}</b><span class="mu">${pa} points${S.pts.pending ? ` · ${S.pts.pending} pending` : ''}${nx ? ` · ${nx.min_points - pa} more to ${esc(nx.name)}` : ' · top level'}</span></span></div><div class="rwb"><i style="width:${pp}%"></i></div><div class="lad">${S.levels.map((l, j) => `<span class="${j === li ? 'on' : j < li ? 'done' : ''}">${esc(l.name)} · ${l.min_points}</span>`).join('')}</div><p class="mu xsm" style="margin:10px 0 0">+20 a review · +15 a photo · +10 reported experiences</p><details class="rwd"><summary>How points work</summary><p class="mu">Points are added after moderation, never for star ratings, and are recognition only. One review per product a week. Reviewing the same product again within 3 months earns half points, then a quarter, then none.</p></details></div>`;
  let promo;
  if (!p || !p.starts_at) promo = `<div class="rwc dk"><div class="rwt"><b>Review promotion</b></div><p>No promotion is running right now. When there is one, you'll see your progress here.</p></div>`;
  else {
    const tiles = Math.floor(p.max_per_person / p.per_reviews), got = m ? Math.floor(Math.min(m.valid, p.max_per_person) / p.per_reviews) : 0, left = Math.max(0, Math.ceil((pEnd(p) - new Date()) / 864e5));
    const tl = `<div class="rwtiles" role="img" aria-label="${pMoney(got * p.reward_pence)} earned of ${pMoney(tiles * p.reward_pence)}">${Array.from({ length: tiles }, (_, i) => `<span class="${i < got ? 'on' : ''}">${pMoney(p.reward_pence)}</span>`).join('')}</div>`;
    const txt = m && m.joined ? `<p><b>${pMoney(m.earned)}</b> earned${m.paid ? ` · ${pMoney(m.paid)} sent` : ''} · ${m.used % p.per_reviews} of ${p.per_reviews} towards your next ${pMoney(p.reward_pence)} · ${m.used} of ${p.max_per_person} reviews used${m.checking ? ` (${m.checking} being checked)` : ''}. Same reward whatever you rate.</p>${p.open && m.used < p.max_per_person ? '<a class="btn s lt" href="/rate">Rate what you\'ve been prescribed</a>' : ''}` : p.open ? `<p>${pMoney(p.reward_pence)} for every ${p.per_reviews} written reviews, up to ${p.max_per_person} reviews per account. Same reward whatever you rate.</p><a class="btn s lt" href="/promotion">Join the promotion</a>` : '<p>This promotion has ended.</p>';
    promo = `<div class="rwc dk"><div class="rwt"><b>Review promotion</b><span>${p.open ? (p.ends_at ? `${left} day${left === 1 ? '' : 's'} left` : `${Math.max(0, p.max_total - p.entered).toLocaleString('en-GB')} places left`) : 'Ended'}</span></div>${tl}${txt}<a class="rwlk" href="/promotion">Promotion terms</a></div>`;
  }
  const c = rateCands().slice(0, 4), ds = drafts();
  const fin = `<div class="rwc"><h3>Finish these</h3>${c.length ? c.map(([x, w]) => `<div class="rwr"><span><b>${esc(x.name)}</b><span class="mu xsm">${ds[x.id] ? 'Draft saved on this device' : `${esc(w)} · not rated yet`}</span></span><button class="btn s o" data-a="review" data-id="${esc(x.id)}">${ds[x.id] ? 'Finish' : 'Rate'}</button></div>`).join('') : '<p class="mu">Nothing waiting. Save products with the heart or mark them as tried, and they appear here.</p>'}<a class="rwlk" href="/rate">Rate several at once →</a></div>`;
  const mine = (S.myRevs || []).filter(r => r.product_id && r.status !== 'rejected').slice(0, 3);
  const posted = `<div class="rwc"><h3>Posted</h3>${mine.length ? mine.map(r => { const x = S.products.find(y => y.id === r.product_id); return `<div class="rwr"><span><b>${esc(x ? x.name : 'Product no longer listed')}</b><span class="mu xsm">${r.status === 'approved' ? 'Live' : 'Being checked'} · ${fmtD(r.created_at)}</span></span><span class="rws">${r.rating} ★</span></div>`; }).join('') : '<p class="mu">No reviews yet.</p>'}<a class="rwlk" href="/my-reviews">All my reviews →</a></div>`;
  return `<h2 style="font-size:26px">Rewards and promotions</h2><div class="rwg">${level}${promo}${fin}${posted}</div>`;
}

/* ---------- admin history (20 Dec) ---------- */
S.hist = { area: null, lim: 100 };
const HVAL = v => v == null ? '<span class="mu">empty</span>' : esc(typeof v === 'string' ? v : JSON.stringify(v));
const hLink = (l, t) => !l ? esc(t) : l.startsWith('/admin#') ? `<a href="/admin" data-a="tab" data-k="${esc(l.slice(7))}">${esc(t)}</a>` : `<a href="${esc(l)}">${esc(t)}</a>`;
async function historyTab() {
  const h = S.hist;
  const [areas, rows] = await Promise.all([q(sb.rpc('admin_history_areas')), q(sb.rpc('admin_history', { p_area: h.area, p_limit: h.lim, p_offset: 0 }))]);
  const total = areas.reduce((n, a) => n + Number(a.n), 0);
  const chips = `<div class="hchips"><button class="hchip ${h.area ? '' : 'on'}" data-a="hArea" data-k="">All <span class="mu">${total.toLocaleString('en-GB')}</span></button>${areas.map(a => `<button class="hchip ${h.area === a.area ? 'on' : ''}" data-a="hArea" data-k="${esc(a.area)}">${esc(a.area)} <span class="mu">${Number(a.n).toLocaleString('en-GB')}</span></button>`).join('')}</div>`;
  let day = '';
  const list = rows.map(r => {
    const d = new Date(r.at), dl = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' });
    const head = dl !== day ? `<h3 class="hday">${esc(dl)}</h3>` : ''; day = dl;
    const ch = r.changes ? Object.entries(r.changes) : [];
    const sum = `<span class="htime">${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' })}</span><span class="hact">${esc(r.action)}</span><span class="harea">${esc(r.area)}</span><span class="hitem">${hLink(r.link, r.item || '')}</span><span class="hwho mu">${esc(r.who)}</span>`;
    return head + (ch.length
      ? `<details class="hrow"><summary>${sum}</summary><div class="hch">${ch.map(([k, v]) => `<b>${esc(k.replace(/_/g, ' '))}</b><span>${HVAL(v[0])}</span><i>→</i><span>${HVAL(v[1])}</span>`).join('')}</div></details>`
      : `<div class="hrow">${sum}</div>`);
  }).join('');
  return `<p class="mu">Everything done in Admin, by the scheduled tasks or in the database since 20 December 2026, newest first, plus earlier photo, clinic update, promotion and reward decisions. Click an item to open its page; click a row with changes to see what changed.</p>${chips}${list || '<p class="mu">Nothing yet.</p>'}${rows.length >= h.lim ? `<button class="btn s o" data-a="hMore" style="margin-top:16px">Show more</button>` : ''}`;
}
A.hArea = d => { S.hist = { area: d.k || null, lim: 100 }; route(); };
A.hMore = () => { S.hist.lim += 200; route(); };

/* ---------- router ---------- */
const R = [[/^\/?$/, home], [/^\/explore$/, explore], [/^\/product\/([\w-]+)$/, product], [/^\/strain\/([\w-]+)$/, strain], [/^\/strains$/, strains], [/^\/trending$/, trending], [/^\/cultivators$/, cultivators], [/^\/cultivator\/([\w-]+)$/, cultivator], [/^\/clinics$/, clinics], [/^\/clinic\/([\w-]+)$/, clinic], [/^\/compare(?:\/([\w,-]+))?$/, compare], [/^\/account$/, account], [/^\/my-reviews$/, myReviews], [/^\/rate$/, ratePage], [/^\/about$/, about], [/^\/(terms|privacy|cookies)$/, legal], [/^\/promotion$/, promoPage], [/^\/admin$/, admin]];
/* Clean page addresses (strainz.uk/product/x). Old #/ links still work and are converted. */
function go(to, keep) { if (to !== location.pathname + location.search) history.pushState(null, '', to); route(keep); }
const SKEL = `<div class="wrap skel" aria-busy="true" aria-label="Loading"><i class="skh"></i><div class="skg">${'<div class="skc"><i></i><i></i><i></i></div>'.repeat(8)}</div></div>`;
const setTitle = h => { const home = 'STRAINZ: UK patient reviews of prescribed cannabis'; if (h === '/') { document.title = home; return; } let t = (($('#app h1') || $('#app h2') || {}).textContent || '').replace(/\s+/g, ' ').trim(); if (!t) t = /not find|not found/i.test(($('#app') || {}).textContent || '') ? 'Page not found' : ''; if (t.length > 60) t = t.slice(0, 57) + '…'; document.title = !t ? home : /STRAINZ/.test(t) ? t : `${t} · STRAINZ`; };
/* Search engines (10 Dec): each page gets its own description and canonical address; missing pages ask not to be indexed. */
const setMeta = h => {
  const t = (($('#app h1') || {}).textContent || '').replace(/\s+/g, ' ').trim(), nf = /^Page not found/.test(document.title);
  let l = document.querySelector('link[rel=canonical]'); if (!l) { l = document.createElement('link'); l.rel = 'canonical'; document.head.appendChild(l); } l.href = 'https://strainz.uk' + h;
  const rb = document.querySelector('meta[name=robots]'); if (rb) { if (!rb.dataset.def) rb.dataset.def = rb.content; rb.content = nf ? 'noindex' : rb.dataset.def; }
  const d = document.querySelector('meta[name=description]'); if (!d) return; if (!d.dataset.def) d.dataset.def = d.content;
  const tpl = [[/^\/product\//, `${t}: UK patient reviews, ratings and strength on STRAINZ, the independent review site that never sells anything.`], [/^\/strain\//, `${t}: compare UK growers, patient reviews and taste notes on STRAINZ.`], [/^\/cultivator\//, `${t}: every product they grow for UK patients, with patient reviews on STRAINZ.`], [/^\/clinic\//, `${t}: fees, membership and patient reviews of this UK medical cannabis clinic on STRAINZ.`], [/^\/explore$/, 'Search and filter every prescribed medical cannabis product listed in the UK: flower, oils, cartridges and more, with patient reviews and ratings.'], [/^\/trending$/, 'The prescribed medical cannabis products UK patients are reviewing most right now, on STRAINZ.']].find(([re]) => re.test(h));
  const p = [...document.querySelectorAll('#app p')].map(x => x.textContent.replace(/\s+/g, ' ').trim()).find(x => x.length > 50);
  let v = h === '/' || nf ? d.dataset.def : tpl && t ? tpl[1] : p || d.dataset.def; if (v.length > 160) v = v.slice(0, 157).replace(/\s+\S*$/, '') + '…'; d.content = v;
};
async function route(keep) {
  if (location.hash.startsWith('#/')) history.replaceState(null, '', location.hash.slice(1));
  { const p = location.pathname, t = p.replace(/\/{2,}/g, '/').toLowerCase(); if (t !== p) history.replaceState(null, '', t + location.search + location.hash); }
  const h = location.pathname.replace(/(.)\/+$/, '$1') || '/'; S.at = location.pathname + location.search;
  if (/access_token|error_description|type=/.test(location.hash)) return;
  const y = window.scrollY, app = $('#app');
  const m = R.map(([re, fn]) => [re.exec(h.split('?')[0]), fn]).find(x => x[0]);
  try { if (!keep) app.innerHTML = SKEL; app.innerHTML = m ? await m[1](...m[0].slice(1)) : empty('Page not found.', ['/', 'Go home']); } catch (e) { console.error(e); app.innerHTML = empty('Something went wrong loading this page. Please refresh.'); }
  setTitle(h); setMeta(h); renderChrome(); setHdh(); window.scrollTo(0, keep ? y : 0);
}
// The A–Z bar sticks just under the header, whose height changes on phones.
const setHdh = () => { const hd = $('#hd'), de = document.documentElement; if (hd && de && de.style) de.style.setProperty('--hdh', hd.offsetHeight + 'px'); };
window.addEventListener('resize', setHdh);

/* ---------- sign up and log in ---------- */
/* Cloudflare Turnstile: checks visitors silently and only shows a challenge when something looks suspicious. */
const TS_KEY = CFG.TURNSTILE_SITE_KEY || '0x4AAAAAAGelO3wW9wSmjew4';
S.ts = { id: null, token: '' };
const loadTs = () => window.turnstile ? Promise.resolve() : (S.tsLoad = S.tsLoad || new Promise(res => { const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true; s.onload = res; s.onerror = res; document.head.appendChild(s); }));
async function mountTs() {
  S.ts = { id: null, token: '' }; await loadTs(); const el = $('#ts'); if (!el || !window.turnstile) return;
  try { S.ts.id = window.turnstile.render(el, { sitekey: TS_KEY, appearance: 'interaction-only', theme: 'light', callback: t => { S.ts.token = t; }, 'expired-callback': () => { S.ts.token = ''; }, 'error-callback': () => { S.ts.token = ''; } }); } catch (e) { console.error(e); }
}
async function tsToken() { for (let i = 0; i < 40 && !S.ts.token && window.turnstile && S.ts.id !== null; i++) await new Promise(r => setTimeout(r, 250)); return S.ts.token || undefined; }
const tsReset = () => { S.ts.token = ''; try { if (window.turnstile && S.ts.id !== null) window.turnstile.reset(S.ts.id); } catch (e) { /* ignore */ } };
function authModal(mode, note) {
  const up = mode === 'up'; if (up) loadClinics().catch(e => console.error(e));
  modal(`<h2>${up ? 'Join STRAINZ' : 'Log in'}</h2>${note ? `<p class="mu">${esc(note)}</p>` : ''}<form data-form="auth" data-mode="${mode}" novalidate>${up ? `<label>Anonymous username<input name="user" autocomplete="off" placeholder="e.g. green_otter"></label><div class="cpkw"><span class="cpkt">Which clinic prescribes to you?</span>${cpkHtml(null)}${cpkNote}</div>` : ''}<label>Email address<input name="email" type="email" autocomplete="email"></label><label>Password${up ? ' (8+ characters, letters and numbers)' : ''}<input name="pw" type="password" autocomplete="${up ? 'new-password' : 'current-password'}"></label>${up ? '' : `<label class="chk"><input type="checkbox" name="remember" ${remembered() ? 'checked' : ''}> <span>Keep me logged in on this device</span></label>`}${up ? '<label class="chk"><input type="checkbox" name="terms"> <span>I am 18 or over, I accept the <a href="/terms" data-a="close">Terms</a> and I have read the <a href="/privacy" data-a="close">Privacy notice</a>.</span></label>' : ''}<div id="ts" class="ts"></div><p id="ae" class="err" role="alert"></p><button class="btn wide">${up ? 'Create account' : 'Log in'}</button></form><p class="mu">${up ? 'Already a member?' : 'New here?'} <button class="lk" data-a="auth" data-mode="${up ? 'in' : 'up'}">${up ? 'Log in' : 'Sign up'}</button>${up ? '' : ' · <button class="lk" data-a="forgot">Forgot password?</button>'}</p>`);
  mountTs();
}
/* Password rules match Supabase (Authentication > Email): at least 8 characters, letters and digits. */
const PW_RULE = 'Password must be at least 8 characters and include letters and numbers.';
const pwOk = pw => pw.length >= 8 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
const pwErr = e => /same|different from the old/i.test(e.message || '') ? 'Please choose a different password from your old one.' : /weak|should contain|at least/i.test(e.message || '') ? PW_RULE : why(e, 'We could not save that. Please try again.');
// After a reset link, Supabase signs the person in with a recovery session: let them choose a new password.
function newPwModal() { modal(`<h2>Choose a new password</h2><form data-form="newpw" novalidate><label>New password (8+ characters, letters and numbers)<input name="pw" type="password" autocomplete="new-password"></label><p id="ae" class="err" role="alert"></p><button class="btn wide">Save password</button></form>`); }
F.newpw = async (f, d) => {
  const pw = d.get('pw') || '', err = m => { $('#ae').textContent = m; };
  if (!pwOk(pw)) return err(PW_RULE);
  const btn = f.querySelector('button'); btn.disabled = true;
  const { error } = await sb.auth.updateUser({ password: pw });
  if (error) { btn.disabled = false; return err(pwErr(error)); }
  closeM(); toast('Password updated');
};
A.newpw = () => newPwModal();
F.auth = async (f, d) => {
  const mode = f.dataset.mode, email = (d.get('email') || '').trim().toLowerCase(), pw = d.get('pw') || '', err = m => { $('#ae').textContent = m; };
  if (!okMail(email)) return err('Please enter a valid email address, like name@example.com.');
  const btn = f.querySelector('button'); btn.disabled = true;
  try {
    if (mode === 'in') {
      try { localStorage.setItem('strainz.remember', d.get('remember') ? 'yes' : 'no'); } catch { /* storage blocked */ }
      const captchaToken = await tsToken();
      const { error } = await sb.auth.signInWithPassword({ email, password: pw, options: { captchaToken } }); tsReset();
      if (error) { btn.disabled = false; return err(/captcha/i.test(error.message) ? 'Please complete the quick check above, then try again.' : /confirm/i.test(error.message) ? 'Please confirm your email first. Check your inbox for the link.' : 'Email or password is incorrect.'); }
      closeM(); toast('Signed in'); return;
    }
    const user = (d.get('user') || '').trim();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(user)) { btn.disabled = false; return err('Username: 3 to 20 letters, numbers or underscores. Please do not use your real name.'); }
    if (!pwOk(pw)) { btn.disabled = false; return err(PW_RULE); }
    const cc = d.get('clinic_choice') || '';
    if (!['clinic', 'other', 'none', 'undisclosed'].includes(cc)) { btn.disabled = false; return err('Please pick your clinic, or choose "Prefer not to say" or "Not currently with a clinic".'); }
    if (!d.get('terms')) { btn.disabled = false; return err('Please confirm you are 18+ and accept the Terms and Privacy notice.'); }
    const av = await sb.rpc('username_available', { p_name: user });
    if (av.error || !av.data) { btn.disabled = false; return err('That username is taken. Try another.'); }
    const captchaToken = await tsToken();
    const { error } = await sb.auth.signUp({ email, password: pw, options: { data: { username: user, clinic_choice: cc, ...(cc === 'clinic' ? { clinic_id: d.get('clinic_id') } : {}), ...(cc === 'other' ? { clinic_other: String(d.get('clinic_other') || '').slice(0, 80) } : {}) }, emailRedirectTo: location.origin + '/', captchaToken } }); tsReset();
    if (error) { btn.disabled = false; return err(/captcha/i.test(error.message) ? 'Please complete the quick check above, then try again.' : /rate limit|too many/i.test(error.message) ? 'Too many sign-ups from here just now. Please try again in a little while.' : 'We could not create that account. Please check your details and try again.'); }
    modal(`<h2>Check your inbox</h2><p>If this email address can be used, we have sent a confirmation link to <b>${esc(email)}</b>. Your account is activated when you click it.</p><p class="mu">Nothing arrived? Check spam, or try again in a few minutes.</p>`);
  } catch (e) { btn.disabled = false; err(why(e, 'Something went wrong. Please try again.')); }
};
/* Clinic picker (13 Dec): at sign-up and in My account. Type to see matching clinics, or pick
   "Prefer not to say" / "Not currently with a clinic". The answer is private: it is health-related, so it
   sits in its own table that only the member can read (not moderators), and is never shown on the site. */
const CPK_TXT = { none: 'Not currently with a clinic', undisclosed: 'Prefer not to say' };
const cpkLabel = s => !s || !s.choice ? '' : s.choice === 'clinic' ? (((S.clinics || []).find(c => c.id === s.clinic_id) || {}).name || 'Your clinic') : s.choice === 'other' ? s.other_name : CPK_TXT[s.choice];
const cpkHtml = (s, save) => `<div class="cpk" ${save ? 'data-save="1"' : ''}><input type="hidden" name="clinic_choice" value="${esc(s && s.choice || '')}"><input type="hidden" name="clinic_id" value="${esc(s && s.clinic_id || '')}"><input type="hidden" name="clinic_other" value="${esc(s && s.other_name || '')}">${s && s.choice ? `<div class="cpks"><span><small>${save ? 'Saved' : 'Your answer'}</small>${esc(cpkLabel(s))}</span><button type="button" class="lk" data-a="cpkEdit">Change</button></div>` : `<input class="cpki" data-input="cpk" placeholder="Start typing your clinic's name" autocomplete="off" aria-label="Search for your clinic" aria-describedby="cpkh"><div class="cpkl" role="list" aria-live="polite"></div><div class="cpkb"><button type="button" class="xt" data-a="cpkPick" data-c="undisclosed">Prefer not to say</button><button type="button" class="xt" data-a="cpkPick" data-c="none">Not currently with a clinic</button></div>`}</div>`;
const cpkNote = '<p class="mu xsm" id="cpkh" style="margin:6px 0 0">Private: never shown on your profile or reviews. Which clinic you\'re with is health-related information, so choosing one means you agree to us storing it. "Prefer not to say" is always fine, and you can change or delete it in My account.</p>';
I.cpk = el => { const box = el.closest('.cpk').querySelector('.cpkl'), v = el.value.trim(), lv = v.toLowerCase(); if (!lv) { box.innerHTML = ''; return; }
  const m = (S.clinics || []).filter(c => c.name.toLowerCase().includes(lv)).sort((a, b) => a.name.toLowerCase().indexOf(lv) - b.name.toLowerCase().indexOf(lv) || a.name.localeCompare(b.name)).slice(0, 6);
  box.innerHTML = m.map(c => `<button type="button" class="cpko" role="listitem" data-a="cpkPick" data-c="clinic" data-id="${esc(c.id)}"><span class="cpkg">${clinicLogo(c)}</span><span>${esc(c.name)}</span></button>`).join('') + (v.length >= 3 && !m.some(c => c.name.toLowerCase() === lv) ? `<button type="button" class="cpko cpkx" role="listitem" data-a="cpkPick" data-c="other" data-n="${esc(v.slice(0, 80))}"><span>My clinic isn't listed: use “${esc(v.slice(0, 80))}”</span></button>` : ''); };
const cpkSave = async (box, s) => {
  if (s && (s.choice === 'clinic' || s.choice === 'other') && !S.consents.has('health_data_clinic')) { await q(sb.from('consents').insert({ user_id: S.user.id, purpose: 'health_data_clinic', policy_version: '0.1' })); S.consents.add('health_data_clinic'); }
  await q(sb.from('member_clinic').upsert({ user_id: S.user.id, choice: s.choice, clinic_id: s.clinic_id || null, other_name: s.other_name || null, updated_at: new Date().toISOString() }));
  S.myClinic = s; toast('Saved');
};
A.cpkPick = async (d, el) => { const box = el.closest('.cpk'); if (!box) return; const ae = box.closest('form') && $('#ae'); if (ae) ae.textContent = ''; const s = { choice: d.c, clinic_id: d.c === 'clinic' ? d.id : null, other_name: d.c === 'other' ? String(d.n || '').trim().slice(0, 80) : null };
  if (box.dataset.save) { try { await cpkSave(box, s); } catch (e) { return fail(e); } }
  box.outerHTML = cpkHtml(s, !!box.dataset.save); };
A.cpkEdit = (d, el) => { const box = el.closest('.cpk'); if (!box) return; box.outerHTML = cpkHtml(null, !!box.dataset.save); const i = document.querySelector('.cpki'); if (i) i.focus(); };
A.cpkDel = async () => { try { if (S.consents.has('health_data_clinic')) { await q(sb.rpc('withdraw_consent', { p_purpose: 'health_data_clinic' })); S.consents.delete('health_data_clinic'); } await q(sb.from('member_clinic').delete().eq('user_id', S.user.id)); S.myClinic = null; toast('Deleted'); route(true); } catch (e) { fail(e); } };
const myClinicPanel = () => `<h2 style="font-size:26px">Your clinic</h2><div class="panel" style="margin-bottom:28px"><p class="mu" style="margin-top:0">Which clinic prescribes to you. Only you can see this.</p>${cpkHtml(S.myClinic, true)}${cpkNote.replace(' id="cpkh"', '')}${S.myClinic ? '<p style="margin:10px 0 0"><button class="lk mu" data-a="cpkDel">Delete my answer</button></p>' : ''}</div>`;
A.auth = d => authModal(d.mode || 'up');
A.forgot = async () => { const e = (($('form[data-form=auth] [name=email]') || {}).value || '').trim().toLowerCase(); if (!okMail(e)) { $('#ae').textContent = 'Enter your email above first.'; return; } const captchaToken = await tsToken(); await sb.auth.resetPasswordForEmail(e, { redirectTo: location.origin + '/', captchaToken }); tsReset(); closeM(); toast('If that email has an account, a reset link is on its way.'); };
A.logout = async () => { await sb.auth.signOut(); go('/'); toast('Logged out'); };

/* ---------- actions ---------- */
A.close = closeM; A.closeBg = (d, el, e) => { if (e.target === el) closeM(); };
A.fmt = d => { S.ex = { ...S.ex, fmts: [d.f], sizes: [], irr: [], q: '', cults: [], min: 0, thc: 0, thcx: 0, clinic: '' }; };
A.formula = () => setTimeout(() => { const e = $('#formula'); if (e) e.scrollIntoView(); }, 150);
A.exMore = () => { S.ex.lim = (S.ex.lim || 60) + 60; const el = $('#exl'); if (el) el.innerHTML = exList(); };
A.clearEx = () => { S.ex = EX0(); route(true); };
A.tab = d => { S.tab = d.k; route(); };
A.cmp = d => { const i = S.cmp.indexOf(d.id); if (i >= 0) S.cmp.splice(i, 1); else if (S.cmp.length < 4) S.cmp.push(d.id); else return toast('You can compare up to four products.'); cmpSave(); route(true); };
A.share = async () => { const s = S.cmp.map(id => (S.products.find(p => p.id === id) || {}).slug).join(','); const u = `${location.origin}/compare/${s}`; try { await navigator.clipboard.writeText(u); toast('Link copied'); } catch { prompt('Copy this link', u); } };
A.cookies = () => cookieSet();
function ensureConsent(purpose) {
  if (S.consents.has(purpose)) return Promise.resolve(true);
  const txt = purpose === 'health_data_lists' ? 'Saving products or marking them as tried can reveal that you use prescribed cannabis, which is health-related information. We store your lists privately and never show them publicly. Do you agree to us storing them?' : 'Reported experiences are sensitive health information. We store them with your review and show them only as combined statistics once at least 5 people have answered. Do you agree?';
  return new Promise(res => { S._cres = res; modal(`<h2>Your consent</h2><p>${txt}</p><p class="mu">You can withdraw this at any time from your account page, and we will delete the related data. See the <a href="/privacy" data-a="close">Privacy notice</a>.</p><div class="row"><button class="btn" data-a="consentYes" data-p="${purpose}">I agree</button><button class="btn o" data-a="consentNo">Not now</button></div>`); });
}
A.consentYes = async d => { try { await q(sb.from('consents').insert({ user_id: S.user.id, purpose: d.p, policy_version: '0.1' })); S.consents.add(d.p); closeM(); if (S._cres) S._cres(true); } catch (e) { fail(e); if (S._cres) S._cres(false); } };
A.consentNo = () => { closeM(); if (S._cres) S._cres(false); };
A.fav = async d => {
  if (needLogin('Log in to save favourites.')) return; if (!(await ensureConsent('health_data_lists'))) return;
  try { if (S.favs.has(d.id)) { await q(sb.from('favourites').delete().eq('product_id', d.id).eq('user_id', S.user.id)); S.favs.delete(d.id); } else { await q(sb.from('favourites').insert({ user_id: S.user.id, product_id: d.id })); S.favs.add(d.id); if (S.alerts.prices || S.alerts.stock) toast('Saved. We\'ll let you know in your notifications if its price or stock changes.'); } route(true); } catch (e) { fail(e); }
};
A.tried = async d => {
  if (needLogin('Log in to keep a list of what you have tried.')) return; if (!(await ensureConsent('health_data_lists'))) return;
  try {
    if (S.tried.has(d.id)) { await q(sb.from('tried_products').delete().eq('product_id', d.id).eq('user_id', S.user.id)); S.tried.delete(d.id); return route(true); }
    await q(sb.from('tried_products').insert({ user_id: S.user.id, product_id: d.id })); S.tried.add(d.id); await route(true);
    const p = S.products.find(x => x.id === d.id); modal(`<h2>Added to your tried list</h2><p>Would you like to review <b>${esc(p.name)}</b> now? Reviews with photos and reported experiences earn points once approved.</p><div class="row"><button class="btn" data-a="review" data-id="${esc(d.id)}">Write a review</button><button class="btn o" data-a="close">Maybe later</button></div>`);
  } catch (e) { fail(e); }
};
A.review = async d => {
  if (needLogin('Log in to write a review.')) return;
  const p = S.products.find(x => x.id === d.id); if (!p) return;
  try {
    const mine = await q(sb.from('reviews').select('created_at,status').eq('product_id', p.id).eq('user_id', S.user.id));
    const last = mine.filter(r => r.status !== 'rejected').map(r => new Date(r.created_at)).sort((a, b) => b - a)[0];
    const since = addMonths(new Date(), -3); S.repeatN = mine.filter(r => (r.status === 'pending' || r.status === 'approved') && new Date(r.created_at) >= since).length;
    if (last && nextReview(last) > new Date()) { modal(`<h2>Review again later</h2><p>You reviewed <b>${esc(p.name)}</b> on ${fmtD(last)}. You can review the same product once a week, so you can next review it on <b>${fmtD(nextReview(last))}</b>.</p><button class="btn" data-a="close">OK</button>`); return; }
  } catch (e) { fail(e); return; }
  const rn = S.repeatN || 0, pnote = rn ? `<p class="rpnote">You've reviewed this product ${rn === 1 ? 'once' : rn === 2 ? 'twice' : `${rn} times`} in the last 3 months, so this review earns ${rn === 1 ? 'half points' : rn === 2 ? 'a quarter of the usual points' : 'no points'}. Points go back to normal 3 months after each earlier review.</p>` : '';
  const ph0 = promoApplies() ? wordsHint(0) : '';
  modal(`<div class="rshd" data-s="1"><div class="rsd" aria-hidden="true"><i></i><i></i><i></i></div><span class="rsn mu xsm">Step <b>1</b> of 3</span></div><form data-form="review" data-pid="${esc(p.id)}" class="rsf" data-step="1" novalidate>
<div class="rstep" data-s="1"><h2>How was it overall?</h2><p class="mu rsub">${esc(p.name)}${isUnk(p) ? '' : ` · ${esc(p.cultivator_name)}`}</p>${pnote}${promoNote(p)}<div class="stin" role="radiogroup" aria-label="Star rating">${[5, 4, 3, 2, 1].map(i => `<input type="radio" name="rating" id="r${i}" value="${i}" data-change="rstar"><label for="r${i}" title="${i} star${i > 1 ? 's' : ''}">${STAR}<span class="vh">${i} star${i > 1 ? 's' : ''}</span></label>`).join('')}</div><p class="rsw" aria-live="polite">Tap a star</p><p class="rshint">Only the stars are needed. Taste, words and a photo are optional.</p><div class="rsb"><button type="button" class="btn wide" data-a="rsGo" data-s="2">Next: taste and smell</button><button class="btn o wide" name="only" value="1">Post just the rating</button></div></div>
<div class="rstep" data-s="2" hidden><h2>What did you notice?</h2><p class="mu rsub">Tap any that fit, up to 4. Skip if you're not sure.</p><fieldset class="tagpick"><legend class="vh">Taste and smell</legend>${TAGS.map((t, i) => `<input type="checkbox" id="tg${i}" name="tag" value="${esc(t)}"><label for="tg${i}">${esc(t)}</label>`).join('')}</fieldset><fieldset class="again"><legend>Would you ask for it again?</legend><div>${AGAIN.map(([v, l], i) => `<input type="radio" id="ag${i}" name="again" value="${v}"><label for="ag${i}">${l}</label>`).join('')}</div></fieldset><div class="rsb"><button type="button" class="btn wide" data-a="rsGo" data-s="3">Next: a few words</button><button class="btn o wide">Skip and post</button><button type="button" class="lk" data-a="rsGo" data-s="1">← Back</button></div></div>
<div class="rstep" data-s="3" hidden><h2>Anything to add?</h2><p class="mu rsub">Optional. Bud size, smell, how it compared with others.</p><label>Your review<textarea name="body" rows="4" maxlength="2000" data-input="rbody" placeholder="Describe your own experience. Please don't include names, contact details, prices or where to get it."></textarea></label><p class="mu xsm" id="rbc">${ph0}</p><label>Add one photo (optional)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label><p class="mu xsm">Photos should show the product only: no people, screens, labels with personal details or documents. A person checks every photo before it appears.</p><details><summary>Add reported experiences (optional)</summary><p class="mu">This is sensitive health information. It is shown only as combined statistics, once at least 5 people have answered.</p>${S.effects.map(e => `<label class="efrow"><span>${esc(e.label)}</span><select name="fx_${esc(e.key)}"><option value="">Skip</option><option value="not_experienced">Not experienced</option><option value="1">Mild</option><option value="2">Moderate</option><option value="3">Strong</option><option value="prefer_not_to_say">Prefer not to say</option></select></label>`).join('')}<label class="chk"><input type="checkbox" name="fxc"> <span>I give my explicit consent for STRAINZ to store these answers and show them as combined statistics. I can withdraw this later.</span></label></details><p class="mu dnote xsm">Unfinished reviews are saved on this device, so you can come back to them.</p><div class="rsb"><button class="btn wide">Post review</button><button type="button" class="lk" data-a="rsGo" data-s="2">← Back</button></div></div>
<p id="re" class="err" role="alert"></p></form>`);
  const rf = $('form[data-form="review"]'); fillDraft(rf);
  if (d.r) { const x = rf.querySelector(`input[name=rating][value="${+d.r}"]`); if (x) { x.checked = true; CH.rstar(x); saveDraft(rf); } }
  { const x = rf.querySelector('input[name=rating]:checked'); if (x) CH.rstar(x); }
  if (+d.step > 1 && rf.querySelector('input[name=rating]:checked')) rStep(rf, +d.step);
  const t = rf.querySelector('textarea[name=body]'); if (t) I.rbody(t);
};
/* Re-drawing the photo on a canvas creates a brand-new file, which drops GPS, EXIF, device data and the original filename. */
function reencode(file) { return new Promise((res, rej) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', 0.85); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('read')); }; im.src = u; }); }
const draftKey = () => (S.user ? `strainz.drafts.${S.user.id}` : null);
const drafts = () => (draftKey() && store.get(draftKey())) || {};
const saveDrafts = o => { if (draftKey()) store.set(draftKey(), o); };
const saveDraft = f => {
  const d = new FormData(f), pid = f.dataset.pid, fx = {};
  S.effects.forEach(e => { const v = d.get('fx_' + e.key); if (v) fx[e.key] = v; });
  const o = { rating: d.get('rating') || '', tags: d.getAll('tag'), again: d.get('again') || '', body: d.get('body') || '', fx, ts: Date.now() }, all = drafts();
  if (!o.rating && !o.tags.length && !o.body.trim() && !Object.keys(fx).length) delete all[pid]; else all[pid] = o;
  saveDrafts(all); renderBell();
};
const dropDraft = pid => { const all = drafts(); delete all[pid]; saveDrafts(all); renderBell(); };
const fillDraft = f => { if (!f || !f.dataset) return;
  const o = drafts()[f.dataset.pid]; if (!o) return;
  if (o.rating) { const r = f.querySelector(`input[name=rating][value="${o.rating}"]`); if (r) r.checked = true; }
  (o.tags || []).forEach(t => { const c = [...f.querySelectorAll('input[name=tag]')].find(x => x.value === t); if (c) c.checked = true; });
  if (o.again) { const a = f.querySelector(`input[name=again][value="${o.again}"]`); if (a) a.checked = true; }
  if (o.body) f.querySelector('textarea[name=body]').value = o.body;
  Object.entries(o.fx || {}).forEach(([k, v]) => { const sel = f.querySelector(`select[name="fx_${k}"]`); if (sel) sel.value = v; });
  const n = f.querySelector('.dnote'); if (n) n.textContent = 'Picked up where you left off. Unfinished reviews are saved on this device only.';
};
const TAGS = ['Smooth', 'Harsh', 'Light smell', 'Strong smell', 'Fruity', 'Citrus', 'Sweet', 'Earthy', 'Gassy', 'Spicy', 'Fresh', 'Dry'];
const tagChips = (rows, total) => rows.length ? `<div class="tagsum">${rows.sort((a, b) => b.n - a.n).map(t => `<span class="rtag">${esc(t.tag)} <b>${t.n}</b></span>`).join('')}</div><p class="mu" style="margin:6px 0 0;font-size:13px">How many reviewers picked each tag${total ? `, out of ${total}` : ''}.</p>` : '<p class="mu" style="margin:8px 0 0">No tags picked yet.</p>';
F.review = async (f, d) => {
  const pid = f.dataset.pid, rating = +d.get('rating'), err = m => { $('#re').textContent = m; };
  if (!rating) return err('Please choose a star rating.');
  const fx = []; S.effects.forEach(e => { const v = d.get('fx_' + e.key); if (!v) return; fx.push(['1', '2', '3'].includes(v) ? { key: e.key, state: 'answered', level: +v } : { key: e.key, state: v }); });
  if (fx.length && !d.get('fxc')) return err('Please tick the consent box to share reported experiences.');
  const tags = d.getAll('tag').filter(t => TAGS.includes(t)); if (tags.length > 4) return err('Please pick up to 4 tags.');
  const body = (d.get('body') || '').trim(), file = d.get('photo');
  if (file && file.size && (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 15e6)) return err('Photos must be JPEG, PNG or WebP and under 15 MB.');
  const bs = [...f.querySelectorAll('button')], btn = { set disabled(v) { bs.forEach(b => { b.disabled = v; }); } }; btn.disabled = true;
  try {
    if (fx.length && !S.consents.has('health_data_effects')) { await q(sb.from('consents').insert({ user_id: S.user.id, purpose: 'health_data_effects', policy_version: '0.1' })); S.consents.add('health_data_effects'); }
    const rid = await q(sb.rpc('submit_review', { p_product: pid, p_rating: rating, p_body: body, p_effects: fx, p_tags: tags }));
    let note = 'It will appear shortly, unless it needs a quick check first.';
    if (file && file.size) {
      try { const blob = await reencode(file), path = `${S.user.id}/${crypto.randomUUID()}.jpg`; const up = await sb.storage.from('photos-private').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error; await q(sb.from('product_images').insert({ product_id: pid, review_id: rid, user_id: S.user.id, storage_path: path })); note += ' A person will check your photo before it appears.'; } catch (e2) { console.error(e2); note += ' Your photo could not be uploaded.'; }
    }
    const again = d.get('again'); if (again) { try { await q(sb.rpc('set_review_again', { p_review: rid, p_again: again })); } catch (e3) { console.error(e3); } }
    dropDraft(pid); await refresh(); const pr0 = S.products.find(x => x.id === pid); if (pr0) thanksModal(pr0, body, note); else { closeM(); toast(note); } route(true);
  } catch (e) { btn.disabled = false; err(/rate_limited/.test(e.message) ? why(e) : /review_cooldown/.test(e.message) ? 'You can review this product once a week.' : /consent_required/.test(e.message) ? 'Consent is needed to share reported experiences.' : 'Something went wrong. Please try again.'); }
};
A.suggest = d => {
  if (needLogin('Log in to suggest a product. It helps us keep out spam.')) return;
  const opt = S.formats.map(f => `<option value="${esc(f.slug)}">${esc(f.name)}</option>`).join('');
  modal(`<h2>Suggest a product</h2><p class="mu">Know a prescribed product that isn't on STRAINZ yet? Tell us what you know. We'll check the details against the manufacturer's information before it appears.</p><form data-form="suggest" novalidate><label>Product name<input name="pname" maxlength="120" value="${esc(d.name || '')}" placeholder="As it appears on the packaging"></label><label>Cultivator or brand<input name="cult" maxlength="120" placeholder="Who makes it"></label><label>Format<select name="fmt"><option value="">Not sure</option>${opt}</select></label><label>Strain (optional)<input name="strain" maxlength="120"></label><label>Anything that helps us check it (optional)<textarea name="details" rows="3" maxlength="1000" placeholder="For example, the manufacturer's website or THC and CBD shown on the label"></textarea></label><p class="mu">Suggestions are private and never shown on the site. Please don't include personal or medical details.</p><p id="se" class="err" role="alert"></p><button class="btn wide">Send suggestion</button></form>`);
};
F.suggest = async (f, d) => {
  const n = (d.get('pname') || '').trim(), c = (d.get('cult') || '').trim(), err = m => { $('#se').textContent = m; };
  if (n.length < 2) return err('Please add the product name.'); if (c.length < 2) return err('Please add the cultivator or brand.');
  const btn = f.querySelector('button.btn'); btn.disabled = true;
  try {
    await q(sb.from('product_requests').insert({ user_id: S.user.id, product_name: n, cultivator_name: c, format_slug: d.get('fmt') || null, strain_name: (d.get('strain') || '').trim() || null, details: (d.get('details') || '').trim() || null }));
    modal(`<h2>Thanks, we've got it</h2><p>We'll check <b>${esc(n)}</b> and add it once the details are confirmed. You can follow its progress on your account page.</p><button class="btn" data-a="close">Done</button>`);
  } catch (e) { btn.disabled = false; err(why(e, 'We could not send that. Please try again.')); }
};
A.report = d => { if (needLogin('Log in to report a review.')) return; modal(`<h2>Report this review</h2><form data-form="report" data-id="${esc(d.id)}"><label>What is wrong with it?<textarea name="reason" rows="3" maxlength="500"></textarea></label><button class="btn wide">Send report</button></form>`); };
F.report = async (f, d) => { try { await q(sb.from('reports').insert({ review_id: f.dataset.id, reporter: S.user.id, reason: (d.get('reason') || '').slice(0, 500) })); closeM(); toast('Thanks. A moderator will look at it.'); } catch (e) { fail(e); } };
F.contact = async (f, d) => {
  const email = (d.get('email') || '').trim(), msg = (d.get('message') || '').trim(), err = m => { $('#ce').textContent = m; };
  if (!okMail(email.toLowerCase())) return err('Please enter a valid email address.'); if (msg.length < 5) return err('Please write a short message.');
  try { await q(sb.from('contact_messages').insert({ kind: d.get('kind'), name: (d.get('name') || '').trim() || null, email, message: msg })); f.parentElement.innerHTML = '<h3 style="font-size:24px">Message sent</h3><p>Thanks. We will reply by email.</p>'; } catch (e) { err(why(e, 'We could not send that. Please try again.')); }
};
F.hsearch = (f, d) => { S.ex = { ...S.ex, q: (d.get('q') || '').trim(), fmts: [], sizes: [], irr: [], cults: [], min: 0, thc: 0, thcx: 0, clinic: '' }; go('/explore'); };
I.hs = el => { const v = el.value.trim().toLowerCase(), box = $('#sug'); if (!v) { box.innerHTML = ''; return; } const m = []; S.products.forEach(p => { if (p.name.toLowerCase().includes(v) && !(isFlower(p) && p.strain_name.toLowerCase().includes(v))) m.push([p.name, 'Product', `/product/${p.slug}`]); if (p.strain_name && p.strain_name.toLowerCase().includes(v)) { const h = isFlower(p) ? `/strain/${p.strain_slug}` : `/product/${p.slug}`; if (!m.some(x => x[2] === h)) m.push([p.strain_name, isFlower(p) ? 'Strain' : `Strain · ${p.format_name}`, h]); } }); S.cults.forEach(c => { if (c.name.toLowerCase().includes(v)) m.push([c.name, 'Cultivator', `/cultivator/${c.slug}`]); }); box.innerHTML = `<div class="sug">${m.slice(0, 8).map(x => `<a href="${esc(x[2])}">${esc(x[0])}<small>${x[1]}</small></a>`).join('')}${m.length ? '' : '<a href="/explore">No matches yet<small>Browse all</small></a>'}<button type="button" data-a="suggest" data-name="${esc(el.value.trim())}"><span>Can't find it? Suggest “${esc(el.value.trim())}”</span><small>Suggest</small></button></div>`; };
I.exq = el => { S.ex.q = el.value; exRefresh(); };
const togg = (arr, v, on) => on ? (arr.includes(v) ? arr : [...arr, v]) : arr.filter(k => k !== v);
CH.exfmt = el => { S.ex.fmts = togg(S.ex.fmts, el.value, el.checked); S.ex.thc = 0; S.ex.thcx = 0; if (!S.ex.fmts.includes('cartridge')) S.ex.sizes = []; if (S.ex.fmts.length && !S.ex.fmts.includes('flower')) S.ex.irr = []; const b = $('#exthcbox'); if (b) b.innerHTML = exThcBox(); const ib = $('#exirr'); if (ib) ib.innerHTML = exIrrBox(); exRefresh(); }; CH.excult = el => { if (el.value) S.ex.cults = togg(S.ex.cults, el.value, true); el.innerHTML = exCultOpts(); el.value = ''; const p = $('#excults'); if (p) p.innerHTML = exCultPicked(); exRefresh(); }; CH.exmin = el => { S.ex.min = +el.value; exRefresh(); }; CH.exsort = el => { S.ex.sort = el.value; exRefresh(); }; CH.exphoto = el => { S.ex.photos = el.checked; exRefresh(); }; CH.exclinic = async el => { const c = (S.clinics || []).find(v => v.id === el.value); S.ex.clinic = c ? c.id : ''; if (c) { try { await clinicIds(c); } catch (e) { fail(e); S.ex.clinic = ''; el.value = ''; } } exRefresh(); };
const thcMove = (el, isMax) => { const max = thcTop(), f = thcFmt(), lo = $('#exthc'), hi = $('#exthcx'); let a = +lo.value, b = +hi.value; if (a > b) { if (isMax) { b = a; hi.value = b; } else { a = b; lo.value = a; } } S.ex.thc = a; S.ex.thcx = b >= max ? 0 : b; lo.style.zIndex = a >= max * 0.9 ? 3 : ''; lo.setAttribute('aria-valuetext', thcShow(f, a)); hi.setAttribute('aria-valuetext', thcShow(f, b)); const v = $('#exthcv'), fl = $('#exthcf'); if (v) v.textContent = thcRange(); if (fl) fl.setAttribute('style', thcFill()); exRefresh(); };
I.exthc = el => thcMove(el, false); I.exthcx = el => thcMove(el, true);
A.exSize = d => { const g = Number(d.g); S.ex.sizes = togg(S.ex.sizes, g, !S.ex.sizes.includes(g)); document.querySelectorAll('.xsz').forEach(b => { const on = S.ex.sizes.includes(Number(b.dataset.g)); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); exRefresh(); };
A.exBal = d => { S.ex.bals = togg(S.ex.bals, d.k, !S.ex.bals.includes(d.k)); document.querySelectorAll('.xb').forEach(b => { const on = S.ex.bals.includes(b.dataset.k); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); exRefresh(); };
A.exIrr = d => { S.ex.irr = togg(S.ex.irr || [], d.k, !(S.ex.irr || []).includes(d.k)); document.querySelectorAll('.xir').forEach(b => { const on = S.ex.irr.includes(b.dataset.k); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); exRefresh(); };
A.exTaste = d => { S.ex.tastes = togg(S.ex.tastes, d.t, !S.ex.tastes.includes(d.t)); document.querySelectorAll('.xtt').forEach(b => { const on = S.ex.tastes.includes(b.dataset.t); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); exRefresh(); };
A.exRm = d => { const [k, v] = String(d.k).split(/:(.*)/s); if (v !== undefined && Array.isArray(S.ex[k])) S.ex[k] = S.ex[k].filter(x => x !== v); else S.ex[k] = k === 'min' || k === 'thc' ? 0 : k === 'photos' ? false : ''; if (v !== undefined && k === 'sizes') S.ex.sizes = S.ex.sizes.filter(x => String(x) !== v); if (k === 'thc' || k === 'fmts') { S.ex.thc = 0; S.ex.thcx = 0; } if (k === 'fmts' && v === 'cartridge') S.ex.sizes = []; route(true); };

/* ---------- your account and data ---------- */
A.withdrawReview = d => modal(`<h2>Withdraw this review?</h2><p>It will be removed from the site and its text deleted. Any points for it are removed. You still won't be able to review this product again until a week after you first reviewed it.</p><div class="row"><button class="btn" data-a="withdrawYes" data-id="${esc(d.id)}">Withdraw</button><button class="btn o" data-a="close">Cancel</button></div>`);
A.withdrawYes = async d => { try { await q(sb.rpc('withdraw_my_review', { p_review: d.id })); closeM(); await refresh(); toast('Review withdrawn'); route(true); } catch (e) { fail(e); } };
A.withdraw = async d => { try { await q(sb.rpc('withdraw_consent', { p_purpose: d.p })); await refresh(); toast('Consent withdrawn and related data deleted'); route(true); } catch (e) { fail(e); } };
A.export = async () => { try { const [a, b, c, e, f, g, h, mc, pe, pr, po] = await Promise.all([q(sb.from('profiles').select('*').eq('id', S.user.id)), q(sb.from('reviews').select('*').eq('user_id', S.user.id)), q(sb.from('favourites').select('*')), q(sb.from('tried_products').select('*')), q(sb.from('points_ledger').select('*')), q(sb.from('consents').select('*')), q(sb.from('info_reports').select('topic,details,source_url,status,created_at').eq('user_id', S.user.id)).catch(() => []), q(sb.from('member_clinic').select('choice,clinic_id,other_name,updated_at')).catch(() => []), q(sb.from('promo_entries').select('promo_id,joined_at')).catch(() => []), q(sb.from('promo_reviews').select('promo_id,review_id,status,created_at,checked_at')).catch(() => []), q(sb.from('promo_payouts').select('promo_id,amount_pence,method,paid_at')).catch(() => [])]); const blob = new Blob([JSON.stringify({ email: S.user.email, profile: a, reviews: b, favourites: c, tried: e, points: f, consents: g, page_updates: h, clinic: mc, promotions: { joined: pe, reviews: pr, rewards: po } }, null, 2)], { type: 'application/json' }), u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = 'strainz-my-data.json'; l.click(); URL.revokeObjectURL(u); } catch (e) { fail(e); } };
A.delAcct = () => modal('<h2>Delete your account</h2><p>This removes your login, username, lists and points. Choose what happens to your reviews:</p><form data-form="delete"><label class="chk"><input type="radio" name="keep" value="1" checked> Keep my reviews. They stay on STRAINZ as from \"Deleted user\" and are no longer linked to you.</label><label class="chk"><input type="radio" name="keep" value="0"> Delete my reviews too</label><p class="err">This cannot be undone.</p><button class="btn wide">Delete my account</button></form>');
F.delete = async (f, d) => { try { const { data: imgs } = await sb.from('product_images').select('storage_path').eq('user_id', S.user.id).eq('status', 'pending'); if (imgs && imgs.length) await sb.storage.from('photos-private').remove(imgs.map(i => i.storage_path)); await q(sb.rpc('delete_my_account', { p_keep_reviews: d.get('keep') === '1' })); await sb.auth.signOut(); closeM(); go('/'); toast('Your account has been deleted'); } catch (e) { fail(e); } };

/* ---------- moderator actions ---------- */
A.decide = async d => { try { await q(sb.from('reviews').update({ status: d.s }).eq('id', d.id)); route(true); toast(d.s === 'approved' ? 'Approved' : 'Rejected'); } catch (e) { fail(e); } };
// What the originality check found, shown above each photo in the admin inbox.
const imgCheck = r => {
  const d = r.check_detail || {}, w = d.web || {}, safe = u => /^https:\/\//i.test(u || '');
  const links = (w.pages && w.pages.length ? w.pages : [...(w.full || []), ...(w.partial || [])].map(u => ({ url: u }))).filter(x => safe(x.url)).slice(0, 5);
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
  switch (r.check_status) {
    case 'clear': return '<div class="ick ok">No copies found online or on STRAINZ.</div>';
    case 'clear_local': return '<div class="ick">Not a copy of any STRAINZ photo. The online check isn\'t switched on yet.</div>';
    case 'found_online': return `<div class="ick bad"><b>Found online.</b> This picture (or a crop of it) is already on other websites, so it's probably not the member's own photo.${links.length ? `<ul>${links.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(x.title || host(x.url))}</a> <span class="mu">${esc(host(x.url))}</span></li>`).join('')}</ul>` : ''}</div>`;
    case 'duplicate': return `<div class="ick bad"><b>Same picture as another STRAINZ photo</b>${d.duplicate && d.duplicate.same_member ? ' uploaded by the same member' : ' uploaded by a different member'}.</div>`;
    case 'error': return `<div class="ick warn">The originality check couldn't run on this photo${d.error ? ` (${esc(String(d.error).slice(0, 120))})` : ''}. Check it by eye.</div>`;
    default: return '';
  }
};
A.imgOk = async d => {
  try {
    const dl = await sb.storage.from('photos-private').download(d.path); if (dl.error) throw dl.error;
    const up = await sb.storage.from('photos-public').upload(d.path, dl.data, { contentType: 'image/jpeg', upsert: true }); if (up.error) throw up.error;
    const r = await sb.rpc('approve_image', { p_image: d.id }); if (r.error) { await sb.storage.from('photos-public').remove([d.path]); throw r.error; }
    await sb.storage.from('photos-private').remove([d.path]); await loadCatalogue(true); route(true); toast('Photo approved');
  } catch (e) { fail(e); }
};
A.imgNo = async d => { try { const path = await q(sb.rpc('reject_image', { p_image: d.id })); if (path) await sb.storage.from('photos-private').remove([path]); route(true); toast('Photo rejected and deleted'); } catch (e) { fail(e); } };
const today = () => new Date().toISOString().slice(0, 10);
const priceRow = (pid, d) => ({ product_id: pid, price_pence: Math.round(Number(d.get('price')) * 100), pack_size: d.get('pack') ? Number(d.get('pack')) : null, pack_unit: (d.get('packu') || '').trim() || null, source: (d.get('psrc') || '').trim() || 'Published price', source_ref: (d.get('pref') || '').trim() || null, checked_on: d.get('pdate') || today() });
A.priceM = d => modal(`<h2>Update price</h2><p class="mu">${esc(d.n)}. Each update is kept as history; the newest one is shown on the site with its date.</p><form data-form="price" data-id="${esc(d.id)}" novalidate><label>Price (£)<input name="price" type="number" step="0.01" min="0"></label><label>Pack size and unit<span class="row" style="margin:0"><input name="pack" type="number" step="any" placeholder="10"><input name="packu" placeholder="g, ml or pastilles"></span></label><label>Where the price came from<input name="psrc" placeholder="e.g. Published list price, [pharmacy or manufacturer]"></label><label>Link or reference (optional)<input name="pref"></label><label>Date checked<input name="pdate" type="date" value="${today()}"></label><p id="pe" class="err" role="alert"></p><button class="btn wide">Save price</button></form>`);
F.price = async (f, d) => { const v = Number(d.get('price')); if (!(v > 0)) { $('#pe').textContent = 'Enter a price above £0.'; return; } if ((d.get('psrc') || '').trim().length < 2) { $('#pe').textContent = 'Say where the price came from.'; return; } try { await q(sb.from('product_prices').insert(priceRow(f.dataset.id, d))); closeM(); await loadCatalogue(true); toast('Price saved'); route(true); } catch (e) { fail(e); } };
A.infoSet = async d => { try { const { error } = await sb.rpc('handle_info_report', { p_id: d.id, p_status: d.s }); if (error) throw error; toast(d.s === 'used' ? 'Marked used. 10 points added.' : 'Dismissed.'); route(true); } catch (e) { fail(e); } };
A.reqSet = async d => { try { await q(sb.from('product_requests').update({ status: d.s }).eq('id', d.id)); route(true); } catch (e) { fail(e); } };
/* Admin "Edit pages" (14 Dec): staff can open any product, strain, grower or clinic, change its details and,
   for products, the order of patient photos (the first one is the card picture). Each field type is parsed and
   checked before saving, and only changed fields are sent. */
const ED = {
  product: { t: 'products', n: 'Products', sel: 'id,name,slug,status,cultivator_id,strain_id,format_id', url: r => `/product/${r.slug}`, f: [['name', 'Name', 'req'], ['status', 'Status', 'sel', ['published', 'draft', 'archived'], 'Draft and archived products are hidden from the site.'], ['cultivator_id', 'Grower', 'cult'], ['format_id', 'Product type', 'fmt'], ['strain_id', 'Strain', 'strain', null, 'Type to pick from the list. Leave empty for none.']] },
  strain: { t: 'strains', n: 'Strains', sel: 'id,name,slug,aliases,description,description_source,popular_rank,photo_url,photo_page,photo_credit,photo_licence,photo_licence_url', url: r => `/strain/${r.slug}`, f: [['name', 'Name', 'req'], ['aliases', 'Other names', 'list', null, 'One per line.'], ['description', 'Description', 'area', null, 'Facts only: no effects or medical claims.'], ['description_source', 'Where the description came from'], ['popular_rank', 'Popularity rank', 'int', null, '1 is the most popular. Leave empty for none.'], ['photo_url', 'Photo file (https)', 'url', null, 'Only free-licence photos, with the credit below.'], ['photo_page', 'Photo page (https)', 'url'], ['photo_credit', 'Photo credit'], ['photo_licence', 'Photo licence', 'text', null, 'e.g. CC BY 3.0'], ['photo_licence_url', 'Licence link (https)', 'url']] },
  grower: { t: 'cultivators', n: 'Growers', sel: 'id,name,slug,country,region,founded_year,operations,description,info_source,info_checked_on,website,logo_url,logo_source', url: r => `/cultivator/${r.slug}`, f: [['name', 'Name', 'req'], ['country', 'Country'], ['region', 'Region'], ['founded_year', 'Founded (year)', 'int'], ['operations', 'Operations'], ['description', 'Summary', 'area', null, 'Facts from the company\'s own website, or two sources that agree. Nothing made up.'], ['info_source', 'Summary source', 'text', null, 'Shown under the summary, e.g. "the company\'s own website".'], ['info_checked_on', 'Summary checked on', 'date'], ['website', 'Website (https)', 'url'], ['logo_url', 'Logo file (https)', 'url'], ['logo_source', 'Logo source']] },
  clinic: { t: 'clinics', n: 'Clinics', sel: '*', url: r => `/clinic/${r.slug}`, f: [['name', 'Name', 'req'], ['status', 'Status', 'sel', ['active', 'closed'], 'Closed clinics are hidden from the site.'], ['website', 'Website (https)', 'url'], ['operator', 'Run by'], ['overview', 'Summary', 'area'], ['pharmacy', 'Pharmacy'], ['first_fee_pence', 'First appointment (£)', 'gbp'], ['first_fee_note', 'First appointment note'], ['follow_fee_pence', 'Follow-ups (£)', 'gbp'], ['follow_fee_note', 'Follow-ups note', 'text', null, 'Write "Not published." if the clinic doesn\'t publish it.'], ['sub_pence', 'Membership (£)', 'gbp'], ['sub_period', 'Membership period', 'sel', ['', 'month', 'year']], ['sub_note', 'Membership note', 'text', null, 'Write "Not published." if the clinic doesn\'t publish it.'], ['other_fees', 'Other fees', 'list', null, 'One per line.'], ['med_price_notes', 'Medicine prices the clinic states', 'list', null, 'One per line.'], ['products_note', 'Products note'], ['catalogue_source', 'Price list source', 'text', null, 'Products priced from this source count as this clinic\'s list, e.g. "Montu published price".'], ['fees_source', 'Fees source (https)', 'url'], ['fees_checked_on', 'Fees checked on', 'date'], ['logo_url', 'Logo file (https)', 'url'], ['logo_dark', 'The logo is white (show it on a dark tile)', 'bool']] }
};
S.edk = 'all'; S.edq = ''; let edT = 0;
const ED_ONE = { product: 'Product', strain: 'Strain', grower: 'Grower', clinic: 'Clinic' };
const allRows = async (t, cols) => { let out = [], i = 0; for (;;) { const r = await q(sb.from(t).select(cols).order('name').range(i, i + 999)); out = out.concat(r); if (r.length < 1000) return out; i += 1000; } };
const edFind = (k, v, n) => { const e = ED[k]; let qq = sb.from(e.t).select(k === 'product' ? 'id,name,status,cultivators(name)' : k === 'clinic' ? 'id,name,status' : 'id,name').order('name').limit(n); if (v) qq = qq.ilike('name', `%${v.replace(/[\\%_]/g, m => '\\' + m)}%`); return q(qq).then(rows => rows.map(r => ({ ...r, k }))); };
const edRow = r => `<div class="item edi"><span class="edtag">${ED_ONE[r.k]}</span><span class="edn"><b>${esc(r.name)}</b>${r.cultivators ? ` <span class="mu">${esc(r.cultivators.name)}</span>` : ''}${r.status && !['published', 'active'].includes(r.status) ? ` <span class="mu">· ${esc(r.status)}</span>` : ''}</span><button class="btn s o" data-a="edit" data-k="${r.k}" data-id="${esc(r.id)}">Edit</button></div>`;
async function edList() {
  const k = S.edk, v = (S.edq || '').trim();
  if (k === 'all') {
    if (v.length < 2) return '<p class="mu">Type at least 2 letters of a name to search every product, strain, grower and clinic. Or pick a type above to see them A to Z.</p>';
    const res = await Promise.all(Object.keys(ED).map(t => edFind(t, v, 8)));
    const rows = res.flat(); if (!rows.length) return '<p class="mu">Nothing matches.</p>';
    return Object.keys(ED).map((t, i) => res[i].length ? `<h3 class="edh">${ED[t].n} <span class="mu">${res[i].length === 8 ? '8+' : res[i].length}</span></h3>${res[i].map(edRow).join('')}${res[i].length === 8 ? `<button class="lk xsm" data-a="edk" data-k="${t}">See all ${ED[t].n.toLowerCase()} matching “${esc(v)}”</button>` : ''}` : '').join('');
  }
  const rows = await edFind(k, v, 60);
  return rows.length ? rows.map(edRow).join('') + (rows.length === 60 ? '<p class="mu xsm">Showing the first 60. Type to narrow it down.</p>' : '') : '<p class="mu">Nothing matches.</p>';
}
const edRefresh = async () => { const b = $('#edl'); if (!b) return; try { b.innerHTML = await edList(); } catch (e) { b.innerHTML = '<p class="mu">Couldn\'t load the list.</p>'; console.error(e); } };
A.edk = d => { S.edk = d.k; document.querySelectorAll('.edt .xt').forEach(b => b.classList.toggle('on', b.dataset.k === d.k)); const i = $('.edq'); if (i) { i.placeholder = edPh(); i.focus(); } edRefresh(); };
const edPh = () => S.edk === 'all' ? 'Search every page by name, e.g. Blue Dream, Releaf, Tilray' : `Search ${ED[S.edk].n.toLowerCase()} by name`;
I.edq = el => { S.edq = el.value; clearTimeout(edT); edT = setTimeout(edRefresh, 250); };
const edField = ([key, label, type = 'text', opts, hint], r, L) => {
  const v = r[key], H = hint ? `<small class="mu">${esc(hint)}</small>` : '', nm = `name="${key}"`;
  if (type === 'area') return `<label>${label}<textarea ${nm} rows="5">${esc(v || '')}</textarea>${H}</label>`;
  if (type === 'list') return `<label>${label}<textarea ${nm} rows="3">${esc((v || []).join('\n'))}</textarea>${H}</label>`;
  if (type === 'sel') return `<label>${label}<select ${nm}>${opts.map(o => `<option value="${esc(o)}" ${(v || '') === o ? 'selected' : ''}>${o ? esc(o[0].toUpperCase() + o.slice(1)) : 'None'}</option>`).join('')}</select>${H}</label>`;
  if (type === 'bool') return `<label class="chk"><input type="checkbox" ${nm} ${v ? 'checked' : ''}> <span>${label}</span></label>`;
  if (type === 'gbp') return `<label>${label}<input ${nm} type="number" step="0.01" min="0" value="${v == null ? '' : (v / 100).toFixed(2)}"><small class="mu">Leave empty if not known. 0 means free.</small></label>`;
  if (type === 'int') return `<label>${label}<input ${nm} type="number" step="1" value="${v == null ? '' : v}">${H}</label>`;
  if (type === 'date') return `<label>${label}<input ${nm} type="date" value="${esc(v || '')}">${H}</label>`;
  if (type === 'url') return `<label>${label}<input ${nm} type="url" placeholder="https://" value="${esc(v || '')}">${H}</label>`;
  if (type === 'cult') return `<label>${label}<select ${nm}>${L.cults.map(c => `<option value="${esc(c.id)}" ${c.id === v ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>`;
  if (type === 'fmt') return `<label>${label}<select ${nm}>${S.formats.map(f => `<option value="${esc(f.id)}" ${f.id === v ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label>`;
  if (type === 'strain') return `<label>${label}<input ${nm} list="edstr" autocomplete="off" value="${esc((L.strains.find(s => s.id === v) || {}).name || '')}"><datalist id="edstr">${L.strains.map(s => `<option value="${esc(s.name)}">`).join('')}</datalist>${H}</label>`;
  return `<label>${label}<input ${nm} ${type === 'req' ? 'required' : ''} value="${esc(v || '')}">${H}</label>`;
};
const SPEC = [['thc', 'THC'], ['cbd', 'CBD']];
const IRR_OPTS = ['Irradiated', 'Irradiated (gamma)', 'Irradiated (e-beam)', 'Not irradiated'];
const edIrr = sp => { const v = (sp.find(x => x.spec_key === 'irradiation') || {}).value_text || ''; return `<label>Irradiation (flower)<select name="irr_v"><option value="">Not listed</option>${[...new Set([...IRR_OPTS, ...(v ? [v] : [])])].map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select><small class="mu">Only from a pharmacy or maker listing. Leave "Not listed" if you're not sure.</small></label>`; };
const edSpecs = sp => `<fieldset class="edfs"><legend>Strength and irradiation</legend>${SPEC.map(([k, t]) => { const s = sp.find(x => x.spec_key === k) || {}; return `<div class="row" style="margin:0 0 8px;align-items:flex-end"><label style="flex:1">${t} value<input name="${k}_v" type="number" step="any" min="0" value="${s.value_numeric == null ? '' : s.value_numeric}"></label><label style="flex:1">${t} unit<input name="${k}_u" placeholder="% or mg/ml" value="${esc(s.unit || '')}"></label></div>`; }).join('')}${edIrr(sp)}<label>Source of these figures<select name="spec_src">${[['manufacturer', 'Manufacturer data'], ['pharmacy', 'Pharmacy listing'], ['coa', 'Certificate of analysis'], ['admin', 'STRAINZ']].map(([v, t]) => `<option value="${v}" ${(sp[0] || {}).source === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label><small class="mu">Leave a value empty to remove it.</small></fieldset>`;
const edPhotos = (pid, im) => im.length ? `<h3 style="margin:24px 0 4px">Patient photos</h3><p class="mu xsm" style="margin:0 0 10px">The first photo is the card picture and the main picture on the product page. Use the arrows to change the order, then save.</p><ol class="edph" id="edph" data-pid="${esc(pid)}">${im.map(i => `<li data-id="${esc(i.id)}"><img src="${esc(imgUrl(i.storage_path))}" alt="" loading="lazy"><span class="edpn"></span><span class="edpb"><button type="button" class="btn s o" data-a="edMove" data-d="-1" aria-label="Move up">↑</button><button type="button" class="btn s o" data-a="edMove" data-d="1" aria-label="Move down">↓</button></span></li>`).join('')}</ol><button class="btn s" data-a="edOrder">Save photo order</button>` : '<p class="mu xsm" style="margin-top:20px">No approved patient photos yet, so the page shows a STRAINZ picture.</p>';
A.edit = async (d, el) => {
  const e = ED[d.k]; if (!e || !isStaff()) return; if (el) el.disabled = true;
  try {
    const r = await q(sb.from(e.t).select(e.sel).eq('id', d.id).single()), L = {};
    let extra = '', specs = '';
    if (d.k === 'product') {
      const [cults, strains, sp, im] = await Promise.all([allRows('cultivators', 'id,name'), allRows('strains', 'id,name'), q(sb.from('product_specs').select('spec_key,value_numeric,value_text,unit,source').eq('product_id', r.id).in('spec_key', ['thc', 'cbd', 'irradiation'])), q(sb.from('public_images').select('id,storage_path,position,approved_at').eq('product_id', r.id).order('position', { ascending: true, nullsFirst: false }).order('approved_at', { ascending: false }))]);
      Object.assign(L, { cults, strains, sp }); specs = edSpecs(sp); extra = edPhotos(r.id, im);
    }
    S.edrow = { k: d.k, r, L };
    modal(`<div class="edform"><h2>Edit ${esc(r.name)}</h2><p class="mu xsm" style="margin-top:-6px"><a href="${e.url(r)}">View the page</a> · changes show on the site as soon as you save.</p><form data-form="edsave" novalidate>${e.f.map(f => edField(f, r, L)).join('')}${specs}<p class="err" id="ede" role="alert"></p><button class="btn wide">Save changes</button></form>${extra}</div>`);
  } catch (x) { fail(x); } finally { if (el) el.disabled = false; }
};
const edParse = ([key, label, type = 'text'], fd, L) => {
  const raw = fd.get(key), s = raw == null ? '' : String(raw).trim();
  if (type === 'bool') return raw != null;
  if (type === 'list') return s ? s.split('\n').map(x => x.trim()).filter(Boolean) : [];
  if (type === 'req') { if (!s) throw new Error(`${label} can't be empty.`); return s; }
  if (!s) return null;
  if (type === 'int') { if (!/^-?\d+$/.test(s)) throw new Error(`${label} must be a whole number.`); return parseInt(s, 10); }
  if (type === 'gbp') { const n = Number(s); if (!(n >= 0) || n > 100000) throw new Error(`${label} must be an amount in pounds, like 29.99.`); return Math.round(n * 100); }
  if (type === 'url') { if (!/^https:\/\/[^\s]+$/i.test(s)) throw new Error(`${label} must start with https://`); return s; }
  if (type === 'date') { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`${label} must be a date.`); return s; }
  if (type === 'strain') { const m = L.strains.find(x => x.name.toLowerCase() === s.toLowerCase()); if (!m) throw new Error(`There's no strain called "${s}". Pick one from the list, or leave it empty.`); return m.id; }
  return s;
};
F.edsave = async (f, fd) => {
  const { k, r, L } = S.edrow || {}, e = ED[k], err = m => { $('#ede').textContent = m; }; if (!e) return;
  const btn = f.querySelector('button.wide'); btn.disabled = true;
  try {
    const patch = {};
    for (const fl of e.f) { const v = edParse(fl, fd, L); if (JSON.stringify(v) !== JSON.stringify(r[fl[0]] ?? (fl[2] === 'list' ? [] : fl[2] === 'bool' ? false : null))) patch[fl[0]] = v; }
    const specOps = [];
    if (k === 'product') {
      const src = fd.get('spec_src') || 'admin';
      for (const [sk, t] of SPEC) {
        const vs = String(fd.get(`${sk}_v`) || '').trim(), u = String(fd.get(`${sk}_u`) || '').trim(), old = L.sp.find(x => x.spec_key === sk);
        if (!vs) { if (old) specOps.push(['del', sk]); continue; }
        const n = Number(vs); if (!(n >= 0)) throw new Error(`${t} must be a number.`); if (!u) throw new Error(`Add a unit for ${t}, like % or mg/ml.`);
        if (!old || Number(old.value_numeric) !== n || (old.unit || '') !== u || (old.source || '') !== src) specOps.push(['set', sk, n, u, src]);
      }
      const iv = String(fd.get('irr_v') || '').trim(), io = L.sp.find(x => x.spec_key === 'irradiation');
      if (!iv) { if (io) specOps.push(['del', 'irradiation']); } else if (!io || io.value_text !== iv || (io.source || '') !== src) specOps.push(['txt', 'irradiation', iv, src]);
    }
    if (!Object.keys(patch).length && !specOps.length) { btn.disabled = false; return err('Nothing has changed.'); }
    if (Object.keys(patch).length) await q(sb.from(e.t).update(patch).eq('id', r.id));
    for (const op of specOps) {
      if (op[0] === 'del') await q(sb.from('product_specs').delete().eq('product_id', r.id).eq('spec_key', op[1]));
      else if (op[0] === 'txt') await q(sb.from('product_specs').upsert({ product_id: r.id, spec_key: op[1], value_text: op[2], value_numeric: null, unit: null, source: op[3], verified_at: new Date().toISOString() }, { onConflict: 'product_id,spec_key' }));
      else await q(sb.from('product_specs').upsert({ product_id: r.id, spec_key: op[1], value_numeric: op[2], unit: op[3], source: op[4], verified_at: new Date().toISOString() }, { onConflict: 'product_id,spec_key' }));
    }
    if (k === 'clinic') S.clinics = null; else await loadCatalogue(true);
    closeM(); toast('Saved'); route(true);
  } catch (x) { btn.disabled = false; err(x.message && !x.code ? x.message : 'Couldn\'t save. ' + (x.message || '')); }
};
A.edMove = (d, el) => { const li = el.closest('li'); if (!li) return; if (d.d === '-1' && li.previousElementSibling) li.parentNode.insertBefore(li, li.previousElementSibling); else if (d.d === '1' && li.nextElementSibling) li.parentNode.insertBefore(li.nextElementSibling, li); el.focus(); };
A.edOrder = async (d, el) => { const ol = $('#edph'); if (!ol) return; el.disabled = true; try { await q(sb.rpc('set_image_order', { p_product: ol.dataset.pid, p_ids: [...ol.children].map(li => li.dataset.id) })); await loadCatalogue(true); toast('Photo order saved'); } catch (x) { fail(x); } finally { el.disabled = false; } };
const edBtn = (k, id) => isStaff() ? `<button class="btn s o edp" data-a="edit" data-k="${k}" data-id="${esc(id)}">Edit this page</button>` : '';
A.pubToggle = async d => { try { await q(sb.from('products').update({ status: d.s }).eq('id', d.id)); await loadCatalogue(true); route(true); } catch (e) { fail(e); } };
A.done = async d => { try { await q(sb.from(d.t).update({ status: d.t === 'reports' ? 'closed' : 'done' }).eq('id', d.id)); route(true); } catch (e) { fail(e); } };
A.termDel = async d => { try { await q(sb.from('moderation_terms').delete().eq('term', d.t)); route(true); } catch (e) { fail(e); } };
F.term = async (f, d) => { const t = (d.get('term') || '').trim().toLowerCase(); if (!t) return; try { await q(sb.from('moderation_terms').upsert({ term: t })); route(true); } catch (e) { fail(e); } };
F.cult = async (f, d) => { try { const name = d.get('name').trim(); await q(sb.from('cultivators').insert({ name, slug: slugify(name), country: d.get('country') || null, region: d.get('region') || null, founded_year: d.get('year') ? +d.get('year') : null, operations: d.get('ops') || null, description: d.get('desc') || null })); await loadCatalogue(true); toast('Cultivator added'); route(true); } catch (e) { fail(e); } };
F.prod = async (f, d) => {
  try {
    const name = d.get('name').trim(); let sid = null; const sn = (d.get('strain') || '').trim();
    if (sn) { const s = await q(sb.from('strains').upsert({ name: sn, slug: slugify(sn) }, { onConflict: 'slug' }).select('id').single()); sid = s.id; }
    const c = S.cults.find(x => x.id === d.get('cult'));
    const p = await q(sb.from('products').insert({ name, slug: slugify(`${name}-${c ? c.name : ''}`), cultivator_id: d.get('cult'), format_id: d.get('fmt'), strain_id: sid, status: d.get('pub') ? 'published' : 'draft' }).select('id').single());
    const specs = [['thc', 'thc', 'thcu'], ['cbd', 'cbd', 'cbdu']].filter(x => d.get(x[1]) !== '').map(x => ({ product_id: p.id, spec_key: x[0], value_numeric: +d.get(x[1]), unit: (d.get(x[2]) || '').trim() || null, source: d.get('src'), source_ref: d.get('ref') || null }));
    if (specs.length) await q(sb.from('product_specs').insert(specs));
    if (d.get('price')) await q(sb.from('product_prices').insert(priceRow(p.id, d)));
    await loadCatalogue(true); toast('Product added'); route(true);
  } catch (e) { fail(e); }
};

/* ---------- cookies and age check ---------- */
let CK = store.get('strainz_consent');
/* Cloudflare Web Analytics (10 Dec): cookieless, but only loaded when the visitor has accepted analytics in the cookie banner. */
const beacon = () => { try { if (!CK || !CK.a || document.querySelector('script[data-cf-beacon]')) return; const s = document.createElement('script'); s.defer = true; s.src = 'https://static.cloudflareinsights.com/beacon.min.js'; s.dataset.cfBeacon = JSON.stringify({ token: '9b2fba329cdd43dd9c2886e52aecd16e' }); document.body.appendChild(s); } catch { /* blocked */ } };
const saveCK = v => { CK = v; store.set('strainz_consent', v); const b = $('#cb'); if (b) b.remove(); beacon(); };
beacon();
function banner() { if (CK || $('#cb')) return; const b = document.createElement('div'); b.id = 'cb'; b.className = 'cbn'; b.innerHTML = '<b>Cookies</b><p class="mu" style="margin:6px 0 12px">We use essential storage to keep you signed in and secure. With your OK we would also use analytics to see which pages are used. Nothing is used for advertising.</p><div class="row" style="margin:0"><button class="btn s" data-a="ckAll">Accept all</button><button class="btn s" data-a="ckNone">Reject non-essential</button><button class="btn s o" data-a="cookies">Manage</button></div>'; document.body.append(b); }
function cookieSet() { const b = $('#cb'); if (b) b.remove(); const c = CK || { a: 0, p: 0 }; modal(`<h2>Cookie settings</h2><p class="mu">Choose what we can use. You can change this at any time from the footer.</p><label class="chk"><input type="checkbox" checked disabled><span><b>Strictly necessary</b><br><span class="mu">Keeps you signed in, remembers your choices and protects against abuse. Always on.</span></span></label><label class="chk"><input type="checkbox" id="ca" ${c.a ? 'checked' : ''}><span><b>Analytics</b><br><span class="mu">Counts page visits so we can improve the site. Not linked to your reviews. (Not in use yet.)</span></span></label><label class="chk"><input type="checkbox" id="cp" ${c.p ? 'checked' : ''}><span><b>Preferences</b><br><span class="mu">Remembers display choices.</span></span></label><div class="row"><button class="btn" data-a="ckSave">Save choices</button><button class="btn o" data-a="ckAll">Accept all</button><button class="btn o" data-a="ckNone">Reject non-essential</button></div>`); }
A.ckAll = () => { saveCK({ a: 1, p: 1 }); closeM(); toast('Cookie choices saved'); }; A.ckNone = () => { saveCK({ a: 0, p: 0 }); closeM(); toast('Cookie choices saved'); }; A.ckSave = () => { saveCK({ a: $('#ca').checked ? 1 : 0, p: $('#cp').checked ? 1 : 0 }); closeM(); toast('Cookie choices saved'); };
function ageGate() {
  if (store.get('strainz_age')) { banner(); return; }
  $('#age').innerHTML = '<div class="gate" style="z-index:50"><div class="panel modal" style="text-align:center"><h2>STRAINZ</h2><p>Are you 18 years of age or older?</p><div class="row" style="justify-content:center"><button class="btn" data-a="ageYes">Yes, I\'m 18+</button><button class="btn o" data-a="ageNo">No</button></div></div></div>';
}
A.ageYes = () => { store.set('strainz_age', 1); $('#age').innerHTML = ''; banner(); }; A.ageNo = () => { $('#age .panel').innerHTML = '<h2>Sorry</h2><p>You need to be 18 or over to use STRAINZ.</p>'; };

/* ---------- events ---------- */
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (!el) return; const fn = A[el.dataset.a]; if (!fn) return; if (el.tagName !== 'A' && el.dataset.a !== 'closeBg') e.preventDefault(); fn(el.dataset, el, e); });
document.addEventListener('submit', e => { const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault(); const fn = F[f.dataset.form]; if (fn) fn(f, new FormData(f)); });
document.addEventListener('input', e => { const rf = e.target.closest('form[data-form="review"]'); if (rf) saveDraft(rf); });
document.addEventListener('change', e => { const rf = e.target.closest('form[data-form="review"]'); if (rf) saveDraft(rf); });
document.addEventListener('input', e => { const el = e.target.closest('[data-input]'); if (el && I[el.dataset.input]) I[el.dataset.input](el); });
document.addEventListener('change', e => { const el = e.target.closest('[data-change]'); if (el && CH[el.dataset.change]) CH[el.dataset.change](el); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#overlay').innerHTML) closeM(); });
window.addEventListener('hashchange', () => { if (location.hash.startsWith('#/')) route(); });
// In-page links such as #reviews also fire popstate. Only re-render when the page itself changed.
window.addEventListener('popstate', () => { if (location.pathname + location.search === S.at && !location.hash.startsWith('#/')) return; route(); });
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href]'); if (!a || a.target || a.hasAttribute('download')) return;
  const u = new URL(a.getAttribute('href'), location.href);
  if (u.origin !== location.origin || /\.\w+$/.test(u.pathname)) return;
  if (u.hash && !u.hash.startsWith('#/') && u.pathname === location.pathname) return;
  if (a.classList.contains('logo') && u.pathname === '/' && location.pathname === '/') { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); refresh(true).then(() => route()).catch(fail); return; }
  e.preventDefault(); go(u.hash.startsWith('#/') ? u.hash.slice(1) : u.pathname + u.search);
});

/* ---------- start ---------- */
async function boot() {
  renderChrome();
  const loadFail = t => `<section><div class="wrap"><div class="panel" role="alert"><h2>STRAINZ didn't load</h2><p>${t}</p><button class="btn" type="button" data-a="reload">Try again</button></div></div></section>`;
  if (!OK) { $('#app').innerHTML = '<section><div class="wrap"><div class="panel"><h2>Almost there</h2><p>This site is not connected to a database yet. Open <code>config.js</code>, paste in your Supabase project URL and anon key, and reload. See SETUP.md.</p></div></div></section>'; return; }
  if (!sb) { $('#app').innerHTML = loadFail('Part of the site was blocked from loading. This is usually a weak connection, or an ad or content blocker. Try again, or allow strainz.uk in your blocker.'); return; }
  const { data } = await sb.auth.getSession(); S.session = data.session;
  sb.auth.onAuthStateChange((ev, session) => { S.session = session; setTimeout(async () => { await loadMe(); await loadNotes(); renderChrome(); if (ev === 'PASSWORD_RECOVERY') { if (/access_token|type=/.test(location.hash)) history.replaceState(null, '', '/'); newPwModal(); return; } if (ev === 'SIGNED_IN') draftNudge(); if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') { if (/access_token|type=/.test(location.hash)) history.replaceState(null, '', '/'); route(true); } }, 0); });
  try { await Promise.all([loadCatalogue(), loadMe(), loadPromo()]); } catch (e) { console.error(e); $('#app').innerHTML = loadFail("We couldn't reach our database just now. Please try again in a minute."); return; }
  await loadNotes(); renderChrome(); ageGate(); route(); draftNudge();
  const reQ = async () => { if (document.hidden || !isStaff()) return; await loadQueue(); renderBell(); };
  setInterval(reQ, 120000); document.addEventListener('visibilitychange', reQ);
}
boot();
if (window.__STRAINZ_TEST__) window.__STRAINZ_TEST__({ S, A, F, I, CH, R, bay, gMean, okMail, esc, slugify, route });
})();
