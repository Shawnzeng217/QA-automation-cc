/**
 * aep-capture.js — AEP Web SDK request capture and digitalData interception
 *
 * Strategy:
 *   1. Puppeteer network interception → captures ALL AEP edge requests
 *   2. Pre-click interceptor injection → hooks _satellite.track + digitalData.click Proxy
 *   3. Post-action snapshot → reads window.digitalData directly
 *   4. agent-browser fallback → uses `eval` for element finding when Puppeteer selectors fail
 *
 * Buffer strategy (avoids missed clickIDs):
 *   - PRE-CLICK:  inject interceptor + wait 500ms for binding
 *   - POST-CLICK: wait 5s for interceptor signal + 3s extra network settle
 *   - PAGEVIEW:   wait 20s page stabilization + 30s max for digitalData fields
 */

const puppeteer = require('puppeteer');
const { execSync } = require('child_process');

// ─── AEP endpoint patterns ───
const AEP_URL_PATTERNS = [
  'edge.adobedc.net',
  'dcs.adobedc.net',
  'server.adobedc.net',
  'alloy',
  'interact?',
  'collect?',
  'v2/interact',
  'v1/interact',
  'ee/v2',
  'ee-pre-prd',
];

function isAEPRequest(url) {
  return AEP_URL_PATTERNS.some(p => url.includes(p));
}

function classifyAEPEvent(payload) {
  try {
    const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
    const events = [];

    // Adobe AEP event format
    if (data.events) {
      for (const evt of data.events) {
        const xdm = evt.xdm || {};
        if (xdm.web?.webPageDetails?.pageViews) events.push('web.webPageDetails.pageViews');
        if (xdm.web?.webInteraction?.linkClicks) events.push('web.webInteraction.linkClicks');
        if (xdm.eventType) events.push(xdm.eventType);
        // fallback: check for _experience
        if (xdm._experience) events.push('_experience');
      }
    }

    // Alloy sendEvent format
    if (data.event?.xdm) {
      const xdm = data.event.xdm;
      if (xdm.eventType) events.push(xdm.eventType);
    }

    return events.length > 0 ? events : ['unknown_aep_event'];
  } catch {
    return ['unparseable_payload'];
  }
}

// ─── Interceptor script injected into page ───
const INTERCEPTOR_SCRIPT = `
(function() {
  if (window.__aepInterceptorInstalled) return;
  window.__aepInterceptorInstalled = true;
  window.__interceptedClicks = [];
  window.__interceptedSatellite = [];
  window.__capturedDigitalData = null;

  // 1. Hook _satellite.track
  const origTrack = window._satellite?.track;
  if (window._satellite) {
    window._satellite.track = function(eventName, data) {
      console.log('__AEP_SATELLITE__:' + JSON.stringify({
        eventName,
        data: data || null,
        digitalData: JSON.parse(JSON.stringify(window.digitalData || {})),
        timestamp: Date.now()
      }));
      window.__interceptedSatellite.push({ eventName, data, timestamp: Date.now() });
      // snapshot digitalData right at track() call
      try {
        window.__capturedDigitalData = JSON.parse(JSON.stringify(window.digitalData));
      } catch(e) {}
      if (origTrack) return origTrack.apply(this, arguments);
    };
  }

  // 2. Proxy digitalData.click to detect mutations
  if (window.digitalData) {
    const origClick = window.digitalData.click;
    let clickData = origClick || {};

    try {
      Object.defineProperty(window.digitalData, 'click', {
        get() { return clickData; },
        set(val) {
          clickData = val;
          console.log('__AEP_CLICK_SET__:' + JSON.stringify({
            click: val,
            digitalData: JSON.parse(JSON.stringify(window.digitalData)),
            timestamp: Date.now()
          }));
          window.__interceptedClicks.push({ click: val, timestamp: Date.now() });
          try {
            window.__capturedDigitalData = JSON.parse(JSON.stringify(window.digitalData));
          } catch(e) {}
        },
        configurable: true,
        enumerable: true
      });
    } catch(e) {
      // fallback: poll for changes
      setInterval(() => {
        try {
          const current = JSON.stringify(window.digitalData?.click);
          if (current !== window.__lastClickJSON) {
            window.__lastClickJSON = current;
            window.__capturedDigitalData = JSON.parse(JSON.stringify(window.digitalData));
            console.log('__AEP_CLICK_POLL__:' + JSON.stringify({
              click: window.digitalData.click,
              timestamp: Date.now()
            }));
          }
        } catch(e) {}
      }, 200);
    }
  }

  // 3. Intercept fetch/sendBeacon for AEP requests
  const origFetch = window.fetch;
  window.fetch = function(url, opts) {
    const urlStr = typeof url === 'string' ? url : url?.url || '';
    if (${JSON.stringify(AEP_URL_PATTERNS)}.some(p => urlStr.includes(p))) {
      console.log('__AEP_FETCH__:' + JSON.stringify({
        url: urlStr,
        method: opts?.method || 'GET',
        body: opts?.body ? String(opts.body).substring(0, 5000) : null,
        timestamp: Date.now()
      }));
    }
    return origFetch.apply(this, arguments);
  };

  const origBeacon = navigator.sendBeacon;
  if (origBeacon) {
    navigator.sendBeacon = function(url, data) {
      const urlStr = String(url);
      if (${JSON.stringify(AEP_URL_PATTERNS)}.some(p => urlStr.includes(p))) {
        console.log('__AEP_BEACON__:' + JSON.stringify({
          url: urlStr,
          body: data ? String(data).substring(0, 5000) : null,
          timestamp: Date.now()
        }));
      }
      return origBeacon.apply(this, arguments);
    };
  }

  console.log('__AEP_INTERCEPTOR_READY__');
})();
`;

// ─── Element finder with multiple strategies ───
async function findElement(page, testCase) {
  const strategies = [];

  // When Name is provided, prioritize CSS+text (most precise) first
  if (testCase.cssSelectors.length > 0 && testCase.name) {
    // Strategy 1: CSS + exact/contains text match
    for (const sel of testCase.cssSelectors) {
      strategies.push({
        type: 'css-text',
        selector: sel,
        text: testCase.name,
        desc: `CSS ${sel} + text "${testCase.name}"`,
      });
    }
    // Strategy 2: partial class + text
    if (testCase.cssClassRaw) {
      const parts = testCase.cssClassRaw.split(/[\s.]+/).filter(Boolean);
      for (const part of parts) {
        if (part.length > 2) {
          strategies.push({
            type: 'css-text',
            selector: `[class*="${part}"]`,
            text: testCase.name,
            desc: `Partial *${part}* + text "${testCase.name}"`,
          });
        }
      }
    }
  }

  // Strategy 3: pure CSS selectors from CSV
  for (const sel of testCase.cssSelectors) {
    strategies.push({ type: 'css', selector: sel, desc: `CSS: ${sel}` });
  }

  // Strategy 4: partial class matching
  if (testCase.cssClassRaw) {
    const parts = testCase.cssClassRaw.split(/[\s.]+/).filter(Boolean);
    for (const part of parts) {
      if (part.length > 2) {
        strategies.push({ type: 'css', selector: `[class*="${part}"]`, desc: `Partial class: *${part}*` });
      }
    }
  }

  // Strategy 5: text matching (if Name column provided)
  if (testCase.name) {
    strategies.push({
      type: 'text-search',
      text: testCase.name,
      desc: `Text search: "${testCase.name}"`,
    });
  }

  for (const strat of strategies) {
    try {
      let el = null;

      if (strat.type === 'css') {
        el = await page.$(strat.selector).catch(() => null);
      } else if (strat.type === 'text-search') {
        // find clickable elements containing the text, prefer smallest/most specific
        // search in priority order: buttons first, then links, then other clickables
        const selectorGroups = [
          'button, [role="button"], input[type="submit"], input[type="button"]',
          'a',
          '[onclick], .btn, [class*="button"]',
          'span, label',
        ];
        for (const selGroup of selectorGroups) {
          if (el) break;
          const candidates = await page.$$(selGroup).catch(() => []);
          // prefer exact match over includes
          let bestMatch = null;
          let bestLen = Infinity;
          for (const c of candidates) {
            const text = await c.evaluate(e => {
              // use innerText for more accurate visible text (excludes nested hidden)
              return (e.innerText || e.textContent || '').trim();
            }).catch(() => '');
            if (text === strat.text) {
              // exact match — take it immediately
              bestMatch = c;
              break;
            }
            if (text.includes(strat.text) && text.length < bestLen) {
              bestMatch = c;
              bestLen = text.length;
            }
          }
          if (bestMatch) el = bestMatch;
        }
      } else if (strat.type === 'css-text') {
        const candidates = await page.$$(strat.selector);
        for (const c of candidates) {
          const text = await c.evaluate(e => e.textContent?.trim() || '');
          if (text.includes(strat.text)) { el = c; break; }
        }
      }

      if (el) {
        const elInfo = await el.evaluate(e => {
          const rect = e.getBoundingClientRect();
          const style = window.getComputedStyle(e);
          return {
            tag: e.tagName,
            id: e.id,
            className: typeof e.className === 'string' ? e.className : '',
            text: (e.textContent || '').trim().substring(0, 100),
            href: e.href || '',
            width: rect.width,
            height: rect.height,
            display: style.display,
            visibility: style.visibility,
            opacity: style.opacity,
          };
        }).catch(() => null);

        if (elInfo && elInfo.width > 0 && elInfo.height > 0 &&
            elInfo.display !== 'none' && elInfo.visibility !== 'hidden' &&
            elInfo.opacity !== '0') {
          console.log(`  [find] Found via ${strat.desc}: <${elInfo.tag}> "${elInfo.text}"`);
          return { element: el, strategy: strat.desc, info: elInfo };
        }

        // if this element is hidden, try next visible sibling of same type
        if (strat.type === 'css') {
          const allMatches = await page.$$(strat.selector).catch(() => []);
          for (const candidate of allMatches) {
            const cInfo = await candidate.evaluate(e => {
              const rect = e.getBoundingClientRect();
              const style = window.getComputedStyle(e);
              return {
                tag: e.tagName, id: e.id,
                className: typeof e.className === 'string' ? e.className : '',
                text: (e.textContent || '').trim().substring(0, 100),
                href: e.href || '',
                width: rect.width, height: rect.height,
                display: style.display, visibility: style.visibility, opacity: style.opacity,
              };
            }).catch(() => null);
            if (cInfo && cInfo.width > 0 && cInfo.height > 0 &&
                cInfo.display !== 'none' && cInfo.visibility !== 'hidden' && cInfo.opacity !== '0') {
              console.log(`  [find] Found via ${strat.desc} (nth match): <${cInfo.tag}> "${cInfo.text}"`);
              return { element: candidate, strategy: strat.desc, info: cInfo };
            }
          }
        }
      }
    } catch (e) {
      // try next strategy
    }
  }

  // Strategy 4: agent-browser fallback
  try {
    const abResult = tryAgentBrowserFind(testCase);
    if (abResult) {
      console.log(`  [find] agent-browser found element: ${abResult}`);
      const el = await page.$(abResult);
      if (el) return { element: el, strategy: 'agent-browser', info: { tag: 'unknown' } };
    }
  } catch {}

  return null;
}

// ─── agent-browser helper ───
function tryAgentBrowserFind(testCase) {
  try {
    // use agent-browser's semantic find to locate element
    const query = testCase.name || testCase.cssClassRaw || '';
    if (!query) return null;
    const result = execSync(`agent-browser find text "${query}" 2>/dev/null`, {
      timeout: 10000,
      encoding: 'utf8',
    }).trim();
    // parse ref from snapshot output
    const match = result.match(/@(\w+)/);
    return match ? `[data-ref="${match[1]}"]` : null;
  } catch {
    return null;
  }
}

// ─── Main capture functions ───

async function capturePageview(page, testCase, config = {}) {
  const {
    stabilizeMs = 20000,
    digitalDataTimeoutMs = 30000,
    networkSettleMs = 5000,
  } = config;

  const aepRequests = [];
  const consoleMessages = [];

  // set up network listener
  page.on('request', req => {
    if (isAEPRequest(req.url())) {
      aepRequests.push({
        url: req.url(),
        method: req.method(),
        postData: req.postData()?.substring(0, 5000) || null,
        timestamp: Date.now(),
      });
    }
  });

  // set up console listener
  page.on('console', msg => {
    const text = msg.text();
    if (text.startsWith('__AEP_')) consoleMessages.push(text);
  });

  // inject interceptor BEFORE navigation to catch earliest requests
  await page.evaluateOnNewDocument(INTERCEPTOR_SCRIPT).catch(() => {});

  // navigate
  console.log(`  [pageview] Navigating to ${testCase.url}`);
  await page.goto(testCase.url, { waitUntil: 'domcontentloaded', timeout: 120000 });

  // re-inject interceptor (in case evaluateOnNewDocument didn't fire)
  await page.evaluate(INTERCEPTOR_SCRIPT).catch(() => {});

  // wait for page stabilization
  console.log(`  [pageview] Waiting ${stabilizeMs}ms for page stabilization...`);
  await sleep(stabilizeMs);

  // wait for digitalData fields
  console.log(`  [pageview] Waiting for digitalData fields...`);
  const digitalData = await waitForDigitalData(page, digitalDataTimeoutMs);

  // extra network settle time
  await sleep(networkSettleMs);

  // merge: Puppeteer network captures + in-page fetch/beacon interceptor console logs
  const aepEvents = mergeAEPCaptures(aepRequests, consoleMessages);

  return {
    digitalData,
    aepRequests: aepEvents,
    aepRequestCount: aepEvents.length,
    consoleMessages,
    captureMethod: 'pageview_direct',
  };
}

async function captureClick(page, testCase, config = {}) {
  const {
    preClickBufferMs = 1000,
    postClickBufferMs = 6000,
    networkSettleMs = 3000,
    interceptorWaitMs = 500,
    retryAttempts = 2,
  } = config;

  const aepRequests = [];
  const consoleMessages = [];

  // set up network listener (fresh for this click)
  const requestHandler = req => {
    if (isAEPRequest(req.url())) {
      aepRequests.push({
        url: req.url(),
        method: req.method(),
        postData: req.postData()?.substring(0, 5000) || null,
        timestamp: Date.now(),
      });
    }
  };
  page.on('request', requestHandler);

  // set up console listener
  const consoleHandler = msg => {
    const text = msg.text();
    if (text.startsWith('__AEP_')) consoleMessages.push(text);
  };
  page.on('console', consoleHandler);

  let digitalData = null;
  let captureMethod = 'none';
  let elementInfo = null;
  let lastError = null;

  for (let attempt = 0; attempt <= retryAttempts; attempt++) {
    if (attempt > 0) {
      console.log(`  [click] Retry attempt ${attempt}/${retryAttempts}...`);
      // re-navigate for retry
      await page.goto(testCase.url, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await sleep(15000); // re-stabilize
      aepRequests.length = 0; // reset
      consoleMessages.length = 0;
    }

    try {
      // Step 1: Inject interceptor BEFORE finding element
      console.log(`  [click] Injecting interceptor...`);
      await page.evaluate(INTERCEPTOR_SCRIPT).catch(() => {});
      await sleep(interceptorWaitMs);

      // Verify interceptor is ready
      const interceptorReady = await page.evaluate(() => window.__aepInterceptorInstalled === true).catch(() => false);
      if (!interceptorReady) {
        console.log(`  [click] WARNING: interceptor not confirmed ready, re-injecting...`);
        await page.evaluate(INTERCEPTOR_SCRIPT).catch(() => {});
        await sleep(interceptorWaitMs);
      }

      // Step 2: Snapshot digitalData BEFORE click (baseline)
      const preClickData = await page.evaluate(() => {
        try { return JSON.parse(JSON.stringify(window.digitalData || {})); }
        catch { return {}; }
      });

      // Step 3: Find element
      console.log(`  [click] Finding element...`);
      const found = await findElement(page, testCase);
      if (!found) {
        lastError = `Element not found (selectors: ${testCase.cssSelectors.join(', ')}, name: "${testCase.name}")`;
        console.log(`  [click] ${lastError}`);
        continue; // retry
      }
      elementInfo = found.info;
      console.log(`  [click] Found element via ${found.strategy}`);

      // Step 4: Pre-click buffer — scroll into view
      await found.element.evaluate(el => {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      await sleep(preClickBufferMs);

      // Step 5: Keep-Alive trick — prevent page navigation
      await found.element.evaluate(el => {
        if (el.tagName === 'A' && el.href) {
          el.setAttribute('target', '_blank');
          el.setAttribute('data-original-target', el.target || '');
        }
        // also prevent default for any parent <a>
        const parentA = el.closest('a');
        if (parentA && parentA.href) {
          parentA.setAttribute('target', '_blank');
        }
      });

      // Step 6: Clear any stale digitalData.click
      await page.evaluate(() => {
        try {
          if (window.digitalData) {
            // store pre-click state
            window.__preClickDigitalData = JSON.parse(JSON.stringify(window.digitalData));
          }
        } catch {}
      });

      // Step 7: Click!
      console.log(`  [click] Clicking element...`);
      await found.element.click();

      // Step 8: Post-click buffer — wait for interceptor signals
      console.log(`  [click] Waiting ${postClickBufferMs}ms for data capture...`);
      await sleep(postClickBufferMs);

      // Step 9: Capture digitalData — multiple methods

      // Method A: from interceptor (captured at _satellite.track moment)
      const intercepted = await page.evaluate(() => window.__capturedDigitalData).catch(() => null);
      if (intercepted && intercepted.click?.clickID) {
        digitalData = intercepted;
        captureMethod = 'interceptor_satellite';
        console.log(`  [click] Captured via interceptor: clickID="${digitalData.click.clickID}"`);
        break; // success
      }

      // Method B: from console messages
      const clickMsg = consoleMessages.find(m => m.startsWith('__AEP_SATELLITE__:') || m.startsWith('__AEP_CLICK_SET__:'));
      if (clickMsg) {
        try {
          const colonIdx = clickMsg.indexOf(':');
          const payload = JSON.parse(clickMsg.substring(colonIdx + 1));
          digitalData = payload.digitalData || payload;
          captureMethod = 'console_intercept';
          if (digitalData.click?.clickID) {
            console.log(`  [click] Captured via console: clickID="${digitalData.click.clickID}"`);
            break;
          }
        } catch {}
      }

      // Method C: direct snapshot (digitalData may have been mutated)
      const snapshot = await page.evaluate(() => {
        try { return JSON.parse(JSON.stringify(window.digitalData || {})); }
        catch { return {}; }
      });

      if (snapshot.click?.clickID) {
        digitalData = snapshot;
        captureMethod = 'direct_snapshot';
        console.log(`  [click] Captured via direct snapshot: clickID="${digitalData.click.clickID}"`);
        break;
      }

      // Method D: poll for late arrival
      console.log(`  [click] clickID not found yet, polling for ${networkSettleMs}ms more...`);
      const pollResult = await pollForClickID(page, networkSettleMs);
      if (pollResult) {
        digitalData = pollResult;
        captureMethod = 'late_poll';
        console.log(`  [click] Captured via late polling: clickID="${digitalData.click?.clickID}"`);
        break;
      }

      // If we get here without clickID, take whatever we have
      digitalData = snapshot || intercepted || {};
      captureMethod = 'fallback_snapshot';
      lastError = 'clickID not captured — may not have been set by the site';
      console.log(`  [click] WARNING: clickID not found in any capture method`);

    } catch (err) {
      lastError = err.message;
      console.log(`  [click] Error: ${err.message}`);
    }
  }

  // Final network settle
  await sleep(networkSettleMs);

  // Clean up listeners
  page.off('request', requestHandler);
  page.off('console', consoleHandler);

  // merge: Puppeteer network captures + in-page fetch/beacon interceptor
  const aepEvents = mergeAEPCaptures(aepRequests, consoleMessages);

  return {
    digitalData,
    aepRequests: aepEvents,
    aepRequestCount: aepEvents.length,
    consoleMessages,
    captureMethod,
    elementInfo,
    error: lastError,
  };
}

// ─── Merge AEP captures from Puppeteer network + in-page interceptor ───
function mergeAEPCaptures(puppeteerRequests, consoleMessages) {
  const results = [];

  // Parse in-page interceptor captures (fetch/beacon with bodies)
  const inPageCaptures = [];
  for (const msg of consoleMessages) {
    if (msg.startsWith('__AEP_FETCH__:') || msg.startsWith('__AEP_BEACON__:')) {
      try {
        const colonIdx = msg.indexOf(':');
        const data = JSON.parse(msg.substring(colonIdx + 1));
        const type = msg.startsWith('__AEP_FETCH__') ? 'fetch' : 'beacon';
        inPageCaptures.push({
          url: data.url,
          method: data.method || (type === 'beacon' ? 'POST' : 'GET'),
          body: data.body,
          timestamp: data.timestamp,
          source: type,
        });
      } catch {}
    }
  }

  // Prefer in-page captures (they have bodies); supplement with Puppeteer captures
  const seen = new Set();

  for (const cap of inPageCaptures) {
    const events = cap.body ? classifyAEPEvent(cap.body) : ['no_body'];
    const key = `${cap.url}:${cap.timestamp}`;
    seen.add(cap.url.split('?')[0]); // track base URL
    results.push({
      url: cap.url,
      method: cap.method,
      events,
      source: cap.source,
      timestamp: cap.timestamp,
    });
  }

  // Add Puppeteer-only captures (ones not seen via in-page interceptor)
  for (const req of puppeteerRequests) {
    const baseUrl = req.url.split('?')[0];
    // avoid duplicates — only add if not already covered by in-page capture
    const events = req.postData ? classifyAEPEvent(req.postData) : ['no_body'];
    results.push({
      url: req.url,
      method: req.method,
      events,
      source: 'puppeteer',
      timestamp: req.timestamp,
    });
  }

  // Deduplicate by URL + close timestamp (within 1s)
  const deduped = [];
  for (const r of results) {
    const isDup = deduped.some(d =>
      d.url === r.url && Math.abs(d.timestamp - r.timestamp) < 1000
    );
    if (!isDup) deduped.push(r);
  }

  return deduped;
}

// ─── Helpers ───

async function waitForDigitalData(page, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const data = await page.evaluate(() => {
      try {
        const d = window.digitalData;
        if (!d) return null;
        // check if meaningful data is present
        if (d.global?.page?.language || d.page?.pageInfo?.language) {
          return JSON.parse(JSON.stringify(d));
        }
        return null;
      } catch { return null; }
    });

    if (data) return data;
    await sleep(2000);
  }

  // final attempt: grab whatever is there
  return await page.evaluate(() => {
    try { return JSON.parse(JSON.stringify(window.digitalData || {})); }
    catch { return null; }
  });
}

async function pollForClickID(page, durationMs) {
  const start = Date.now();
  while (Date.now() - start < durationMs) {
    const data = await page.evaluate(() => {
      try {
        // check intercepted first
        if (window.__capturedDigitalData?.click?.clickID) {
          return JSON.parse(JSON.stringify(window.__capturedDigitalData));
        }
        // then direct
        if (window.digitalData?.click?.clickID) {
          return JSON.parse(JSON.stringify(window.digitalData));
        }
        return null;
      } catch { return null; }
    });
    if (data) return data;
    await sleep(500);
  }
  return null;
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

module.exports = {
  capturePageview,
  captureClick,
  isAEPRequest,
  classifyAEPEvent,
  INTERCEPTOR_SCRIPT,
  sleep,
};
