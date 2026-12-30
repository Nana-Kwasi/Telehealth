/*
 * Runs after `react-scripts build` (npm run build). Writes, into the build:
 *   index.html, about.html, …  one page per public address, with its own tags
 *   app.html                   what every other address gets: noindex
 *   sitemap.xml, robots.txt
 * `node scripts/seo.js --check` only confirms they are there; Firebase runs it
 * before each deploy, because without app.html the private pages would not open.
 */
const fs = require('fs');
const path = require('path');
const { seo, abs, structuredData, metaTags } = require('../src/utils/seoData');

const root = path.join(__dirname, '..');
const fileFor = (p) => (p.path === '/' ? 'index.html' : `${p.path.slice(1)}.html`);

if (process.argv.includes('--check')) {
  const dir = path.join(root, 'build');
  const missing = [...seo.pages.map(fileFor), 'app.html', 'sitemap.xml', 'robots.txt'].filter((f) => !fs.existsSync(path.join(dir, f)));
  const main = (f) => (fs.readFileSync(path.join(dir, f), 'utf8').match(/static\/js\/main\.\w+\.js/) || [])[0];
  if (missing.length) { console.error(`Not deploying: build/ has no ${missing.join(', ')}. Run "npm run build".`); process.exit(1); }
  const stale = [...seo.pages.map(fileFor), 'app.html'].filter((f) => !main(f) || !fs.existsSync(path.join(dir, main(f))));
  if (stale.length) { console.error(`Not deploying: out of date: ${stale.join(', ')}. Run "npm run build".`); process.exit(1); }
  console.log('Search files present.');
  process.exit(0);
}

const out = path.resolve(root, process.env.BUILD_PATH || 'build');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const template = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
if (template.includes('data-seo')) throw new Error('This build already has its search tags. Run "npm run build".');

const swap = (html, find, value) => {
  if (!find.test(html)) throw new Error(`public/index.html no longer has ${find}`);
  return html.replace(find, () => value);
};

function render(page) {
  const tags = metaTags(page).map(([a, k, c]) => `<meta ${a}="${k}" content="${esc(c)}" data-seo>`);
  if (page) {
    tags.push(`<link rel="canonical" href="${abs(page.path)}" data-seo>`);
    tags.push(`<script type="application/ld+json" data-seo>${JSON.stringify(structuredData(page)).replace(/</g, '\\u003c')}</script>`);
  }
  let html = swap(template, /<title>[^<]*<\/title>/, `<title>${esc(page ? page.title : seo.siteName)}</title>`);
  html = swap(html, /<meta name="description"[^>]*>/, tags.join(''));
  if (page) {
    const links = seo.pages.map((p) => `<li><a href="${p.path}">${esc(p.name)}</a></li>`).join('');
    html = swap(html, /<noscript>[\s\S]*?<\/noscript>/,
      `<noscript><h1>${esc(page.title)}</h1><p>${esc(page.description)}</p><ul>${links}</ul><p>Please turn on JavaScript to use NessaHub.</p></noscript>`);
  }
  return html;
}

const pages = seo.pages.map((p) => [fileFor(p), render(p)]);
pages.push(['app.html', render(null)]);
pages.forEach(([f, html]) => {
  fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true });
  fs.writeFileSync(path.join(out, f), html);
});

fs.writeFileSync(path.join(out, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    seo.pages.map((p) => `  <url><loc>${abs(p.path)}</loc></url>`).join('\n')}\n</urlset>\n`);

fs.writeFileSync(path.join(out, 'robots.txt'), `# Private pages are not listed here on purpose. They answer "noindex", and a
# search engine has to be allowed to open a page to see that.
User-agent: *
Allow: /

Sitemap: ${abs('/sitemap.xml')}
`);
console.log(`Search files written: ${seo.pages.length} public pages, app.html, sitemap.xml, robots.txt`);
