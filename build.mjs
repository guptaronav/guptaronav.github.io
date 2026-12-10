// Static site generator. Node 18+, no dependencies.
// Reads content/*.json, writes _site/. Run: node build.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { join } from 'node:path';

const OUT = '_site';
const site = JSON.parse(readFileSync('content/site.json', 'utf8'));
const projects = JSON.parse(readFileSync('content/projects.json', 'utf8'));

// ---------- validation (fail fast on bad content) ----------
const SLUG = /^[a-z0-9-]+$/;
const isUrl = (u) => { try { return ['https:', 'http:'].includes(new URL(u).protocol); } catch { return false; } };
function validate() {
  const errors = [];
  const need = (cond, msg) => { if (!cond) errors.push(msg); };
  need(isUrl(site.url), 'site.url must be an absolute URL');
  need(site.person?.name && site.person?.description, 'person.name and person.description are required');
  site.person.sameAs.forEach((u) => need(isUrl(u), `bad sameAs URL: ${u}`));
  const seen = new Set();
  projects.forEach((p, i) => {
    need(SLUG.test(p.slug ?? ''), `project ${i}: slug must match ${SLUG}`);
    need(!seen.has(p.slug), `duplicate slug: ${p.slug}`); seen.add(p.slug);
    need(p.title && p.tag && p.summary, `project ${p.slug}: title, tag, summary required`);
    need(p.cover === null || (p.cover.src && p.cover.width && p.cover.height && p.cover.alt), `project ${p.slug}: cover needs src/width/height/alt`);
    (p.links ?? []).forEach((l) => need(isUrl(l.url), `project ${p.slug}: bad link ${l.url}`));
  });
  [...site.writing, ...site.research, ...site.recognition.items, ...site.recognition.press]
    .forEach((x) => need(isUrl(x.url), `bad URL: ${x.url}`));
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
}
validate();

// ---------- helpers ----------
const origin = (site.customDomain ? `https://${site.customDomain}` : site.url).replace(/\/$/, '');
const base = new URL(origin).pathname.replace(/\/$/, ''); // '' for a root site, '/repo' for a project site
const abs = (path) => origin + path;              // path always starts with '/'
const rel = (path) => base + path;
const asset = (p) => rel(`/assets/${p}`);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// JSON-LD inside <script>: escape '<' so content can never close the tag.
const ldjson = (obj) => JSON.stringify(obj, null, 2).replace(/</g, '\\u003c');
const fmtDate = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
const ext = (url) => `href="${esc(url)}" target="_blank" rel="noopener noreferrer"`;
const P = site.person;
const PERSON_ID = abs('/#person');

const ICONS = {
  github: '<path fill="currentColor" d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.85-2.34 4.7-4.57 4.94.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/>',
  linkedin: '<path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z"/>',
  orcid: '<path fill="currentColor" d="M12 0C5.37 0 0 5.37 0 12s5.37 12 12 12 12-5.37 12-12S18.63 0 12 0ZM7.37 18.5H5.63V7.9h1.74v10.6Zm-.87-11.9a1.07 1.07 0 1 1 0-2.14 1.07 1.07 0 0 1 0 2.14Zm4.1 11.9V7.9h4.1c3.9 0 5.62 2.5 5.62 5.3 0 3.05-2.38 5.3-5.6 5.3h-4.12Zm1.75-1.57h2.22c3.16 0 3.89-2.4 3.89-3.73 0-2.17-1.38-3.73-3.96-3.73h-2.15v7.46Z"/>',
  theme: '<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

// ---------- structured data ----------
const personLd = () => ({
  '@type': 'Person',
  '@id': PERSON_ID,
  name: P.name,
  givenName: P.givenName,
  familyName: P.familyName,
  url: abs('/'),
  description: P.description,
  jobTitle: P.jobTitle,
  image: { '@type': 'ImageObject', url: abs(`/assets/${P.headshot.src}`), width: P.headshot.width, height: P.headshot.height },
  affiliation: P.affiliation.map((o) => ({ '@type': o.type, name: o.name, url: o.url })),
  knowsAbout: P.knowsAbout,
  sameAs: P.sameAs,
});
const profilePageLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'ProfilePage',
  '@id': abs('/'),
  url: abs('/'),
  name: P.name,
  dateCreated: site.dateCreated,
  dateModified: site.dateModified,
  mainEntity: personLd(),
});
// Each publication as its own node, attributed to the same Person @id.
const articlesLd = () => site.research.map((r) => ({
  '@context': 'https://schema.org',
  '@type': 'ScholarlyArticle',
  headline: r.title,
  datePublished: r.date,
  isPartOf: { '@type': 'Periodical', name: r.venue.split(',')[0] },
  url: r.url,
  author: { '@id': PERSON_ID },
}));
const projectLd = (p) => ({
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  '@id': abs(`/projects/${p.slug}/`),
  url: abs(`/projects/${p.slug}/`),
  name: `${p.title} | ${P.name}`,
  description: p.summary,
  author: { '@id': PERSON_ID, '@type': 'Person', name: P.name, url: abs('/') },
  about: {
    '@type': 'CreativeWork',
    name: p.title,
    description: p.summary,
    ...(p.cover && { image: abs(`/assets/${p.cover.src}`) }),
    sameAs: (p.links ?? []).map((l) => l.url),
    creator: { '@id': PERSON_ID },
  },
});

// ---------- layout ----------
function page({ path, title, description, image, ld, body }) {
  const url = abs(path);
  const img = abs(`/assets/${image ?? P.headshot.src}`);
  return `<!DOCTYPE html>
<html lang="${site.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="author" content="${esc(P.name)}">
${site.googleSiteVerification ? `<meta name="google-site-verification" content="${esc(site.googleSiteVerification)}">\n` : ''}<link rel="canonical" href="${esc(url)}">
<meta name="color-scheme" content="light dark">
<meta property="og:type" content="${path === '/' ? 'profile' : 'article'}">
<meta property="og:site_name" content="${esc(P.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(img)}">
${path === '/' ? `<meta property="profile:first_name" content="${esc(P.givenName)}">\n<meta property="profile:last_name" content="${esc(P.familyName)}">\n` : ''}<meta name="twitter:card" content="summary">
<link rel="icon" href="${asset('favicon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="${asset('style.css')}">
<script src="${asset('theme.js')}"></script>
${(ld ? [ld].flat() : []).map((n) => `<script type="application/ld+json">\n${ldjson(n)}\n</script>`).join('\n')}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="wrap">
<header class="site-header">
  <a class="mark" href="${rel('/')}" aria-label="${esc(P.name)}, home">RG</a>
  <nav aria-label="Main">
    <ul class="nav-links">
      <li><a href="${rel('/#projects')}">Projects</a></li>
      <li><a href="${rel('/#about')}">About</a></li>
      <li><a href="${rel('/#writing')}">Writing</a></li>
    </ul>
    <ul class="nav-icons">
${site.social.map((s) => `      <li><a ${ext(s.url)} aria-label="${esc(s.label)}">${icon(s.icon)}</a></li>`).join('\n')}
      <li><button type="button" class="theme-toggle" aria-label="Toggle dark mode" aria-pressed="false">${icon('theme')}</button></li>
    </ul>
  </nav>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <p>© ${new Date().getUTCFullYear()} ${esc(P.name)}</p>
  <p>${site.social.map((s) => `<a ${ext(s.url)}>${esc(s.label)}</a>`).join(' · ')}</p>
</footer>
</div>
</body>
</html>
`;
}

// ---------- components ----------
const picture = (img, { cls = '', eager = false } = {}) =>
  `<img src="${asset(img.src)}" alt="${esc(img.alt)}" width="${img.width}" height="${img.height}" class="${cls}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;

const cover = (p, opts) => p.cover
  ? picture(p.cover, opts)
  : `<div class="${opts.cls} text-cover" aria-hidden="true"><span>${esc(p.coverText ?? p.tag)}</span></div>`;

const card = (p, i) => `<li>
  <a class="card" href="${rel(`/projects/${p.slug}/`)}">
    ${cover(p, { cls: 'card-img', eager: i < 3 })}
    <div class="card-body">
      <div class="card-head"><h3>${esc(p.title)}</h3><span class="tag">${esc(p.tag)}</span></div>
      <p>${esc(p.summary)}</p>
    </div>
  </a>
</li>`;

function block(b) {
  if (b.h) return `<h2>${esc(b.h)}</h2>`;
  if (b.p) return `<p>${esc(b.p)}</p>`;
  if (b.ul) return `<ul>\n${b.ul.map((li) => `<li>${esc(li)}</li>`).join('\n')}\n</ul>`;
  if (b.img) return `<figure>${picture(b.img, { cls: 'figure-img' })}${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ''}</figure>`;
  throw new Error(`Unknown content block: ${JSON.stringify(b)}`);
}

// ---------- pages ----------
function home() {
  const hs = P.headshot;
  const body = `
<section class="hero" aria-labelledby="name">
  <h1 id="name">${esc(P.name)}</h1>
  <p class="tagline">${esc(P.tagline)}</p>
  <p class="hero-summary">${esc(P.summary)}</p>
</section>

<section id="projects" aria-labelledby="projects-h">
  <h2 id="projects-h" class="section-h">Projects</h2>
  <ul class="grid" role="list">
${projects.map(card).join('\n')}
  </ul>
</section>

<section id="about" class="split" aria-labelledby="about-h">
  <h2 id="about-h" class="section-h">About</h2>
  <div class="about">
    <picture><source srcset="${asset(hs.webp)}" type="image/webp"><img class="headshot" src="${asset(hs.src)}" alt="${esc(hs.alt)}" width="${hs.width}" height="${hs.height}" loading="lazy" decoding="async"></picture>
    <div class="prose">
      ${site.about.map((t) => `<p>${esc(t)}</p>`).join('\n      ')}
      <ul class="plain">${site.aboutLinks.map((l) => `<li><a ${ext(l.url)}>${esc(l.label)}</a></li>`).join('')}</ul>
    </div>
  </div>
</section>

<section id="recognition" class="split" aria-labelledby="recognition-h">
  <h2 id="recognition-h" class="section-h">Recognition</h2>
  <div>
    <p class="note">${esc(site.recognition.note)}</p>
    <ul class="rows">
${site.recognition.items.map((r) => `      <li><span class="when">${esc(r.year)}</span><span class="what"><a ${ext(r.url)}>${esc(r.award)}</a><span class="where">${esc(r.event)}</span></span></li>`).join('\n')}
    </ul>
    <h3 class="sub-h">Press</h3>
    <ul class="rows">
${site.recognition.press.map((r) => `      <li><span class="when">${esc(fmtDate(r.date))}</span><span class="what"><a ${ext(r.url)}>${esc(r.title)}</a><span class="where">${esc(r.outlet)}</span></span></li>`).join('\n')}
    </ul>
  </div>
</section>

<section id="writing" class="split" aria-labelledby="writing-h">
  <h2 id="writing-h" class="section-h">Writing</h2>
  <div>
    <h3 class="sub-h first">Research</h3>
    <ul class="rows">
${site.research.map((r) => `      <li><span class="when">${esc(fmtDate(r.date))}</span><span class="what"><a ${ext(r.url)}>${esc(r.title)}</a><span class="where">${esc(r.venue)} · ${esc(r.role)}</span>${(r.extra ?? []).length ? `<span class="where">${r.extra.map((e) => `<a ${ext(e.url)}>${esc(e.label)}</a>`).join(' · ')}</span>` : ''}</span></li>`).join('\n')}
    </ul>
    <h3 class="sub-h">Articles <span class="where">${esc(site.writingOutlet)}</span></h3>
    <ul class="rows">
${site.writing.map((w) => `      <li><span class="when"><time datetime="${w.date}">${esc(fmtDate(w.date))}</time></span><span class="what"><a ${ext(w.url)}>${esc(w.title)}</a></span></li>`).join('\n')}
    </ul>
  </div>
</section>`;
  return page({ path: '/', title: P.name, description: P.description, ld: [profilePageLd(), ...articlesLd()], body });
}

function projectPage(p) {
  const body = `
<article class="project">
  <header class="project-head">
    <h1>${esc(p.title)}</h1>
    <p class="tags"><span class="tag">${esc(p.tag)}</span></p>
    ${cover(p, { cls: 'project-cover', eager: true })}
  </header>
  <div class="prose">
    <p class="lede">${esc(p.summary)}</p>
${p.body.map(block).join('\n')}
${p.links?.length ? `<h2>Links</h2>\n<ul>\n${p.links.map((l) => `<li><a ${ext(l.url)}>${esc(l.label)}</a></li>`).join('\n')}\n</ul>` : ''}
    <p class="byline">By <a href="${rel('/')}">${esc(P.name)}</a>. <a href="${rel('/#projects')}">All projects</a></p>
  </div>
</article>`;
  return page({
    path: `/projects/${p.slug}/`,
    title: `${p.title} | ${P.name}`,
    description: p.summary,
    image: p.cover?.src,
    ld: projectLd(p),
    body,
  });
}

const notFound = () => page({
  path: '/404.html', title: `Page not found | ${P.name}`, description: P.description, ld: null,
  body: `<section class="hero"><h1>Page not found</h1><p class="tagline"><a href="${rel('/')}">Back to ${esc(P.name)}</a></p></section>`,
});

// ---------- write ----------
const write = (file, data) => { mkdirSync(join(OUT, file, '..'), { recursive: true }); writeFileSync(join(OUT, file), data); };

rmSync(OUT, { recursive: true, force: true });
cpSync('assets', join(OUT, 'assets'), { recursive: true });
write('index.html', home());
projects.forEach((p) => write(`projects/${p.slug}/index.html`, projectPage(p)));
write('404.html', notFound().replace(/<link rel="canonical"[^>]*>\n/, '<meta name="robots" content="noindex">\n'));
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['/', ...projects.map((p) => `/projects/${p.slug}/`)].map((u) => `  <url><loc>${esc(abs(u))}</loc><lastmod>${site.dateModified}</lastmod></url>`).join('\n')}
</urlset>
`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${abs('/sitemap.xml')}\n`);
write('.nojekyll', '');
if (site.customDomain) write('CNAME', `${site.customDomain}\n`);
console.log(`Built ${projects.length + 2} pages for ${origin} → ${OUT}/`);
