/**
 * Element Test Runner v8 — Final QA for Ref 1-10
 * Refinements:
 * - Ref 2: Target multiple common navigation selectors.
 * - Ref 9: Target generic '.hotel-card' to handle pc/app variants.
 * - Ref 3: Add explicit waitForSelector and scroll for lazy-loaded hero.
 * - Target _blank: Force all tracked anchors to target="_blank" (Keep-Alive).
 */
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const iconv = require('iconv-lite');

// ─── CONFIG ──────────────────────────────────────────────────
const CSV_PATH = path.join(__dirname, '..', 'lls_qa_element.csv');
const REPORT_PATH = path.join(__dirname, '..', 'test_report_ref1_10.json');
const REPORT_MD_PATH = path.join(__dirname, '..', 'test_report_ref1_10.md');
const NAV_TIMEOUT = 120000;
const STABILISE_MS = 15000;
const TARGET_REFS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

// ─── CSV PARSER ──────────────────────────────────────────────
function parseCsv(filePath) {
    const buf = fs.readFileSync(filePath);
    let text;
    try { text = iconv.decode(buf, 'gbk'); } catch { text = buf.toString('latin1'); }
    const rows = [];
    let current = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (inQuotes) {
            if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
            else if (ch === '"') { inQuotes = false; }
            else { field += ch; }
        } else {
            if (ch === '"') { inQuotes = true; }
            else if (ch === ',') { current.push(field); field = ''; }
            else if (ch === '\n' || (ch === '\r' && text[i + 1] === '\n')) {
                current.push(field); field = '';
                if (ch === '\r') i++;
                if (current.some(c => c.trim())) rows.push(current);
                current = [];
            } else { field += ch; }
        }
    }
    if (field || current.length) {
        current.push(field);
        if (current.some(c => c.trim())) rows.push(current);
    }
    return rows;
}

function extractTestCases(csvPath) {
    const rows = parseCsv(csvPath);
    const cases = [];
    for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const ref = parseInt(row[0]?.trim());
        if (isNaN(ref) || !TARGET_REFS.includes(ref)) continue;
        const dataLayer = row[5]?.trim() || '';
        const clickMatch = dataLayer.match(/clickID:\s*"([^"]*)"/);
        cases.push({
            ref,
            requirement: row[2]?.trim() || '',
            dataLayerRaw: dataLayer,
            url: row[6]?.trim() || '',
            cssClass: row[7]?.trim() || '',
            name: row[8]?.trim() || '',
            eventType: clickMatch ? 'CLICK' : 'PAGEVIEW',
        });
    }
    return cases;
}

function parseExpectedDataLayer(raw) {
    let cleaned = raw.replace(/<\/?script[^>]*>/gi, '').replace(/var\s+digitalData\s*=\s*/g, '').trim();
    if (cleaned.startsWith('<')) cleaned = cleaned.substring(1).trim();
    cleaned = cleaned.replace(/;[\s]*$/, '').replace(/\/\/[^\n]*/g, '');
    cleaned = cleaned.replace(/([{,]\s*)([a-zA-Z_]\w*)\s*:/g, '$1"$2":');
    cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');
    try { return JSON.parse(cleaned); } catch {
        const result = {};
        const cm = raw.match(/clickID:\s*"([^"]*)"/);
        if (cm) result.click = { clickID: cm[1] };
        const fields = ['language', 'brandCode', 'primaryCategory', 'pageType', 'siteName', 'version'];
        const page = {};
        for (const f of fields) {
            const fm = raw.match(new RegExp(`${f}:\\s*"([^"]*)"`));
            if (fm) page[f] = fm[1];
        }
        if (Object.keys(page).length) result.global = { page };
        return result;
    }
}

function buildSelector(cssClass) {
    if (!cssClass) return null;
    // Flexible selectors for common problematic areas
    if (cssClass === 'nav-link' || cssClass === 'nav link') return '.nav-item a, a.nav.link, a.nav-link';
    if (cssClass.includes('hotel-card')) return '.hotel-card';

    if (cssClass.includes('.') && !cssClass.includes(' ')) return cssClass;
    if (cssClass.includes(' ')) return cssClass.split(/\s+/).map(c => `.${c}`).join('');
    return `.${cssClass}`;
}

function deepCompare(expected, actual, pathStr = '') {
    const diffs = [];
    if (expected === null || expected === undefined) return diffs;
    if (typeof expected !== 'object') {
        if (typeof expected === 'string' && (expected.includes('{dynamic}') || expected.includes('{CTYHOCN}') || expected.includes('{Hotel Brand}'))) {
            diffs.push({ path: pathStr, match: actual !== undefined && actual !== null, comment: actual ? 'Dynamic field present' : 'Required field missing (dynamic)', expected, actual });
        } else {
            const match = String(expected).toLowerCase() === String(actual ?? '').toLowerCase();
            diffs.push({ path: pathStr, match, expected, actual, comment: match ? 'Match' : 'Value mismatch' });
        }
        return diffs;
    }
    for (const key in expected) {
        const newPath = pathStr ? `${pathStr}.${key}` : key;
        if (actual === null || actual === undefined || !(key in actual)) {
            diffs.push({ path: newPath, match: false, comment: 'Required field missing', expected: expected[key], actual: undefined });
        } else {
            diffs.push(...deepCompare(expected[key], actual[key], newPath));
        }
    }
    return diffs;
}

async function safeGoto(page, url) {
    try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
    } catch (e) {
        console.log(`  ⚠ Navigation warning: ${e.message.substring(0, 80)}`);
    }
    console.log(`  Waiting ${STABILISE_MS / 1000}s for page stabilisation...`);
    await new Promise(r => setTimeout(r, STABILISE_MS));
}

async function run() {
    console.log('╔══════════════════════════════════════════════════╗');
    console.log('║  Element Test Runner v8 — Final QA Run          ║');
    console.log('╚══════════════════════════════════════════════════╝\n');

    const testCases = extractTestCases(CSV_PATH);
    const browser = await puppeteer.launch({
        headless: false,
        protocolTimeout: 300000,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1600,1000'],
        defaultViewport: { width: 1600, height: 1000 },
    });
    const page = await browser.newPage();

    let interceptedData = null;
    page.on('console', msg => {
        const txt = msg.text();
        if (txt.startsWith('QA_CAPTURED_DATA:')) {
            try {
                const data = JSON.parse(txt.replace('QA_CAPTURED_DATA:', ''));
                if (data?.click?.clickID) {
                    interceptedData = data;
                    console.log(`  [Log] Intercepted clickID: ${data.click.clickID}`);
                }
            } catch (e) { }
        }
    });

    const results = [];
    let currentUrl = '';

    for (const tc of testCases) {
        console.log(`\n▶ Ref ${tc.ref} [${tc.eventType}] — ${tc.requirement}`);
        const expected = parseExpectedDataLayer(tc.dataLayerRaw);
        let actual = null;
        let error = null;
        let captureMethod = '';
        interceptedData = null;

        try {
            if (tc.url && tc.url !== currentUrl) {
                console.log(`  Navigating to ${tc.url} ...`);
                await safeGoto(page, tc.url);
                currentUrl = tc.url;
            }

            if (tc.eventType === 'PAGEVIEW') {
                console.log(`  Waiting for digitalData fields (max 45s)...`);
                await page.waitForFunction(() => {
                    return window.digitalData &&
                        window.digitalData.global &&
                        window.digitalData.global.page &&
                        window.digitalData.global.page.primaryCategory &&
                        window.digitalData.global.page.primaryCategory !== "";
                }, { timeout: 45000 }).catch(() => { });
                actual = await page.evaluate(() => window.digitalData ? JSON.parse(JSON.stringify(window.digitalData)) : null);
                captureMethod = 'page.evaluate (post-load)';
            } else {
                // CLICK
                const selector = buildSelector(tc.cssClass);

                // Extra wait for hero/lazy elements
                if (tc.ref === 3) await page.waitForSelector(selector, { timeout: 10000 }).catch(() => { });

                // Inject interceptor
                await page.evaluate(() => {
                    const orig = window.digitalData;
                    let _data = orig;
                    window.__qaLogged = false;
                    try {
                        Object.defineProperty(window, 'digitalData', {
                            get() { return _data; },
                            set(val) {
                                _data = val;
                                if (val?.click?.clickID && !window.__qaLogged) {
                                    console.log('QA_CAPTURED_DATA:' + JSON.stringify(val));
                                    window.__qaLogged = true;
                                }
                            },
                            configurable: true,
                        });
                    } catch (e) { }
                });

                const clickResult = await page.evaluate((sel, nameText) => {
                    const elements = document.querySelectorAll(sel);
                    let found = null;
                    if (nameText) {
                        for (const el of elements) {
                            if (el.textContent.trim().includes(nameText)) { found = el; break; }
                        }
                    } else {
                        found = elements[0];
                    }
                    if (!found) return { clicked: false, count: elements.length };

                    found.scrollIntoView({ behavior: 'instant', block: 'center' });

                    const link = (found.tagName === 'A' ? found : found.querySelector('a')) || found.closest('a') || found;

                    // The "Keep-Alive" trick: force target="_blank"
                    if (link.tagName === 'A' && link.href && !link.href.startsWith('javascript:')) {
                        link.target = '_blank';
                    }

                    const logData = () => {
                        if (window.digitalData && window.digitalData.click && window.digitalData.click.clickID) {
                            console.log('QA_CAPTURED_DATA:' + JSON.stringify(window.digitalData));
                        }
                    };

                    setTimeout(logData, 200);
                    setTimeout(logData, 800);
                    setTimeout(logData, 1500);

                    link.click();
                    return { clicked: true, tag: link.tagName, text: found.textContent.trim().substring(0, 30) };
                }, selector, tc.name);

                if (!clickResult.clicked) throw new Error(`Element not found: ${selector}`);
                console.log(`  ✓ Clicked ${clickResult.tag} "${clickResult.text}"`);

                // Wait for the interceptor/console log
                await new Promise(r => setTimeout(r, 4500));

                if (interceptedData) {
                    actual = interceptedData;
                    captureMethod = 'interceptor (console-stream)';
                } else {
                    try {
                        actual = await page.evaluate(() => window.digitalData ? JSON.parse(JSON.stringify(window.digitalData)) : null);
                        captureMethod = 'post-click snapshot';
                    } catch (e) {
                        console.log(`  ⚠ Context lost during capture`);
                    }
                }

                if (page.url() !== tc.url) {
                    await safeGoto(page, tc.url);
                    currentUrl = tc.url;
                }
            }
        } catch (err) { error = err.message; console.log(`  ✗ ERROR: ${error}`); await safeGoto(page, tc.url); }

        const diffs = actual ? deepCompare(expected, actual) : [];
        const pass = !error && actual && diffs.every(d => d.match);
        console.log(`  Result: ${pass ? '✅ PASS' : '❌ FAIL'}`);
        results.push({ ref: tc.ref, requirement: tc.requirement, pass, error, captureMethod, expected, actual, diffs });
    }

    fs.writeFileSync(REPORT_PATH, JSON.stringify(results, null, 2), 'utf-8');

    let md = '# QA Test Report — Ref 1-10 (v8 Final)\n\n';
    md += `| Ref | Requirement | Result |\n|-----|-------------|--------|\n`;
    results.forEach(r => md += `| ${r.ref} | ${r.requirement.substring(0, 60)} | ${r.pass ? '✅ PASS' : '❌ FAIL'} |\n`);
    results.forEach(r => {
        md += `\n## Ref ${r.ref}: ${r.requirement}\n`;
        md += `- **Result:** ${r.pass ? '✅ PASS' : '❌ FAIL'}\n`;
        md += `- **Method:** ${r.captureMethod || 'N/A'}\n`;
        if (r.error) md += `- **Error:** ${r.error}\n`;
        if (r.actual) md += `**Actual clickID:** \`${r.actual?.click?.clickID || 'N/A'}\`\n`;
        const fails = r.diffs.filter(d => !d.match);
        if (fails.length) {
            md += '**Mismatches:**\n';
            fails.forEach(d => md += `- \`${d.path}\`: expected \`${JSON.stringify(d.expected)}\`, got \`${JSON.stringify(d.actual)}\`\n`);
        }
    });
    fs.writeFileSync(REPORT_MD_PATH, md, 'utf-8');
    await browser.close();
    console.log('\nFinal report generated.');
}

run().catch(console.error);
