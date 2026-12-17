/* STRAINZ search-engine pages (17 Dec 2026).
   Runs on Netlify at each deploy (netlify.toml: command = "node prerender.mjs").
   It reads the public catalogue from Supabase (same public key as config.js) and writes one plain HTML file per
   product, strain, grower and clinic page, plus the list pages, so search engines and AI tools can read every page
   without running JavaScript. Visitors get the same file; app.js then loads the live page over it as usual.
   If Supabase can't be reached, it writes nothing and the site works exactly as before. Never fails the deploy.
   Local test: DATA_FILE=data.json node prerender.mjs */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const SITE = 'https://strainz.uk';
const shell = readFileSync('index.html', 'utf8');
// app.html is the empty page shell that every other address falls back to (see _redirects). Keep it identical to
// index.html before index.html is replaced with the home page below.
writeFileSync('app.html', shell);
const cfg = readFileSync('config.js', 'utf8');
const URL_ = (cfg.match(/SUPABASE_URL:\s*'([^']+)'/) || [])[1];
const KEY = (cfg.match(/SUPABASE_ANON_KEY:\s*'([^']+)'/) || [])[1];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
const money = p => p == null ? null : p === 0 ? 'Free' : '£' + (p / 100).toFixed(p % 100 ? 2 : 0);

async function rows(table, select = '*', extra = '') {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${URL_}/rest/v1/${table}?select=${encodeURIComponent(select)}${extra}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Range: `${from}-${from + 999}`, 'Range-Unit': 'items' },
      signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`${table}: HTTP ${r.status}`);
    const b = await r.json(); out.push(...b); if (b.length < 1000) return out;
  }
}

async function load() {
  if (process.env.DATA_FILE) { const d = JSON.parse(readFileSync(process.env.DATA_FILE, 'utf8')); return d; }
  const [product_cards, strains, cultivators, clinic_cards, public_reviews] = await Promise.all([
    rows('product_cards', 'id,slug,name,cultivator_name,cultivator_slug,format_name,format_slug,strain_name,strain_slug,type,n,mean'),
    rows('strains', 'id,slug,name,description,aliases,popular_rank'),
    rows('cultivators', 'id,slug,name,description,country,website'),
    rows('clinic_cards', 'slug,name,overview,first_fee_pence,follow_fee_pence,sub_pence,sub_period,n,mean,website'),
    rows('public_reviews', 'product_id,rating,body,created_at,promo', '&order=created_at.desc')]);
  return { product_cards, strains, cultivators, clinic_cards, public_reviews };
}

function page(path, title, desc, body, ld) {
  const url = SITE + path, t = esc(title), d = esc(clip(desc, 160));
  let h = shell
    .replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${d}">\n<link rel="canonical" href="${url}">`)
    .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`)
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${t}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${d}">`)
    .replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${t}">`)
    .replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${d}">`)
    .replace(/<main id="app">[\s\S]*?<\/main>/, () => `<main id="app"><div class="wrap">${body}</div></main>`);
  if (ld) h = h.replace('</head>', () => `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n</head>`);
  const file = path === '/' ? './index.html' : '.' + path + '.html';
  mkdirSync(file.slice(0, file.lastIndexOf('/')), { recursive: true });
  writeFileSync(file, h);
}

const crumbs = list => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: list.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })) });
const a = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`;
const ul = items => items.length ? `<ul>${items.map(x => `<li>${x}</li>`).join('')}</ul>` : '';
const rating = (n, mean) => n ? `Rated ${Number(mean).toFixed(1)} out of 5 by ${n} UK patient${n === 1 ? '' : 's'}.` : 'No patient reviews yet. Be the first to review it.';
const FOOT = `<p>STRAINZ is an independent UK review site for prescribed medical cannabis. It does not sell, supply or prescribe anything, and nothing here is medical advice.</p>`;

function home(P, S, C, K) {
  const real = P.filter(p => p.cultivator_slug !== 'unknown-cultivator');
  const fmt = {}; for (const p of real) fmt[p.format_name] = (fmt[p.format_name] || 0) + 1;
  const top = real.filter(p => p.n > 0).sort((x, y) => y.n - x.n || y.mean - x.mean).slice(0, 10);
  const pop = S.filter(s => s.popular_rank).sort((x, y) => x.popular_rank - y.popular_rank).slice(0, 24);
  const kc = K.slice().sort((x, y) => (x.first_fee_pence ?? 1e9) - (y.first_fee_pence ?? 1e9));
  const body = `<h1>UK patient reviews of prescribed cannabis</h1>
<p>STRAINZ is a free, independent site where UK patients review the medical cannabis they have been prescribed. Read what other patients thought of a product before you ask your clinic for it, compare the same strain from different growers, and see what each clinic charges. STRAINZ does not sell, supply or prescribe anything, and no clinic or grower can pay to be listed higher. Every review and photo is checked by a person before it appears.</p>
<h2>What you can do on STRAINZ</h2>
<ul><li>${a('/explore', 'Explore')} ${real.length.toLocaleString('en-GB')} prescribed products from ${C.length} growers: ${Object.entries(fmt).sort((x, y) => y[1] - x[1]).map(([f, c]) => `${c.toLocaleString('en-GB')} ${esc(String(f).toLowerCase())}`).join(', ')}.</li>
<li>Rate a product you have been prescribed in a few seconds, then add a few words, taste and smell tags or a photo if you like: ${a('/rate', 'rate what you have been prescribed')}.</li>
<li>Compare up to four products side by side on ${a('/compare', 'Compare')}.</li>
<li>Browse ${a('/strains', `${S.length.toLocaleString('en-GB')} strains A to Z`)}, with every UK grower of each strain.</li>
<li>Compare the fees of ${a('/clinics', `${K.length} UK medical cannabis clinics`)}: first appointment, follow-ups and membership, taken from each clinic's own website.</li></ul>
<h2>Clinic fees at a glance</h2>
${ul(kc.map(k => `${a('/clinic/' + k.slug, k.name)}${k.first_fee_pence != null ? `: first appointment ${esc(money(k.first_fee_pence))}` : ''}${k.follow_fee_pence != null ? `, follow-ups ${esc(money(k.follow_fee_pence))}` : ''}`))}
${top.length ? `<h2>Most reviewed products</h2>${ul(top.map(p => `${a('/product/' + p.slug, p.name)}: ${Number(p.mean).toFixed(1)} out of 5 from ${p.n} review${p.n === 1 ? '' : 's'}`))}` : ''}
<h2>Popular strains</h2>${ul(pop.map(s => a('/strain/' + s.slug, s.name)))}
<h2>Growers</h2><p>${C.slice().sort((x, y) => x.name.localeCompare(y.name)).map(c => a('/cultivator/' + c.slug, c.name)).join(', ')}.</p>
<h2>How reviews work</h2>
<p>Anyone aged 18 or over in the UK can join with an anonymous username. You can review each product once a week, and a newer review replaces your older one in the ratings. Reviews describe a patient's own experience. They are not medical advice: always follow your prescriber's guidance. Read the ${a('/terms', 'Terms')}, ${a('/privacy', 'Privacy notice')} and ${a('/about', 'how STRAINZ works')}.</p>`;
  page('/', 'STRAINZ: UK patient reviews of prescribed cannabis', 'Independent patient reviews, photos and comparisons of prescribed medical cannabis products in the UK. STRAINZ does not sell or supply cannabis.', body,
    [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'STRAINZ', url: SITE + '/' },
     { '@context': 'https://schema.org', '@type': 'Organization', name: 'STRAINZ', url: SITE + '/', logo: SITE + '/icon-512.png', email: 'hello@strainz.uk' }]);
}

async function main() {
  if (!URL_ || !KEY) { console.log('prerender: no Supabase details in config.js, skipped'); return; }
  let d; try { d = await load(); } catch (e) { console.log('prerender: could not read Supabase, skipped:', e.message); return; }
  const P = d.product_cards || [], S = d.strains || [], C = (d.cultivators || []).filter(c => c.slug !== 'unknown-cultivator'), K = d.clinic_cards || [];
  const revBy = {}; for (const r of d.public_reviews || []) (revBy[r.product_id] ||= []).push(r);
  const byStrain = {}, byGrower = {}; for (const p of P) { (byStrain[p.strain_slug] ||= []).push(p); (byGrower[p.cultivator_slug] ||= []).push(p); }
  const pname = p => p.name;
  let n = 0;

  for (const p of P) {
    const g = p.cultivator_slug && p.cultivator_slug !== 'unknown-cultivator', rv = (revBy[p.id] || []).filter(r => (r.body || '').trim().length >= 20).slice(0, 5);
    const facts = [p.format_name, g ? `grown by ${a('/cultivator/' + p.cultivator_slug, p.cultivator_name)}` : null, p.strain_slug ? `strain ${a('/strain/' + p.strain_slug, p.strain_name)}` : null, p.type].filter(Boolean).join(' · ');
    const body = `<p>${a('/explore', 'Explore')} › ${esc(p.format_name || 'Product')}</p><h1>${esc(p.name)}</h1><p>${facts}</p><p>${rating(p.n, p.mean)}</p>`
      + (rv.length ? `<h2>What patients say</h2>${rv.map(r => `<blockquote><p>${esc(clip(r.body, 400))}</p><p>${r.rating} out of 5${r.promo ? ' · Entered in a STRAINZ promotion' : ''}</p></blockquote>`).join('')}` : '')
      + `<p>${a('/rate', 'Been prescribed this? Rate it')}</p>` + FOOT;
    page('/product/' + p.slug, `${clip(p.name, 52)} · STRAINZ`, `${p.name}: UK patient reviews and ratings${g ? ` of this ${String(p.format_name || '').toLowerCase()} from ${p.cultivator_name}` : ''} on STRAINZ, the independent review site that never sells anything.`,
      body, [crumbs([['STRAINZ', '/'], ['Explore', '/explore'], [p.name, '/product/' + p.slug]]),
        { '@context': 'https://schema.org', '@type': 'Product', name: p.name, url: SITE + '/product/' + p.slug, category: p.format_name, ...(g ? { brand: { '@type': 'Brand', name: p.cultivator_name } } : {}) }]);
    n++;
  }
  for (const s of S) {
    const ps = (byStrain[s.slug] || []).slice().sort((x, y) => (x.cultivator_slug === 'unknown-cultivator') - (y.cultivator_slug === 'unknown-cultivator') || x.name.localeCompare(y.name));
    const aka = (s.aliases || []).filter(Boolean);
    const body = `<p>${a('/strains', 'Strains A–Z')}</p><h1>${esc(s.name)}</h1>${aka.length ? `<p>Also known as ${esc(aka.join(', '))}.</p>` : ''}${s.description ? `<p>${esc(s.description)}</p>` : ''}`
      + `<h2>UK products of ${esc(s.name)}</h2>${ul(ps.map(p => a('/product/' + p.slug, pname(p))))}` + FOOT;
    page('/strain/' + s.slug, `${clip(s.name, 40)}: UK growers and patient reviews · STRAINZ`, `${s.name}: compare UK growers, patient reviews and taste notes on STRAINZ.${s.description ? ' ' + s.description : ''}`, body,
      crumbs([['STRAINZ', '/'], ['Strains', '/strains'], [s.name, '/strain/' + s.slug]]));
    n++;
  }
  for (const c of C) {
    const ps = (byGrower[c.slug] || []).slice().sort((x, y) => x.name.localeCompare(y.name));
    const body = `<p>${a('/cultivators', 'Growers')}</p><h1>${esc(c.name)}</h1>${c.country ? `<p>Based in ${esc(c.country)}.</p>` : ''}${c.description ? `<p>${esc(c.description)}</p>` : ''}`
      + `<h2>Products for UK patients</h2>${ul(ps.map(p => a('/product/' + p.slug, pname(p))))}` + FOOT;
    page('/cultivator/' + c.slug, `${clip(c.name, 40)}: UK products and patient reviews · STRAINZ`, `${c.name}: every product they grow for UK patients, with patient reviews on STRAINZ.`, body,
      crumbs([['STRAINZ', '/'], ['Growers', '/cultivators'], [c.name, '/cultivator/' + c.slug]]));
    n++;
  }
  for (const k of K) {
    const fees = [['First appointment', money(k.first_fee_pence)], ['Follow-up appointments', money(k.follow_fee_pence)], ['Membership', k.sub_pence != null ? `${money(k.sub_pence)}${k.sub_period ? ' a ' + k.sub_period : ''}` : null]].filter(x => x[1]);
    const body = `<p>${a('/clinics', 'Clinics')}</p><h1>${esc(k.name)}</h1>${k.overview ? `<p>${esc(k.overview)}</p>` : ''}<p>${rating(k.n, k.mean)}</p>`
      + (fees.length ? `<h2>Fees</h2>${ul(fees.map(([l, v]) => `${esc(l)}: ${esc(v)}`))}<p>Taken from the clinic's own website. Check with the clinic before you book.</p>` : '') + FOOT;
    page('/clinic/' + k.slug, `${clip(k.name, 40)}: fees and patient reviews · STRAINZ`, `${k.name}: fees, membership and patient reviews of this UK medical cannabis clinic on STRAINZ.`, body,
      crumbs([['STRAINZ', '/'], ['Clinics', '/clinics'], [k.name, '/clinic/' + k.slug]]));
    n++;
  }
  page('/strains', 'Strains A–Z · STRAINZ', 'Every cannabis strain prescribed in the UK, A to Z, with UK growers and patient reviews on STRAINZ.',
    `<h1>Strains A–Z</h1>${ul(S.slice().sort((x, y) => x.name.localeCompare(y.name)).map(s => a('/strain/' + s.slug, s.name)))}${FOOT}`, crumbs([['STRAINZ', '/'], ['Strains', '/strains']]));
  page('/cultivators', 'UK medical cannabis growers · STRAINZ', 'Every grower supplying prescribed medical cannabis to UK patients, with their products and patient reviews on STRAINZ.',
    `<h1>Growers</h1>${ul(C.slice().sort((x, y) => x.name.localeCompare(y.name)).map(c => a('/cultivator/' + c.slug, c.name)))}${FOOT}`, crumbs([['STRAINZ', '/'], ['Growers', '/cultivators']]));
  page('/clinics', 'UK medical cannabis clinics: fees compared · STRAINZ', 'Compare UK medical cannabis clinic fees side by side: first appointment, follow-ups and membership, with patient reviews on STRAINZ.',
    `<h1>UK medical cannabis clinics</h1>${ul(K.map(k => a('/clinic/' + k.slug, k.name) + (k.first_fee_pence != null ? ` · first appointment ${esc(money(k.first_fee_pence))}` : '')))}${FOOT}`, crumbs([['STRAINZ', '/'], ['Clinics', '/clinics']]));
  page('/explore', 'Explore prescribed medical cannabis products in the UK · STRAINZ', 'Search and filter every prescribed medical cannabis product listed in the UK: flower, oils, cartridges and more, with patient reviews.',
    `<h1>Explore products</h1>${ul(P.filter(p => p.cultivator_slug !== 'unknown-cultivator').sort((x, y) => x.name.localeCompare(y.name)).map(p => a('/product/' + p.slug, p.name)))}${FOOT}`, crumbs([['STRAINZ', '/'], ['Explore', '/explore']]));
  home(P, S, C, K);
  console.log(`prerender: wrote ${n + 5} pages`);
}
main().catch(e => console.log('prerender: stopped early, site unaffected:', e.message));
