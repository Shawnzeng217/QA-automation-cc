#!/usr/bin/env node
/**
 * auto-discover.js — Auto-discover page elements for test cases
 *
 * Step 1: Uses agent-browser to navigate pages, capture snapshots & annotated screenshots
 * Step 2: Outputs structured data for AI-based semantic matching
 *
 * Usage:
 *   node auto-discover.js                    # all refs with URLs
 *   node auto-discover.js --ref 4,6,10,14    # specific refs
 *   node auto-discover.js --no-screenshot    # skip screenshots
 *   node auto-discover.js --csv ../other.csv # custom CSV
 */

const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');
const { parseCSV } = require('./csv-parser');

const OUTPUT_DIR = path.resolve(__dirname, 'output');
const SCREENSHOT_DIR = path.join(OUTPUT_DIR, 'screenshots');

function ensureDirs() {
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  if (!fs.existsSync(SCREENSHOT_DIR)) fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

function run(cmd, opts = {}) {
  try {
    return execSync(cmd, {
      timeout: opts.timeout || 60000,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      ...opts,
    }).trim();
  } catch (e) {
    console.error(`  [cmd-error] ${cmd}: ${e.message.substring(0, 200)}`);
    return null;
  }
}

function stripAnsi(str) {
  return str.replace(/\x1b\[[0-9;]*m/g, '');
}

function parseSnapshot(rawSnapshot) {
  const lines = stripAnsi(rawSnapshot).split('\n');
  const elements = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('[')) continue; // skip empty / status lines

    // parse: - role "text" [ref=eN] [attributes...]
    const match = trimmed.match(/^-\s+([\w]+)\s+"([^"]*)"\s+\[ref=(e\d+)\]/);
    if (match) {
      elements.push({
        role: match[1],
        text: match[2],
        ref: match[3],
        raw: trimmed,
      });
      continue;
    }
    // parse: - role [ref=eN] (no text)
    const match2 = trimmed.match(/^-\s+([\w]+)\s+\[ref=(e\d+)\]/);
    if (match2) {
      elements.push({
        role: match2[1],
        text: '',
        ref: match2[2],
        raw: trimmed,
      });
      continue;
    }
    // parse: - role "text" [ref=eN] with more attributes
    const match3 = trimmed.match(/^-\s+([\w]+)\s+"(.+?)"\s+\[ref=(e\d+)\]/);
    if (match3) {
      elements.push({
        role: match3[1],
        text: match3[2],
        ref: match3[3],
        raw: trimmed,
      });
    }
  }
  return elements;
}

function getElementCSS(ref) {
  // Use agent-browser eval to get element CSS classes
  const js = `
    const el = document.querySelector('[data-ref="${ref}"]') ||
               document.querySelectorAll('*')[Array.from(document.querySelectorAll('*')).findIndex(e => e.getAttribute && e.getAttribute('data-pw-ref') === '${ref}')];
    if (!el) return 'not_found';
    return JSON.stringify({
      tag: el.tagName,
      classes: el.className,
      id: el.id,
      href: el.href || '',
      ariaLabel: el.getAttribute('aria-label') || '',
      parentClasses: el.parentElement ? el.parentElement.className : '',
      parentTag: el.parentElement ? el.parentElement.tagName : ''
    });
  `;
  // Try to get CSS info via eval
  const result = run(`agent-browser eval '${js.replace(/'/g, "\\'")}'`, { timeout: 10000 });
  if (result) {
    try {
      return JSON.parse(stripAnsi(result));
    } catch {}
  }
  return null;
}

async function main() {
  const args = process.argv.slice(2);
  let csvPath = path.resolve(__dirname, '..', 'lls_qa_element.csv');
  let targetRefs = null;
  let takeScreenshot = true;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--csv' && args[i + 1]) csvPath = path.resolve(args[++i]);
    if (args[i] === '--ref' && args[i + 1]) {
      const refArg = args[++i];
      targetRefs = refArg.split(',').map(Number);
    }
    if (args[i] === '--no-screenshot') takeScreenshot = false;
  }

  ensureDirs();

  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║       WebQA Auto Element Discovery                       ║');
  console.log('║       agent-browser + AI Semantic Matching               ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  // Parse CSV
  const allCases = parseCSV(csvPath);
  console.log(`[parse] Loaded ${allCases.length} test cases from CSV`);

  // Filter
  let testCases = allCases;
  if (targetRefs) {
    testCases = allCases.filter(tc => targetRefs.includes(tc.ref));
    console.log(`[filter] Running refs: ${targetRefs.join(', ')}`);
  }

  // Only CLICK events need element discovery (PAGEVIEW = page load, no element needed)
  const clickCases = testCases.filter(tc => tc.eventType === 'CLICK' && tc.url);
  const pageviewCases = testCases.filter(tc => tc.eventType === 'PAGEVIEW' && tc.url);
  console.log(`[info] ${clickCases.length} CLICK cases need element discovery`);
  console.log(`[info] ${pageviewCases.length} PAGEVIEW cases (no element needed)\n`);

  // Group by URL
  const urlGroups = new Map();
  for (const tc of clickCases) {
    if (!urlGroups.has(tc.url)) urlGroups.set(tc.url, []);
    urlGroups.get(tc.url).push(tc);
  }

  const allResults = [];

  for (const [url, cases] of urlGroups) {
    console.log(`${'═'.repeat(70)}`);
    console.log(`  URL: ${url}`);
    console.log(`  Test Cases: ${cases.map(c => `Ref ${c.ref}`).join(', ')}`);
    console.log(`${'═'.repeat(70)}\n`);

    // 1. Open page
    console.log('  [1/3] Opening page with agent-browser...');
    const openResult = run(`agent-browser open "${url}"`, { timeout: 120000 });
    if (!openResult) {
      console.error('  [ERROR] Failed to open page');
      continue;
    }
    console.log(`  ${stripAnsi(openResult)}`);

    // Wait for page to stabilize
    console.log('  [wait] Waiting 10s for page stabilization...');
    run('agent-browser wait 10000');

    // Scroll full page to ensure lazy-loaded elements are visible
    console.log('  [scroll] Scrolling page to load all elements...');
    for (let i = 0; i < 5; i++) {
      run('agent-browser scroll down 800');
      run('agent-browser wait 1000');
    }
    // Scroll back to top
    run(`agent-browser eval "window.scrollTo(0, 0)"`);
    run('agent-browser wait 2000');

    // 2. Take snapshot
    console.log('  [2/3] Capturing interactive elements snapshot...');
    const rawSnapshot = run('agent-browser snapshot -i -C', { timeout: 30000 });
    if (!rawSnapshot) {
      console.error('  [ERROR] Failed to capture snapshot');
      continue;
    }

    const cleanSnapshot = stripAnsi(rawSnapshot);
    const elements = parseSnapshot(rawSnapshot);
    console.log(`  Found ${elements.length} interactive elements`);

    // Save raw snapshot
    const urlSlug = url.replace(/https?:\/\//, '').replace(/[^a-z0-9]/gi, '_').substring(0, 50);
    const snapshotPath = path.join(OUTPUT_DIR, `snapshot_${urlSlug}.txt`);
    fs.writeFileSync(snapshotPath, cleanSnapshot);
    console.log(`  Snapshot saved → ${snapshotPath}`);

    // 3. Take annotated screenshot
    let screenshotPath = null;
    if (takeScreenshot) {
      console.log('  [3/3] Taking annotated screenshot...');
      screenshotPath = path.join(SCREENSHOT_DIR, `${urlSlug}_annotated.png`);
      const ssResult = run(`agent-browser screenshot --annotate --full "${screenshotPath}"`, { timeout: 30000 });
      if (ssResult) {
        console.log(`  Screenshot saved → ${screenshotPath}`);
      }
    }

    // Build discovery data for each test case
    for (const tc of cases) {
      console.log(`\n  ── Ref ${tc.ref}: ${tc.requirement}`);
      console.log(`     Description: ${tc.description}`);

      allResults.push({
        ref: tc.ref,
        section: tc.section,
        requirement: tc.requirement,
        description: tc.description,
        implementNotes: tc.implementNotes,
        url: tc.url,
        eventType: tc.eventType,
        // what we already have (manually set)
        manualClass: tc.cssClassRaw || '',
        manualName: tc.name || '',
        // for AI matching
        snapshotFile: snapshotPath,
        screenshotFile: screenshotPath,
        elementCount: elements.length,
      });
    }

    // Close page to free resources
    run('agent-browser close');
    console.log('\n  [done] Page closed\n');
  }

  // Also include PAGEVIEW cases (no element discovery needed)
  for (const tc of pageviewCases) {
    allResults.push({
      ref: tc.ref,
      section: tc.section,
      requirement: tc.requirement,
      description: tc.description,
      implementNotes: tc.implementNotes,
      url: tc.url,
      eventType: tc.eventType,
      manualClass: tc.cssClassRaw || '',
      manualName: tc.name || '',
      snapshotFile: null,
      screenshotFile: null,
      elementCount: 0,
      note: 'PAGEVIEW — no element discovery needed',
    });
  }

  // Sort by ref
  allResults.sort((a, b) => a.ref - b.ref);

  // Save discovery data
  const discoveryPath = path.join(OUTPUT_DIR, 'discovery_data.json');
  fs.writeFileSync(discoveryPath, JSON.stringify(allResults, null, 2));
  console.log(`\n[output] Discovery data → ${discoveryPath}`);

  // Print summary
  console.log(`\n${'═'.repeat(70)}`);
  console.log('  AUTO-DISCOVERY SUMMARY');
  console.log(`${'═'.repeat(70)}`);
  console.log(`  Total: ${allResults.length} test cases`);
  console.log(`  CLICK (need element discovery): ${clickCases.length}`);
  console.log(`  PAGEVIEW (no element needed): ${pageviewCases.length}`);
  console.log(`  URLs processed: ${urlGroups.size}`);
  console.log(`\n  Next step: Use Claude Code to read snapshot files and match elements.`);
  console.log(`  Run: "读取 snapshot 文件和截图，为每个 ref 匹配最佳元素"\n`);
}

main().catch(err => {
  console.error('\n[FATAL]', err);
  process.exit(1);
});
