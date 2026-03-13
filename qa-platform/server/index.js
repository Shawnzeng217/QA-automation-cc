const express = require('express');
const cors = require('cors');
const multer = require('multer');
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const iconv = require('iconv-lite');

const app = express();
const upload = multer({ dest: 'uploads/' });

app.use(cors());
app.use(express.json());

// ─── UTILS: ROBUST PARSER ───────────────────────────────────

function parseCsv(filePath) {
    const buf = fs.readFileSync(filePath);
    let text;
    
    // Check for UTF-8 BOM (Excel UTF-8 CSV behavior)
    if (buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {
        console.log('Detected UTF-8 BOM encoding');
        text = buf.slice(3).toString('utf8');
    } else {
        // Heuristic: try UTF-8 first, then fallback to GBK
        const utf8Text = buf.toString('utf8');
        // If it looks like a CSV with headers, it's probably UTF-8
        if (utf8Text.toLowerCase().includes('ref') || utf8Text.toLowerCase().includes('requirement')) {
            console.log('Detected UTF-8 encoding (no BOM)');
            text = utf8Text;
        } else {
            console.log('Detected GBK encoding (traditional Excel)');
            text = iconv.decode(buf, 'gbk');
        }
    }
    
    // Explicitly strip any remaining BOM characters just in case
    text = text.replace(/^\ufeff/, '');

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

function cleanDataLayer(raw) {
    if (!raw) return {};
    // Extract everything between the first { and last }
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start === -1 || end === -1) return {};

    let content = raw.substring(start, end + 1);

    // Remove JS comments
    content = content.replace(/\/\/[^\n]*/g, '');
    content = content.replace(/\/\*[\s\S]*?\*\//g, '');

    // Basic repair for non-quoted keys: { key: "val" } -> { "key": "val" }
    content = content.replace(/([{,]\s*)([a-zA-Z_]\w*)\s*:/g, '$1"$2":');

    // Remove trailing commas
    content = content.replace(/,\s*([}\]])/g, '$1');

    try { return JSON.parse(content); } catch (e) {
        // Fallback: manual regex extraction for common fields
        const result = {};
        const cm = content.match(/"?clickID"?:\s*"([^"]*)"/);
        if (cm) result.click = { clickID: cm[1] };

        const fields = ['language', 'brandCode', 'primaryCategory', 'pageType', 'siteName', 'version'];
        const page = {};
        for (const f of fields) {
            const fm = content.match(new RegExp(`"?${f}"?:\\s*"([^"]*)"`));
            if (fm) page[f] = fm[1];
        }
        if (Object.keys(page).length) result.global = { page };
        return result;
    }
}

function getEventType(notes) {
    if (!notes) return 'PAGEVIEW';
    const match = notes.match(/_satellite\.track\(['"]([^'"]*)['"]\)/);
    if (!match) return 'PAGEVIEW';
    const name = match[1].toLowerCase();
    if (name.includes('click')) return 'CLICK';
    if (name.includes('page')) return 'PAGEVIEW';
    return 'CLICK'; // Default to click if ambiguous
}

function deepCompare(expected, actual, pathStr = '') {
    const diffs = [];
    if (expected === null || expected === undefined) return diffs;
    if (typeof expected !== 'object') {
        if (typeof expected === 'string' && (expected.includes('{dynamic}') || expected.includes('{CTYHOCN}'))) {
            diffs.push({ path: pathStr, match: !!actual, comment: actual ? 'Dynamic present' : 'Missing', expected, actual });
        } else {
            const match = String(expected).toLowerCase() === String(actual ?? '').toLowerCase();
            diffs.push({ path: pathStr, match, expected, actual });
        }
        return diffs;
    }
    for (const key in expected) {
        const newPath = pathStr ? `${pathStr}.${key}` : key;
        diffs.push(...deepCompare(expected[key], actual?.[key], newPath));
    }
    return diffs;
}

// ─── API ENDPOINTS ──────────────────────────────────────────

app.post('/api/upload', upload.single('file'), (req, res) => {
    try {
        console.log('Received upload request:', req.file?.originalname);
        const rows = parseCsv(req.file.path);
        console.log(`Parsed ${rows.length} rows including headers`);
        
        if (rows.length < 2) {
            console.log('Empty CSV or missing data rows');
            return res.json({ testCases: [] });
        }

        // Map headers (case-insensitive and trimmed)
        const headers = rows[0].map(h => h.trim().toLowerCase());
        console.log('Detected Headers:', headers);

        const findIdx = (names) => {
            for (const n of names) {
                const idx = headers.indexOf(n.toLowerCase());
                if (idx !== -1) return idx;
            }
            return -1;
        };

        const iRef = findIdx(['ref', '编号']);
        const iReq = findIdx(['Requirement', '需求说明']);
        const iDesc = findIdx(['Description', '描述']);
        const iNotes = findIdx(['Implement Notes', '实现说明']);
        const iDL = findIdx(['Data layer', '数据层', 'Datalayer']);
        const iUrl = findIdx(['URL', '链接']);
        const iClass = findIdx(['class', '类名']);
        const iName = findIdx(['Name', '名称']);

        console.log('Index mapping:', { iRef, iReq, iUrl });

        const testCases = rows.slice(1).filter(row => row[iRef] || row[iReq]).map(row => {
            const rawNotes = row[iNotes] || '';
            // Extract _satellite.track('...') or DCR: _satellite.track('...')
            const trackMatch = rawNotes.match(/_satellite\.track\(['"].*?['"]\)/);
            const notes = trackMatch ? trackMatch[0] : rawNotes.trim();

            const dataLayerRaw = row[iDL] || '';
            return {
                ref: (row[iRef] || 'N/A').trim(),
                requirement: (row[iReq] || 'No Requirement').trim(),
                description: (row[iDesc] || '').trim(),
                notes: notes,
                expected: cleanDataLayer(dataLayerRaw),
                url: (row[iUrl] || '').trim(),
                cssClass: (row[iClass] || '').trim(),
                name: (row[iName] || '').trim(),
                eventType: getEventType(notes)
            };
        });

        console.log(`Returning ${testCases.length} test cases`);
        res.json({ testCases });
    } catch (e) {
        console.error('Upload API Error:', e);
        res.status(500).json({ error: e.message });
    }
});

// ─── UTILS ────────────────────────────────────────────────────
function buildSelector(cssClass) {
    if (!cssClass) return null;
    // Flexible selectors for common problematic areas
    if (cssClass === 'nav-link' || cssClass === 'nav link') return '.nav-item a, a.nav.link, a.nav-link';
    if (cssClass.includes('hotel-card')) return '.hotel-card';

    if (cssClass.includes('.') && !cssClass.includes(' ')) return cssClass;
    if (cssClass.includes(' ')) return cssClass.split(/\s+/).map(c => `.${c}`).join('');
    return `.${cssClass}`;
}

app.post('/api/run-test', async (req, res) => {
    const testCase = req.body;
    const browser = await puppeteer.launch({
        headless: false,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
        defaultViewport: { width: 1440, height: 900 }
    });
    const page = await browser.newPage();
    let result = { pass: false, actual: null, error: null, logs: [] };
    let interceptedData = null;

    page.on('console', msg => {
        const txt = msg.text();
        if (txt.startsWith('QA_CAPTURED_DATA:')) {
            try {
                interceptedData = JSON.parse(txt.replace('QA_CAPTURED_DATA:', ''));
            } catch (e) { }
        }
        result.logs.push(txt);
    });

    try {
        // v8 Implementation: Extended navigation timeout with safety catch
        console.log(`Navigating to ${testCase.url}...`);
        try {
            await page.goto(testCase.url, { waitUntil: 'domcontentloaded', timeout: 140000 });
        } catch (e) {
            console.warn('Navigation warning (timeout), proceeding anyway:', e.message);
        }

        // Stabilization - Increased to 30s (+20% buffer)
        console.log('Waiting 30s for stabilization...');
        await new Promise(r => setTimeout(r, 30000));

        // v8 Polling: Ensure digitalData is actually populated before interaction
        console.log('Polling for digitalData readiness...');
        await page.waitForFunction(() => {
            return window.digitalData &&
                window.digitalData.global &&
                window.digitalData.global.page &&
                window.digitalData.global.page.primaryCategory &&
                window.digitalData.global.page.primaryCategory !== "";
        }, { timeout: 50000 }).catch(() => console.log('Data layer readiness timeout (soft)'));

        if (testCase.eventType === 'PAGEVIEW') {
            const actual = await page.evaluate(() => window.digitalData ? JSON.parse(JSON.stringify(window.digitalData)) : null);
            result.actual = actual;
        } else {
            // CLICK - Use v8 Universal Strategy
            const selector = buildSelector(testCase.cssClass);
            console.log(`Targeting element with selector: ${selector} and text: ${testCase.name}`);

            // Universal Wait: Ensure the element is at least present in DOM before clicking
            if (selector) {
                await page.waitForSelector(selector, { timeout: 15000 }).catch(() => console.log(`Wait for selector ${selector} timed out (optional)`));
            }
            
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
                        configurable: true
                    });
                } catch (e) {}
            });

            const clickOk = await page.evaluate((sel, nameText) => {
                const els = document.querySelectorAll(sel || 'a, button');
                let found = null;
                const search = (nameText || '').trim().toLowerCase();

                if (search) {
                    for (const el of els) {
                        if (el.textContent.trim().toLowerCase().includes(search)) { 
                            found = el; 
                            break; 
                        }
                    }
                } else {
                    found = els[0];
                }
                
                if (!found) return false;

                const link = (found.tagName === 'A' ? found : found.querySelector('a')) || found.closest('a') || found;
                
                // Keep Alive Trick
                if (link.tagName === 'A' && link.href && !link.href.startsWith('javascript:')) {
                    link.target = '_blank';
                }

                // Hard Capture Bridge (Poll at intervals)
                const logData = () => {
                   if(window.digitalData?.click?.clickID) {
                      console.log('QA_CAPTURED_DATA:' + JSON.stringify(window.digitalData));
                   }
                };
                setTimeout(logData, 400);   // +100% buffer
                setTimeout(logData, 1200);  // +50% buffer
                setTimeout(logData, 2500);  // +60% buffer

                // v8 Precision Scroll
                found.scrollIntoView({ behavior: 'instant', block: 'center' });
                found.click();
                return true;
            }, selector, testCase.name);

            if (!clickOk) throw new Error(`Element not found: ${selector}`);

            // Wait for interceptor - Increased to 8s (+33% buffer)
            await new Promise(r => setTimeout(r, 8000));
            result.actual = interceptedData || await page.evaluate(() => window.digitalData ? JSON.parse(JSON.stringify(window.digitalData)) : null);
        }

        const diffs = deepCompare(testCase.expected, result.actual);
        result.pass = diffs.every(d => d.match);
        result.diffs = diffs;

    } catch (e) {
        result.error = e.message;
    } finally {
        await browser.close();
        res.json(result);
    }
});

const PORT = 3001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
