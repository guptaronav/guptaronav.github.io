# Ronav Gupta — personal site

Static portfolio site. Plain HTML/CSS, about 1 KB of JavaScript (the theme toggle), no dependencies. A ~290-line Node script turns two JSON files into the site: 15 pages, 6.5 KB gzipped on the home page.

```
content/site.json      identity, bio, links, recognition, writing, site URL
content/projects.json  projects (one entry = one card + one project page)
assets/                style.css, theme.js, favicon.svg, img/
build.mjs              content → _site/ (HTML, sitemap.xml, robots.txt, CNAME)
check.mjs              checks links, metadata and JSON-LD in _site/
tools/images.py        re-encodes source photos into 16:9 WebP covers
tools/htmlcheck.py     structural check over the built HTML
AUDIT.md               what was verified, what needs you
.github/workflows/pages.yml   builds, checks and deploys on every push to main
CONFIRM.md             facts you still need to confirm before going live
```

## Edit content

- **Bio / name / links:** `content/site.json` → `person`, `about`, `social`.
- **Add a project:** copy an entry in `content/projects.json`, give it a new lowercase `slug`, put its image in `assets/img/` (WebP, ≤1600 px wide), and set `cover` with the real pixel `width`/`height` and an `alt`. Every project needs a real image; if one has none, find or take a photograph rather than shipping a placeholder. Body blocks are `{"h": ...}`, `{"p": ...}`, `{"ul": [...]}` or `{"img": {...}, "caption": ...}`. Order in the file = order on the page.
- **Writing / awards:** append to `writing`, `research` or `recognition.items` in `site.json`.
- After any content change, bump `dateModified` in `site.json` (it feeds `ProfilePage` and the sitemap).

Covers are generated, not hand-cropped. Put the source photo in `raw/` (git-ignored), add a line to `COVERS` in `tools/images.py` with a vertical anchor (0.0 top, 0.5 centre), then:

```bash
python3 tools/images.py
```

## Run locally

Requires Node 18+.

```bash
node build.mjs && node check.mjs
```

```bash
python3 -m http.server 8099 -d _site
```

Open http://localhost:8099.

Full local test run:

```bash
node build.mjs && node check.mjs --external && python3 tools/htmlcheck.py
```

`--external` requests every outbound link. LinkedIn answers bots with 999 and NCBI with 203; both count as reachable. A certificate warning for `spaceappschallenge.org` is expected — that server sends an incomplete chain which browsers repair and Node does not.

## Deploy to GitHub Pages (free)

1. Create a **public** repository named exactly `guptaronav.github.io` on GitHub (a "user site", served at the domain root).
2. Push this folder to it:

```bash
git init -b main && git add . && git commit -m "feat: initial site"
```

```bash
git remote add origin https://github.com/guptaronav/guptaronav.github.io.git && git push -u origin main
```

3. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Open the **Actions** tab and wait for "Deploy to GitHub Pages" to go green. The site is live at https://guptaronav.github.io.

Your existing project sites (`/daily-orbit/`, `/flipsmith/`) keep working under the same domain.

If you use a different repository name, the site is served from `https://guptaronav.github.io/<repo>/`: set `"url"` in `site.json` to that full address. Paths adjust automatically.

## Custom domain (optional)

Example: `ronavgupta.com` (any domain you own).

1. **Verify the domain with GitHub first** (prevents takeover): github.com → your avatar → **Settings → Pages → Add a domain**, then add the TXT record GitHub shows at your DNS provider and click Verify.
2. At your DNS provider, add:

   | Type | Name | Value |
   |---|---|---|
   | A | @ | 185.199.108.153 |
   | A | @ | 185.199.109.153 |
   | A | @ | 185.199.110.153 |
   | A | @ | 185.199.111.153 |
   | AAAA | @ | 2606:50c0:8000::153 |
   | AAAA | @ | 2606:50c0:8001::153 |
   | AAAA | @ | 2606:50c0:8002::153 |
   | AAAA | @ | 2606:50c0:8003::153 |
   | CNAME | www | guptaronav.github.io |

3. Repository **Settings → Pages → Custom domain**: enter `ronavgupta.com`, Save. (With Actions deployment this setting is what counts; the generated `CNAME` file is kept for consistency.)
4. When the DNS check passes, tick **Enforce HTTPS** (certificate issuance can take up to an hour).
5. In `content/site.json` set `"customDomain": "ronavgupta.com"`, commit and push. Canonical URLs, Open Graph, JSON-LD `@id`, sitemap and robots.txt all switch to the new domain.

Pick the final domain before you submit to Google: the JSON-LD `@id` (`https://<domain>/#person`) is meant to stay permanent.

## Google Search Console, sitemap and indexing

1. Go to https://search.google.com/search-console and **Add property**.
   - **Custom domain:** choose **Domain**, enter `ronavgupta.com`, add the TXT record shown, Verify.
   - **github.io only:** choose **URL prefix**, enter `https://guptaronav.github.io/`, pick **HTML tag**, copy only the `content` value into `"googleSiteVerification"` in `site.json`, push, wait for the deploy, then click Verify.
2. **Sitemaps** (left menu) → enter `sitemap.xml` → Submit. Status should become "Success" with 14 discovered URLs.
3. **URL Inspection** → paste the homepage URL → **Request indexing**. Repeat for a few key project pages.
4. Test the structured data: https://search.google.com/test/rich-results with the homepage URL. It should detect **Profile page** with no errors. The Schema.org validator (https://validator.schema.org) shows the full `Person` graph.
5. Check back after a few days: **Pages** report for indexed URLs, **Enhancements → Profile page** for structured-data status.

## Validate the deployed site

Two checks need a public URL and so cannot run before the first deploy.

**Structured data.** Paste the homepage URL into both:

- https://search.google.com/test/rich-results — should report **Profile page**, no errors.
- https://validator.schema.org — shows the whole `Person` graph; confirm `@id`, `name`, `jobTitle` and every `sameAs` entry.

Then spot-check one project page: its `author` must resolve to the same `#person` id as the homepage.

**HTML conformance.** The W3C Nu validator, against the live site:

```bash
curl -sSL -o vnu.jar https://github.com/validator/validator/releases/download/latest/vnu.jar
```

```bash
java -jar vnu.jar --errors-only --skip-non-html https://guptaronav.github.io/
```

Or paste the URL into https://validator.w3.org/nu/. `python3 tools/htmlcheck.py` covers structure locally but is not a conformance validator.

**Lighthouse.** Chrome DevTools → Lighthouse → Analyze page load, or:

```bash
npx -y lighthouse https://guptaronav.github.io/ --view --preset=desktop
```

Run it against the deployed URL; a localhost run measures a different server.

## Backlinks that close the identity loop

Google trusts a `sameAs` link far more when the other end links back. Each of these
takes a minute and is worth more than any markup change:

| Where | What to do |
|---|---|
| GitHub profile | Set the **Website** field to your site URL. |
| LinkedIn | **Contact info → Website** → add the URL. |
| ORCID | Add the Frontiers paper as a work, and the site under **Websites & Social Links**. An empty ORCID is weak evidence. |
| Frontiers Loop | Add the site to your profile. |
| Devpost | Add it under your profile links. |
| IGNITE Pathways | Ask for your team-member page to link here. |
| Project READMEs | Link the matching project page from each repository. |

Use the same name, the same headshot and the same one-line description everywhere.
Divergence is what stops Google resolving several profiles into one person.

## Monitoring after launch

| When | Check |
|---|---|
| Day 1 | Search Console → URL Inspection on the homepage: "URL is on Google" or still pending. |
| Week 1 | **Pages** report — all 14 URLs indexed, none excluded. Rich Results Test still clean. |
| Monthly | **Performance** report for `ronav gupta` queries; **Links** report for new referring domains. |
| After any content change | Bump `dateModified`, push, re-run the Rich Results Test. |
| When a new profile appears | Add it to `person.sameAs`, and link back from it. |

## Knowledge panel

Google decides whether to show a knowledge panel; nothing guarantees one. What this site does to help:

- Full name as homepage `<title>` and `<h1>`; one consistent bio used in meta description, Open Graph and JSON-LD.
- `ProfilePage` JSON-LD with a `Person` carrying a permanent `@id` (`https://<domain>/#person`), name, description, `jobTitle`, headshot, `affiliation` IGNITE Pathways, and `sameAs` pointing only at identity profiles: GitHub, LinkedIn, ORCID, Frontiers Loop, Devpost, Semantic Scholar and OpenAlex.
- Every project page attributes its work to that same `@id`, so Google sees one entity across 15 pages rather than 15 unrelated authors.
- The peer-reviewed paper is its own `ScholarlyArticle` node authored by that `@id` — publications are evidence, not identity profiles, so they are kept out of `sameAs`.
- Outbound links to independent sources that name you: the Frontiers paper and its PubMed and PMC records, MIT THINK results, the Blue Ocean credential, the NASA Space Apps local winners page, the BIOTech Futures guide, FIRST's official team page, Neuro Health Alliance and Dublin Patch.

What you can do:

- Link **back** to this site from your profiles so the identity loop closes: GitHub profile *Website* field, LinkedIn *Contact info → Website*, and ask IGNITE Pathways to link your team-member entry here. Add any new profile to `person.sameAs`.
- Use the same name, photo and one-line description everywhere.
**Claiming a panel.** If one appears, search your own name while signed in to Google, scroll to the bottom of the panel and click **Claim this knowledge panel**. Google asks you to verify through an official profile it already associates with you — Search Console for this site is the usual route, so verify the property first. Claiming lets you suggest corrections; it does not give you control of the panel's contents.

**No guarantee.** Google builds panels from its own entity graph, which leans heavily on independent coverage of you — news, institutional pages, databases — not on markup. This site gives it clean, consistent, crawlable data, which is a precondition, not a trigger.

## Before you publish

Read `CONFIRM.md`. Everything on the site is sourced from your public pages, but some facts (roles, dates, the headshot) need your sign-off.
