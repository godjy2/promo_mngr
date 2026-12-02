// 화면 점검: 계산기 페이지가 오류 없이 열리고 핵심 결과가 나오는지 확인. 실행: node tests/smoke.js
const { chromium } = require('playwright');
const path = require('path');
const base = 'file://' + path.resolve(__dirname, '../blog-mobile/apps') + '/';
const cases = [
  { page: 'index.html', expect: ['연말정산 환급 미리보기', '월급 실수령액'] },
  { page: 'pension-tax/index.html?sal=6000&ps=300&irp=100', expect: ['528,000원', '660,000원'] },
  { page: 'salary/index.html?m=350&nt=20&dep=1&kid=0', expect: ['156,750원', '29,700원'] },
  { page: 'yearend/index.html?sal=5000&dep=3&kid=1&cc=1500&dc=300&ps=200', expect: ['결정세액', '체크카드'] },
];
(async () => {
  const browser = await chromium.launch();
  let failed = 0;
  for (const c of cases) {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(base + c.page);
    const text = await p.textContent('body');
    const missing = c.expect.filter(t => !text.includes(t));
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    const ok = !errors.length && !missing.length && !overflow;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${c.page}` + (errors.length ? ` errors=${errors}` : '') + (missing.length ? ` missing=${missing}` : '') + (overflow ? ' 가로 넘침' : ''));
    if (!ok) failed++;
    await p.close();
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
