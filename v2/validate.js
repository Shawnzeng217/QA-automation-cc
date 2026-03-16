#!/usr/bin/env node
/**
 * validate.js — Main AEP Validation Engine v2
 *
 * Usage:
 *   node validate.js                     # run all refs with URLs
 *   node validate.js --ref 1,2,3         # run specific refs
 *   HEADED=1 node validate.js            # visible browser
 *   node validate.js --csv ../other.csv  # custom CSV path
 */

const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer');
const { parseCSV } = require('./csv-parser');
const { validateCase } = require('./deep-compare');
const { capturePageview, captureClick, sleep } = require('./aep-capture');
const { generateReport } = require('./report');

// ─── Config ───
const CONFIG = {
  headed: !!process.env.HEADED,
  viewport: { width: 1600, height: 1000 },
  // Timing buffers
  pageStabilizeMs: 20000,        // wait after page load
  digitalDataTimeoutMs: 30000,   // max wait for digitalData fields
  preClickBufferMs: 1000,        // wait before clicking
  postClickBufferMs: 6000,       // wait after clicking for data
  networkSettleMs: 5000,         // extra wait for AEP network
  interceptorWaitMs: 500,        // wait for interceptor to bind
  cooldownBetweenTests: 8000,    // cooldown between test cases
  retryAttempts: 2,              // retries for click capture
  navigationTimeout: 120000,     // page navigation timeout
};

async function main() {
  // parse args
  const args = process.argv.slice(2);
  let csvPath = path.resolve(__dirname, '..', 'lls_qa_element.csv');
  let targetRefs = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--csv' && args[i + 1]) csvPath = path.resolve(args[++i]);
    if (args[i] === '--ref' && args[i + 1]) targetRefs = args[++i].split(',').map(Number);
  }

  // parse CSV
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║       WebQA AEP Validation Engine v2                     ║');
  console.log('║       Adobe AEP Web SDK + digitalData Validator          ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  console.log(`[config] CSV: ${csvPath}`);
  console.log(`[config] Mode: ${CONFIG.headed ? 'HEADED (visible)' : 'HEADLESS'}`);
  console.log(`[config] Buffers: pre=${CONFIG.preClickBufferMs}ms, post=${CONFIG.postClickBufferMs}ms, settle=${CONFIG.networkSettleMs}ms`);
  console.log(`[config] Retries: ${CONFIG.retryAttempts}\n`);

  const allCases = parseCSV(csvPath);
  console.log(`[parse] Loaded ${allCases.length} test cases from CSV\n`);

  // ── Save parsed CSV data ──
  const outputDir = path.resolve(__dirname, 'output');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
  const parsedPath = path.join(outputDir, 'parsed_test_cases.json');
  fs.writeFileSync(parsedPath, JSON.stringify(allCases, null, 2));
  console.log(`[output] Parsed CSV → ${parsedPath}`);

  // filter
  let testCases = allCases;
  if (targetRefs) {
    testCases = allCases.filter(tc => targetRefs.includes(tc.ref));
    console.log(`[filter] Running refs: ${targetRefs.join(', ')}`);
  }

  // skip cases without URLs
  const runnableCases = testCases.filter(tc => tc.url && tc.url.startsWith('http'));
  const skippedCases = testCases.filter(tc => !tc.url || !tc.url.startsWith('http'));

  if (skippedCases.length > 0) {
    console.log(`[skip] Skipping ${skippedCases.length} refs without URLs: ${skippedCases.map(c => c.ref).join(', ')}`);
  }
  console.log(`[run] Will validate ${runnableCases.length} test cases\n`);

  // group by URL for efficiency (share browser page per URL)
  const urlGroups = new Map();
  for (const tc of runnableCases) {
    const key = tc.url;
    if (!urlGroups.has(key)) urlGroups.set(key, []);
    urlGroups.get(key).push(tc);
  }

  // launch browser
  const browser = await puppeteer.launch({
    headless: CONFIG.headed ? false : 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-web-security',
      '--disable-features=VizDisplayCompositor',
      `--window-size=${CONFIG.viewport.width},${CONFIG.viewport.height}`,
    ],
  });

  const results = [];

  // process each URL group
  for (const [url, cases] of urlGroups) {
    console.log(`\n${'═'.repeat(70)}`);
    console.log(`  URL: ${url}`);
    console.log(`  Tests: ${cases.map(c => `Ref ${c.ref} (${c.eventType})`).join(', ')}`);
    console.log(`${'═'.repeat(70)}`);

    // separate pageviews and clicks for this URL
    const pageviews = cases.filter(c => c.eventType === 'PAGEVIEW');
    const clicks = cases.filter(c => c.eventType === 'CLICK');

    // ── PAGEVIEW tests: single page load captures all ──
    if (pageviews.length > 0) {
      const page = await browser.newPage();
      await page.setViewport(CONFIG.viewport);

      // disable new tab/window navigation
      page.on('dialog', async dialog => {
        await dialog.dismiss();
      });

      try {
        for (const tc of pageviews) {
          console.log(`\n── Ref ${tc.ref} [PAGEVIEW] ──────────────────────────────`);
          console.log(`  Requirement: ${tc.requirement}`);
          console.log(`  Description: ${tc.description}`);

          const capture = await capturePageview(page, tc, {
            stabilizeMs: CONFIG.pageStabilizeMs,
            digitalDataTimeoutMs: CONFIG.digitalDataTimeoutMs,
            networkSettleMs: CONFIG.networkSettleMs,
          });

          // save intermediate capture data
          const capturePath = path.join(outputDir, `ref${tc.ref}_capture.json`);
          fs.writeFileSync(capturePath, JSON.stringify({
            ref: tc.ref, eventType: 'PAGEVIEW', url: tc.url,
            captureMethod: capture.captureMethod,
            digitalData: capture.digitalData,
            aepRequests: capture.aepRequests,
            aepRequestCount: capture.aepRequestCount,
          }, null, 2));
          console.log(`  [output] Capture → ${capturePath}`);

          const validation = validateCase(tc.expectedDataLayer, capture.digitalData);

          const result = {
            ref: tc.ref,
            section: tc.section,
            requirement: tc.requirement,
            description: tc.description,
            eventType: 'PAGEVIEW',
            url: tc.url,
            pass: validation.pass,
            diffs: validation.diffs,
            expected: tc.expectedDataLayer,
            actual: capture.digitalData,
            aepRequests: capture.aepRequests,
            aepRequestCount: capture.aepRequestCount,
            captureMethod: capture.captureMethod,
            error: null,
          };

          results.push(result);
          printResult(result);
        }
      } finally {
        await page.close();
      }
    }

    // ── CLICK tests: one page per click ──
    for (const tc of clicks) {
      console.log(`\n── Ref ${tc.ref} [CLICK] ──────────────────────────────`);
      console.log(`  Requirement: ${tc.requirement}`);
      console.log(`  Description: ${tc.description}`);
      console.log(`  Selectors: ${tc.cssSelectors.join(' | ')}`);
      console.log(`  Text: "${tc.name}"`);

      const page = await browser.newPage();
      await page.setViewport(CONFIG.viewport);

      // block popups
      page.on('dialog', async dialog => { await dialog.dismiss(); });
      // prevent new tabs
      await page.evaluateOnNewDocument(() => {
        window.open = () => null;
      });

      try {
        // Navigate to page first
        console.log(`  [nav] Loading ${tc.url}...`);
        await page.goto(tc.url, {
          waitUntil: 'domcontentloaded',
          timeout: CONFIG.navigationTimeout,
        });
        await sleep(CONFIG.pageStabilizeMs);

        // Capture click
        const capture = await captureClick(page, tc, {
          preClickBufferMs: CONFIG.preClickBufferMs,
          postClickBufferMs: CONFIG.postClickBufferMs,
          networkSettleMs: CONFIG.networkSettleMs,
          interceptorWaitMs: CONFIG.interceptorWaitMs,
          retryAttempts: CONFIG.retryAttempts,
        });

        // save intermediate capture data
        const capturePath = path.join(outputDir, `ref${tc.ref}_capture.json`);
        fs.writeFileSync(capturePath, JSON.stringify({
          ref: tc.ref, eventType: 'CLICK', url: tc.url,
          captureMethod: capture.captureMethod,
          elementInfo: capture.elementInfo,
          digitalData: capture.digitalData,
          aepRequests: capture.aepRequests,
          aepRequestCount: capture.aepRequestCount,
          error: capture.error,
        }, null, 2));
        console.log(`  [output] Capture → ${capturePath}`);

        const validation = validateCase(tc.expectedDataLayer, capture.digitalData);

        const result = {
          ref: tc.ref,
          section: tc.section,
          requirement: tc.requirement,
          description: tc.description,
          eventType: 'CLICK',
          url: tc.url,
          pass: validation.pass,
          diffs: validation.diffs,
          expected: tc.expectedDataLayer,
          actual: capture.digitalData,
          aepRequests: capture.aepRequests,
          aepRequestCount: capture.aepRequestCount,
          captureMethod: capture.captureMethod,
          elementInfo: capture.elementInfo,
          error: capture.error,
        };

        results.push(result);
        printResult(result);

      } catch (err) {
        const result = {
          ref: tc.ref,
          section: tc.section,
          requirement: tc.requirement,
          description: tc.description,
          eventType: 'CLICK',
          url: tc.url,
          pass: false,
          diffs: [],
          expected: tc.expectedDataLayer,
          actual: null,
          aepRequests: [],
          aepRequestCount: 0,
          captureMethod: 'error',
          error: err.message,
        };
        results.push(result);
        printResult(result);
      } finally {
        await page.close();
      }

      // cooldown between tests
      console.log(`  [cooldown] Waiting ${CONFIG.cooldownBetweenTests}ms...`);
      await sleep(CONFIG.cooldownBetweenTests);
    }
  }

  // add skipped cases to results
  for (const tc of skippedCases) {
    results.push({
      ref: tc.ref,
      section: tc.section,
      requirement: tc.requirement,
      description: tc.description,
      eventType: tc.eventType,
      url: tc.url || '(no URL)',
      pass: null,
      diffs: [],
      expected: tc.expectedDataLayer,
      actual: null,
      aepRequests: [],
      aepRequestCount: 0,
      captureMethod: 'skipped',
      error: 'No URL provided — cannot run automated test',
    });
  }

  // sort by ref
  results.sort((a, b) => a.ref - b.ref);

  // close browser
  await browser.close();

  // generate reports
  const reportDir = path.resolve(__dirname, 'reports');
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
  const jsonPath = path.join(reportDir, `validation_${timestamp}.json`);
  const mdPath = path.join(reportDir, `validation_${timestamp}.md`);

  fs.writeFileSync(jsonPath, JSON.stringify(results, null, 2));
  console.log(`\n[report] JSON: ${jsonPath}`);

  const mdReport = generateReport(results);
  fs.writeFileSync(mdPath, mdReport);
  console.log(`[report] Markdown: ${mdPath}`);

  // summary
  printSummary(results);
}

function printResult(result) {
  const status = result.pass === null ? '⏭ SKIP' : result.pass ? '✅ PASS' : '❌ FAIL';
  console.log(`\n  ┌─ Result: ${status}`);
  console.log(`  │ AEP Requests: ${result.aepRequestCount}`);

  if (result.aepRequests.length > 0) {
    console.log(`  │ AEP Events:`);
    for (const req of result.aepRequests) {
      console.log(`  │   ${req.events.join(', ')} (${req.method})`);
    }
  }

  console.log(`  │ Capture Method: ${result.captureMethod}`);

  if (result.error) {
    console.log(`  │ Error: ${result.error}`);
  }

  const failures = (result.diffs || []).filter(d => !d.match);
  if (failures.length > 0) {
    console.log(`  │ Mismatches (${failures.length}):`);
    for (const f of failures.slice(0, 5)) {
      console.log(`  │   ${f.path}: expected="${f.expected}" actual="${f.actual}"`);
    }
    if (failures.length > 5) console.log(`  │   ... and ${failures.length - 5} more`);
  }
  console.log(`  └─────────────────────────────────────────`);
}

function printSummary(results) {
  const passed = results.filter(r => r.pass === true).length;
  const failed = results.filter(r => r.pass === false).length;
  const skipped = results.filter(r => r.pass === null).length;
  const total = results.length;

  console.log(`\n${'═'.repeat(70)}`);
  console.log(`  VALIDATION SUMMARY`);
  console.log(`${'═'.repeat(70)}`);
  console.log(`  Total: ${total} | Pass: ${passed} | Fail: ${failed} | Skip: ${skipped}`);
  console.log(`  Pass Rate: ${total - skipped > 0 ? ((passed / (total - skipped)) * 100).toFixed(1) : 0}%`);
  console.log(`${'═'.repeat(70)}`);

  // AEP request summary
  console.log(`\n  AEP Web SDK Request Summary:`);
  for (const r of results) {
    if (r.pass === null) continue;
    const evtNames = r.aepRequests.flatMap(a => a.events);
    const unique = [...new Set(evtNames)];
    console.log(`  Ref ${String(r.ref).padStart(2)}: ${r.aepRequestCount} request(s) → [${unique.join(', ')}]`);
  }

  console.log(`\n  Data Layer Validation:`);
  for (const r of results) {
    const status = r.pass === null ? 'SKIP' : r.pass ? 'PASS' : 'FAIL';
    const failCount = (r.diffs || []).filter(d => !d.match).length;
    const marker = r.pass ? '✅' : r.pass === null ? '⏭' : '❌';
    console.log(`  ${marker} Ref ${String(r.ref).padStart(2)} [${r.eventType.padEnd(8)}] ${status.padEnd(4)} | ${r.captureMethod} | ${failCount} mismatches`);
  }
  console.log('');
}

main().catch(err => {
  console.error('\n[FATAL]', err);
  process.exit(1);
});
