#!/usr/bin/env node
/*
 * Punktlandung – Build-Skript (ohne Abhängigkeiten, nur Node.js)
 *
 * Liest alle Seiten aus  inhalte/<fach>/<klasse>/*.html
 * und erzeugt in _site/ :
 *   index.html                    Startseite (Fächer, zuletzt hochgeladen, Projekte)
 *   <fach>/index.html             Klassen eines Fachs
 *   <fach>/<klasse>/index.html    Stunden einer Klasse
 *   <fach>/<klasse>/<datei>.html  deine hochgeladenen Seiten (unverändert)
 *
 * Aufruf:  node scripts/build.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const INHALTE = path.join(ROOT, 'inhalte');
const OUT = path.join(ROOT, '_site');
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'punktlandung.json'), 'utf8'));

const FARBEN = ['gelb', 'blau', 'gruen', 'rot', 'lila'];
const RESERVIERT = new Set(['assets']);
const MONATE = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];

/* ---------- Hilfsfunktionen ---------- */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function decode(s) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß' };
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => named[n] ?? m);
}

const plain = (html) => decode(String(html).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

function kuerzen(text, max = 170) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max * 0.6)).replace(/[\s,.;:–-]+$/, '') + ' …';
}

function metaTags(html) {
  const tags = {};
  for (const m of html.matchAll(/<meta\b([^>]*)>/gi)) {
    const attrs = {};
    for (const a of m[1].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1].toLowerCase()] = a[2] ?? a[3];
    const key = (attrs.name || attrs.property || '').toLowerCase();
    if (key && attrs.content != null) tags[key] = decode(attrs.content).trim();
  }
  return tags;
}

const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

function gitDatum(datei) {
  try {
    const out = execFileSync('git', ['log', '--diff-filter=A', '--format=%cs', '--', datei], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const zeilen = out.split('\n').filter(Boolean);
    return zeilen.length ? zeilen[zeilen.length - 1] : '';
  } catch {
    return '';
  }
}

function datumFormat(iso) {
  const [j, m, t] = iso.split('-').map(Number);
  return { tag: String(t), monat: MONATE[m - 1], jahr: j, lang: `${t}. ${MONATE[m - 1]} ${j}` };
}

const url = (...teile) => teile.map(encodeURIComponent).join('/');
const sichtbar = (name) => !name.startsWith('_') && !name.startsWith('.');
const ordner = (dir) => fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && sichtbar(e.name)).map((e) => e.name);

function sortiere(namen, reihenfolge) {
  const rang = (n) => { const i = reihenfolge.indexOf(n.toLowerCase()); return i === -1 ? Infinity : i; };
  return namen.sort((a, b) => rang(a) - rang(b) || a.localeCompare(b, 'de', { numeric: true, sensitivity: 'base' }));
}

const warnungen = [];
const warn = (msg) => { warnungen.push(msg); console.warn('⚠ ' + msg); };

/* ---------- Inhalte einlesen ---------- */

function leseSeite(fach, klasse, datei) {
  const voll = path.join(INHALTE, fach, klasse, datei);
  const html = fs.readFileSync(voll, 'utf8');
  const meta = metaTags(html);
  const titelTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const basis = datei.replace(/\.html?$/i, '');
  const dateiDatum = basis.match(/^(\d{4}-\d{2}-\d{2})[-_ ]?/);

  const titel = meta['punktlandung:titel']
    || (titelTag && plain(titelTag[1]))
    || (h1 && plain(h1[1]))
    || basis.replace(/^\d{4}-\d{2}-\d{2}[-_ ]?/, '').replace(/[-_]+/g, ' ');

  const beschreibung = kuerzen(meta['punktlandung:beschreibung'] || meta.description || meta['claude:search'] || meta['og:description'] || '');

  let datum = [meta['punktlandung:datum'], dateiDatum && dateiDatum[1]].find(istDatum) || gitDatum(path.relative(ROOT, voll));
  if (!istDatum(datum)) datum = fs.statSync(voll).mtime.toISOString().slice(0, 10);

  return { fach, klasse, datei, titel, beschreibung, datum, link: url(fach, klasse, datei) };
}

function fachInfo(ordnerName, index) {
  const c = (config.faecher || {})[ordnerName.toLowerCase()] || {};
  const name = c.name || ordnerName.charAt(0).toUpperCase() + ordnerName.slice(1);
  return {
    ordner: ordnerName,
    name,
    kuerzel: c.kuerzel || name.slice(0, 2),
    farbe: FARBEN.includes(c.farbe) ? c.farbe : FARBEN[index % FARBEN.length],
  };
}

function klassenName(ordnerName) {
  const c = (config.klassen || {})[ordnerName.toLowerCase()];
  if (c) return c;
  return /^[a-z]/i.test(ordnerName) && ordnerName.length <= 3 ? ordnerName.toUpperCase() : ordnerName;
}

const faecher = [];
if (fs.existsSync(INHALTE)) {
  const fachOrdner = sortiere(ordner(INHALTE), Object.keys(config.faecher || {}));
  fachOrdner.forEach((f, i) => {
    if (RESERVIERT.has(f.toLowerCase())) return warn(`Ordner "inhalte/${f}" ist reserviert und wird übersprungen.`);
    const fach = { ...fachInfo(f, i), klassen: [] };
    for (const d of fs.readdirSync(path.join(INHALTE, f))) {
      if (/\.html?$/i.test(d)) warn(`"inhalte/${f}/${d}" liegt direkt im Fach-Ordner. Bitte in einen Klassen-Ordner verschieben (z. B. inhalte/${f}/ef/).`);
    }
    for (const k of sortiere(ordner(path.join(INHALTE, f)), Object.keys(config.klassen || {}))) {
      const dateien = fs.readdirSync(path.join(INHALTE, f, k)).filter((d) => /\.html?$/i.test(d) && sichtbar(d));
      if (dateien.some((d) => d.toLowerCase() === 'index.html')) warn(`"inhalte/${f}/${k}/index.html" wird von der Klassenübersicht ersetzt. Bitte umbenennen.`);
      const seiten = dateien
        .filter((d) => d.toLowerCase() !== 'index.html')
        .map((d) => leseSeite(f, k, d))
        .sort((a, b) => b.datum.localeCompare(a.datum) || a.titel.localeCompare(b.titel, 'de'));
      fach.klassen.push({ ordner: k, name: klassenName(k), seiten });
    }
    faecher.push(fach);
  });
}
const alleSeiten = faecher.flatMap((f) => f.klassen.flatMap((k) => k.seiten.map((s) => ({ ...s, fachObj: f, klasseObj: k }))));

/* ---------- Bausteine ---------- */

const LOGO = (gr = 22) => `<svg width="${gr}" height="${gr}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.2"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/></svg>`;
const FAVICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#F5D77A" stroke="#1F1F1F" stroke-width="3"/><circle cx="16" cy="16" r="7.5" fill="#fff" stroke="#1F1F1F" stroke-width="3"/><circle cx="16" cy="16" r="2.6" fill="#1F1F1F"/></svg>')}`;
const anzahl = (n, eins, mehr) => `${n} ${n === 1 ? eins : mehr}`;

function seite({ root, titel, beschreibung = '', farbe = 'gelb', inhalt, skript = '' }) {
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titel)}</title>
${beschreibung ? `<meta name="description" content="${esc(beschreibung)}">\n` : ''}<link rel="icon" href="${FAVICON}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="${root}assets/punktlandung.css">
</head>
<body class="f-${farbe}">
<main>
${inhalt}
</main>
<footer class="band"><div class="wrap"><p>${esc(config.fusszeile || '')}</p></div></footer>
${skript}</body>
</html>
`;
}

function eintrag(s, mitKontext) {
  const d = datumFormat(s.datum);
  const kontext = mitKontext ? `<span class="ek">${esc(s.fachObj.name)} · ${esc(s.klasseObj.name)}</span>` : '';
  const suche = esc(`${s.titel} ${s.beschreibung} ${d.lang}`.toLowerCase());
  return `<li data-suche="${suche}"${mitKontext ? ` class="f-${s.fachObj.farbe}"` : ''}><a class="entry" href="${mitKontext ? s.link : url(s.datei)}"><span class="date"><b>${d.tag}</b><span>${d.monat}</span></span><span class="etxt">${kontext}<span class="et">${esc(s.titel)}</span>${s.beschreibung ? `<span class="ed">${esc(s.beschreibung)}</span>` : ''}</span><span class="arr" aria-hidden="true">→</span></a></li>`;
}

/* ---------- Startseite ---------- */

function startseite() {
  const fachKarten = faecher.map((f) => {
    const n = f.klassen.reduce((s, k) => s + k.seiten.length, 0);
    const klassen = f.klassen.map((k) => k.name).join(' · ') || 'noch keine Klassen';
    return `<a class="tcard f-${f.farbe}" href="${url(f.ordner)}/"><span class="tico">${esc(f.kuerzel)}</span><span class="tt">${esc(f.name)}</span><span class="ts">${esc(klassen)}</span><span class="tm">${anzahl(n, 'Stunde', 'Stunden')} →</span></a>`;
  }).join('');

  const neueste = [...alleSeiten].sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 6);

  const projekte = (config.projekte || []).map((p) => {
    const farbe = FARBEN.includes(p.farbe) ? p.farbe : 'lila';
    const innen = `<span class="tico">${esc(p.kuerzel || p.name.slice(0, 1))}</span><span class="tt">${esc(p.name)}</span>${p.beschreibung ? `<span class="ts">${esc(p.beschreibung)}</span>` : ''}`;
    return p.link
      ? `<a class="tcard f-${farbe}" href="${esc(p.link)}">${innen}<span class="tm">Öffnen →</span></a>`
      : `<div class="tcard off f-${farbe}">${innen}<span class="tm soon">kommt bald</span></div>`;
  }).join('');

  const inhalt = `<header class="hero band">
<div class="wrap">
<span class="stk">${LOGO()}${esc(config.titel || 'Punktlandung')}</span>
<h1>${esc(config.untertitel || 'Tipps & Lösungen')}</h1>
<ol class="steps"><li><b>1</b> · Fach wählen</li><li><b>2</b> · Klasse wählen</li><li><b>3</b> · Stunde öffnen</li></ol>
${config.hinweis ? `<p class="hint">${esc(config.hinweis)}</p>` : ''}
</div>
</header>
<section class="sec band" aria-labelledby="h-faecher"><div class="wrap">
<h2 id="h-faecher">Welches Fach?</h2>
${fachKarten ? `<div class="grid">${fachKarten}</div>` : '<p class="empty">Noch keine Fächer. Lege eine Seite unter <code>inhalte/&lt;fach&gt;/&lt;klasse&gt;/</code> ab.</p>'}
</div></section>
${neueste.length ? `<section class="sec band" aria-labelledby="h-neu"><div class="wrap">
<h2 id="h-neu">Zuletzt hochgeladen</h2>
<ul class="list">${neueste.map((s) => eintrag(s, true)).join('')}</ul>
</div></section>` : ''}
${projekte ? `<section class="sec band" aria-labelledby="h-projekte"><div class="wrap">
<h2 id="h-projekte">Weitere Projekte</h2>
<div class="grid">${projekte}</div>
</div></section>` : ''}`;

  return seite({ root: '', titel: `${config.titel || 'Punktlandung'} – ${config.untertitel || 'Tipps & Lösungen'}`, beschreibung: config.hinweis, inhalt });
}

/* ---------- Fachseite ---------- */

function fachseite(f) {
  const karten = f.klassen.map((k) => {
    const letzte = k.seiten[0];
    return `<a class="tcard f-${f.farbe}" href="${url(k.ordner)}/"><span class="tico">${esc(k.name)}</span><span class="tt">${esc(f.name)} ${esc(k.name)}</span><span class="ts">${letzte ? `Zuletzt: ${esc(letzte.titel)}` : 'Noch keine Seiten'}</span><span class="tm">${anzahl(k.seiten.length, 'Stunde', 'Stunden')} →</span></a>`;
  }).join('');

  const inhalt = `<header class="hero band">
<div class="wrap">
<nav class="crumbs" aria-label="Navigation"><a class="back" href="../">← Alle Fächer</a></nav>
<span class="stk">${LOGO()}${esc(f.name)}</span>
<h1>Welche Klasse?</h1>
</div>
</header>
<section class="sec band"><div class="wrap">
${karten ? `<div class="grid">${karten}</div>` : '<p class="empty">In diesem Fach gibt es noch keine Klassen.</p>'}
</div></section>`;

  return seite({ root: '../', titel: `${f.name} – ${config.titel || 'Punktlandung'}`, farbe: f.farbe, inhalt });
}

/* ---------- Klassenseite ---------- */

const SUCHSKRIPT = `<script>
(function(){var f=document.getElementById('suche');if(!f)return;f.hidden=false;var i=f.querySelector('input'),n=document.getElementById('keine'),li=document.querySelectorAll('.list li');
i.addEventListener('input',function(){var t=i.value.trim().toLowerCase(),z=0;li.forEach(function(e){var ok=!t||e.dataset.suche.indexOf(t)>-1;e.hidden=!ok;if(ok)z++});n.hidden=z>0});})();
</script>
`;

function klassenseite(f, k) {
  const liste = k.seiten.map((s) => eintrag(s, false)).join('');
  const inhalt = `<header class="hero band">
<div class="wrap">
<nav class="crumbs" aria-label="Navigation"><a class="back" href="../../">← Alle Fächer</a><a class="back" href="../">← ${esc(f.name)}</a></nav>
<span class="stk">${LOGO()}${esc(f.name)} · ${esc(k.name)}</span>
<h1>${esc(config.untertitel || 'Tipps & Lösungen')}</h1>
<p class="meta"><span>${esc(f.name)}</span><span>${esc(k.name)}</span><span>${anzahl(k.seiten.length, 'Stunde', 'Stunden')}</span></p>
</div>
</header>
<section class="sec band"><div class="wrap">
${k.seiten.length > 4 ? `<form class="search" id="suche" role="search" hidden onsubmit="return false"><input type="search" placeholder="Stunde suchen …" aria-label="Stunde suchen"></form>` : ''}
${liste ? `<ul class="list">${liste}</ul><p class="empty" id="keine" hidden>Keine passende Stunde gefunden.</p>` : '<p class="empty">Hier gibt es noch keine Seiten.</p>'}
</div></section>`;

  return seite({ root: '../../', titel: `${f.name} ${k.name} – ${config.titel || 'Punktlandung'}`, farbe: f.farbe, inhalt, skript: k.seiten.length > 4 ? SUCHSKRIPT : '' });
}

/* ---------- Schreiben ---------- */

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
if (fs.existsSync(INHALTE)) fs.cpSync(INHALTE, OUT, { recursive: true });
fs.cpSync(path.join(ROOT, 'assets'), path.join(OUT, 'assets'), { recursive: true });

fs.writeFileSync(path.join(OUT, 'index.html'), startseite());
for (const f of faecher) {
  fs.writeFileSync(path.join(OUT, f.ordner, 'index.html'), fachseite(f));
  for (const k of f.klassen) fs.writeFileSync(path.join(OUT, f.ordner, k.ordner, 'index.html'), klassenseite(f, k));
}

console.log(`✔ Punktlandung gebaut: ${anzahl(faecher.length, "Fach", "Fächer")}, ${anzahl(faecher.reduce((s, f) => s + f.klassen.length, 0), "Klasse", "Klassen")}, ${anzahl(alleSeiten.length, "Seite", "Seiten")} → _site/`);
for (const s of alleSeiten) console.log(`  ${s.datum}  ${s.link}  „${s.titel}“`);
if (warnungen.length) console.log(`${warnungen.length} Warnung(en) – siehe oben.`);
