/**
 * report.js — Generate Markdown validation report
 */

function generateReport(results) {
  const lines = [];
  const now = new Date().toISOString();

  const passed = results.filter(r => r.pass === true).length;
  const failed = results.filter(r => r.pass === false).length;
  const skipped = results.filter(r => r.pass === null).length;
  const total = results.length;
  const runnable = total - skipped;

  lines.push('# WebQA AEP Validation Report v2');
  lines.push('');
  lines.push(`**Generated**: ${now}`);
  lines.push(`**Engine**: WebQA AEP Validator v2 (Puppeteer + agent-browser)`);
  lines.push('');
  lines.push('## Summary');
  lines.push('');
  lines.push(`| Metric | Value |`);
  lines.push(`|--------|-------|`);
  lines.push(`| Total Test Cases | ${total} |`);
  lines.push(`| Runnable (with URL) | ${runnable} |`);
  lines.push(`| Passed | ${passed} |`);
  lines.push(`| Failed | ${failed} |`);
  lines.push(`| Skipped | ${skipped} |`);
  lines.push(`| Pass Rate | ${runnable > 0 ? ((passed / runnable) * 100).toFixed(1) : 0}% |`);
  lines.push('');

  // AEP Request Summary Table
  lines.push('## AEP Web SDK Request Summary');
  lines.push('');
  lines.push('| Ref | Event Type | AEP Request Count | AEP Event Names |');
  lines.push('|-----|-----------|-------------------|-----------------|');
  for (const r of results) {
    if (r.pass === null) {
      lines.push(`| ${r.ref} | ${r.eventType} | — | _(skipped)_ |`);
      continue;
    }
    const evtNames = r.aepRequests.flatMap(a => a.events);
    const unique = [...new Set(evtNames)];
    lines.push(`| ${r.ref} | ${r.eventType} | ${r.aepRequestCount} | ${unique.join(', ') || 'none'} |`);
  }
  lines.push('');

  // Detailed Results
  lines.push('## Detailed Validation Results');
  lines.push('');

  for (const r of results) {
    const status = r.pass === null ? 'SKIP' : r.pass ? 'PASS ✅' : 'FAIL ❌';
    lines.push(`### Ref ${r.ref} — ${r.section} [${status}]`);
    lines.push('');
    lines.push(`- **Requirement**: ${r.requirement}`);
    lines.push(`- **Description**: ${r.description}`);
    lines.push(`- **Event Type**: ${r.eventType}`);
    lines.push(`- **URL**: ${r.url}`);
    lines.push(`- **Capture Method**: ${r.captureMethod}`);

    if (r.elementInfo) {
      lines.push(`- **Element**: <${r.elementInfo.tag}> "${r.elementInfo.text}" (class="${r.elementInfo.className}")`);
    }
    if (r.error) {
      lines.push(`- **Error**: ${r.error}`);
    }
    lines.push('');

    // AEP Requests
    if (r.aepRequests.length > 0) {
      lines.push('**AEP Requests:**');
      lines.push('');
      for (let i = 0; i < r.aepRequests.length; i++) {
        const req = r.aepRequests[i];
        lines.push(`${i + 1}. \`${req.method}\` → Events: \`${req.events.join(', ')}\``);
      }
      lines.push('');
    } else if (r.pass !== null) {
      lines.push('**AEP Requests:** None captured');
      lines.push('');
    }

    // Data Layer Comparison
    if (r.expected && r.pass !== null) {
      lines.push('**Expected Data Layer:**');
      lines.push('```json');
      lines.push(JSON.stringify(r.expected, null, 2));
      lines.push('```');
      lines.push('');

      lines.push('**Actual Data Layer:**');
      lines.push('```json');
      lines.push(JSON.stringify(r.actual, null, 2));
      lines.push('```');
      lines.push('');

      // Diff table
      const diffs = r.diffs || [];
      if (diffs.length > 0) {
        lines.push('**Field Comparison:**');
        lines.push('');
        lines.push('| Path | Match | Expected | Actual | Comment |');
        lines.push('|------|-------|----------|--------|---------|');
        for (const d of diffs) {
          const matchIcon = d.match ? '✅' : '❌';
          const exp = truncate(d.expected, 40);
          const act = truncate(d.actual, 40);
          lines.push(`| \`${d.path}\` | ${matchIcon} | ${exp} | ${act} | ${d.comment} |`);
        }
        lines.push('');
      }
    }

    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

function truncate(str, max) {
  if (!str) return '';
  const s = String(str);
  return s.length > max ? s.substring(0, max) + '...' : s;
}

module.exports = { generateReport };
