/**
 * Discover Clicks v5 — 智能定位 + clickID 验证 + AEP Web SDK 请求监控
 *
 * 使用方式:
 *   node src/discover_clicks.js
 *
 * 原理:
 *   1. 解析 CSV 中 Requirement / Description / class / Name 列，为每个 Ref 构建定位策略
 *   2. 从 Data layer 列提取期望的 clickID
 *   3. 按 URL 分组，逐页导航 → 注入拦截器 → 按描述定位元素 → 点击 → 验证 clickID
 *   4. 监控 AEP Web SDK 网络请求 (pageViews / linkClicks)，验证 1:1 触发比
 *   5. 输出 JSON + Markdown 报告
 *
 * 监控的 AEP 请求:
 *   - web.webpagedetails.pageViews  (页面加载事件)
 *   - web.webinteractions.linkClicks (点击事件)
 *   - 每次事件触发应仅发送 1 次请求，>1 次为异常
 *
 * 输出:
 *   - discover_clicks_report.json
 *   - discover_clicks_report.md
 */
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const iconv = require('iconv-lite');

// ─── CONFIG ──────────────────────────────────────────────────
const CSV_PATH = path.join(__dirname, '..', 'lls_qa_element.csv');
const NAV_TIMEOUT = 120000;
const STABILISE_MS = 15000;
const POST_CLICK_WAIT = 2500;
const REPORT_JSON = path.join(__dirname, '..', 'discover_clicks_report.json');
const REPORT_MD = path.join(__dirname, '..', 'discover_clicks_report.md');

// ─── CSV PARSER ──────────────────────────────────────────────
function parseCsv(filePath) {
    const buf = fs.readFileSync(filePath);
    let text;
    if (buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {
        text = buf.slice(3).toString('utf8');
    } else {
        const utf8Text = buf.toString('utf8');
        if (utf8Text.toLowerCase().includes('ref') || utf8Text.toLowerCase().includes('requirement')) {
            text = utf8Text;
        } else {
            text = iconv.decode(buf, 'gbk');
        }
    }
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

function extractTestCases(csvPath) {
    const rows = parseCsv(csvPath);
    // headers: ref, Section, Requirement, Description, Implement Notes, Data layer, URL, class, Name
    const cases = [];
    for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const ref = (row[0] || '').trim();
        const section = (row[1] || '').trim();
        const requirement = (row[2] || '').trim();
        const description = (row[3] || '').trim();
        const implementNotes = (row[4] || '').trim();
        const dataLayer = (row[5] || '').trim();
        const url = (row[6] || '').trim();
        const className = (row[7] || '').trim();
        const name = (row[8] || '').trim();

        if (!ref) continue;

        // 判断事件类型: 页面加载 vs 点击
        // 优先级: 有 clickID → 点击; 描述含 "clicking" → 点击; 否则看关键词
        const descLower = description.toLowerCase();
        const hasClickID = !!dataLayer.match(/clickID/i);
        const descHasClicking = descLower.includes('clicking') || descLower.includes('click on')
            || descLower.includes('click of');
        let eventType;
        if (hasClickID || descHasClicking) {
            eventType = 'click';
        } else {
            const isPageLoad = descLower.includes('page load') || descLower.includes('page opens')
                || descLower.includes('opens the') || descLower.includes('opened ')
                || (descLower.includes('triggered on') && descLower.includes('load'));
            eventType = isPageLoad ? 'page_load' : 'click';
        }

        // 提取期望的 clickID
        const clickIdMatch = dataLayer.match(/clickID:\s*["'""]+([^"'""]+)/);
        const expectedClickID = clickIdMatch ? clickIdMatch[1].trim() : null;

        // 构建定位策略
        const strategies = buildLocatorStrategies({ className, name, description, requirement });

        cases.push({
            ref, section, requirement, description, implementNotes,
            url, className, name, eventType, expectedClickID, strategies,
        });
    }
    return cases;
}

function buildLocatorStrategies({ className, name, description, requirement }) {
    const strategies = [];

    // ① CSS class 列
    if (className) {
        // 处理多种格式: "button.search-button", "a.more-link", "nav-link", "a.button.detail-button"
        // "hotel-card card-source-pc", "a.explore-button explore-button-pc explore-button-custom"
        const parts = className.split(/\s+/);
        for (const part of parts) {
            if (part.includes('.')) {
                // 已经是 tag.class 格式，如 button.search-button, a.more-link
                strategies.push({ type: 'css', selector: part, source: 'class列(tag.class)' });
            } else {
                // 纯 class 名，如 nav-link, hero-carousel-img
                strategies.push({ type: 'css', selector: '.' + part, source: 'class列(class)' });
            }
        }
        // 如果有多个空格分隔的 class，也组合尝试
        if (parts.length > 1) {
            const combined = parts.map(p => p.includes('.') ? p : '.' + p).join('');
            strategies.push({ type: 'css', selector: combined, source: 'class列(组合)' });
        }
    }

    // ② Name 列文本匹配
    if (name) {
        strategies.push({ type: 'text', text: name, source: 'Name列' });
    }

    // ③ Description 关键词推断
    if (description) {
        // 提取 "clicking [X]" 或 "clicking on [X]" 中的目标
        const clickPatterns = [
            /clicking\s+(?:on\s+)?["'""]([^"'""]+)["'""]/i,           // clicking "X" 或 clicking on "X"
            /clicking\s+(?:on\s+)?(?:the\s+)?(?:a\s+)?(.+?)(?:\.|$)/i, // clicking X.
        ];
        for (const pat of clickPatterns) {
            const m = description.match(pat);
            if (m) {
                const hint = m[1].trim()
                    .replace(/\s+on\s+(home|hotel|search).*$/i, '') // 去掉尾部的 "on Home Page"
                    .replace(/\s+(?:on|in|at)\s+.+$/i, '');
                if (hint.length > 2 && hint.length < 80) {
                    strategies.push({ type: 'desc_hint', hint, source: 'Description推断' });
                }
                break;
            }
        }

        // 提取 Description 中的中文关键词
        const zhMatch = description.match(/[\u4e00-\u9fff]+/g);
        if (zhMatch) {
            for (const zh of zhMatch) {
                if (zh.length >= 2) {
                    strategies.push({ type: 'text', text: zh, source: 'Description中文' });
                }
            }
        }
    }

    return strategies;
}

// 在页面中按策略查找元素
async function locateElement(page, strategies) {
    return page.evaluate((strats) => {
        // 辅助: 通过文本查找可点击元素
        function findByText(text) {
            const clickable = 'a, button, [role="button"], [role="link"], [onclick], input[type="submit"], input[type="button"], area[href]';
            // 精确匹配
            for (const el of document.querySelectorAll(clickable)) {
                const elText = (el.textContent || '').trim();
                if (elText === text) return el;
            }
            // 包含匹配
            for (const el of document.querySelectorAll(clickable)) {
                const elText = (el.textContent || '').trim();
                if (elText.includes(text) && elText.length < text.length * 3) return el;
            }
            // 更宽泛: 所有可见元素
            for (const el of document.querySelectorAll('*')) {
                const elText = (el.textContent || '').trim();
                if (elText === text || (elText.includes(text) && elText.length < text.length * 3)) {
                    const rect = el.getBoundingClientRect();
                    if (rect.width > 0 && rect.height > 0) {
                        // 检查是否可点击（自身或近亲）
                        const clickableParent = el.closest('a, button, [role="button"], [onclick]');
                        if (clickableParent) return clickableParent;
                        if (el.tagName === 'A' || el.tagName === 'BUTTON') return el;
                        // 检查子元素有无链接
                        const childLink = el.querySelector('a, button');
                        if (childLink) return childLink;
                        return el;
                    }
                }
            }
            return null;
        }

        // 辅助: 构建唯一选择器
        function buildUnique(node) {
            if (!node) return null;
            if (node.id) return '#' + CSS.escape(node.id);
            let p = '';
            let cur = node;
            while (cur && cur !== document.documentElement) {
                let seg = cur.tagName.toLowerCase();
                if (cur.id) {
                    seg = '#' + CSS.escape(cur.id);
                    p = seg + (p ? ' > ' + p : '');
                    break;
                }
                if (cur.className && typeof cur.className === 'string') {
                    const cls = cur.className.trim().split(/\s+/)
                        .filter(c => c && !c.match(/^(active|hover|focus|open|show|visible|ng-|_)/))
                        .slice(0, 3);
                    if (cls.length) seg += '.' + cls.map(c => CSS.escape(c)).join('.');
                }
                const parent = cur.parentElement;
                if (parent) {
                    const siblings = Array.from(parent.children).filter(c => c.tagName === cur.tagName);
                    if (siblings.length > 1) seg += ':nth-child(' + (siblings.indexOf(cur) + 1) + ')';
                }
                p = seg + (p ? ' > ' + p : '');
                cur = cur.parentElement;
            }
            return p;
        }

        // 辅助: 获取元素信息
        function getElementInfo(el) {
            if (!el) return null;
            const rect = el.getBoundingClientRect();
            return {
                tag: el.tagName,
                id: el.id || null,
                className: (typeof el.className === 'string' ? el.className : '').trim().substring(0, 200),
                text: (el.textContent || '').trim().substring(0, 80),
                href: el.href || null,
                ariaLabel: el.getAttribute('aria-label') || null,
                alt: el.querySelector('img')?.alt || (el.tagName === 'IMG' ? el.alt : null) || null,
                rect: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) },
                selector: buildUnique(el),
                visible: rect.width > 0 && rect.height > 0,
            };
        }

        // 按策略依次尝试
        for (const s of strats) {
            let el = null;

            if (s.type === 'css') {
                try {
                    const matches = document.querySelectorAll(s.selector);
                    // 优先取第一个可见的
                    for (const m of matches) {
                        const r = m.getBoundingClientRect();
                        if (r.width > 0 && r.height > 0) { el = m; break; }
                    }
                    if (!el && matches.length > 0) el = matches[0];
                } catch (e) { /* invalid selector */ }
            } else if (s.type === 'text') {
                el = findByText(s.text);
            } else if (s.type === 'desc_hint') {
                el = findByText(s.hint);
            }

            if (el) {
                const info = getElementInfo(el);
                return { found: true, strategy: s, element: info };
            }
        }

        return { found: false, strategy: null, element: null };
    }, strategies);
}

// ─── PAGE HELPERS ────────────────────────────────────────────

async function injectInterceptors(page) {
    await page.evaluate(() => {
        const emit = (clickID, source) => {
            if (!clickID) return;
            const snapshot = window.digitalData
                ? JSON.parse(JSON.stringify(window.digitalData))
                : null;
            console.log('__DISCOVER_CLICK__:' + JSON.stringify({
                clickID, source, digitalData: snapshot
            }));
        };

        // Layer 1: _satellite.track hook
        const hookSatellite = () => {
            if (window._satellite && window._satellite.track) {
                const origTrack = window._satellite.track.bind(window._satellite);
                window._satellite.track = function (eventName, ...args) {
                    const cid = window.digitalData?.click?.clickID;
                    if (cid) emit(cid, 'satellite.track');
                    return origTrack(eventName, ...args);
                };
            } else {
                setTimeout(hookSatellite, 1000);
            }
        };
        hookSatellite();

        // Layer 2: deep Proxy on digitalData.click
        const installClickProxy = () => {
            const dd = window.digitalData;
            if (!dd) return;
            if (dd.click && typeof dd.click === 'object' && !dd.click.__proxied) {
                const origClick = dd.click;
                dd.click = new Proxy(origClick, {
                    set(target, prop, value) {
                        target[prop] = value;
                        if (prop === 'clickID' && value) {
                            emit(value, 'proxy.click.clickID');
                        }
                        return true;
                    }
                });
                dd.click.__proxied = true;
            }
        };
        installClickProxy();

        // Layer 3: Object.defineProperty setter on window.digitalData
        try {
            let _dd = window.digitalData;
            Object.defineProperty(window, 'digitalData', {
                get() { return _dd; },
                set(val) {
                    _dd = val;
                    if (val?.click?.clickID) {
                        emit(val.click.clickID, 'setter.digitalData');
                    }
                    if (val && val.click && typeof val.click === 'object' && !val.click.__proxied) {
                        val.click = new Proxy(val.click, {
                            set(target, prop, value) {
                                target[prop] = value;
                                if (prop === 'clickID' && value) {
                                    emit(value, 'proxy.click.clickID');
                                }
                                return true;
                            }
                        });
                        val.click.__proxied = true;
                    }
                },
                configurable: true
            });
        } catch (e) { /* already defined */ }
    });
}

async function injectNavBlocker(page) {
    await page.evaluate(() => {
        window.__origOpen = window.open;
        window.open = function () { return null; };
        window.addEventListener('beforeunload', (e) => {
            e.preventDefault();
            e.returnValue = '';
        });
    });
}

// ─── AEP WEB SDK 请求监控 ─────────────────────────────────

// AEP Edge 请求 URL 匹配模式
const AEP_URL_PATTERNS = [
    /edge\.adobedc\.net/i,
    /edge\.adobedc\.demdex\.net/i,
    /alloy/i,
    /interact\?/i,
    /collect\?/i,
];

function isAepRequest(url) {
    return AEP_URL_PATTERNS.some(p => p.test(url));
}

// 解析 AEP 请求 payload，识别 pageViews / linkClicks
function parseAepPayload(postData) {
    if (!postData) return null;
    try {
        const data = JSON.parse(postData);
        const results = [];

        // AEP SDK 请求体通常是 { events: [{ xdm: {...} }] }
        const events = data.events || (data.xdm ? [data] : []);
        for (const evt of events) {
            const xdm = evt.xdm || evt;
            const entry = { raw: evt };

            // pageViews
            if (xdm?.web?.webPageDetails?.pageViews?.value ||
                xdm?.web?.webpagedetails?.pageViews?.value) {
                entry.type = 'pageViews';
                entry.pageDetails = xdm.web?.webPageDetails || xdm.web?.webpagedetails || null;
            }

            // linkClicks
            if (xdm?.web?.webInteraction?.linkClicks?.value ||
                xdm?.web?.webinteraction?.linkClicks?.value ||
                xdm?.web?.webInteractions?.linkClicks?.value ||
                xdm?.web?.webinteractions?.linkClicks?.value) {
                entry.type = 'linkClicks';
                entry.linkDetails = xdm.web?.webInteraction || xdm.web?.webinteraction ||
                    xdm.web?.webInteractions || xdm.web?.webinteractions || null;
            }

            // 其它 AEP 事件也记录
            if (!entry.type) {
                entry.type = 'other';
            }
            results.push(entry);
        }
        return results;
    } catch (e) {
        return null;
    }
}

// 创建请求追踪器
function createRequestTracker(page) {
    const tracker = {
        requests: [],    // 所有拦截到的 AEP 请求
        capturing: false,
        // 开始捕获 (在事件触发前调用)
        start() {
            this.requests = [];
            this.capturing = true;
        },
        // 停止捕获 (在事件触发后调用)
        stop() {
            this.capturing = false;
        },
        // 获取本轮捕获的摘要
        getSummary() {
            const pageViews = this.requests.filter(r => r.parsedEvents?.some(e => e.type === 'pageViews'));
            const linkClicks = this.requests.filter(r => r.parsedEvents?.some(e => e.type === 'linkClicks'));
            const other = this.requests.filter(r => r.parsedEvents?.every(e => e.type === 'other'));
            return {
                totalRequests: this.requests.length,
                pageViewRequests: pageViews.length,
                linkClickRequests: linkClicks.length,
                otherRequests: other.length,
                requests: this.requests,
            };
        },
    };

    // 监听网络请求
    page.on('request', req => {
        if (!tracker.capturing) return;
        const url = req.url();
        if (!isAepRequest(url)) return;

        const postData = req.postData() || null;
        const parsedEvents = postData ? parseAepPayload(postData) : null;

        tracker.requests.push({
            url,
            method: req.method(),
            timestamp: Date.now(),
            postData,
            parsedEvents,
        });
    });

    return tracker;
}

async function autoScroll(page) {
    await page.evaluate(async () => {
        const scrollStep = window.innerHeight * 0.8;
        const maxScroll = document.body.scrollHeight;
        for (let y = 0; y < maxScroll; y += scrollStep) {
            window.scrollTo(0, y);
            await new Promise(r => setTimeout(r, 400));
        }
        window.scrollTo(0, 0);
        await new Promise(r => setTimeout(r, 500));
    });
}

async function clickBySelector(page, selector, captureState, requestTracker) {
    // Reset capture state
    captureState.clickID = null;
    captureState.data = null;
    captureState.source = null;

    // Start tracking AEP requests
    if (requestTracker) requestTracker.start();

    // Clear clickID before click
    await page.evaluate(() => {
        if (window.digitalData && window.digitalData.click) {
            window.digitalData.click.clickID = '';
        }
    });

    // Click in page
    const clickResult = await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return { success: false, reason: 'not found' };

        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return { success: false, reason: 'invisible' };

        el.scrollIntoView({ behavior: 'instant', block: 'center' });

        // Block navigation
        const link = (el.tagName === 'A' ? el : el.querySelector('a')) || el.closest('a');
        if (link && link.tagName === 'A') {
            link.setAttribute('target', '_blank');
            link.setAttribute('rel', 'noopener');
            const onclickAttr = link.getAttribute('onclick');
            if (onclickAttr && (onclickAttr.includes('location') || onclickAttr.includes('navigate'))) {
                link.removeAttribute('onclick');
            }
        }

        try {
            el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        } catch (e) {
            el.click();
        }

        return new Promise(resolve => {
            let resolved = false;
            const tryResolve = () => {
                if (resolved) return;
                const cid = window.digitalData?.click?.clickID;
                if (cid) { resolved = true; resolve({ success: true, clickID: cid }); }
            };
            setTimeout(tryResolve, 300);
            setTimeout(tryResolve, 800);
            setTimeout(tryResolve, 1500);
            setTimeout(() => {
                if (resolved) return;
                const cid = window.digitalData?.click?.clickID;
                resolve({ success: !!cid, clickID: cid || null, reason: cid ? undefined : 'no clickID after 2s' });
            }, 2000);
        });
    }, selector);

    await new Promise(r => setTimeout(r, POST_CLICK_WAIT));

    // Stop tracking AEP requests
    if (requestTracker) requestTracker.stop();
    const aepSummary = requestTracker ? requestTracker.getSummary() : null;

    const finalClickID = captureState.clickID || clickResult?.clickID || null;
    const source = captureState.source || (clickResult?.clickID ? 'evaluate.direct' : null);

    // Dismiss overlays
    await page.evaluate(() => {
        document.querySelectorAll(
            '[class*="modal"] [class*="close"], [class*="overlay"] [class*="close"], ' +
            '[class*="popup"] [class*="close"], [aria-label="Close"], [aria-label="关闭"], ' +
            '.modal .close, .modal-close, .dialog-close, [data-dismiss]'
        ).forEach(btn => { try { btn.click(); } catch (e) {} });
    }).catch(() => {});

    return { clickID: finalClickID, source, digitalData: captureState.data, aepSummary };
}

// ─── MAIN ────────────────────────────────────────────────────
async function discover() {
    console.log('╔═══════════════════════════════════════════════════════════════════════╗');
    console.log('║  Discover Clicks v5 — 智能定位 + clickID 验证 + AEP 请求监控        ║');
    console.log('╚═══════════════════════════════════════════════════════════════════════╝\n');

    // ── 0. 解析 CSV ──
    const allCases = extractTestCases(CSV_PATH);
    const clickCases = allCases.filter(c => c.eventType === 'click');
    const pageLoadCases = allCases.filter(c => c.eventType === 'page_load');

    console.log(`📋 CSV 共 ${allCases.length} 条记录:`);
    console.log(`   - 点击事件: ${clickCases.length} 条 (需定位元素)`);
    console.log(`   - 页面加载事件: ${pageLoadCases.length} 条 (仅验证 digitalData)\n`);

    // 按 URL 分组点击事件
    const urlCaseMap = new Map();
    for (const c of clickCases) {
        if (!c.url) continue;
        if (!urlCaseMap.has(c.url)) urlCaseMap.set(c.url, []);
        urlCaseMap.get(c.url).push(c);
    }
    // 没有 URL 的点击事件单独记录
    const noUrlCases = clickCases.filter(c => !c.url);

    const urls = Array.from(urlCaseMap.keys());
    console.log(`🌐 有 URL 的分 ${urls.length} 个页面:`);
    urls.forEach((url, i) => {
        const cases = urlCaseMap.get(url);
        console.log(`  ${i + 1}. ${url}  (${cases.length} 个点击事件: Ref ${cases.map(c => c.ref).join(', ')})`);
    });
    if (noUrlCases.length > 0) {
        console.log(`\n⚠ ${noUrlCases.length} 个点击事件没有 URL (Ref: ${noUrlCases.map(c => c.ref).join(', ')})`);
    }
    console.log();

    const browser = await puppeteer.launch({
        headless: false,
        protocolTimeout: 300000,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1600,1000'],
        defaultViewport: { width: 1600, height: 1000 },
    });

    const page = await browser.newPage();

    // Console bridge
    const captureState = { clickID: null, data: null, source: null };

    page.on('console', msg => {
        const txt = msg.text();
        if (txt.startsWith('__DISCOVER_CLICK__:')) {
            try {
                const payload = JSON.parse(txt.replace('__DISCOVER_CLICK__:', ''));
                if (payload.clickID) {
                    captureState.clickID = payload.clickID;
                    captureState.data = payload.digitalData;
                    captureState.source = payload.source || 'unknown';
                }
            } catch (e) { /* ignore */ }
        }
    });

    page.on('dialog', async dialog => {
        await dialog.dismiss().catch(() => {});
    });

    page.on('popup', async popup => {
        await popup.close().catch(() => {});
    });

    // AEP 请求追踪器
    const requestTracker = createRequestTracker(page);

    // ── 结果收集 ──
    const results = []; // 每个 test case 一条

    // ── A. 页面加载事件 ──
    if (pageLoadCases.length > 0) {
        console.log('━'.repeat(60));
        console.log('📄 验证页面加载事件...\n');

        for (const tc of pageLoadCases) {
            if (!tc.url) {
                results.push({ ref: tc.ref, eventType: 'page_load', status: 'skip', reason: '无 URL', ...tc });
                console.log(`  Ref ${tc.ref}: ⬜ 跳过 (无 URL)`);
                continue;
            }

            process.stdout.write(`  Ref ${tc.ref}: ${tc.url} ... `);
            try {
                // 开始监听 AEP 请求
                requestTracker.start();

                await page.goto(tc.url, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
                await new Promise(r => setTimeout(r, STABILISE_MS));

                // 停止监听
                requestTracker.stop();
                const aepSummary = requestTracker.getSummary();

                const digitalData = await page.evaluate(() => {
                    return window.digitalData ? JSON.parse(JSON.stringify(window.digitalData)) : null;
                });

                const pvCount = aepSummary.pageViewRequests;
                const pvWarning = pvCount > 1 ? ` ⚠️ 重复发送 ${pvCount} 次!` : '';

                if (digitalData?.global?.page) {
                    console.log(`✅ digitalData 存在 (pageType: ${digitalData.global.page.pageType}) | AEP: ${pvCount} pageView${pvCount !== 1 ? 's' : ''}, ${aepSummary.linkClickRequests} linkClick${aepSummary.linkClickRequests !== 1 ? 's' : ''}, ${aepSummary.totalRequests} total${pvWarning}`);
                    results.push({ ref: tc.ref, eventType: 'page_load', status: 'pass', digitalData, aepSummary, ...tc });
                } else {
                    console.log(`❌ digitalData.global.page 未找到 | AEP: ${aepSummary.totalRequests} total requests`);
                    results.push({ ref: tc.ref, eventType: 'page_load', status: 'fail', reason: 'digitalData 缺失', aepSummary, ...tc });
                }
            } catch (err) {
                requestTracker.stop();
                console.log(`⚠ ${err.message.substring(0, 60)}`);
                results.push({ ref: tc.ref, eventType: 'page_load', status: 'error', reason: err.message.substring(0, 100), ...tc });
            }
        }
        console.log();
    }

    // ── B. 点击事件 (按 URL 分组) ──
    for (let urlIdx = 0; urlIdx < urls.length; urlIdx++) {
        const url = urls[urlIdx];
        const cases = urlCaseMap.get(url);

        console.log(`\n${'═'.repeat(60)}`);
        console.log(`🌐 [${urlIdx + 1}/${urls.length}]  ${url}`);
        console.log(`   ${cases.length} 个点击事件: Ref ${cases.map(c => c.ref).join(', ')}`);
        console.log('═'.repeat(60));

        // Navigate
        console.log('  ① 导航...');
        try {
            await page.goto(url, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
        } catch (e) {
            console.log(`  ⚠ 导航超时 (继续): ${e.message.substring(0, 80)}`);
        }

        console.log(`  等待 ${STABILISE_MS / 1000}s 稳定...`);
        await new Promise(r => setTimeout(r, STABILISE_MS));

        // Wait for digitalData
        await page.waitForFunction(() => {
            return window.digitalData &&
                window.digitalData.global &&
                window.digitalData.global.page;
        }, { timeout: 45000 }).catch(() => console.log('  ⚠ digitalData 未就绪 (继续)'));

        // Inject
        console.log('  ② 注入拦截器...');
        await injectInterceptors(page);
        await injectNavBlocker(page);

        // Scroll
        console.log('  ③ 滚动加载...');
        await autoScroll(page);

        // Process each test case on this page
        console.log(`  ④ 逐条定位 + 点击验证...\n`);

        for (let i = 0; i < cases.length; i++) {
            const tc = cases[i];
            const label = tc.name || tc.requirement.substring(0, 50);
            process.stdout.write(`  [Ref ${tc.ref}] "${label}" `);

            // Show strategies
            const stratDesc = tc.strategies.map(s => {
                if (s.type === 'css') return `CSS(${s.selector})`;
                if (s.type === 'text') return `文本(${s.text})`;
                if (s.type === 'desc_hint') return `推断(${s.hint})`;
                return s.type;
            }).join(' → ');
            process.stdout.write(`[${stratDesc}] ... `);

            // Locate element
            const locResult = await locateElement(page, tc.strategies);

            if (!locResult.found) {
                console.log(`❌ 未找到元素`);
                results.push({
                    ref: tc.ref, eventType: 'click', status: 'not_found',
                    reason: '所有策略均未匹配到元素',
                    strategies: tc.strategies, ...tc,
                });
                continue;
            }

            const el = locResult.element;
            process.stdout.write(`→ ${el.tag} "${(el.text || '').substring(0, 30)}" `);

            // Click the element
            try {
                const clickRes = await clickBySelector(page, el.selector, captureState, requestTracker);

                if (clickRes.clickID) {
                    // 验证 clickID 是否匹配期望
                    const expected = tc.expectedClickID;
                    let matchStatus = 'no_expected';
                    if (expected) {
                        if (expected.includes('{')) {
                            const pattern = expected.replace(/\{[^}]+\}/g, '.+');
                            matchStatus = new RegExp('^' + pattern + '$').test(clickRes.clickID) ? 'match' : 'mismatch';
                        } else {
                            matchStatus = clickRes.clickID === expected ? 'match' : 'mismatch';
                        }
                    }

                    // AEP 请求统计
                    const aep = clickRes.aepSummary;
                    const lcCount = aep ? aep.linkClickRequests : 0;
                    const lcWarning = lcCount > 1 ? ` ⚠️ AEP linkClicks 重复发送 ${lcCount} 次!` : '';
                    const aepInfo = aep ? ` | AEP: ${lcCount} linkClick${lcCount !== 1 ? 's' : ''}, ${aep.pageViewRequests} pageView${aep.pageViewRequests !== 1 ? 's' : ''}, ${aep.totalRequests} total` : '';

                    const icon = matchStatus === 'match' ? '✅' : matchStatus === 'mismatch' ? '⚠️' : '✅';
                    console.log(`${icon} clickID="${clickRes.clickID}"` +
                        (expected ? ` (期望: "${expected}" → ${matchStatus})` : '') +
                        ` [${clickRes.source}]${aepInfo}${lcWarning}`);

                    results.push({
                        ref: tc.ref, eventType: 'click', status: matchStatus === 'mismatch' ? 'mismatch' : 'pass',
                        actualClickID: clickRes.clickID, expectedClickID: expected,
                        captureSource: clickRes.source,
                        matchedBy: locResult.strategy,
                        element: el, digitalData: clickRes.digitalData,
                        aepSummary: clickRes.aepSummary, ...tc,
                    });
                } else {
                    const aep = clickRes.aepSummary;
                    const aepInfo = aep ? ` | AEP: ${aep.linkClickRequests} linkClicks, ${aep.totalRequests} total` : '';
                    console.log(`⬜ 元素已找到但无 clickID 触发${aepInfo}`);
                    results.push({
                        ref: tc.ref, eventType: 'click', status: 'no_clickID',
                        reason: '点击后未检测到 clickID',
                        matchedBy: locResult.strategy,
                        element: el, aepSummary: clickRes.aepSummary, ...tc,
                    });
                }

                // Return to URL if navigated away
                if (page.url() !== url) {
                    console.log(`  ↩ 返回 ${url} ...`);
                    try { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT }); }
                    catch (e) { /* ignore */ }
                    await new Promise(r => setTimeout(r, STABILISE_MS));
                    await injectInterceptors(page);
                    await injectNavBlocker(page);
                    await autoScroll(page);
                }
            } catch (err) {
                console.log(`⚠ ${err.message.substring(0, 60)}`);
                results.push({
                    ref: tc.ref, eventType: 'click', status: 'error',
                    reason: err.message.substring(0, 100),
                    matchedBy: locResult.strategy, element: el, ...tc,
                });
            }
        }
    }

    // ── C. 无 URL 的用例 ──
    for (const tc of noUrlCases) {
        results.push({ ref: tc.ref, eventType: 'click', status: 'skip', reason: '无 URL', ...tc });
    }

    // ── 输出报告 ──
    const passed = results.filter(r => r.status === 'pass').length;
    const failed = results.filter(r => r.status === 'fail' || r.status === 'mismatch').length;
    const notFound = results.filter(r => r.status === 'not_found').length;
    const noClickID = results.filter(r => r.status === 'no_clickID').length;
    const skipped = results.filter(r => r.status === 'skip').length;
    const errors = results.filter(r => r.status === 'error').length;

    console.log('\n╔══════════════════════════════════════════════════════════════╗');
    console.log(`║  测试完成                                                    ║`);
    console.log(`║  共 ${results.length} 条 | ✅ ${passed} 通过 | ❌ ${failed} 不匹配 | 🔍 ${notFound} 未定位 | ⬜ ${noClickID} 无触发 | ⏭ ${skipped} 跳过 | ⚠ ${errors} 错误 ║`);
    console.log('╚══════════════════════════════════════════════════════════════╝\n');

    // JSON report
    const jsonReport = {
        timestamp: new Date().toISOString(),
        csvSource: CSV_PATH,
        summary: { total: results.length, passed, failed, notFound, noClickID, skipped, errors },
        results: results.map(r => ({
            ref: r.ref, section: r.section, requirement: r.requirement, description: r.description,
            url: r.url, eventType: r.eventType, status: r.status, reason: r.reason || null,
            expectedClickID: r.expectedClickID || null,
            actualClickID: r.actualClickID || null,
            captureSource: r.captureSource || null,
            matchedBy: r.matchedBy || null,
            element: r.element || null,
            strategies: r.strategies || null,
            aep: r.aepSummary ? {
                totalRequests: r.aepSummary.totalRequests,
                pageViewRequests: r.aepSummary.pageViewRequests,
                linkClickRequests: r.aepSummary.linkClickRequests,
                otherRequests: r.aepSummary.otherRequests,
                duplicate: r.eventType === 'page_load'
                    ? r.aepSummary.pageViewRequests > 1
                    : r.aepSummary.linkClickRequests > 1,
            } : null,
        })),
    };
    fs.writeFileSync(REPORT_JSON, JSON.stringify(jsonReport, null, 2), 'utf-8');
    console.log(`📄 JSON: ${REPORT_JSON}`);

    // Markdown report
    let md = `# Discover Clicks v5 — 测试报告\n\n`;
    md += `> **时间:** ${new Date().toISOString()}  \n`;
    md += `> **CSV:** ${path.basename(CSV_PATH)}  \n`;
    md += `> **总计:** ${results.length} | ✅ ${passed} | ❌ ${failed} | 🔍 ${notFound} | ⬜ ${noClickID} | ⏭ ${skipped} | ⚠ ${errors}\n\n`;

    md += `## 测试结果总览\n\n`;
    md += `| Ref | Section | Requirement | 状态 | 期望 clickID | 实际 clickID | 定位方式 | AEP pageViews | AEP linkClicks | AEP 异常 |\n`;
    md += `|-----|---------|-------------|------|-------------|-------------|---------|:---:|:---:|:---:|\n`;
    for (const r of results) {
        const statusIcon = { pass: '✅', fail: '❌', mismatch: '⚠️', not_found: '🔍', no_clickID: '⬜', skip: '⏭', error: '⚠' }[r.status] || '?';
        const expected = r.expectedClickID ? `\`${r.expectedClickID}\`` : '-';
        const actual = r.actualClickID ? `\`${r.actualClickID}\`` : (r.reason || '-');
        const matchedBy = r.matchedBy ? `${r.matchedBy.source}` : '-';
        const req = (r.requirement || '').substring(0, 50).replace(/\|/g, '\\|');
        const pv = r.aepSummary ? String(r.aepSummary.pageViewRequests) : '-';
        const lc = r.aepSummary ? String(r.aepSummary.linkClickRequests) : '-';
        const isDup = r.aepSummary && (r.eventType === 'page_load' ? r.aepSummary.pageViewRequests > 1 : r.aepSummary.linkClickRequests > 1);
        const dupFlag = isDup ? '⚠️ 重复' : (r.aepSummary ? '✅' : '-');
        md += `| ${r.ref} | ${r.section || ''} | ${req} | ${statusIcon} ${r.status} | ${expected} | ${actual} | ${matchedBy} | ${pv} | ${lc} | ${dupFlag} |\n`;
    }

    // 详细记录
    md += `\n## 详细记录\n\n`;
    for (const r of results) {
        const statusIcon = { pass: '✅', fail: '❌', mismatch: '⚠️', not_found: '🔍', no_clickID: '⬜', skip: '⏭', error: '⚠' }[r.status] || '?';
        md += `### Ref ${r.ref} — ${statusIcon} ${r.status}\n\n`;
        md += `- **Section:** ${r.section || '(无)'}\n`;
        md += `- **Requirement:** ${r.requirement || '(无)'}\n`;
        md += `- **Description:** ${r.description || '(无)'}\n`;
        md += `- **URL:** ${r.url || '(无)'}\n`;
        md += `- **事件类型:** ${r.eventType}\n`;
        if (r.expectedClickID) md += `- **期望 clickID:** \`${r.expectedClickID}\`\n`;
        if (r.actualClickID) md += `- **实际 clickID:** \`${r.actualClickID}\`\n`;
        if (r.captureSource) md += `- **捕获来源:** ${r.captureSource}\n`;
        if (r.reason) md += `- **原因:** ${r.reason}\n`;
        if (r.matchedBy) md += `- **定位策略:** ${r.matchedBy.source} → ${r.matchedBy.type === 'css' ? r.matchedBy.selector : r.matchedBy.text || r.matchedBy.hint}\n`;
        if (r.element) {
            md += `- **元素 Tag:** ${r.element.tag}\n`;
            md += `- **元素 Class:** \`${r.element.className || '(无)'}\`\n`;
            md += `- **元素文本:** ${r.element.text || '(无)'}\n`;
            md += `- **元素 Selector:** \`${r.element.selector || '(无)'}\`\n`;
        }
        if (r.strategies && r.status === 'not_found') {
            md += `- **尝试的策略:**\n`;
            for (const s of r.strategies) {
                md += `  - ${s.source}: ${s.type === 'css' ? s.selector : s.text || s.hint}\n`;
            }
        }
        if (r.aepSummary) {
            const a = r.aepSummary;
            md += `- **AEP 请求统计:** 总计 ${a.totalRequests} 次, pageViews ${a.pageViewRequests} 次, linkClicks ${a.linkClickRequests} 次, 其它 ${a.otherRequests} 次\n`;
            const isDup = r.eventType === 'page_load' ? a.pageViewRequests > 1 : a.linkClickRequests > 1;
            if (isDup) md += `- **⚠️ AEP 异常:** ${r.eventType === 'page_load' ? 'pageViews' : 'linkClicks'} 请求重复发送 (${r.eventType === 'page_load' ? a.pageViewRequests : a.linkClickRequests} 次)\n`;
        }
        md += `\n`;
    }

    // AEP 请求异常汇总
    const aepAnomalies = results.filter(r => {
        if (!r.aepSummary) return false;
        return r.eventType === 'page_load' ? r.aepSummary.pageViewRequests > 1 : r.aepSummary.linkClickRequests > 1;
    });
    if (aepAnomalies.length > 0) {
        md += `## ⚠️ AEP 请求异常汇总\n\n`;
        md += `以下 ${aepAnomalies.length} 个用例检测到 AEP Web SDK 请求重复发送 (1 次触发 → 多次请求):  \n\n`;
        md += `| Ref | 事件类型 | 期望类型 | 发送次数 | 总 AEP 请求 | 说明 |\n`;
        md += `|-----|---------|---------|:---:|:---:|------|\n`;
        for (const r of aepAnomalies) {
            const a = r.aepSummary;
            const isPage = r.eventType === 'page_load';
            const type = isPage ? 'pageViews' : 'linkClicks';
            const count = isPage ? a.pageViewRequests : a.linkClickRequests;
            md += `| ${r.ref} | ${r.eventType} | ${type} | ${count} | ${a.totalRequests} | ${(r.requirement || '').substring(0, 60)} |\n`;
        }
        md += `\n`;
    } else {
        md += `## ✅ AEP 请求正常\n\n`;
        md += `所有已监控的用例 AEP Web SDK 请求均为 1:1 触发比，未检测到重复发送。\n\n`;
    }

    fs.writeFileSync(REPORT_MD, md, 'utf-8');
    console.log(`📄 Markdown: ${REPORT_MD}`);

    // Terminal preview
    console.log('\n── 快速预览 ──\n');
    for (const r of results) {
        const statusIcon = { pass: '✅', fail: '❌', mismatch: '⚠️', not_found: '🔍', no_clickID: '⬜', skip: '⏭', error: '⚠' }[r.status] || '?';
        const clickInfo = r.actualClickID ? ` → "${r.actualClickID}"` : '';
        console.log(`  Ref ${String(r.ref).padStart(2)}: ${statusIcon} ${(r.requirement || '').substring(0, 55).padEnd(55)}${clickInfo}`);
    }

    await browser.close();
    console.log('\n✅ 测试结束.');
}

discover().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
