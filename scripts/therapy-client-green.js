#!/usr/bin/env node
/**
 * Writes src/styles/therapy-client-colours.css: the violet, blue and pine rules
 * the therapy CLIENT's pages use, repeated in NessaHub green and limited to
 * `.zc-client` (the wrapper in Dashboard/Client/ClientDashboard.js).
 *
 * It writes the same for the THERAPIST's pages (`.zc-provider`, the wrapper in
 * Dashboard/Therapist/TherapistDashboard.js) into therapist-colours.css.
 *
 * Every dashboard's CSS is one bundle with shared class names, so recolouring
 * the originals would also recolour medical, doctor and therapist pages.
 *
 * Run after `npm run build`:  node scripts/therapy-client-green.js
 */
const fs = require('fs');
const path = require('path');
const postcss = require('postcss');

const root = path.join(__dirname, '..');
const cssDir = path.join(root, 'build/static/css');
const css = fs.readFileSync(path.join(cssDir, fs.readdirSync(cssDir).find((f) => /^main\..*\.css$/.test(f))), 'utf8');

const build = (entry, wrapper, skip, outFile) => {
// Every file this dashboard loads: a class it never names is not needed.
const seen = new Set();
const walk = (file) => {
  const f = [file, `${file}.js`, path.join(file, 'index.js')].find((x) => fs.existsSync(x) && fs.statSync(x).isFile());
  if (!f || !f.endsWith('.js') || seen.has(f)) return;
  seen.add(f);
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/from\s+'(\.[^']+)'|import\('(\.[^']+)'\)/g)) walk(path.resolve(path.dirname(f), m[1] || m[2]));
};
walk(path.join(root, entry));
const code = [...seen].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const words = new Set(code.match(/[A-Za-z][\w-]*/g));
const usesClass = (c) => words.has(c) || (c.includes('-') && code.includes(`${c.slice(0, c.lastIndexOf('-') + 1)}\${`));

const GREY = new Set(['#0f172a', '#1e293b', '#334155', '#475569', '#64748b', '#94a3b8', '#cbd5e1', '#e2e8f0', '#f1f5f9', '#f8fafc', '#111827', '#1f2937', '#374151', '#4b5563', '#6b7280', '#9ca3af', '#d1d5db', '#e5e7eb', '#f3f4f6', '#f9fafb', '#ebecf3']);
const hsl = (r, g, b) => {
  const [x, y, z] = [r / 255, g / 255, b / 255]; const hi = Math.max(x, y, z); const lo = Math.min(x, y, z); const c = hi - lo; const l = (hi + lo) / 2;
  const h = !c ? 0 : hi === x ? ((y - z) / c + 6) % 6 : hi === y ? (z - x) / c + 2 : (x - y) / c + 4;
  return { h: h * 60, s: c ? c / (1 - Math.abs(2 * l - 1)) : 0, l, c };
};
const green = (r, g, b) => {
  const { h, s, l, c } = hsl(r, g, b);
  const pine = h > 155 && h < 180 && s > 0.2 && s < 0.45 && l > 0.12 && l < 0.45;
  if (!pine && (h < 196 || h > 292 || s < 0.3 || c < 0.04 || l < 0.25)) return null;
  if (l < 0.33 && !pine) return [29, 74, 44];
  if (l < 0.72 || (s > 0.6 && l < 0.8)) return [47, 125, 67]; // white text on it reads at 5.2:1
  if (l < 0.86) return [168, 213, 180];
  return l < 0.955 ? [216, 239, 221] : [238, 248, 240];
};
const recolour = (v) => v
  .replace(/#[0-9a-f]{3,8}\b/gi, (hex) => {
    let x = hex.toLowerCase(); if (x.length < 6) x = `#${[...x.slice(1)].map((c) => c + c).join('')}`;
    if (GREY.has(x.slice(0, 7))) return hex;
    const out = green(...[1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)));
    if (!out) return hex;
    return x.length === 9 ? `rgba(${out.join(', ')}, ${+(parseInt(x.slice(7), 16) / 255).toFixed(2)})` : `#${out.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
  })
  .replace(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)\s*([,/][^)]*)?\)/gi, (all, r, g, b, a) => {
    const out = green(+r, +g, +b);
    return out ? `${a ? 'rgba' : 'rgb'}(${out.join(', ')}${a ? a.replace('/', ',') : ''})` : all;
  });

const scope = `:where(.${wrapper})`; // adds no weight, so the original order still decides
const out = [];
// Once a selector's colour is repeated here, its later neutral rules must be too,
// or the green would outlast the rule that was meant to replace it.
const touched = new Set();
const family = (p) => (p.startsWith('background') ? 'background' : /^border(?!-radius)/.test(p) ? 'border' : p);
const visit = (node, media) => {
  if (node.type === 'atrule' && ['media', 'supports'].includes(node.name)) { node.each((n) => visit(n, `@${node.name} ${node.params}`)); return; }
  if (node.type !== 'rule' || /\.zc-(client|provider)/.test(node.selector)) return;
  const decls = [];
  node.each((d) => {
    if (d.type !== 'decl') return;
    const v = recolour(d.value); const keys = node.selectors.map((s) => `${s}|${family(d.prop)}`);
    if (v !== d.value) keys.forEach((k) => touched.add(k));
    else if (!keys.some((k) => touched.has(k))) return;
    decls.push(`${d.prop}: ${v}${d.important ? ' !important' : ''};`);
  });
  if (!decls.length) return;
  const sel = [];
  for (const s of node.selectors) {
    const classes = [...s.matchAll(/\.([A-Za-z][\w-]*)/g)].map((m) => m[1]);
    if (skip.test(s) || !classes.length || !classes.every(usesClass)) continue;
    if (/^\.(zc-therapy|zc-app-ground|zc)(?![\w-])/.test(s)) sel.push(s.replace(/^\.[\w-]+/, (m) => `${m}${scope}`));
    if (!/^\.(zc-therapy|zc-app-ground|zc)$/.test(s)) { if (!/^\.zc-therapy(?![\w-])/.test(s)) sel.push(`${scope} ${s}`); }
  }
  if (!sel.length) return;
  const rule = `${sel.join(',\n')} { ${decls.join(' ')} }`;
  out.push(media ? `${media} { ${rule} }` : rule);
};
postcss.parse(css).each((n) => visit(n, ''));
fs.writeFileSync(path.join(root, 'src/styles', outFile), `/* Generated by scripts/therapy-client-green.js. Do not edit by hand. */\n${out.join('\n')}\n`);
console.log(`${outFile}: ${out.length} rules from ${seen.size} files`);
};

build('src/component/Dashboard/Client/ClientDashboard.js', 'zc-client',
  /ch-circle-|asm-medical|quick-action-(sky|violet)|admin|therapist-sidebar/, 'therapy-client-colours.css');
// The therapist home's tiles (`nd-`) keep their own soft colours.
build('src/component/Dashboard/Therapist/TherapistDashboard.js', 'zc-provider',
  /ch-circle-|asm-medical|quick-action-(sky|violet)|therapist-sidebar|client-sidebar|\.nd-|\.mp-|nh-notif/, 'therapist-colours.css');
