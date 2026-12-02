/* STRAINZ front end. No build step needed.
   Talks to Supabase with the public (anon) key only. All access is controlled by
   row-level security in supabase/schema.sql, so this file contains no secrets. */
(() => {
'use strict';
const CFG = window.STRAINZ_CONFIG || {};
const OK = !!CFG.SUPABASE_URL && !!CFG.SUPABASE_ANON_KEY && !/YOUR-/.test(CFG.SUPABASE_URL + CFG.SUPABASE_ANON_KEY);
const sb = OK && window.supabase ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;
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

const S = { session: null, user: null, profile: null, products: [], cults: [], formats: [], effects: [], levels: [], act: {}, prices: {}, sphoto: {}, smood: {}, favs: new Set(), tried: new Set(), consents: new Set(), pts: { approved: 0, pending: 0 }, cmp: [], ex: { q: '', fmt: '', cult: '', min: 0, sort: 'reviews' }, tab: 'reviews' };
const A = {}, F = {}, I = {}, CH = {};
const isStaff = () => !!S.profile && ['moderator', 'admin'].includes(S.profile.role);
const q = async p => { const { data, error } = await p; if (error) throw error; return data; };
const fail = e => { console.error(e); toast('Something went wrong. Please try again.'); };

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
function oilArt(p) {
  const o = oilInfo(p), [b1, b2, L, A] = ART_PAL[{ thc: 'amber', cbd: 'blue', bal: 'mint' }[o.k]], h = fnv(p.name), id = `ao${h.toString(36)}${ART_N++}`, rnd = i => fnv(p.name + i) % 1000 / 1000;
  const bit = (m, x, y, sc, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${sc}) translate(-50 -50)" opacity=".13">${ART_M[m](L, A)}</g>`;
  let bits = ''; for (let i = 0; i < 9; i++) bits += bit(o.mint ? 'mint' : 'drop', Math.round(rnd(i) * 400), Math.round(rnd(i + 20) * 500), 0.38 + rnd(i + 40) * 0.25, Math.round(rnd(i + 60) * 50 - 25));
  const bottle = `<g transform="translate(200 175) rotate(-6) scale(.78)"><rect x="-26" y="-150" width="52" height="64" rx="14" fill="#1C1C1C"/><rect x="-10" y="-186" width="20" height="40" rx="9" fill="#2A2A2A"/><rect x="-36" y="-92" width="72" height="18" rx="5" fill="#1C1C1C"/><path d="M-58 -70h116c10 0 16 8 16 18v168c0 16-10 26-26 26h-96c-16 0-26-10-26-26v-168c0-10 6-18 16-18z" fill="${A}"/><path d="M-58 -70h116c10 0 16 8 16 18v168c0 16-10 26-26 26h-96c-16 0-26-10-26-26v-168c0-10 6-18 16-18z" fill="#000" opacity=".18"/><rect x="-54" y="-8" width="108" height="92" rx="8" fill="${L}"/><rect x="-40" y="14" width="80" height="8" rx="4" fill="${A}" opacity=".7"/><rect x="-40" y="32" width="56" height="8" rx="4" fill="${A}" opacity=".45"/><rect x="-40" y="50" width="68" height="8" rx="4" fill="${A}" opacity=".45"/><path d="M-50 -60v150" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".25"/></g><path d="M268 250c-5 10-12 17-12 25a12 12 0 0 0 24 0c0-8-7-15-12-25z" fill="${L}"/>${o.mint ? `<g transform="translate(298 92) rotate(20) scale(.75) translate(-50 -50)">${ART_M.mint(L, A)}</g>` : ''}`;
  return `<svg class="art" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b1}"/><stop offset="1" stop-color="${b2}"/></linearGradient></defs><rect width="400" height="500" fill="url(#${id})"/>${bits}${bottle}</svg>`;
}
const moodOf = sid => (sid && S.smood[sid]) || '';
const stockFor = p => (p.format_slug === 'oil' ? null : p.format_slug === 'flower' ? (p.strain_id && S.sphoto[p.strain_id]) || null : (S.formats.find(f => f.slug === p.format_slug && f.photo_url) || null));
const ph = p => { const u = p.cover_path ? imgUrl(p.cover_path) : null, st = !u && stockFor(p), nm = p.strain_name || p.name; return `<div class="ph g${hash(p.id) % 3}">${u ? `<img src="${esc(u)}" alt="${esc(p.name)}" loading="lazy">` : st ? `<img src="${esc(st.photo_url)}" alt="Illustrative photo for ${esc(p.name)}" loading="lazy" referrerpolicy="no-referrer"><span class="tagp sk">Illustrative photo</span>` : p.format_slug === 'oil' && p.thc !== undefined ? (() => { const o = oilInfo(p); return `<div class="artw" role="img" aria-label="Artwork for ${esc(p.name)}. No photo yet.">${oilArt(p)}<span class="an">${esc(o.title)}<small>${esc(o.sub)}</small></span><span class="tagp at">No photo yet</span></div>`; })() : `<div class="artw" role="img" aria-label="Artwork for ${esc(nm)}. No photo yet.">${artFor(nm, moodOf(p.strain_id))}<span class="an">${esc(nm)}</span><span class="tagp at">No photo yet</span></div>`}</div>`; };
const credit = (p, what) => { if (p.cover_path) return ''; const st = stockFor(p); if (!st) return `<p class="mu cred">No photo yet, so this is artwork we made from the ${p.format_slug === 'oil' ? 'product details' : 'name'}. It doesn't show the product.${moodOf(p.strain_id) ? ' Its colours reflect what patients have reported in reviews.' : ''} Patient photos replace it once approved.</p>`; return `<p class="mu cred">Illustrative photo of ${esc(what)}, not the UK product. <a href="${esc(st.photo_page)}" target="_blank" rel="noopener">${esc(st.photo_credit || 'Unknown author')}</a>, ${st.photo_licence_url ? `<a href="${esc(st.photo_licence_url)}" target="_blank" rel="noopener">${esc(st.photo_licence)}</a>` : esc(st.photo_licence)}, via Wikimedia Commons. Patient photos replace this once approved.</p>`; };
const card = p => { const f = S.favs.has(p.id); return `<article class="cardw"><a class="card" href="#/product/${esc(p.slug)}">${ph(p)}<div class="cb"><h3>${esc(p.name)}</h3><div class="mu">${cLogo(p.cultivator_id)}${esc(p.cultivator_name)} · ${esc(p.format_name)}</div>${p.n ? `<div><span class="st">${stars(p.mean)}</span> <b>${N(p.mean).toFixed(1)}</b> <span class="mu">(${p.n})</span></div>` : '<div class="mu">No reviews yet</div>'}${priceOf(p) ? `<div class="mu prl">${gbp(priceOf(p).price_pence)} · checked ${fmtD(priceOf(p).checked_on)}</div>` : ''}</div></a><button class="heart ${f ? 'on' : ''}" data-a="fav" data-id="${esc(p.id)}" aria-label="${f ? 'Remove from' : 'Save to'} favourites" aria-pressed="${f}">${f ? '♥' : '♡'}</button></article>`; };
const logoM = c => (c.logo_url ? `<div class="logo-m li"><img src="${esc(c.logo_url)}" alt="${esc(c.name)} logo" loading="lazy" referrerpolicy="no-referrer"></div>` : `<div class="logo-m" style="background:hsl(${(hash(c.id) * 37) % 360} 35% 32%)" aria-hidden="true">${esc(c.name.trim()[0] || '?')}</div>`);
const cLogo = id => { const c = S.cults.find(x => x.id === id); return c && c.logo_url ? `<img class="clg" src="${esc(c.logo_url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''; };
A.logoM = d => { const c = S.cults.find(x => x.id === d.id); modal(`<h2>Set logo</h2><p class="mu">${esc(c.name)}. Use the logo from the company's own website, so it's shown only to identify them. Leave the link empty to remove the logo.</p><form data-form="logo" data-id="${esc(c.id)}" novalidate><label>Link to the logo image<input name="url" type="url" value="${esc(c.logo_url || '')}" placeholder="https://"></label><label>Company website it came from<input name="src" type="url" value="${esc(c.logo_source || '')}" placeholder="https://"></label><p id="le" class="err" role="alert"></p><button class="btn wide">Save logo</button></form>`); };
F.logo = async (f, d) => { const u = (d.get('url') || '').trim(), s2 = (d.get('src') || '').trim(); if (u && !/^https:\/\//.test(u)) { $('#le').textContent = 'The logo link must start with https://'; return; } if (u && !/^https:\/\//.test(s2)) { $('#le').textContent = "Add the company website the logo came from."; return; } try { await q(sb.from('cultivators').update({ logo_url: u || null, logo_source: u ? s2 : null }).eq('id', f.dataset.id)); closeM(); await loadCatalogue(); toast(u ? 'Logo saved' : 'Logo removed'); route(true); } catch (e) { fail(e); } };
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
const gMean = () => { let s = 0, n = 0; S.products.forEach(p => { if (p.n > 0) { s += N(p.mean) * p.n; n += p.n; } }); return n ? s / n : 0; };
const bay = (p, C) => (p.n / (p.n + 10)) * N(p.mean) + (10 / (p.n + 10)) * C;
const trow = (p, i, sub) => `<a class="tr" href="#/product/${esc(p.slug)}"><span class="rank">${i + 1}</span><div class="tm"><b>${esc(p.name)}</b><div class="mu">${esc(p.cultivator_name)} · ${esc(p.format_name)}</div><div class="mu">${sub}</div></div><div class="th">${ph(p)}</div></a>`;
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
const strainCard = g => { const a = agg(g.items), k = new Set(known(g.items).map(p => p.cultivator_id)).size; return `<article class="cardw"><a class="card" href="#/strain/${esc(g.slug)}">${ph({ id: g.id, name: g.name, cover_path: a.cover, format_slug: 'flower', strain_id: g.id })}<div class="cb"><h3>${esc(g.name)}</h3><div class="mu">Flower · ${k || 'No'} grower${k === 1 ? '' : 's'}</div>${a.n ? `<div><span class="st">${stars(a.mean)}</span> <b>${a.mean.toFixed(1)}</b> <span class="mu">(${a.n})</span></div>` : '<div class="mu">No reviews yet</div>'}${a.thcMin != null ? `<div class="mu">THC ${range(a.thcMin, a.thcMax, x => x + '%')}</div>` : ''}${a.pMin != null ? `<div class="mu prl">${range(a.pMin, a.pMax, gbp)} · last checked</div>` : ''}</div></a></article>`; };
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
async function loadCatalogue() {
  const [p, c, f, e, l, a, pr, sp, mo] = await Promise.all([
    q(sb.from('product_cards').select('*')), q(sb.from('cultivators').select('*').order('name')), q(sb.from('product_formats').select('*').order('name')),
    q(sb.from('effect_definitions').select('*').order('display_order')), q(sb.from('levels').select('*').order('rank')), q(sb.from('product_activity').select('*')), SHOW_PRICES ? q(sb.from('latest_prices').select('*')) : [], q(sb.from('strains').select('id,name,photo_url,photo_page,photo_credit,photo_licence,photo_licence_url').not('photo_url', 'is', null)), q(sb.from('strain_effect_stats').select('strain_id,key,mean_level').in('key', ['sleepiness', 'energised']))]);
  S.products = p.map(x => ({ ...x, n: Number(x.n || 0) })); S.cults = c.filter(x => x.slug !== UNK); S.formats = f; S.effects = e; S.levels = l;
  S.act = Object.fromEntries(a.map(x => [x.product_id, Number(x.reviews_month)]));
  S.prices = Object.fromEntries(pr.map(x => [x.product_id, x]));
  S.sphoto = Object.fromEntries(sp.map(x => [x.id, x]));
  S.smood = {}; const mm = {}; for (const r of mo) (mm[r.strain_id] ||= {})[r.key] = Number(r.mean_level);
  for (const [k, v] of Object.entries(mm)) { const sl = v.sleepiness || 0, en = v.energised || 0; if (sl >= 1.2 && sl > en + 0.4) S.smood[k] = 'night'; else if (en >= 1.2 && en > sl + 0.4) S.smood[k] = 'day'; }
}
async function loadMe() {
  S.user = S.session ? S.session.user : null; S.profile = null; S.favs = new Set(); S.tried = new Set(); S.consents = new Set(); S.pts = { approved: 0, pending: 0 };
  if (!S.user) return;
  try {
    const [pr, f, t, pp, cs] = await Promise.all([
      q(sb.from('profiles').select('username,role').eq('id', S.user.id).maybeSingle()), q(sb.from('favourites').select('product_id')), q(sb.from('tried_products').select('product_id')),
      q(sb.from('user_points').select('approved,pending').maybeSingle()), q(sb.from('consents').select('purpose').is('withdrawn_at', null))]);
    S.profile = pr; S.favs = new Set(f.map(x => x.product_id)); S.tried = new Set(t.map(x => x.product_id)); S.consents = new Set(cs.map(x => x.purpose));
    if (pp) S.pts = { approved: Number(pp.approved), pending: Number(pp.pending) };
  } catch (e) { fail(e); }
}
const refresh = async () => { await Promise.all([loadCatalogue(), loadMe()]); renderChrome(); };

/* ---------- header and footer ---------- */
function renderChrome() {
  const cur = location.hash.slice(1) || '/';
  const link = (h, t) => `<a href="#${h}" class="${cur === h || (h !== '/' && cur.startsWith(h)) ? 'on' : ''}">${t}</a>`;
  $('#hd').innerHTML = `<div class="hd"><div class="hl"><button class="btn s add" data-a="suggest" title="Can't find a product? Suggest it">${PLUS}<span>Suggest a product</span></button><a class="btn o s" href="#/compare">Compare${S.cmp.length ? ` (${S.cmp.length})` : ''}</a></div><a class="logo" href="#/" aria-label="STRAINZ home">STRAIN<i>Z</i></a><nav aria-label="Main">${link('/', 'Home')}${link('/explore', 'Explore')}${link('/trending', 'Trending')}${link('/cultivators', 'Cultivators')}${S.user ? link('/my-reviews', 'My reviews') : ''}${link('/about', 'About')}${isStaff() ? link('/admin', 'Admin') : ''}</nav><div class="hr">${S.user ? `<a class="btn s" href="#/account">${esc(S.profile ? S.profile.username : 'Account')}<span class="pts">${S.pts.approved} pts</span></a>` : '<button class="btn s o" data-a="auth" data-mode="in">Log in</button><button class="btn s" data-a="auth" data-mode="up">Sign up</button>'}</div></div>`;
  $('#ft').innerHTML = '<div class="wrap"><b>STRAINZ does not sell, supply, distribute or prescribe cannabis, and does not give medical advice.</b> Reviews are individual, subjective experiences, not clinical evidence or treatment recommendations.<div class="fl"><a href="#/about">Contact</a><a href="#/privacy">Privacy notice</a><a href="#/terms">Terms</a><a href="#/cookies">Cookie policy</a><button class="lk" data-a="cookies">Cookie settings</button><span>© STRAINZ</span></div></div>';
}

/* ---------- pages ---------- */
async function home() {
  const trend = groupItems([...S.products].sort((a, b) => (S.act[b.id] || 0) - (S.act[a.id] || 0) || b.n - a.n)).slice(0, 4);
  const newest = groupItems([...S.products].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))).slice(0, 8);
  return `<section class="hero"><div class="wm" aria-hidden="true">STRAINZ</div><div class="wrap hc"><span class="pill">Independent · Never a seller</span><h1>See what other patients say.</h1><p>Reviews and photos of prescribed cannabis products in the UK, from the people taking them. We don't sell anything.</p><form class="sb" data-form="hsearch" autocomplete="off" role="search"><input name="q" data-input="hs" placeholder="Search products, strains or cultivators" aria-label="Search"><div id="sug"></div></form><div class="chips">${S.formats.map(f => `<a class="chip" href="#/explore" data-a="fmt" data-f="${esc(f.slug)}">${esc(f.name)}</a>`).join('')}</div></div></section>
<section style="padding-bottom:0"><div class="wrap"><h2>Browse by format</h2><div class="tiles">${S.formats.map(f => { const n = S.products.filter(p => p.format_slug === f.slug).length; return `<a class="tile" href="#/explore" data-a="fmt" data-f="${esc(f.slug)}">${ico(f.slug)}<b>${esc(f.name)}</b><span class="mu">${n ? `${n} product${n > 1 ? 's' : ''}` : 'Coming soon'}</span></a>`; }).join('')}</div></div></section>
<section><div class="wrap"><h2>Trending this month</h2>${trend.length ? `<div class="grid">${trend.map(itemCard).join('')}</div>` : empty('No products yet.')}</div></section>
<section style="padding-top:0"><div class="wrap"><div class="panel sgb"><span class="sgi">${PLUS}</span><div style="flex:1;min-width:220px"><h3 style="font-size:22px">Is something missing?</h3><p class="mu" style="margin:4px 0 0">If a product you've been prescribed isn't on STRAINZ yet, tell us about it. We check every detail before it goes live.</p></div><button class="btn" data-a="suggest">Suggest a product</button></div></div></section>
${newest.length ? `<section style="padding-top:0"><div class="wrap"><h2>Recently added</h2><div class="grid">${newest.map(itemCard).join('')}</div></div></section>` : ''}
<section style="padding-top:0"><div class="wrap two"><div class="panel"><span class="tag">Community</span><h3 style="margin:12px 0 8px;font-size:24px">Taken something? Say how it went.</h3><p class="mu">Sign up with an anonymous username, add your review and earn points.</p>${S.user ? '<a class="btn" href="#/explore">Find a product</a>' : '<button class="btn" data-a="auth" data-mode="up">Sign up</button>'}</div><div class="panel"><span class="tag">Compare</span><h3 style="margin:12px 0 8px;font-size:24px">Compare products</h3><p class="mu">Put up to four next to each other and see where the specs and patient reports differ.</p><a class="btn" href="#/compare">Compare products</a></div></div></section>`;
}
const exFiltered = () => {
  const x = S.ex;
  const a = S.products.filter(p => (!x.fmt || p.format_slug === x.fmt) && (!x.cult || p.cultivator_id === x.cult) && (!x.q || `${p.name} ${p.strain_name || ''} ${p.cultivator_name}`.toLowerCase().includes(x.q.toLowerCase())));
  const items = groupItems(a).map(it => ({ it, m: itemMetrics(it) })).filter(o => !x.min || (o.m.n && o.m.mean >= x.min));
  items.sort((A, B) => { const m = A.m, n = B.m; return x.sort === 'rating' ? (n.mean || 0) - (m.mean || 0) : x.sort === 'new' ? n.created.localeCompare(m.created) : x.sort === 'name' ? m.name.localeCompare(n.name) : n.n - m.n || m.name.localeCompare(n.name); });
  return items.map(o => o.it);
};
const exList = () => { const a = exFiltered(), ns = a.filter(i => i.kind === 'strain').length, np = a.length - ns; return `<p class="mu">${[ns ? `${ns} strain${ns === 1 ? '' : 's'}` : '', np ? `${np} product${np === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ') || '0 results'}${ns ? ' · Flower is grouped by strain. Open one to see every grower.' : ''}</p>${a.length ? `<div class="grid">${a.map(itemCard).join('')}${sgCard(S.ex.q)}</div>` : `<div class="panel">No matches${S.ex.q ? ` for “${esc(S.ex.q)}”` : ''}. Try a different search, <button class="lk" data-a="clearEx">clear filters</button>, or <button class="lk" data-a="suggest" data-name="${esc(S.ex.q)}">suggest this product</button> if it isn't listed yet.</div>`}`; };
async function explore() {
  const x = S.ex, opt = (v, t, c) => `<option value="${esc(v)}" ${c ? 'selected' : ''}>${esc(t)}</option>`;
  return `<section><div class="wrap"><h2>Explore</h2><div class="xbar"><input data-input="exq" value="${esc(x.q)}" placeholder="Search products, strains, cultivators" aria-label="Search"><select data-change="exfmt" aria-label="Format">${opt('', 'All formats', !x.fmt)}${S.formats.map(f => opt(f.slug, f.name, x.fmt === f.slug)).join('')}</select><select data-change="excult" aria-label="Cultivator">${opt('', 'All cultivators', !x.cult)}${S.cults.map(c => opt(c.id, c.name, x.cult === c.id)).join('')}</select><select data-change="exmin" aria-label="Minimum rating">${[0, 3, 4].map(v => opt(v, v ? `${v}+ stars` : 'Any rating', +x.min === v)).join('')}</select><select data-change="exsort" aria-label="Sort">${opt('reviews', 'Most reviewed', x.sort === 'reviews')}${opt('rating', 'Highest rated', x.sort === 'rating')}${opt('new', 'Newest', x.sort === 'new')}${opt('name', 'A to Z', x.sort === 'name')}</select></div><div id="exl">${exList()}</div></div></section>`;
}
async function product(slug) {
  const p = S.products.find(x => x.slug === slug); if (!p) return empty('We could not find that product.', ['#/explore', 'Browse all products']);
  const [specs, revs, eff, imgs] = await Promise.all([
    q(sb.from('product_specs').select('*').eq('product_id', p.id)), q(sb.from('public_reviews').select('*').eq('product_id', p.id).order('created_at', { ascending: false }).limit(50)),
    q(sb.from('product_effect_stats').select('*').eq('product_id', p.id).order('label')), q(sb.from('public_images').select('*').eq('product_id', p.id).order('approved_at', { ascending: false }).limit(12))]);
  const inCmp = S.cmp.includes(p.id), fv = S.favs.has(p.id), tr = S.tried.has(p.id), dist = [5, 4, 3, 2, 1].map(i => [i, p.n ? Math.round((Number(p['c' + i]) / p.n) * 100) : 0]);
  const srcName = { manufacturer: 'Manufacturer data', coa: 'Certificate of analysis', admin: 'STRAINZ', pharmacy: 'Pharmacy listing' };
  const SPK = { type: 'Type', terpenes: 'Terpenes', origin: 'Country of origin' };
  const extra = specs.filter(s => !['thc', 'cbd'].includes(s.spec_key));
  return `<section><div class="wrap"><a class="lk mu" href="${isFlower(p) ? `#/strain/${esc(p.strain_slug)}` : '#/explore'}">← ${isFlower(p) ? `All growers of ${esc(p.strain_name)}` : 'Back to Explore'}</a><div class="pg" style="margin-top:14px"><div>${ph(p)}${imgs.length ? `<div class="thumbs">${imgs.map(i => `<div class="ph g${hash(p.id) % 3}"><img src="${esc(imgUrl(i.storage_path))}" alt="Patient photo of ${esc(p.name)}" loading="lazy"></div>`).join('')}</div>` : ''}${credit(p, isFlower(p) ? `the ${p.strain_name} strain` : `a ${p.format_name.toLowerCase()}`)}<p class="mu">Photos are submitted by patients and checked by a person before they appear.</p></div>
<div><span class="tag">${esc(p.format_name)}</span><h1 style="font-size:clamp(34px,6vw,54px);margin:10px 0">${esc(p.name)}</h1><p class="mu">${isUnk(p) ? 'Cultivator not known' : `<a href="#/cultivator/${esc(p.cultivator_slug)}">${cLogo(p.cultivator_id)}${esc(p.cultivator_name)}</a>`}${p.strain_name ? ` · Strain: ${isFlower(p) ? `<a href="#/strain/${esc(p.strain_slug)}">${esc(p.strain_name)}</a>` : esc(p.strain_name)}` : ''}</p>${isFlower(p) ? (() => { const k = new Set(known(S.products.filter(x => x.strain_id === p.strain_id && isFlower(x))).map(x => x.cultivator_id)).size; return isUnk(p) ? `<p class="panel" style="margin:12px 0">This is for reviews where you don't remember who grew your ${esc(p.strain_name)}. If you do know, please review that grower's version instead, as every grow is different.</p>${k ? `<p><a class="btn o s" href="#/strain/${esc(p.strain_slug)}">See the ${k} known grower${k === 1 ? '' : 's'}</a></p>` : ''}` : k > 1 ? `<p><a class="btn o s" href="#/strain/${esc(p.strain_slug)}">Compare all ${k} growers of ${esc(p.strain_name)}</a></p>` : ''; })() : ''}
<div class="panel" style="margin:18px 0"><div style="display:flex;gap:28px;flex-wrap:wrap"><div><div style="font-size:44px;font-weight:600">${p.n ? N(p.mean).toFixed(1) : '–'}</div><div class="st">${p.n ? stars(p.mean) : ''}</div><div class="mu">${p.n} review${p.n === 1 ? '' : 's'}</div></div><div style="flex:1;min-width:180px">${dist.map(([i, v]) => `<div class="bar" style="grid-template-columns:30px 1fr 40px;margin:4px 0"><span>${i}★</span><div class="bt"><b style="width:${v}%"></b></div><span class="mu">${v}%</span></div>`).join('')}</div></div></div>
${isUnk(p) ? '' : `<div class="panel" style="margin-bottom:18px"><h3>Specifications</h3><p style="margin:8px 0">THC <b>${esc(p.thc || 'not available')}</b> · CBD <b>${esc(p.cbd || 'not available')}</b></p>${extra.map(s => `<p style="margin:4px 0"><span class="mu">${esc(SPK[s.spec_key] || s.spec_key)}:</span> ${esc(s.value_text ?? `${s.value_numeric ?? ''} ${s.unit || ''}`)}</p>`).join('')}<p class="mu" style="margin:8px 0 0">${specs.length ? `Source: ${esc([...new Set(specs.map(s => srcName[s.source] || s.source))].join(', '))}.` : 'Manufacturer details have not been added yet.'} Details are not confirmed by STRAINZ unless marked verified.</p></div>`}
${SHOW_PRICES && !isUnk(p) ? (() => { const r = S.prices[p.id]; return `<div class="panel" style="margin-bottom:18px"><h3>Last checked price</h3>${r ? `<p style="margin:8px 0"><b style="font-size:22px">${gbp(r.price_pence)}</b>${r.pack_size ? ` for ${Number(r.pack_size)} ${esc(r.pack_unit || '')}` : ''}${perUnit(r) ? ` <span class="mu">(${perUnit(r)})</span>` : ''}</p><p class="mu" style="margin:4px 0">Last checked ${fmtD(r.checked_on)} · Source: ${esc(r.source)}</p>` : '<p class="mu" style="margin:8px 0">We haven\'t checked a price for this product yet.</p>'}<p class="mu pnote">${PRICE_NOTE}</p></div>`; })() : ''}
<div class="panel" style="margin-bottom:18px"><h3>Patient-reported experiences</h3><p class="mu">Subjective reports, not clinical effects. Average of answered responses on a 0 to 3 scale (not experienced, mild, moderate, strong). Shown once at least 5 people have answered.</p>${eff.length ? eff.map(e => `<div class="bar"><span>${esc(e.label)}</span><div class="bt"><b style="width:${(N(e.mean_level) / 3) * 100}%"></b></div><span class="mu">${N(e.mean_level).toFixed(1)} · n=${e.n}</span></div>`).join('') : '<p class="mu">Not enough responses yet.</p>'}</div>
<div class="row" style="margin:0 0 20px"><button class="btn" data-a="fav" data-id="${esc(p.id)}">${fv ? '♥ Saved to favourites' : '♡ Save to favourites'}</button><button class="btn o" data-a="tried" data-id="${esc(p.id)}">${tr ? '✓ Tried (tap to remove)' : "I've tried this"}</button><button class="btn o" data-a="review" data-id="${esc(p.id)}">Write a review</button><button class="btn o" data-a="cmp" data-id="${esc(p.id)}">${inCmp ? 'Remove from compare' : 'Add to compare'}</button></div>
<h3>Reviews</h3>${revs.length ? revs.map(r => `<div class="rv"><span class="st">${stars(r.rating)}</span> <span class="mu">${esc(r.username || 'Former member')} · ${fmtD(r.created_at)}</span>${S.user ? `<button class="lk mu" style="float:right" data-a="report" data-id="${esc(r.id)}">Report</button>` : ''}${r.body ? `<p style="margin:4px 0 0">${esc(r.body)}</p>` : ''}</div>`).join('') : '<p class="mu">No reviews yet. Be the first.</p>'}</div></div></div></section>`;
}
const vrow = (p, title) => { const r = priceOf(p); return `<a class="vr" href="#/product/${esc(p.slug)}"><div class="th">${ph(p)}</div><div class="tm"><b>${title === p.cultivator_name ? cLogo(p.cultivator_id) : ''}${esc(title)}</b><div class="mu">${esc(p.name)}</div><div class="mu">THC ${esc(p.thc || '–')} · CBD ${esc(p.cbd || '–')}${p.type ? ` · ${esc(p.type)}` : ''}</div></div><div class="vs"><div>${p.n ? `<span class="st">${stars(p.mean)}</span> ${N(p.mean).toFixed(1)} <span class="mu">(${p.n})</span>` : '<span class="mu">No reviews</span>'}</div>${r ? `<div class="prl">${gbp(r.price_pence)}${r.pack_size ? ` <span class="mu">/ ${Number(r.pack_size)} ${esc(r.pack_unit || '')}</span>` : ''}</div><div class="mu" style="font-size:12px">Checked ${fmtD(r.checked_on)}</div>` : '<div class="mu">Price not checked</div>'}</div></a>`; };
async function strain(slug) {
  const items = S.products.filter(p => isFlower(p) && p.strain_slug === slug);
  if (!items.length) return empty('We could not find that strain.', ['#/explore', 'Browse all strains']);
  const name = items[0].strain_name, a = agg(items), ids = items.map(p => p.id), sid = items[0].strain_id, unk = items.find(isUnk);
  const groups = Object.values(known(items).reduce((m, p) => ((m[p.cultivator_id] ||= { c: p.cultivator_name, vs: [] }).vs.push(p), m), {})).map(g => ({ ...g, a: agg(g.vs), best: Math.max(...g.vs.map(p => N(p.mean) || 0)) }));
  const [stats, revs] = await Promise.all([q(sb.from('strain_effect_stats').select('*').eq('strain_id', sid).order('label')), q(sb.from('public_reviews').select('*').in('product_id', ids).order('created_at', { ascending: false }).limit(20))]);
  const sort = S.ssort || 'cult', byId = Object.fromEntries(items.map(p => [p.id, p]));
  const rows = groups.sort((m, n) => sort === 'thc' ? (n.a.thcMax || 0) - (m.a.thcMax || 0) : sort === 'rating' ? n.best - m.best || n.a.n - m.a.n : sort === 'price' ? (m.a.pMin || 1e9) - (n.a.pMin || 1e9) : m.c.localeCompare(n.c));
  const summary = sayWhat(stats, items), so = (v, t) => `<option value="${v}" ${sort === v ? 'selected' : ''}>${t}</option>`;
  return `<section><div class="wrap"><a class="lk mu" href="#/explore">← Back to Explore</a><div class="pg" style="margin-top:14px"><div>${ph({ id: sid, name, cover_path: a.cover, format_slug: 'flower', strain_id: sid })}${credit({ cover_path: a.cover, format_slug: 'flower', strain_id: sid }, `the ${name} strain`)}</div><div><span class="tag">Strain · Flower</span><h1 style="font-size:clamp(34px,6vw,54px);margin:10px 0">${esc(name)}</h1><p class="mu">${groups.length} grower${groups.length === 1 ? '' : 's'}${a.types.length ? ` · ${esc(a.types.join(' / '))}` : ''}${a.thcMin != null ? ` · THC ${range(a.thcMin, a.thcMax, x => x + '%')}` : ''}</p>
<div class="panel" style="margin:18px 0"><div style="display:flex;gap:24px;align-items:center;flex-wrap:wrap"><div><div style="font-size:40px;font-weight:600">${a.n ? a.mean.toFixed(1) : '–'}</div><div class="st">${a.n ? stars(a.mean) : ''}</div></div><p class="mu" style="margin:0;flex:1;min-width:200px">${a.n ? `Combined from ${a.n} review${a.n === 1 ? '' : 's'} across every grower. Each grow is different, so check each version below.` : 'No reviews yet for any grower of this strain.'}</p></div></div>
<div class="panel" style="margin-bottom:18px"><h3>What people say about ${esc(name)}</h3>${summary ? `<p style="margin:10px 0">${esc(summary)}</p>` : '<p class="mu" style="margin:10px 0">Not enough reports yet to summarise what people say about this strain.</p>'}<p class="mu" style="margin:0">Written automatically from patient-reported experiences across all growers. Subjective reports, not clinical effects or medical advice.</p>${stats.length ? `<div style="margin-top:12px">${stats.map(e => `<div class="bar"><span>${esc(e.label)}</span><div class="bt"><b style="width:${(N(e.mean_level) / 3) * 100}%"></b></div><span class="mu">${N(e.mean_level).toFixed(1)} · n=${e.n}</span></div>`).join('')}</div>` : ''}</div></div></div>
<div style="display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap;margin:28px 0 12px"><h2 style="margin:0">Who grows ${esc(name)}</h2><select data-change="ssort" aria-label="Sort growers" style="max-width:220px;margin:0">${so('cult', 'Cultivator A to Z')}${so('rating', 'Highest rated')}${so('thc', 'Highest THC')}${so('price', 'Lowest last checked price')}</select></div>
<div class="panel" style="padding:6px 18px">${rows.map(g => g.vs.length === 1 ? vrow(g.vs[0], g.c) : `<div class="vg"><div class="vgh"><b>${cLogo(g.vs[0].cultivator_id)}${esc(g.c)}</b> <span class="mu">${g.vs.length} versions${g.a.thcMin != null ? ` · THC ${range(g.a.thcMin, g.a.thcMax, x => x + '%')}` : ''}${g.a.pMin != null ? ` · ${range(g.a.pMin, g.a.pMax, gbp)}` : ''}</span></div>${g.vs.sort((m, n) => (num(m.thc) || 0) - (num(n.thc) || 0)).map(p => vrow(p, `THC ${p.thc || '–'}`)).join('')}</div>`).join('') || '<p class="mu">No growers listed yet.</p>'}${unk ? `<a class="vr unk" href="#/product/${esc(unk.slug)}"><div class="th"><div class="ph uq" aria-hidden="true">?</div></div><div class="tm"><b>Unknown cultivator</b><div class="mu">Don't remember who grew your ${esc(name)}? Review the strain here.</div></div><div class="vs">${unk.n ? `<span class="st">${stars(unk.mean)}</span> ${N(unk.mean).toFixed(1)} <span class="mu">(${unk.n})</span>` : '<span class="mu">No reviews</span>'}</div></a>` : ''}</div>
${SHOW_PRICES ? `<p class="mu pnote" style="border:0">${PRICE_NOTE}</p>` : ''}
<h2 style="margin:28px 0 12px">Recent reviews</h2>${revs.length ? `<div class="panel">${revs.map(r => `<div class="rv"><span class="st">${stars(r.rating)}</span> <span class="mu">${esc(r.username || 'Former member')} · ${esc(isUnk(byId[r.product_id] || {}) ? 'Cultivator not known' : (byId[r.product_id] || {}).cultivator_name || '')} · ${fmtD(r.created_at)}</span>${r.body ? `<p style="margin:4px 0 0">${esc(r.body)}</p>` : ''}</div>`).join('')}</div>` : '<p class="mu">No reviews yet. Open a grower above to write the first one, or choose Unknown cultivator if you don\'t remember who grew it.</p>'}</div></section>`;
}
CH.ssort = el => { S.ssort = el.value; route(true); };
async function trending() {
  const C = gMean(), ps = S.products;
  const most = [...ps].filter(p => (S.act[p.id] || 0) > 0).sort((a, b) => S.act[b.id] - S.act[a.id] || b.n - a.n).slice(0, 5);
  const top = ps.filter(p => p.n >= 10).sort((a, b) => bay(b, C) - bay(a, C)).slice(0, 5);
  return `<section><div class="wrap"><h2>Trending</h2><div class="two"><div class="panel"><h3 style="margin-bottom:6px">Most reviewed this month</h3>${most.length ? most.map((p, i) => trow(p, i, `${S.act[p.id]} new review${S.act[p.id] > 1 ? 's' : ''} this month`)).join('') : '<p class="mu">Nothing yet this month.</p>'}</div><div class="panel"><h3 style="margin-bottom:6px">Highest rated</h3>${top.length ? top.map((p, i) => trow(p, i, `Score ${bay(p, C).toFixed(2)} · ${p.n} ratings`)).join('') : '<p class="mu">Products need at least 10 ratings to appear here.</p>'}</div></div><p class="mu" style="margin-top:16px">Lists use a published formula based only on approved patient reviews, with no paid placements. <a href="#/terms" data-a="formula">See how it works</a> in Schedule 1 of the Terms.</p></div></section>`;
}
async function cultivators() { return `<section><div class="wrap"><h2>Cultivators</h2>${S.cults.length ? `<div class="grid">${S.cults.map(c => { const n = S.products.filter(p => p.cultivator_id === c.id).length; return `<a class="panel cl" href="#/cultivator/${esc(c.slug)}" style="text-decoration:none">${logoM(c)}<div><h3>${esc(c.name)}</h3><div class="mu">${esc([c.region, c.country].filter(Boolean).join(', '))}</div><div class="mu">${n} product${n === 1 ? '' : 's'} listed</div></div></a>`; }).join('')}</div>` : empty('No cultivators yet.')}</div></section>`; }
async function cultivator(slug) {
  const c = S.cults.find(x => x.slug === slug); if (!c) return empty('We could not find that cultivator.', ['#/cultivators', 'See all cultivators']);
  const ps = S.products.filter(p => p.cultivator_id === c.id), rs = ps.reduce((a, p) => a + p.n, 0), av = rs ? ps.reduce((a, p) => a + (N(p.mean) || 0) * p.n, 0) / rs : null;
  return `<section><div class="wrap"><a class="lk mu" href="#/cultivators">← All cultivators</a><div class="panel" style="margin-top:14px"><div class="cl" style="gap:20px;flex-wrap:wrap">${logoM(c)}<div><span class="tag">Cultivator</span><h1 style="font-size:clamp(30px,5vw,46px);margin:8px 0">${esc(c.name)}</h1><p class="mu" style="margin:0">Location: ${esc([c.region, c.country].filter(Boolean).join(', ') || 'Not listed')}</p>${c.logo_url && c.logo_source ? `<p class="mu" style="margin:4px 0 0;font-size:12px">Logo from <a href="${esc(c.logo_source)}" target="_blank" rel="noopener">the company's website</a>, shown to identify them only. STRAINZ isn't connected to ${esc(c.name)}.</p>` : ''}${isStaff() ? `<p style="margin:8px 0 0"><button class="btn s o" data-a="logoM" data-id="${esc(c.id)}">${c.logo_url ? 'Change logo' : 'Set logo'}</button></p>` : ''}</div></div>${c.description ? `<p style="margin-top:16px">${esc(c.description)}</p>` : ''}<div class="two" style="margin-top:12px"><div><p class="mu" style="margin:0">Founded</p><b>${esc(c.founded_year || 'Not listed')}</b></div><div><p class="mu" style="margin:0">Operations</p><b>${esc(c.operations || 'Not listed')}</b></div><div><p class="mu" style="margin:0">Products on STRAINZ</p><b>${ps.length}</b></div><div><p class="mu" style="margin:0">Community rating</p><b>${av ? av.toFixed(1) + ' / 5' : 'No reviews yet'}</b> <span class="mu">${rs ? `from ${rs} reviews` : ''}</span></div></div></div><h2 style="margin:28px 0 16px">Products</h2>${ps.length ? `<div class="grid">${ps.map(card).join('')}</div>` : empty('No products listed yet.')}</div></section>`;
}
async function compare(param) {
  if (param) { S.cmp = param.split(',').map(s => (S.products.find(p => p.slug === s) || {}).id).filter(Boolean).slice(0, 4); history.replaceState(null, '', '#/compare'); }
  const ps = S.cmp.map(id => S.products.find(p => p.id === id)).filter(Boolean);
  const st = ps.length ? await q(sb.from('product_effect_stats').select('*').in('product_id', ps.map(p => p.id))) : [];
  const ef = (p, k) => { const r = st.find(s => s.product_id === p.id && s.key === k); return r ? `${N(r.mean_level).toFixed(1)} (n=${r.n})` : 'Not enough data'; };
  const rows = [['Format', p => p.format_name], ['Cultivator', p => p.cultivator_name], ['Strain', p => p.strain_name || 'Not listed'], ['THC', p => p.thc || 'Not available'], ['CBD', p => p.cbd || 'Not available'], ['Community rating', p => p.n ? `${N(p.mean).toFixed(1)} / 5` : 'No reviews'], ['Reviews', p => p.n], ...(SHOW_PRICES ? [['Last checked price', p => priceTxt(p)], ['Price last checked', p => (priceOf(p) ? fmtD(priceOf(p).checked_on) : '–')]] : []), ...S.effects.map(e => [`Reported: ${e.label.toLowerCase()}`, p => ef(p, e.key)])];
  return `<section><div class="wrap"><h2>Compare</h2><div class="chips" style="justify-content:flex-start;margin:0 0 18px">${known(S.products).map(p => `<button class="btn s ${S.cmp.includes(p.id) ? '' : 'o'}" data-a="cmp" data-id="${esc(p.id)}">${S.cmp.includes(p.id) ? '✓ ' : '+ '}${esc(p.name)}</button>`).join('') || '<span class="mu">No products yet.</span>'}</div>${ps.length < 2 ? '<div class="panel">Pick at least two products (up to four) to compare.</div>' : `<div class="ov panel" style="padding:0"><table><tr><th></th>${ps.map(p => `<th><a href="#/product/${esc(p.slug)}">${esc(p.name)}</a></th>`).join('')}</tr>${rows.map(([l, f]) => { const v = ps.map(f), d = new Set(v.map(String)).size > 1; return `<tr><th class="mu" style="font-weight:500">${esc(l)}</th>${v.map(x => `<td class="${d ? 'd' : ''}">${esc(x)}</td>`).join('')}</tr>`; }).join('')}</table></div><p class="mu">Highlighted rows differ. Factual information and subjective reports only. No product is recommended.${SHOW_PRICES ? ` ${PRICE_NOTE}` : ''}</p><button class="btn o s" data-a="share">Copy share link</button>`}</div></section>`;
}
async function account() {
  if (!S.user) return '<section><div class="wrap"><div class="panel"><h2>My account</h2><p>Log in to see your lists and points.</p><button class="btn" data-a="auth" data-mode="in">Log in</button></div></div></section>';
  const [led, sug] = await Promise.all([q(sb.from('points_ledger').select('reason,points,status,created_at').order('created_at', { ascending: false }).limit(50)), q(sb.from('product_requests').select('product_name,cultivator_name,status,created_at').eq('user_id', S.user.id).order('created_at', { ascending: false }))]);
  const pa = S.pts.approved, li = lvlIdx(pa), nx = S.levels[li + 1], pp = nx ? Math.round(((pa - S.levels[li].min_points) / (nx.min_points - S.levels[li].min_points)) * 100) : 100, rn = { review: 'Review', effects: 'Reported experiences', photo: 'Photo' };
  const list = set => S.products.filter(p => set.has(p.id));
  return `<section><div class="wrap"><h2>${esc(S.profile ? S.profile.username : 'My account')}</h2><div class="two" style="margin-bottom:28px"><div class="panel"><span class="tag">Level ${li + 1} of ${S.levels.length}</span><h3 style="font-size:34px;margin:10px 0 2px">${esc(S.levels[li] ? S.levels[li].name : '')}</h3><div class="mu">${pa} points${S.pts.pending ? ` · ${S.pts.pending} pending` : ''}</div><div class="prog"><b style="width:${pp}%"></b></div><div class="mu">${nx ? `${nx.min_points - pa} points to ${esc(nx.name)}` : 'Top level reached'}</div><div class="lad">${S.levels.map((l, j) => `<span class="${j === li ? 'on' : j < li ? 'done' : ''}">${esc(l.name)} · ${l.min_points}</span>`).join('')}</div></div><div class="panel"><span class="tag">How to earn</span><p style="display:flex;justify-content:space-between;margin:14px 0 4px"><span>Write a review</span><b>+20</b></p><p style="display:flex;justify-content:space-between;margin:4px 0"><span>Add reported experiences</span><b>+10</b></p><p style="display:flex;justify-content:space-between;margin:4px 0"><span>Add one photo</span><b>+15</b></p><p class="mu">Points are added after moderation, never for star ratings, and are recognition only. One review per product every 3 months.</p></div></div>
<h2 style="font-size:26px">Favourites</h2>${S.favs.size ? `<div class="grid">${list(S.favs).map(card).join('')}</div>` : '<p class="mu">Tap the heart on any product to save it here. Only you can see this list.</p>'}
<h2 style="font-size:26px;margin-top:32px">Products I've tried</h2>${S.tried.size ? `<div class="grid">${list(S.tried).map(card).join('')}</div>` : '<p class="mu">Mark products as tried from their page. Only you can see this list.</p>'}
<h2 style="font-size:26px;margin-top:32px">My product suggestions</h2><div class="panel">${sug.length ? sug.map(r => `<p style="display:flex;justify-content:space-between;gap:10px;margin:6px 0"><span>${esc(r.product_name)} <span class="mu">· ${esc(r.cultivator_name)} · ${fmtD(r.created_at)}</span></span><span class="tag ${r.status === 'added' ? '' : 'w'}">${esc({ new: 'Being checked', added: 'Added', declined: "Couldn't verify" }[r.status] || r.status)}</span></p>`).join('') : '<p class="mu" style="margin:0">None yet. <button class="lk" data-a="suggest">Suggest a product</button> that isn\'t listed.</p>'}</div>
<h2 style="font-size:26px;margin-top:32px">Points history</h2><div class="panel">${led.length ? led.map(l => `<p style="display:flex;justify-content:space-between;margin:6px 0"><span>${esc(rn[l.reason] || l.reason)} <span class="mu">· ${fmtD(l.created_at)} · ${esc(l.status)}</span></span><b>${l.status === 'reversed' ? '–' : '+'}${l.points}</b></p>`).join('') : '<p class="mu">No points yet.</p>'}</div>
<h2 style="font-size:26px;margin-top:32px">Your data</h2><div class="panel"><div class="row" style="margin:0"><button class="btn o s" data-a="export">Download my data</button>${S.consents.has('health_data_lists') ? '<button class="btn o s" data-a="withdraw" data-p="health_data_lists">Withdraw consent for saved and tried lists</button>' : ''}${S.consents.has('health_data_effects') ? '<button class="btn o s" data-a="withdraw" data-p="health_data_effects">Withdraw consent for reported experiences</button>' : ''}<button class="btn o s" data-a="cookies">Cookie settings</button><button class="btn o s" data-a="logout">Log out</button><button class="btn o s" data-a="delAcct">Delete my account</button></div><p class="mu">Withdrawing consent deletes the related data.</p></div></div></section>`;
}
async function myReviews() {
  if (!S.user) return '<section><div class="wrap"><div class="panel"><h2>My reviews</h2><p>Log in to see your reviews.</p><button class="btn" data-a="auth" data-mode="in">Log in</button></div></div></section>';
  const rs = await q(sb.from('reviews').select('id,rating,body,status,created_at,products(name,slug)').eq('user_id', S.user.id).neq('status', 'withdrawn').order('created_at', { ascending: false }));
  const lab = { approved: 'Published', pending: 'Awaiting moderation', rejected: 'Not published' };
  return `<section><div class="wrap"><h2>My reviews</h2>${rs.length ? rs.map(r => { const nx = addMonths(r.created_at, 3), pr = r.products || { name: 'Product no longer listed', slug: '' }; return `<div class="panel" style="margin-bottom:14px"><h3><a href="#/product/${esc(pr.slug)}">${esc(pr.name)}</a></h3><div class="mu">${fmtD(r.created_at)}</div><div style="margin:6px 0"><span class="st">${stars(r.rating)}</span> <span class="tag ${r.status === 'approved' ? '' : 'w'}">${esc(lab[r.status] || r.status)}</span></div><p style="margin:6px 0">${r.body ? esc(r.body) : '<span class="mu">No written review</span>'}</p><p class="mu" style="margin:0">You can review this product again ${nx <= new Date() ? 'now' : 'on ' + fmtD(nx)}</p>${r.status === 'rejected' ? '' : `<div class="row"><button class="btn s o" data-a="withdrawReview" data-id="${esc(r.id)}">Withdraw review</button></div>`}</div>`; }).join('') : '<div class="panel"><p>You have not written any reviews yet.</p><a class="btn" href="#/explore">Find a product to review</a></div>'}</div></section>`;
}
async function about() { return '<section><div class="wrap two"><div><h2>About STRAINZ</h2><p>STRAINZ is an independent information platform for prescribed UK medical cannabis products. It does not sell, supply, distribute or prescribe cannabis, and nothing here is medical advice.</p><p class="mu">Reviews and reported experiences are individual, subjective accounts, not clinical evidence or treatment recommendations.</p></div><div class="panel"><h3 style="font-size:24px">Contact us</h3><p class="mu">Help, requests, complaints or data requests.</p><form data-form="contact" novalidate><label>Type<select name="kind"><option value="help">Help with my account</option><option value="request">Customer request</option><option value="complaint">Complaint</option><option value="report">Report a review or photo</option><option value="data">Data request (access or delete my data)</option></select></label><label>Name (optional)<input name="name" maxlength="100"></label><label>Email (so we can reply)<input name="email" type="email" maxlength="200"></label><label>Message<textarea name="message" rows="4" maxlength="4000" placeholder="How can we help? Please don\'t include medical or personal details."></textarea></label><p id="ce" class="err" role="alert"></p><button class="btn wide">Send message</button></form></div></div></section>'; }
async function legal(k) { const t = { terms: 'Terms of use', privacy: 'Privacy notice', cookies: 'Cookie policy' }[k]; return `<section><div class="wrap legal" style="max-width:780px"><span class="tag w">Draft</span><h2 style="margin-top:10px">${t}</h2>${window.LEGAL[k]}</div></section>`; }

/* ---------- admin ---------- */
async function admin() {
  if (!isStaff()) return empty('You do not have access to this page.');
  const tabs = [['reviews', 'Reviews'], ['photos', 'Photos'], ['requests', 'Suggestions'], ['catalogue', 'Catalogue'], ['inbox', 'Inbox'], ['terms', 'Flag words']];
  let body = '';
  if (S.tab === 'reviews') {
    const rows = await q(sb.from('reviews').select('id,rating,body,created_at,flag_reasons,profiles(username),products(name)').eq('status', 'pending').order('created_at'));
    rows.sort((a, b) => b.flag_reasons.length - a.flag_reasons.length);
    body = rows.length ? rows.map(r => `<div class="item"><b>${esc(r.products.name)}</b> · <span class="st">${stars(r.rating)}</span> · ${esc(r.profiles ? r.profiles.username : '?')} · <span class="mu">${fmtD(r.created_at)}</span><div style="margin:6px 0">${r.flag_reasons.map(f => `<span class="flag">${esc(f)}</span>`).join('')}</div><p>${r.body ? esc(r.body) : '<span class="mu">No text</span>'}</p><div class="chkl">Check: no offers to sell, swap or supply · no clinic or brand promotion · no names, numbers or links · no medical advice · honest first-hand experience.</div><div class="row"><button class="btn s" data-a="decide" data-id="${esc(r.id)}" data-s="approved">Approve</button><button class="btn s o" data-a="decide" data-id="${esc(r.id)}" data-s="rejected">Reject</button></div></div>`).join('') : '<p class="mu">Nothing waiting.</p>';
  } else if (S.tab === 'photos') {
    const rows = await q(sb.from('product_images').select('id,storage_path,created_at,products(name)').eq('status', 'pending').order('created_at'));
    const urls = rows.length ? await q(sb.storage.from('photos-private').createSignedUrls(rows.map(r => r.storage_path), 300)) : [];
    body = rows.length ? rows.map((r, i) => `<div class="item"><b>${esc(r.products.name)}</b> <span class="mu">${fmtD(r.created_at)}</span><div style="margin:10px 0">${urls[i] && urls[i].signedUrl ? `<img src="${esc(urls[i].signedUrl)}" alt="Pending photo" style="max-width:100%;max-height:420px;border-radius:12px">` : '<span class="mu">Could not load.</span>'}</div><div class="chkl">Reject if unsure. Look for: faces or people · names, addresses, phone numbers · prescription labels or documents · screens or reflections · anything personal.</div><div class="row"><button class="btn s" data-a="imgOk" data-id="${esc(r.id)}" data-path="${esc(r.storage_path)}">Approve</button><button class="btn s o" data-a="imgNo" data-id="${esc(r.id)}">Reject</button></div></div>`).join('') : '<p class="mu">Nothing waiting.</p>';
  } else if (S.tab === 'requests') {
    const rows = await q(sb.from('product_requests').select('*,profiles(username)').order('created_at', { ascending: false }).limit(100));
    const fm = Object.fromEntries(S.formats.map(f => [f.slug, f.name]));
    body = `<p class="mu">Products people say are missing. Check the details, add it in Catalogue, then mark it added.</p>${rows.map(r => `<div class="item"><b>${esc(r.product_name)}</b> · ${esc(r.cultivator_name)} <span class="mu">· ${esc(fm[r.format_slug] || 'Format not given')}${r.strain_name ? ' · ' + esc(r.strain_name) : ''} · ${esc(r.profiles ? r.profiles.username : 'Former member')} · ${fmtD(r.created_at)}</span> <span class="tag ${r.status === 'new' ? '' : 'w'}">${esc(r.status)}</span>${r.details ? `<p>${esc(r.details)}</p>` : ''}${r.status === 'new' ? `<div class="row"><button class="btn s" data-a="reqSet" data-id="${esc(r.id)}" data-s="added">Mark added</button><button class="btn s o" data-a="reqSet" data-id="${esc(r.id)}" data-s="declined">Couldn't verify</button></div>` : ''}</div>`).join('') || '<p class="mu">No suggestions yet.</p>'}`;
  } else if (S.tab === 'catalogue') {
    const ps = await q(sb.from('products').select('id,name,status,cultivators(name)').order('created_at', { ascending: false }));
    const opt = (a, f) => a.map(x => `<option value="${esc(x.id)}">${esc(f(x))}</option>`).join('');
    body = `<div class="two"><div class="panel"><h3>Add a cultivator</h3><form data-form="cult"><label>Name<input name="name" required></label><label>Country<input name="country"></label><label>Region<input name="region"></label><label>Founded (year)<input name="year" type="number" min="1900" max="2100"></label><label>Operations<input name="ops"></label><label>Description<textarea name="desc" rows="3"></textarea></label><button class="btn">Add cultivator</button></form></div>
<div class="panel"><h3>Add a product</h3><form data-form="prod"><label>Name<input name="name" required></label><label>Cultivator<select name="cult" required>${opt(S.cults, c => c.name)}</select></label><label>Format<select name="fmt" required>${opt(S.formats, f => f.name)}</select></label><label>Strain (optional)<input name="strain"></label><label>THC value and unit<span class="row" style="margin:0"><input name="thc" type="number" step="any" placeholder="22"><input name="thcu" placeholder="% or mg/ml"></span></label><label>CBD value and unit<span class="row" style="margin:0"><input name="cbd" type="number" step="any" placeholder="1"><input name="cbdu" placeholder="% or mg/ml"></span></label><label>Specification source<select name="src"><option value="manufacturer">Manufacturer data</option><option value="coa">Certificate of analysis</option><option value="admin">STRAINZ</option></select></label><label>Source reference (link or document)<input name="ref"></label><details><summary>Add a published price (optional)</summary><label>Price (£)<input name="price" type="number" step="0.01" min="0" placeholder="e.g. 85.00"></label><label>Pack size and unit<span class="row" style="margin:0"><input name="pack" type="number" step="any" placeholder="10"><input name="packu" placeholder="g, ml or pastilles"></span></label><label>Where the price came from<input name="psrc" placeholder="e.g. Published list price, [pharmacy or manufacturer]"></label><label>Date checked<input name="pdate" type="date"></label></details><label class="chk"><input type="checkbox" name="pub"> Publish now</label><button class="btn">Add product</button></form></div></div>
<h3 style="margin:28px 0 10px">All products</h3>${ps.map(p => `<div class="item" style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><span><b>${esc(p.name)}</b> <span class="mu">${esc(p.cultivators.name)} · ${esc(p.status)}</span></span><span class="row" style="margin:0"><button class="btn s o" data-a="priceM" data-id="${esc(p.id)}" data-n="${esc(p.name)}">Update price</button><button class="btn s o" data-a="pubToggle" data-id="${esc(p.id)}" data-s="${p.status === 'published' ? 'draft' : 'published'}">${p.status === 'published' ? 'Unpublish' : 'Publish'}</button></span></div>`).join('') || '<p class="mu">No products yet.</p>'}`;
  } else if (S.tab === 'inbox') {
    const [m, rp] = await Promise.all([q(sb.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(50)), q(sb.from('reports').select('id,reason,status,created_at,reviews(body,products(name))').order('created_at', { ascending: false }).limit(50))]);
    body = `<h3>Reported content</h3>${rp.map(r => `<div class="item"><b>${esc(r.reviews && r.reviews.products ? r.reviews.products.name : '')}</b> <span class="mu">${fmtD(r.created_at)} · ${esc(r.status)}</span><p>Reason: ${esc(r.reason || 'none given')}</p><p class="mu">${esc(r.reviews ? r.reviews.body : '')}</p>${r.status === 'open' ? `<button class="btn s o" data-a="done" data-t="reports" data-id="${esc(r.id)}">Mark done</button>` : ''}</div>`).join('') || '<p class="mu">None.</p>'}<h3 style="margin-top:24px">Messages</h3>${m.map(r => `<div class="item"><b>${esc(r.kind)}</b> · ${esc(r.name || '')} · <a href="mailto:${esc(r.email)}">${esc(r.email)}</a> <span class="mu">${fmtD(r.created_at)} · ${esc(r.status)}</span><p>${esc(r.message)}</p>${r.status === 'new' ? `<button class="btn s o" data-a="done" data-t="contact_messages" data-id="${esc(r.id)}">Mark done</button>` : ''}</div>`).join('') || '<p class="mu">None.</p>'}`;
  } else {
    const t = await q(sb.from('moderation_terms').select('term').order('term'));
    body = `<p class="mu">Reviews containing these words, or links, emails, phone numbers or prices, are moved to the top of the queue with the reason shown. Every review is still checked by a person.</p><form data-form="term" class="row" style="margin:0 0 16px"><input name="term" placeholder="Add a word or phrase" style="max-width:280px"><button class="btn s">Add</button></form><div>${t.map(x => `<span class="flag" style="background:var(--sg);color:var(--ink)">${esc(x.term)} <button class="lk" data-a="termDel" data-t="${esc(x.term)}" aria-label="Remove ${esc(x.term)}">×</button></span>`).join('')}</div>`;
  }
  return `<section><div class="wrap"><h2>Admin</h2><div class="adm">${tabs.map(([k, t]) => `<a href="#/admin" class="${S.tab === k ? 'on' : ''}" data-a="tab" data-k="${k}">${t}</a>`).join('')}</div>${body}</div></section>`;
}

/* ---------- router ---------- */
const R = [[/^\/?$/, home], [/^\/explore$/, explore], [/^\/product\/([\w-]+)$/, product], [/^\/strain\/([\w-]+)$/, strain], [/^\/trending$/, trending], [/^\/cultivators$/, cultivators], [/^\/cultivator\/([\w-]+)$/, cultivator], [/^\/compare(?:\/([\w,-]+))?$/, compare], [/^\/account$/, account], [/^\/my-reviews$/, myReviews], [/^\/about$/, about], [/^\/(terms|privacy|cookies)$/, legal], [/^\/admin$/, admin]];
async function route(keep) {
  const h = location.hash.slice(1) || '/';
  if (/access_token|error_description|type=/.test(h)) return;
  const y = window.scrollY, app = $('#app');
  const m = R.map(([re, fn]) => [re.exec(h.split('?')[0]), fn]).find(x => x[0]);
  try { if (!keep) app.innerHTML = '<div class="wrap load">Loading…</div>'; app.innerHTML = m ? await m[1](...m[0].slice(1)) : empty('Page not found.', ['#/', 'Go home']); } catch (e) { console.error(e); app.innerHTML = empty('Something went wrong loading this page. Please refresh.'); }
  renderChrome(); window.scrollTo(0, keep ? y : 0);
}

/* ---------- sign up and log in ---------- */
function authModal(mode, note) {
  const up = mode === 'up';
  modal(`<h2>${up ? 'Join STRAINZ' : 'Log in'}</h2>${note ? `<p class="mu">${esc(note)}</p>` : ''}<form data-form="auth" data-mode="${mode}" novalidate>${up ? '<label>Anonymous username<input name="user" autocomplete="off" placeholder="e.g. green_otter"></label>' : ''}<label>Email address<input name="email" type="email" autocomplete="email"></label><label>Password${up ? ' (8+ characters)' : ''}<input name="pw" type="password" autocomplete="${up ? 'new-password' : 'current-password'}"></label>${up ? '<label class="chk"><input type="checkbox" name="terms"> <span>I am 18 or over, I accept the <a href="#/terms" data-a="close">Terms</a> and I have read the <a href="#/privacy" data-a="close">Privacy notice</a>.</span></label>' : ''}<p id="ae" class="err" role="alert"></p><button class="btn wide">${up ? 'Create account' : 'Log in'}</button></form><p class="mu">${up ? 'Already a member?' : 'New here?'} <button class="lk" data-a="auth" data-mode="${up ? 'in' : 'up'}">${up ? 'Log in' : 'Sign up'}</button>${up ? '' : ' · <button class="lk" data-a="forgot">Forgot password?</button>'}</p>`);
}
F.auth = async (f, d) => {
  const mode = f.dataset.mode, email = (d.get('email') || '').trim().toLowerCase(), pw = d.get('pw') || '', err = m => { $('#ae').textContent = m; };
  if (!okMail(email)) return err('Please enter a valid email address, like name@example.com.');
  const btn = f.querySelector('button'); btn.disabled = true;
  try {
    if (mode === 'in') {
      const { error } = await sb.auth.signInWithPassword({ email, password: pw });
      if (error) { btn.disabled = false; return err(/confirm/i.test(error.message) ? 'Please confirm your email first. Check your inbox for the link.' : 'Email or password is incorrect.'); }
      closeM(); toast('Signed in'); return;
    }
    const user = (d.get('user') || '').trim();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(user)) { btn.disabled = false; return err('Username: 3 to 20 letters, numbers or underscores. Please do not use your real name.'); }
    if (pw.length < 8) { btn.disabled = false; return err('Password must be at least 8 characters.'); }
    if (!d.get('terms')) { btn.disabled = false; return err('Please confirm you are 18+ and accept the Terms and Privacy notice.'); }
    const av = await sb.rpc('username_available', { p_name: user });
    if (av.error || !av.data) { btn.disabled = false; return err('That username is taken. Try another.'); }
    const { error } = await sb.auth.signUp({ email, password: pw, options: { data: { username: user }, emailRedirectTo: location.origin + location.pathname } });
    if (error) { btn.disabled = false; return err('We could not create that account. Please check your details and try again.'); }
    modal(`<h2>Check your inbox</h2><p>If this email address can be used, we have sent a confirmation link to <b>${esc(email)}</b>. Your account is activated when you click it.</p><p class="mu">Nothing arrived? Check spam, or try again in a few minutes.</p>`);
  } catch (e) { btn.disabled = false; err('Something went wrong. Please try again.'); }
};
A.auth = d => authModal(d.mode || 'up');
A.forgot = async () => { const e = (($('form[data-form=auth] [name=email]') || {}).value || '').trim().toLowerCase(); if (!okMail(e)) { $('#ae').textContent = 'Enter your email above first.'; return; } await sb.auth.resetPasswordForEmail(e, { redirectTo: location.origin + location.pathname }); closeM(); toast('If that email has an account, a reset link is on its way.'); };
A.logout = async () => { await sb.auth.signOut(); location.hash = '#/'; toast('Logged out'); };

/* ---------- actions ---------- */
A.close = closeM; A.closeBg = (d, el, e) => { if (e.target === el) closeM(); };
A.fmt = d => { S.ex = { ...S.ex, fmt: d.f, q: '', cult: '', min: 0 }; };
A.formula = () => setTimeout(() => { const e = $('#formula'); if (e) e.scrollIntoView(); }, 150);
A.clearEx = () => { S.ex = { q: '', fmt: '', cult: '', min: 0, sort: 'reviews' }; route(true); };
A.tab = d => { S.tab = d.k; route(); };
A.cmp = d => { const i = S.cmp.indexOf(d.id); if (i >= 0) S.cmp.splice(i, 1); else if (S.cmp.length < 4) S.cmp.push(d.id); else return toast('You can compare up to four products.'); route(true); };
A.share = async () => { const s = S.cmp.map(id => (S.products.find(p => p.id === id) || {}).slug).join(','); const u = `${location.origin}${location.pathname}#/compare/${s}`; try { await navigator.clipboard.writeText(u); toast('Link copied'); } catch { prompt('Copy this link', u); } };
A.cookies = () => cookieSet();
function ensureConsent(purpose) {
  if (S.consents.has(purpose)) return Promise.resolve(true);
  const txt = purpose === 'health_data_lists' ? 'Saving products or marking them as tried can reveal that you use prescribed cannabis, which is health-related information. We store your lists privately and never show them publicly. Do you agree to us storing them?' : 'Reported experiences are sensitive health information. We store them with your review and show them only as combined statistics once at least 5 people have answered. Do you agree?';
  return new Promise(res => { S._cres = res; modal(`<h2>Your consent</h2><p>${txt}</p><p class="mu">You can withdraw this at any time from your account page, and we will delete the related data. See the <a href="#/privacy" data-a="close">Privacy notice</a>.</p><div class="row"><button class="btn" data-a="consentYes" data-p="${purpose}">I agree</button><button class="btn o" data-a="consentNo">Not now</button></div>`); });
}
A.consentYes = async d => { try { await q(sb.from('consents').insert({ user_id: S.user.id, purpose: d.p, policy_version: '0.1' })); S.consents.add(d.p); closeM(); if (S._cres) S._cres(true); } catch (e) { fail(e); if (S._cres) S._cres(false); } };
A.consentNo = () => { closeM(); if (S._cres) S._cres(false); };
A.fav = async d => {
  if (needLogin('Log in to save favourites.')) return; if (!(await ensureConsent('health_data_lists'))) return;
  try { if (S.favs.has(d.id)) { await q(sb.from('favourites').delete().eq('product_id', d.id).eq('user_id', S.user.id)); S.favs.delete(d.id); } else { await q(sb.from('favourites').insert({ user_id: S.user.id, product_id: d.id })); S.favs.add(d.id); } route(true); } catch (e) { fail(e); }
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
    if (last && addMonths(last, 3) > new Date()) { modal(`<h2>Review again later</h2><p>You reviewed <b>${esc(p.name)}</b> on ${fmtD(last)}. You can review the same product once every 3 months, so you can next review it on <b>${fmtD(addMonths(last, 3))}</b>.</p><button class="btn" data-a="close">OK</button>`); return; }
  } catch (e) { fail(e); return; }
  modal(`<h2>Review ${esc(p.name)}</h2><form data-form="review" data-pid="${esc(p.id)}" novalidate><div class="stin" role="radiogroup" aria-label="Star rating">${[5, 4, 3, 2, 1].map(i => `<input type="radio" name="rating" id="r${i}" value="${i}"><label for="r${i}" title="${i} star${i > 1 ? 's' : ''}">★</label>`).join('')}</div><label>Your review (optional)<textarea name="body" rows="4" maxlength="2000" placeholder="Describe your own experience. Please don't include names, contact details, prices or where to get it."></textarea></label><details><summary>Add reported experiences (optional)</summary><p class="mu">This is sensitive health information. It is shown only as combined statistics, once at least 5 people have answered.</p>${S.effects.map(e => `<label class="efrow"><span>${esc(e.label)}</span><select name="fx_${esc(e.key)}"><option value="">Skip</option><option value="not_experienced">Not experienced</option><option value="1">Mild</option><option value="2">Moderate</option><option value="3">Strong</option><option value="prefer_not_to_say">Prefer not to say</option></select></label>`).join('')}<label class="chk"><input type="checkbox" name="fxc"> <span>I give my explicit consent for STRAINZ to store these answers and show them as combined statistics. I can withdraw this later.</span></label></details><label>Add one photo (optional)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label><p class="mu">Photos should show the product only: no people, screens, labels with personal details or documents. A person checks every photo before it appears.</p><p id="re" class="err" role="alert"></p><button class="btn wide">Submit for moderation</button></form>`);
};
/* Re-drawing the photo on a canvas creates a brand-new file, which drops GPS, EXIF, device data and the original filename. */
function reencode(file) { return new Promise((res, rej) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', 0.85); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('read')); }; im.src = u; }); }
F.review = async (f, d) => {
  const pid = f.dataset.pid, rating = +d.get('rating'), err = m => { $('#re').textContent = m; };
  if (!rating) return err('Please choose a star rating.');
  const fx = []; S.effects.forEach(e => { const v = d.get('fx_' + e.key); if (!v) return; fx.push(['1', '2', '3'].includes(v) ? { key: e.key, state: 'answered', level: +v } : { key: e.key, state: v }); });
  if (fx.length && !d.get('fxc')) return err('Please tick the consent box to share reported experiences.');
  const body = (d.get('body') || '').trim(), file = d.get('photo');
  if (file && file.size && (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 15e6)) return err('Photos must be JPEG, PNG or WebP and under 15 MB.');
  const btn = f.querySelector('button.btn'); btn.disabled = true;
  try {
    if (fx.length && !S.consents.has('health_data_effects')) { await q(sb.from('consents').insert({ user_id: S.user.id, purpose: 'health_data_effects', policy_version: '0.1' })); S.consents.add('health_data_effects'); }
    const rid = await q(sb.rpc('submit_review', { p_product: pid, p_rating: rating, p_body: body, p_effects: fx }));
    let note = 'Thanks. Your review is awaiting moderation.';
    if (file && file.size) {
      try { const blob = await reencode(file), path = `${S.user.id}/${crypto.randomUUID()}.jpg`; const up = await sb.storage.from('photos-private').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error; await q(sb.from('product_images').insert({ product_id: pid, review_id: rid, user_id: S.user.id, storage_path: path })); note += ' A person will check your photo before it appears.'; } catch (e2) { console.error(e2); note += ' Your photo could not be uploaded.'; }
    }
    closeM(); toast(note); await refresh(); route(true);
  } catch (e) { btn.disabled = false; err(/review_cooldown/.test(e.message) ? 'You can review this product once every 3 months.' : /consent_required/.test(e.message) ? 'Consent is needed to share reported experiences.' : 'Something went wrong. Please try again.'); }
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
  } catch (e) { btn.disabled = false; err('We could not send that. Please try again.'); }
};
A.report = d => { if (needLogin('Log in to report a review.')) return; modal(`<h2>Report this review</h2><form data-form="report" data-id="${esc(d.id)}"><label>What is wrong with it?<textarea name="reason" rows="3" maxlength="500"></textarea></label><button class="btn wide">Send report</button></form>`); };
F.report = async (f, d) => { try { await q(sb.from('reports').insert({ review_id: f.dataset.id, reporter: S.user.id, reason: (d.get('reason') || '').slice(0, 500) })); closeM(); toast('Thanks. A moderator will look at it.'); } catch (e) { fail(e); } };
F.contact = async (f, d) => {
  const email = (d.get('email') || '').trim(), msg = (d.get('message') || '').trim(), err = m => { $('#ce').textContent = m; };
  if (!okMail(email.toLowerCase())) return err('Please enter a valid email address.'); if (msg.length < 5) return err('Please write a short message.');
  try { await q(sb.from('contact_messages').insert({ kind: d.get('kind'), name: (d.get('name') || '').trim() || null, email, message: msg })); f.parentElement.innerHTML = '<h3 style="font-size:24px">Message sent</h3><p>Thanks. We will reply by email.</p>'; } catch (e) { err('We could not send that. Please try again.'); }
};
F.hsearch = (f, d) => { S.ex = { ...S.ex, q: (d.get('q') || '').trim(), fmt: '', cult: '', min: 0 }; location.hash = '#/explore'; };
I.hs = el => { const v = el.value.trim().toLowerCase(), box = $('#sug'); if (!v) { box.innerHTML = ''; return; } const m = []; S.products.forEach(p => { if (p.name.toLowerCase().includes(v) && !(isFlower(p) && p.strain_name.toLowerCase().includes(v))) m.push([p.name, 'Product', `#/product/${p.slug}`]); if (p.strain_name && p.strain_name.toLowerCase().includes(v)) { const h = isFlower(p) ? `#/strain/${p.strain_slug}` : `#/product/${p.slug}`; if (!m.some(x => x[2] === h)) m.push([p.strain_name, isFlower(p) ? 'Strain' : `Strain · ${p.format_name}`, h]); } }); S.cults.forEach(c => { if (c.name.toLowerCase().includes(v)) m.push([c.name, 'Cultivator', `#/cultivator/${c.slug}`]); }); box.innerHTML = `<div class="sug">${m.slice(0, 8).map(x => `<a href="${esc(x[2])}">${esc(x[0])}<small>${x[1]}</small></a>`).join('')}${m.length ? '' : '<a href="#/explore">No matches yet<small>Browse all</small></a>'}<button type="button" data-a="suggest" data-name="${esc(el.value.trim())}"><span>Can't find it? Suggest “${esc(el.value.trim())}”</span><small>Suggest</small></button></div>`; };
I.exq = el => { S.ex.q = el.value; $('#exl').innerHTML = exList(); };
CH.exfmt = el => { S.ex.fmt = el.value; $('#exl').innerHTML = exList(); }; CH.excult = el => { S.ex.cult = el.value; $('#exl').innerHTML = exList(); }; CH.exmin = el => { S.ex.min = +el.value; $('#exl').innerHTML = exList(); }; CH.exsort = el => { S.ex.sort = el.value; $('#exl').innerHTML = exList(); };

/* ---------- your account and data ---------- */
A.withdrawReview = d => modal(`<h2>Withdraw this review?</h2><p>It will be removed from the site and its text deleted. Any points for it are removed. Because of the 3-month rule, you still won't be able to review this product again until 3 months after you first reviewed it.</p><div class="row"><button class="btn" data-a="withdrawYes" data-id="${esc(d.id)}">Withdraw</button><button class="btn o" data-a="close">Cancel</button></div>`);
A.withdrawYes = async d => { try { await q(sb.rpc('withdraw_my_review', { p_review: d.id })); closeM(); await refresh(); toast('Review withdrawn'); route(true); } catch (e) { fail(e); } };
A.withdraw = async d => { try { await q(sb.rpc('withdraw_consent', { p_purpose: d.p })); await refresh(); toast('Consent withdrawn and related data deleted'); route(true); } catch (e) { fail(e); } };
A.export = async () => { try { const [a, b, c, e, f, g] = await Promise.all([q(sb.from('profiles').select('*').eq('id', S.user.id)), q(sb.from('reviews').select('*').eq('user_id', S.user.id)), q(sb.from('favourites').select('*')), q(sb.from('tried_products').select('*')), q(sb.from('points_ledger').select('*')), q(sb.from('consents').select('*'))]); const blob = new Blob([JSON.stringify({ email: S.user.email, profile: a, reviews: b, favourites: c, tried: e, points: f, consents: g }, null, 2)], { type: 'application/json' }), u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = 'strainz-my-data.json'; l.click(); URL.revokeObjectURL(u); } catch (e) { fail(e); } };
A.delAcct = () => modal('<h2>Delete your account</h2><p>This removes your login, username, lists and points. Choose what happens to your reviews:</p><form data-form="delete"><label class="chk"><input type="radio" name="keep" value="1" checked> Keep my reviews, with no username attached</label><label class="chk"><input type="radio" name="keep" value="0"> Delete my reviews too</label><p class="err">This cannot be undone.</p><button class="btn wide">Delete my account</button></form>');
F.delete = async (f, d) => { try { const { data: imgs } = await sb.from('product_images').select('storage_path').eq('user_id', S.user.id).eq('status', 'pending'); if (imgs && imgs.length) await sb.storage.from('photos-private').remove(imgs.map(i => i.storage_path)); await q(sb.rpc('delete_my_account', { p_keep_reviews: d.get('keep') === '1' })); await sb.auth.signOut(); closeM(); location.hash = '#/'; toast('Your account has been deleted'); } catch (e) { fail(e); } };

/* ---------- moderator actions ---------- */
A.decide = async d => { try { await q(sb.from('reviews').update({ status: d.s }).eq('id', d.id)); route(true); toast(d.s === 'approved' ? 'Approved' : 'Rejected'); } catch (e) { fail(e); } };
A.imgOk = async d => {
  try {
    const dl = await sb.storage.from('photos-private').download(d.path); if (dl.error) throw dl.error;
    const up = await sb.storage.from('photos-public').upload(d.path, dl.data, { contentType: 'image/jpeg', upsert: true }); if (up.error) throw up.error;
    const r = await sb.rpc('approve_image', { p_image: d.id }); if (r.error) { await sb.storage.from('photos-public').remove([d.path]); throw r.error; }
    await sb.storage.from('photos-private').remove([d.path]); await loadCatalogue(); route(true); toast('Photo approved');
  } catch (e) { fail(e); }
};
A.imgNo = async d => { try { const path = await q(sb.rpc('reject_image', { p_image: d.id })); if (path) await sb.storage.from('photos-private').remove([path]); route(true); toast('Photo rejected and deleted'); } catch (e) { fail(e); } };
const today = () => new Date().toISOString().slice(0, 10);
const priceRow = (pid, d) => ({ product_id: pid, price_pence: Math.round(Number(d.get('price')) * 100), pack_size: d.get('pack') ? Number(d.get('pack')) : null, pack_unit: (d.get('packu') || '').trim() || null, source: (d.get('psrc') || '').trim() || 'Published price', source_ref: (d.get('pref') || '').trim() || null, checked_on: d.get('pdate') || today() });
A.priceM = d => modal(`<h2>Update price</h2><p class="mu">${esc(d.n)}. Each update is kept as history; the newest one is shown on the site with its date.</p><form data-form="price" data-id="${esc(d.id)}" novalidate><label>Price (£)<input name="price" type="number" step="0.01" min="0"></label><label>Pack size and unit<span class="row" style="margin:0"><input name="pack" type="number" step="any" placeholder="10"><input name="packu" placeholder="g, ml or pastilles"></span></label><label>Where the price came from<input name="psrc" placeholder="e.g. Published list price, [pharmacy or manufacturer]"></label><label>Link or reference (optional)<input name="pref"></label><label>Date checked<input name="pdate" type="date" value="${today()}"></label><p id="pe" class="err" role="alert"></p><button class="btn wide">Save price</button></form>`);
F.price = async (f, d) => { const v = Number(d.get('price')); if (!(v > 0)) { $('#pe').textContent = 'Enter a price above £0.'; return; } if ((d.get('psrc') || '').trim().length < 2) { $('#pe').textContent = 'Say where the price came from.'; return; } try { await q(sb.from('product_prices').insert(priceRow(f.dataset.id, d))); closeM(); await loadCatalogue(); toast('Price saved'); route(true); } catch (e) { fail(e); } };
A.reqSet = async d => { try { await q(sb.from('product_requests').update({ status: d.s }).eq('id', d.id)); route(true); } catch (e) { fail(e); } };
A.pubToggle = async d => { try { await q(sb.from('products').update({ status: d.s }).eq('id', d.id)); await loadCatalogue(); route(true); } catch (e) { fail(e); } };
A.done = async d => { try { await q(sb.from(d.t).update({ status: d.t === 'reports' ? 'closed' : 'done' }).eq('id', d.id)); route(true); } catch (e) { fail(e); } };
A.termDel = async d => { try { await q(sb.from('moderation_terms').delete().eq('term', d.t)); route(true); } catch (e) { fail(e); } };
F.term = async (f, d) => { const t = (d.get('term') || '').trim().toLowerCase(); if (!t) return; try { await q(sb.from('moderation_terms').upsert({ term: t })); route(true); } catch (e) { fail(e); } };
F.cult = async (f, d) => { try { const name = d.get('name').trim(); await q(sb.from('cultivators').insert({ name, slug: slugify(name), country: d.get('country') || null, region: d.get('region') || null, founded_year: d.get('year') ? +d.get('year') : null, operations: d.get('ops') || null, description: d.get('desc') || null })); await loadCatalogue(); toast('Cultivator added'); route(true); } catch (e) { fail(e); } };
F.prod = async (f, d) => {
  try {
    const name = d.get('name').trim(); let sid = null; const sn = (d.get('strain') || '').trim();
    if (sn) { const s = await q(sb.from('strains').upsert({ name: sn, slug: slugify(sn) }, { onConflict: 'slug' }).select('id').single()); sid = s.id; }
    const c = S.cults.find(x => x.id === d.get('cult'));
    const p = await q(sb.from('products').insert({ name, slug: slugify(`${name}-${c ? c.name : ''}`), cultivator_id: d.get('cult'), format_id: d.get('fmt'), strain_id: sid, status: d.get('pub') ? 'published' : 'draft' }).select('id').single());
    const specs = [['thc', 'thc', 'thcu'], ['cbd', 'cbd', 'cbdu']].filter(x => d.get(x[1]) !== '').map(x => ({ product_id: p.id, spec_key: x[0], value_numeric: +d.get(x[1]), unit: (d.get(x[2]) || '').trim() || null, source: d.get('src'), source_ref: d.get('ref') || null }));
    if (specs.length) await q(sb.from('product_specs').insert(specs));
    if (d.get('price')) await q(sb.from('product_prices').insert(priceRow(p.id, d)));
    await loadCatalogue(); toast('Product added'); route(true);
  } catch (e) { fail(e); }
};

/* ---------- cookies and age check ---------- */
let CK = store.get('strainz_consent');
const saveCK = v => { CK = v; store.set('strainz_consent', v); const b = $('#cb'); if (b) b.remove(); };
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
document.addEventListener('input', e => { const el = e.target.closest('[data-input]'); if (el && I[el.dataset.input]) I[el.dataset.input](el); });
document.addEventListener('change', e => { const el = e.target.closest('[data-change]'); if (el && CH[el.dataset.change]) CH[el.dataset.change](el); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#overlay').innerHTML) closeM(); });
window.addEventListener('hashchange', () => route());

/* ---------- start ---------- */
async function boot() {
  renderChrome();
  if (!OK || !sb) { $('#app').innerHTML = '<section><div class="wrap"><div class="panel"><h2>Almost there</h2><p>This site is not connected to a database yet. Open <code>config.js</code>, paste in your Supabase project URL and anon key, and reload. See SETUP.md.</p></div></div></section>'; return; }
  const { data } = await sb.auth.getSession(); S.session = data.session;
  sb.auth.onAuthStateChange((ev, session) => { S.session = session; setTimeout(async () => { await loadMe(); renderChrome(); if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') { if (/access_token|type=/.test(location.hash)) history.replaceState(null, '', '#/'); route(true); } }, 0); });
  try { await Promise.all([loadCatalogue(), loadMe()]); } catch (e) { console.error(e); $('#app').innerHTML = empty('We could not load the site data. Check that supabase/schema.sql has been run (see SETUP.md).'); return; }
  renderChrome(); ageGate(); route();
}
boot();
if (window.__STRAINZ_TEST__) window.__STRAINZ_TEST__({ S, A, F, I, CH, R, bay, gMean, okMail, esc, slugify, route });
})();
