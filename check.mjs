// Checks the built site in _site/. Run after `node build.mjs`.
//   node check.mjs             internal links, images, metadata, JSON-LD
//   node check.mjs --external  also requests every external link
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const OUT = '_site';
const site = JSON.parse(readFileSync('content/site.json', 'utf8'));
const origin = (site.customDomain ? `https://${site.customDomain}` : site.url).replace(/\/$/, '');
const base = new URL(origin).pathname.replace(/\/$/, '');

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const pages = walk(OUT).filter((f) => f.endsWith('.html'));
const failures = [];
const check = (cond, msg) => { if (!cond) failures.push(msg); };
const external = new Set();

for (const file of pages) {
  const html = readFileSync(file, 'utf8');
  const is404 = file.endsWith('404.html');
  check((html.match(/<h1[\s>]/g) ?? []).length === 1, `${file}: needs exactly one <h1>`);
  check(/<title>[^<]+<\/title>/.test(html), `${file}: missing <title>`);
  check(/<meta name="description" content="[^"]{50,}"/.test(html), `${file}: description missing or short`);
  if (!is404) {
    check(new RegExp(`<link rel="canonical" href="${origin}/`).test(html), `${file}: canonical must be absolute on ${origin}`);
    check(/<meta property="og:image" content="https:\/\//.test(html), `${file}: og:image must be absolute`);
  }

  for (const [, attr, url] of html.matchAll(/\s(href|src)="([^"]+)"/g)) {
    if (/^https?:\/\//.test(url)) { if (attr === "href" && !url.startsWith(origin)) external.add(url); continue; }
    if (url.startsWith('mailto:')) continue;
    const path = url.replace(/#.*$/, '').slice(base.length) || '/';
    const target = join(OUT, path.endsWith('/') ? `${path}index.html` : path);
    check(existsSync(target), `${file}: broken internal ${attr} ${url}`);
  }
  for (const [, tag] of html.matchAll(/(<img\b[^>]*>)/g)) {
    check(/\salt="[^"]+"/.test(tag) && /\swidth="\d+"/.test(tag) && /\sheight="\d+"/.test(tag), `${file}: img needs alt/width/height: ${tag.slice(0, 80)}`);
  }

  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let ld;
    try { ld = JSON.parse(json); } catch (e) { check(false, `${file}: JSON-LD does not parse: ${e.message}`); continue; }
    check(ld['@context'] === 'https://schema.org', `${file}: JSON-LD @context`);
    if (ld['@type'] === 'ProfilePage') {
      const p = ld.mainEntity;
      check(p?.['@type'] === 'Person', 'ProfilePage.mainEntity must be a Person');
      check(p?.name === site.person.name, 'Person.name must match site.json');
      check(p?.['@id'] === `${origin}/#person`, 'Person @id must be stable');
      check(/^https:\/\//.test(p?.image?.url ?? ''), 'Person.image must be an absolute URL');
      check(Array.isArray(p?.sameAs) && p.sameAs.length > 0, 'Person.sameAs required');
      check(/^\d{4}-\d{2}-\d{2}/.test(ld.dateModified ?? ''), 'ProfilePage.dateModified required');
    }
  }
}

// Home: name is both <title> and <h1>.
const home = readFileSync(join(OUT, 'index.html'), 'utf8');
check(home.includes(`<title>${site.person.name}</title>`), 'home <title> must be the full name');
check(new RegExp(`<h1[^>]*>${site.person.name}</h1>`).test(home), 'home <h1> must be the full name');

// Sitemap and robots.
const sitemap = readFileSync(join(OUT, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
check(locs.length === pages.length - 1, `sitemap has ${locs.length} URLs, expected ${pages.length - 1}`);
locs.forEach((u) => check(u.startsWith(`${origin}/`), `sitemap URL off-origin: ${u}`));
check(readFileSync(join(OUT, 'robots.txt'), 'utf8').includes(`Sitemap: ${origin}/sitemap.xml`), 'robots.txt must point to sitemap');

if (process.argv.includes('--external')) {
  // LinkedIn answers bots with 999; treat it as "unverifiable", not broken.
  // One retry: doi.org and other resolvers return a transient 5xx often enough
  // that a single attempt reports links as broken when they are not.
  const hit = async (url) => {
    try {
      const res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (link-check)' }, signal: AbortSignal.timeout(20000) });
      return res.status;
    } catch (e) { return `error: ${e.cause?.code ?? e.message}`; }
  };
  const results = await Promise.all([...external].map(async (url) => {
    let status = await hit(url);
    const transient = typeof status === 'string' || status >= 500 || status === 429;
    if (transient) {
      await new Promise((r) => setTimeout(r, 2500));
      status = await hit(url);
    }
    return [url, status];
  }));
  for (const [url, status] of results) {
    // Any 2xx counts: NCBI answers scripted requests with 203.
    // Sites that refuse scripted requests but serve people normally.
  const refusesBots =
    (url.includes('linkedin.com') && status === 999) ||
    (url.includes('scholar.google.com') && status === 403);
  const ok = (status >= 200 && status < 300) || refusesBots;
    // Some servers send an incomplete certificate chain: browsers repair it, Node can't. Warn only.
    if (String(status).includes('UNABLE_TO_GET_ISSUER_CERT')) console.warn(`warning (check in a browser): ${url}`);
    else if (!ok) failures.push(`external ${status}: ${url}`);
  }
  console.log(`Checked ${results.length} external links.`);
}

assert.equal(failures.length, 0, `\n${failures.join('\n')}`);
console.log(`OK: ${pages.length} pages, ${locs.length} sitemap URLs.`);
