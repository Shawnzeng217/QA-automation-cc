const puppeteer = require('puppeteer');

async function main() {
  const url = process.argv[2] || 'https://lls-uat.hilton.com.cn/zh-cn/';
  const searchText = process.argv[3] || '查找酒店';

  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000 });

  console.log(`Navigating to ${url}...`);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await new Promise(r => setTimeout(r, 20000));

  // search for elements containing the text
  console.log(`\nSearching for "${searchText}"...\n`);
  const matches = await page.evaluate((text) => {
    const all = document.querySelectorAll('*');
    const results = [];
    for (const el of all) {
      const t = (el.innerText || el.textContent || '').trim();
      if (t.includes(text) && t.length < 500) {
        results.push({
          tag: el.tagName,
          id: el.id,
          class: el.className?.toString?.() || '',
          text: t.substring(0, 200),
          textLen: t.length,
          href: el.href || '',
          visible: el.offsetWidth > 0 && el.offsetHeight > 0,
          rect: el.getBoundingClientRect().toJSON(),
        });
      }
    }
    // sort by text length (smallest = most specific)
    return results.sort((a, b) => a.textLen - b.textLen).slice(0, 10);
  }, searchText);

  for (const m of matches) {
    console.log(`<${m.tag}> class="${m.class.substring(0, 60)}" visible=${m.visible} textLen=${m.textLen}`);
    console.log(`  text: "${m.text.substring(0, 100)}"`);
    console.log(`  rect: ${m.rect.width}x${m.rect.height} at (${m.rect.x}, ${m.rect.y})`);
    console.log('');
  }

  // also check for search-button class
  console.log('\n--- Elements with class containing "search" ---');
  const searchEls = await page.evaluate(() => {
    const els = document.querySelectorAll('[class*="search"]');
    return Array.from(els).slice(0, 10).map(el => ({
      tag: el.tagName,
      class: el.className?.toString?.() || '',
      text: (el.innerText || '').trim().substring(0, 100),
      visible: el.offsetWidth > 0 && el.offsetHeight > 0,
    }));
  });
  for (const el of searchEls) {
    console.log(`<${el.tag}> class="${el.class.substring(0, 80)}" visible=${el.visible} text="${el.text}"`);
  }

  await browser.close();
}

main().catch(console.error);
