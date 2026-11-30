#!/usr/bin/env node
/**
 * Zero-dependency deterministic offline HTML compiler for the SJ Cad Platform & Science Manual.
 *
 * Reads `docs/manual/formula-registry.json` and every chapter Markdown file in order,
 * generating a single self-contained, searchable, print-ready offline HTML document
 * (`packages/app/dist/manual.html` by default) with zero external CDN requests and
 * strictly +0 B impact on `P-18` App JS (`packages/app/dist/assets/*.js`).
 */

import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const DEFAULT_REGISTRY_PATH = path.join(REPO_ROOT, 'docs', 'manual', 'formula-registry.json');
const DEFAULT_OUT_PATH = path.join(REPO_ROOT, 'packages', 'app', 'dist', 'manual.html');

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function slugify(text) {
  return String(text)
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

/**
 * Format inline Markdown spans (code, bold, italic, links, inline math, EQ-* badges).
 *
 * @param {string} raw
 * @param {Map<string, string>} chapterLinkMap
 * @returns {string}
 */
function renderInline(raw, chapterLinkMap) {
  const placeholders = [];
  const hold = (html) => {
    const idx = placeholders.length;
    placeholders.push(html);
    return `@@SJCADHOLD_${idx}@@`;
  };

  // Protect inline code spans first
  let work = String(raw).replace(/`([^`]+)`/g, (_m, code) => {
    const escaped = escapeHtml(code);
    if (/^EQ-[A-Z]+-\d{3}$/.test(code)) {
      return hold(`<a class="eq-badge" href="#${escaped}">${escaped}</a>`);
    }
    return hold(`<code>${escaped}</code>`);
  });

  // Inline LaTeX math $...$
  work = work.replace(/\$([^$\n]+)\$/g, (_m, expr) =>
    hold(`<span class="math-inline">${escapeHtml(expr.trim())}</span>`),
  );

  // Markdown links [label](href)
  work = work.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, href) => {
    const cleanHref = String(href).trim();
    let resolved = cleanHref;
    const base = cleanHref.split('#', 1)[0].replace(/^\.\//, '');
    if (chapterLinkMap.has(base)) {
      resolved = `#${chapterLinkMap.get(base)}`;
    } else if (!/^(https?:|#|\/)/i.test(cleanHref)) {
      return hold(`<span class="doc-ref" title="${escapeHtml(cleanHref)}">${escapeHtml(label)}</span>`);
    }
    return hold(`<a href="${escapeHtml(resolved)}">${escapeHtml(label)}</a>`);
  });

  work = escapeHtml(work);
  // Bold + italic
  work = work.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  work = work.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');

  // Restore held tokens
  return work.replace(/@@SJCADHOLD_(\d+)@@/g, (_m, idx) => placeholders[Number(idx)] ?? '');
}

/**
 * Minimal deterministic GitHub-Flavored Markdown to semantic HTML renderer.
 *
 * @param {string} markdown
 * @param {string} chapterAnchorPrefix
 * @param {Map<string, string>} chapterLinkMap
 * @returns {{ html: string; headings: Array<{ level: number; text: string; id: string }> }}
 */
export function renderMarkdownToHtml(markdown, chapterAnchorPrefix, chapterLinkMap) {
  const lines = String(markdown).replaceAll('\r\n', '\n').split('\n');
  const out = [];
  const headings = [];
  const usedIds = new Set();

  let i = 0;
  let inList = null; // 'ul' | 'ol' | null

  const closeList = () => {
    if (inList) {
      out.push(`</${inList}>`);
      inList = null;
    }
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.length === 0) {
      closeList();
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      closeList();
      const lang = trimmed.slice(3).trim();
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      const cls = lang ? ` class="lang-${escapeHtml(lang)}"` : '';
      out.push(`<pre><code${cls}>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    // Display math block $$ ... $$
    if (trimmed.startsWith('$$')) {
      closeList();
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        out.push(`<div class="math-block">${escapeHtml(trimmed.slice(2, -2).trim())}</div>`);
        i += 1;
        continue;
      }
      const mathLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().endsWith('$$')) {
        mathLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      out.push(`<div class="math-block">${escapeHtml(mathLines.join('\n').trim())}</div>`);
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed)) {
      closeList();
      out.push('<hr />');
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = /^(#{1,4})\s+(.*)$/.exec(trimmed);
    if (headingMatch) {
      closeList();
      const level = headingMatch[1].length;
      const rawText = headingMatch[2].trim();
      const baseId = `${chapterAnchorPrefix}-${slugify(rawText) || 'sec'}`;
      let id = baseId;
      let suffix = 2;
      while (usedIds.has(id)) {
        id = `${baseId}-${suffix}`;
        suffix += 1;
      }
      usedIds.add(id);
      if (level <= 2) {
        headings.push({ level, text: rawText.replace(/`/g, ''), id });
      }
      const tag = `h${Math.min(level + 1, 5)}`;
      out.push(`<${tag} id="${id}">${renderInline(rawText, chapterLinkMap)}</${tag}>`);
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      closeList();
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      out.push(`<blockquote>${renderInline(quoteLines.join(' '), chapterLinkMap)}</blockquote>`);
      continue;
    }

    // GFM Table
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|?$/.test(lines[i + 1].trim())) {
      closeList();
      const splitRow = (row) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());
      const headers = splitRow(lines[i]);
      i += 2;
      const bodyRows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        bodyRows.push(splitRow(lines[i]));
        i += 1;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h, chapterLinkMap)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${bodyRows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c, chapterLinkMap)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      out.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered list
    const ulMatch = /^[-*]\s+(.*)$/.exec(trimmed);
    if (ulMatch) {
      if (inList !== 'ul') {
        closeList();
        out.push('<ul>');
        inList = 'ul';
      }
      out.push(`<li>${renderInline(ulMatch[1], chapterLinkMap)}</li>`);
      i += 1;
      continue;
    }

    // Ordered list
    const olMatch = /^\d+\.\s+(.*)$/.exec(trimmed);
    if (olMatch) {
      if (inList !== 'ol') {
        closeList();
        out.push('<ol>');
        inList = 'ol';
      }
      out.push(`<li>${renderInline(olMatch[1], chapterLinkMap)}</li>`);
      i += 1;
      continue;
    }

    // Paragraph (coalesce contiguous plain lines)
    closeList();
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim().length > 0 &&
      !/^(#{1,4}\s|```|\$\$|---+$|>|\||[-*]\s|\d+\.\s)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    out.push(`<p>${renderInline(paraLines.join(' '), chapterLinkMap)}</p>`);
  }

  closeList();
  return { html: out.join('\n'), headings };
}

/**
 * Build the complete deterministic offline HTML manual from `docs/manual/`.
 *
 * @param {{ repoRoot?: string; registryPath?: string }} [options]
 * @returns {{ html: string; chapterCount: number; formulaCount: number }}
 */
export function buildOfflineManualHtml(options = {}) {
  const repoRoot = options.repoRoot ? path.resolve(options.repoRoot) : REPO_ROOT;
  const registryPath = options.registryPath
    ? path.resolve(options.registryPath)
    : path.join(repoRoot, 'docs', 'manual', 'formula-registry.json');

  const registry = JSON.parse(readFileSync(registryPath, 'utf8'));
  const chapterLinkMap = new Map();
  for (const ch of registry.chapters) {
    const basename = path.posix.basename(ch.file);
    chapterLinkMap.set(basename, `ch-${ch.id}`);
    chapterLinkMap.set(ch.file, `ch-${ch.id}`);
  }

  const tocItems = [];
  const chapterSections = [];

  for (const ch of registry.chapters) {
    const absPath = path.join(repoRoot, ch.file);
    const md = readFileSync(absPath, 'utf8');
    const anchor = `ch-${ch.id}`;
    const rendered = renderMarkdownToHtml(md, anchor, chapterLinkMap);
    tocItems.push(
      `<li><a href="#${anchor}"><span class="toc-num">${escapeHtml(ch.id)}</span> ${escapeHtml(ch.title)}</a></li>`,
    );
    chapterSections.push(
      `<section class="manual-chapter" id="${anchor}" data-search-chapter="${escapeHtml(ch.title.toLowerCase())}">\n${rendered.html}\n</section>`,
    );
  }

  // Interactive Formula Audit Ledger rendered straight from formula-registry.json
  const formulaRows = registry.formulas
    .map((f) => {
      const chAnchor = chapterLinkMap.get(f.chapter) ?? 'ch-00';
      const sources = f.sourceFiles.map((s) => `<code>${escapeHtml(s)}</code>`).join('<br />');
      const tests = f.verificationTests.map((t) => `<code>${escapeHtml(t)}</code>`).join('<br />');
      const searchBlob = `${f.id} ${f.title} ${f.domain} ${f.provenance} ${f.formula} ${f.sourceFiles.join(' ')}`.toLowerCase();
      return `<tr id="${escapeHtml(f.id)}" data-formula-row="${escapeHtml(searchBlob)}">
        <td><a class="eq-badge" href="#${escapeHtml(chAnchor)}">${escapeHtml(f.id)}</a></td>
        <td><strong>${escapeHtml(f.title)}</strong><div class="formula-expr">${escapeHtml(f.formula)}</div></td>
        <td><span class="prov prov-${escapeHtml(f.provenance)}">${escapeHtml(f.provenance)}</span></td>
        <td>${escapeHtml(f.units)}<div class="tol-note">${escapeHtml(f.toleranceOrBound)}</div></td>
        <td>${sources}</td>
        <td>${tests}</td>
      </tr>`;
    })
    .join('\n');

  tocItems.push(
    `<li><a href="#formula-ledger"><span class="toc-num">EQ</span> Formula Audit Ledger (${registry.formulas.length})</a></li>`,
  );

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>SJ Cad — Complete Platform &amp; Science Manual (v${escapeHtml(registry.platformVersion)})</title>
<style>
:root {
  --bg: #0f131a;
  --surface: #171c26;
  --surface-2: #1f2633;
  --border: #2c3547;
  --text: #e6ecf5;
  --muted: #9aa7bd;
  --accent: #5ba4ff;
  --code-bg: #11161f;
}
@media (prefers-color-scheme: light) {
  :root {
    --bg: #f6f8fb;
    --surface: #ffffff;
    --surface-2: #eef2f8;
    --border: #d4dce8;
    --text: #162030;
    --muted: #52627a;
    --accent: #1d5fd1;
    --code-bg: #eef2f8;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.55;
}
.layout { display: grid; grid-template-columns: 290px 1fr; min-height: 100vh; }
aside.sidebar {
  position: sticky;
  top: 0;
  height: 100vh;
  overflow-y: auto;
  background: var(--surface);
  border-right: 1px solid var(--border);
  padding: 18px 16px;
}
.brand { font-weight: 700; font-size: 1.05rem; margin-bottom: 4px; }
.meta { font-size: 0.78rem; color: var(--muted); margin-bottom: 12px; }
.search-box {
  width: 100%;
  padding: 8px 10px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text);
  font-size: 0.88rem;
  margin-bottom: 12px;
}
.toc { list-style: none; padding: 0; margin: 0; }
.toc li { margin: 4px 0; }
.toc a {
  display: flex;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 6px;
  color: var(--text);
  text-decoration: none;
  font-size: 0.85rem;
}
.toc a:hover { background: var(--surface-2); }
.toc-num {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.76rem;
  color: var(--accent);
  min-width: 22px;
}
.back-app {
  display: inline-block;
  margin-top: 14px;
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid var(--border);
  color: var(--accent);
  text-decoration: none;
  font-size: 0.82rem;
}
main.content { max-width: 1040px; padding: 28px 36px 80px; }
section.manual-chapter {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 24px 28px;
  margin-bottom: 24px;
}
h2 { margin-top: 0; border-bottom: 1px solid var(--border); padding-bottom: 8px; }
h3 { margin-top: 24px; color: var(--accent); }
h4 { margin-top: 16px; }
a { color: var(--accent); }
code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.86em;
  background: var(--code-bg);
  padding: 1px 5px;
  border-radius: 4px;
}
pre {
  background: var(--code-bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 12px;
  overflow-x: auto;
}
pre code { background: transparent; padding: 0; }
.math-block {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.88rem;
  background: var(--code-bg);
  border-left: 3px solid var(--accent);
  padding: 10px 14px;
  margin: 12px 0;
  overflow-x: auto;
  white-space: pre-wrap;
}
.math-inline {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.88em;
  color: var(--accent);
}
blockquote {
  margin: 12px 0;
  padding: 10px 14px;
  border-left: 3px solid var(--accent);
  background: var(--surface-2);
  border-radius: 0 6px 6px 0;
}
.table-wrap { overflow-x: auto; margin: 12px 0; }
table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
th, td { border: 1px solid var(--border); padding: 7px 9px; text-align: left; vertical-align: top; }
th { background: var(--surface-2); font-weight: 600; }
.eq-badge {
  display: inline-block;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.78rem;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(91, 164, 255, 0.16);
  color: var(--accent);
  text-decoration: none;
  white-space: nowrap;
}
.formula-expr {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.78rem;
  color: var(--muted);
  margin-top: 4px;
  word-break: break-word;
}
.tol-note { font-size: 0.78rem; color: var(--muted); margin-top: 3px; }
.prov {
  display: inline-block;
  font-size: 0.74rem;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  white-space: nowrap;
}
.prov-exact-analytical { background: #194d33; color: #9cf2c2; }
.prov-normative { background: #1a3d6e; color: #a7d1ff; }
.prov-empirical-calibrated { background: #5a3c12; color: #ffd68a; }
.prov-reference-default { background: #5c2525; color: #ffb3b3; }
.search-status { font-size: 0.78rem; color: var(--muted); margin-bottom: 10px; }
.hidden { display: none !important; }
@media (max-width: 900px) {
  .layout { grid-template-columns: 1fr; }
  aside.sidebar { position: static; height: auto; border-right: 0; border-bottom: 1px solid var(--border); }
  main.content { padding: 18px 14px 48px; }
}
@media print {
  aside.sidebar { display: none; }
  .layout { display: block; }
  main.content { max-width: 100%; padding: 0; }
  section.manual-chapter { border: 0; break-inside: avoid-page; }
}
</style>
</head>
<body>
<div class="layout">
  <aside class="sidebar">
    <div class="brand">SJ Cad Platform &amp; Science Manual</div>
    <div class="meta">v${escapeHtml(registry.platformVersion)} · Offline PWA Edition · ${registry.formulas.length} Audited Formula Families</div>
    <input id="manual-search" class="search-box" type="search" placeholder="Filter chapters or EQ-* formulas..." aria-label="Filter manual" />
    <div id="search-status" class="search-status">Showing all ${registry.chapters.length} chapters &amp; ${registry.formulas.length} formula groups</div>
    <ul class="toc">
      ${tocItems.join('\n      ')}
    </ul>
    <a class="back-app" href="/">← Back to SJ Cad Workbench</a>
  </aside>
  <main class="content">
    ${chapterSections.join('\n    ')}
    <section class="manual-chapter" id="formula-ledger">
      <h2>Executable Formula Audit Ledger (<code>docs/manual/formula-registry.json</code>)</h2>
      <p>Every formula below is verified automatically in CI by <code>packages/app/tests/manual-science-audit.test.ts</code> against live TypeScript source exports and quantitative calculations.</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Formula ID</th>
              <th>Title &amp; Governing Equation(s)</th>
              <th>Provenance</th>
              <th>Units &amp; Bound</th>
              <th>Source Files</th>
              <th>Verification Tests</th>
            </tr>
          </thead>
          <tbody>
            ${formulaRows}
          </tbody>
        </table>
      </div>
    </section>
  </main>
</div>
<script>
(function () {
  var input = document.getElementById('manual-search');
  var status = document.getElementById('search-status');
  var chapters = Array.prototype.slice.call(document.querySelectorAll('section.manual-chapter[data-search-chapter]'));
  var rows = Array.prototype.slice.call(document.querySelectorAll('tr[data-formula-row]'));
  if (!input || !status) return;
  input.addEventListener('input', function () {
    var q = input.value.trim().toLowerCase();
    var visChapters = 0;
    var visRows = 0;
    chapters.forEach(function (sec) {
      var match = !q || sec.textContent.toLowerCase().indexOf(q) !== -1;
      sec.classList.toggle('hidden', !match);
      if (match) visChapters += 1;
    });
    rows.forEach(function (tr) {
      var blob = tr.getAttribute('data-formula-row') || '';
      var match = !q || blob.indexOf(q) !== -1;
      tr.classList.toggle('hidden', !match);
      if (match) visRows += 1;
    });
    status.textContent = q
      ? 'Matched ' + visChapters + ' chapters & ' + visRows + ' formula groups'
      : 'Showing all ' + chapters.length + ' chapters & ' + rows.length + ' formula groups';
  });
})();
</script>
</body>
</html>
`;

  return {
    html,
    chapterCount: registry.chapters.length,
    formulaCount: registry.formulas.length,
  };
}

/**
 * Compile and write the standalone offline HTML manual to `outPath`.
 *
 * @param {{ repoRoot?: string; registryPath?: string; outPath?: string }} [options]
 */
export function writeOfflineManual(options = {}) {
  const outPath = options.outPath ? path.resolve(options.outPath) : DEFAULT_OUT_PATH;
  const result = buildOfflineManualHtml(options);
  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(outPath, result.html, 'utf8');
  return {
    outPath,
    bytes: Buffer.byteLength(result.html, 'utf8'),
    chapterCount: result.chapterCount,
    formulaCount: result.formulaCount,
  };
}

function parseArgs(argv) {
  let outPath = DEFAULT_OUT_PATH;
  let registryPath = DEFAULT_REGISTRY_PATH;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--out' && i + 1 < argv.length) {
      outPath = path.resolve(argv[++i]);
    } else if (arg.startsWith('--out=')) {
      outPath = path.resolve(arg.slice('--out='.length));
    } else if (arg === '--registry' && i + 1 < argv.length) {
      registryPath = path.resolve(argv[++i]);
    } else if (arg.startsWith('--registry=')) {
      registryPath = path.resolve(arg.slice('--registry='.length));
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return { outPath, registryPath };
}

function isExecutedDirectly() {
  const entryArg = process.argv[1];
  if (!entryArg) return false;
  const thisFile = fileURLToPath(import.meta.url);
  try {
    return realpathSync(entryArg) === realpathSync(thisFile);
  } catch {
    return path.resolve(entryArg) === path.resolve(thisFile);
  }
}

if (isExecutedDirectly()) {
  const parsed = parseArgs(process.argv.slice(2));
  const written = writeOfflineManual(parsed);
  process.stdout.write(
    `[manual:build] Wrote ${written.outPath} (${written.bytes} B, ${written.chapterCount} chapters, ${written.formulaCount} formula groups)\n`,
  );
}
