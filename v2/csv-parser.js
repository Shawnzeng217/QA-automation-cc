/**
 * csv-parser.js — Robust CSV parser for lls_qa_element.csv
 * Handles GBK/UTF-8 encoding, multi-line quoted fields, embedded scripts
 */
const fs = require('fs');
const iconv = require('iconv-lite');

// ---------- encoding detection ----------
function detectEncoding(buf) {
  if (buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) return 'utf8-bom';
  // heuristic: try utf-8 first; if the decoded string looks garbled, fall back to GBK
  const sample = buf.toString('utf8', 0, Math.min(buf.length, 2000));
  if (/ref|Section|Requirement|Description|Data layer/i.test(sample)) return 'utf8';
  return 'gbk';
}

// ---------- CSV field-level parser ----------
function parseCSVLine(text) {
  const rows = [];
  let i = 0;
  const len = text.length;

  function readField() {
    if (i >= len) return '';
    if (text[i] === '"') {
      i++; // skip opening quote
      let field = '';
      while (i < len) {
        if (text[i] === '"') {
          if (i + 1 < len && text[i + 1] === '"') {
            field += '"';
            i += 2;
          } else {
            i++; // skip closing quote
            break;
          }
        } else {
          field += text[i];
          i++;
        }
      }
      return field;
    }
    // unquoted
    let field = '';
    while (i < len && text[i] !== ',' && text[i] !== '\n' && text[i] !== '\r') {
      field += text[i];
      i++;
    }
    return field;
  }

  while (i < len) {
    const row = [];
    while (i < len) {
      const field = readField();
      row.push(field);
      if (i < len && text[i] === ',') { i++; continue; }
      if (i < len && text[i] === '\r') i++;
      if (i < len && text[i] === '\n') i++;
      break;
    }
    if (row.length > 1 || (row.length === 1 && row[0].trim() !== '')) {
      rows.push(row);
    }
  }
  return rows;
}

// ---------- clean data-layer JSON ----------
function cleanDataLayer(raw) {
  if (!raw || !raw.trim()) return null;
  let s = raw.trim();

  // strip any leading < that is NOT part of <script (e.g. "<<script")
  s = s.replace(/^<+(?=<script)/i, '');
  // strip <script> tags (including malformed ones)
  s = s.replace(/<\/?script[^>]*>/gi, '');
  // strip "Data Layer" prefix (with optional newline)
  s = s.replace(/^\s*Data\s+Layer\s*/i, '');
  // strip "var digitalData = "
  s = s.replace(/^\s*var\s+digitalData\s*=\s*/i, '');
  // strip trailing semicolons
  s = s.replace(/;\s*$/, '');
  // remove single-line JS comments, but preserve content inside quotes
  // strategy: process line by line, strip // comments that are outside of string values
  s = s.split('\n').map(line => {
    // find // that is NOT inside a quoted string
    let inString = false;
    let quoteChar = '';
    for (let j = 0; j < line.length; j++) {
      const ch = line[j];
      if (inString) {
        if (ch === '\\') { j++; continue; } // skip escaped char
        if (ch === quoteChar) inString = false;
      } else {
        if (ch === '"' || ch === "'") { inString = true; quoteChar = ch; }
        else if (ch === '/' && line[j + 1] === '/') {
          return line.substring(0, j).trimEnd();
        }
      }
    }
    return line;
  }).join('\n');
  // remove multi-line comments
  s = s.replace(/\/\*[\s\S]*?\*\//g, '');
  // fix unquoted keys: bareword: → "bareword":
  s = s.replace(/([{,]\s*)([a-zA-Z_$][\w$]*)\s*:/g, '$1"$2":');
  // fix trailing commas before } or ]
  s = s.replace(/,\s*([}\]])/g, '$1');
  // remove blank lines (from stripped comments)
  s = s.replace(/^\s*$/gm, '');
  s = s.replace(/\n{2,}/g, '\n');
  // fix missing comma between properties: "value"\n  "key": → "value",\n  "key":
  s = s.replace(/(["}\]])\s*\n(\s*")/g, '$1,\n$2');
  // trim whitespace
  s = s.trim();

  try {
    return JSON.parse(s);
  } catch (e) {
    // try wrapping in object
    try {
      return JSON.parse(`{${s}}`);
    } catch (e2) {
      // fallback: regex extract common fields
      try {
        const obj = {};
        const clickIDMatch = s.match(/"clickID"\s*:\s*"([^"]*)"/);
        if (clickIDMatch) {
          obj.click = { clickID: clickIDMatch[1] };
        }
        // extract global.page fields
        const page = {};
        for (const key of ['language', 'brandCode', 'primaryCategory', 'pageType', 'siteName', 'version', 'pageDetail1']) {
          const m = s.match(new RegExp(`"${key}"\\s*:\\s*"([^"]*)"`));
          if (m) page[key] = m[1];
        }
        if (Object.keys(page).length > 0) {
          obj.global = { page };
        }
        // extract property
        const propMatch = s.match(/"propertyCode"\s*:\s*"([^"]*)"/);
        if (propMatch) {
          if (!obj.global) obj.global = {};
          obj.global.property = { propertyCode: propMatch[1] };
        }
        if (Object.keys(obj).length > 0) {
          console.warn('  [csv-parser] Used regex fallback for data layer');
          return obj;
        }
      } catch {}
      console.warn('  [csv-parser] Could not parse data layer:', e.message);
      return null;
    }
  }
}

// ---------- determine event type ----------
function detectEventType(description, implementNotes, dataLayer) {
  const desc = (description || '').toLowerCase();
  const impl = (implementNotes || '').toLowerCase();

  // explicit pageview indicators
  if (/page\s*load|opens?\s+(the\s+)?/i.test(desc) && !/click/i.test(desc)) return 'PAGEVIEW';
  if (/brand_page|honors_page|property.page|search_page/i.test(impl) && !/click/i.test(impl)) return 'PAGEVIEW';

  // if data layer has click.clickID → CLICK
  if (dataLayer && dataLayer.click && dataLayer.click.clickID) return 'CLICK';

  // description says "click"
  if (/click/i.test(desc)) return 'CLICK';

  // default to PAGEVIEW
  return 'PAGEVIEW';
}

// ---------- build CSS selectors from class column ----------
function buildSelectors(classCol) {
  if (!classCol || !classCol.trim()) return [];
  const raw = classCol.trim();
  const selectors = [];

  // "a.more-link" or "button.search-button" — already a valid selector
  if (/^[a-z]+\.[a-zA-Z]/.test(raw)) {
    selectors.push(raw);
  }

  // space-separated class names → ".cls1.cls2"
  const parts = raw.split(/\s+/);
  if (parts.length > 0) {
    selectors.push('.' + parts.join('.'));
    // also try each individual class
    parts.forEach(p => {
      const cls = p.startsWith('.') ? p : '.' + p;
      selectors.push(cls);
    });
  }

  // original as-is
  if (!raw.startsWith('.') && !raw.startsWith('#')) {
    selectors.push('.' + raw.replace(/\s+/g, '.'));
  }

  // dedupe
  return [...new Set(selectors)];
}

// ---------- main parse ----------
function parseCSV(filePath) {
  const buf = fs.readFileSync(filePath);
  const enc = detectEncoding(buf);
  let text;
  if (enc === 'utf8-bom') {
    text = buf.toString('utf8').replace(/^\uFEFF/, '');
  } else if (enc === 'utf8') {
    text = buf.toString('utf8');
  } else {
    text = iconv.decode(buf, 'gbk');
  }

  const rows = parseCSVLine(text);
  if (rows.length < 2) throw new Error('CSV has no data rows');

  // map headers
  const headerRow = rows[0].map(h => h.trim().toLowerCase());
  const colIdx = {};
  headerRow.forEach((h, i) => {
    if (/^ref$/i.test(h)) colIdx.ref = i;
    else if (/section/i.test(h)) colIdx.section = i;
    else if (/requirement/i.test(h)) colIdx.requirement = i;
    else if (/description/i.test(h)) colIdx.description = i;
    else if (/implement/i.test(h)) colIdx.implementNotes = i;
    else if (/data\s*layer/i.test(h)) colIdx.dataLayer = i;
    else if (/^url$/i.test(h)) colIdx.url = i;
    else if (/^class$/i.test(h)) colIdx.cssClass = i;
    else if (/^name$/i.test(h)) colIdx.name = i;
  });

  const testCases = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const ref = parseInt(row[colIdx.ref], 10);
    if (isNaN(ref)) continue;

    const url = (row[colIdx.url] || '').trim();
    const rawDataLayer = row[colIdx.dataLayer] || '';
    const parsedDataLayer = cleanDataLayer(rawDataLayer);
    const description = (row[colIdx.description] || '').trim();
    const implementNotes = (row[colIdx.implementNotes] || '').trim();
    const eventType = detectEventType(description, implementNotes, parsedDataLayer);
    const cssClassRaw = (row[colIdx.cssClass] || '').trim();
    const name = (row[colIdx.name] || '').trim();

    testCases.push({
      ref,
      section: (row[colIdx.section] || '').trim(),
      requirement: (row[colIdx.requirement] || '').trim(),
      description,
      implementNotes,
      expectedDataLayer: parsedDataLayer,
      url,
      cssSelectors: buildSelectors(cssClassRaw),
      cssClassRaw,
      name,
      eventType,
    });
  }

  return testCases;
}

module.exports = { parseCSV, cleanDataLayer, buildSelectors };
