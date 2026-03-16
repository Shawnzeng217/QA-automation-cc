/**
 * deep-compare.js — Recursive comparison of expected vs actual digitalData
 * Supports dynamic placeholders: {dynamic}, {CTYHOCN}, {Hotel Brand}, {Dynamic}
 */

const PLACEHOLDER_RE = /^\{[^}]+\}$/;

function isPlaceholder(val) {
  return typeof val === 'string' && PLACEHOLDER_RE.test(val.trim());
}

function deepCompare(expected, actual, path = '') {
  const diffs = [];

  if (expected === null || expected === undefined) {
    return diffs; // nothing to validate
  }

  if (typeof expected === 'object' && !Array.isArray(expected)) {
    if (typeof actual !== 'object' || actual === null || Array.isArray(actual)) {
      diffs.push({
        path: path || '(root)',
        match: false,
        expected: JSON.stringify(expected),
        actual: actual === undefined ? 'MISSING' : JSON.stringify(actual),
        comment: 'Expected object but got non-object',
      });
      return diffs;
    }

    for (const key of Object.keys(expected)) {
      const childPath = path ? `${path}.${key}` : key;
      const expVal = expected[key];
      const actVal = actual[key];

      if (actVal === undefined) {
        diffs.push({
          path: childPath,
          match: false,
          expected: JSON.stringify(expVal),
          actual: 'MISSING',
          comment: 'Field missing in actual data',
        });
        continue;
      }

      diffs.push(...deepCompare(expVal, actVal, childPath));
    }
    return diffs;
  }

  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) {
      diffs.push({
        path,
        match: false,
        expected: JSON.stringify(expected),
        actual: JSON.stringify(actual),
        comment: 'Expected array but got non-array',
      });
      return diffs;
    }
    for (let i = 0; i < expected.length; i++) {
      diffs.push(...deepCompare(expected[i], actual[i], `${path}[${i}]`));
    }
    return diffs;
  }

  // primitive comparison
  const expStr = String(expected).trim();
  const actStr = actual === undefined ? '' : String(actual).trim();

  // pure placeholder: accept any non-empty value
  if (isPlaceholder(expStr)) {
    const pass = actStr.length > 0 && actStr !== 'undefined' && actStr !== 'null';
    diffs.push({
      path,
      match: pass,
      expected: expStr,
      actual: actStr,
      comment: pass ? 'Dynamic placeholder matched' : 'Dynamic placeholder: actual is empty',
    });
    return diffs;
  }

  // partial placeholder: e.g. "Navigator > btn_{dynamic}" — convert to regex
  if (/\{[^}]+\}/.test(expStr)) {
    // First replace placeholders with a safe token, then escape regex chars, then restore
    const TOKEN = '___PLACEHOLDER___';
    let idx = 0;
    const placeholders = [];
    const tokenized = expStr.replace(/\{[^}]+\}/g, (m) => {
      placeholders.push(m);
      return TOKEN + (idx++) + TOKEN;
    });
    const escaped = tokenized.replace(/[-/\\^$*+?.()|[\]]/g, '\\$&');
    const pattern = escaped.replace(new RegExp(TOKEN + '(\\d+)' + TOKEN, 'g'), '.+');
    try {
      const regex = new RegExp('^' + pattern + '$', 'i');
      const pass = regex.test(actStr);
      diffs.push({
        path,
        match: pass,
        expected: expStr,
        actual: actStr,
        comment: pass ? 'Partial placeholder matched' : 'Partial placeholder: pattern mismatch',
      });
      return diffs;
    } catch {}
  }

  // empty-string expected with "if nothing do NOT return" pattern → skip if missing
  if (expStr === '' && (actStr === '' || actual === undefined)) {
    // spec says "if nothing do NOT return this" — acceptable if missing
    diffs.push({
      path,
      match: true,
      expected: '(empty or absent)',
      actual: actStr || 'ABSENT',
      comment: 'Optional empty field — acceptable',
    });
    return diffs;
  }

  // case-insensitive comparison
  const match = expStr.toLowerCase() === actStr.toLowerCase();
  diffs.push({
    path,
    match,
    expected: expStr,
    actual: actStr,
    comment: match ? 'Match' : 'Value mismatch',
  });

  return diffs;
}

function validateCase(expected, actual) {
  if (!expected) return { pass: true, diffs: [], actual, expected };
  if (!actual) {
    return {
      pass: false,
      diffs: [{ path: '(root)', match: false, expected: 'object', actual: 'null/undefined', comment: 'No data captured' }],
      actual: null,
      expected,
    };
  }

  const diffs = deepCompare(expected, actual);
  const pass = diffs.every(d => d.match);
  return { pass, diffs, actual, expected };
}

module.exports = { deepCompare, validateCase, isPlaceholder };
