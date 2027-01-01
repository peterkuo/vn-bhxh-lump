import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { fixedHTML } from './history.mjs';
import { offlineHTML } from './offline.mjs';
import { isAllowedPreviewFile } from './preview.mjs';
import { validateDirectoryNames } from './directory-names.mjs';

const { messages, detectLanguage } = createRequire(import.meta.url)('../locales.js');
const calc = createRequire(import.meta.url)('../calc.js');
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

test('manual update instructions require a visible update control', () => {
  const page = read('index.html');
  assert.match(page, /id="update"[^>]*hidden[^>]*>[^<]*<\/button>\s*<p data-text="browserUpdates"/);
  assert.match(read('style.css'), /#update\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(page, /id="offline"[\s\S]*?<\/a>\s*<p data-text="downloadHelp"/);
  assert.doesNotMatch(read('offline.html'), /data-text="(?:updates|browserUpdates|downloadHelp)"/);
});

test('(A)-class VN-only vi + en languages, complete labels and primary language fallback', () => {
  assert.deepEqual(Object.keys(messages).sort(), ['en', 'vi']);
  for (const [lang, t] of Object.entries(messages)) {
    assert.equal(detectLanguage([lang]), lang);
    for (const field of Object.keys(messages.en)) assert.ok(t[field]?.trim(), lang + ' ' + field);
    for (const [, field] of read('index.html').matchAll(/data-text="([^"]+)"/g)) assert.ok(t[field], lang + ' ' + field);
  }
  assert.equal(detectLanguage(['vi-VN', 'en-US']), 'vi');
  assert.equal(detectLanguage(['en-GB', 'vi']), 'en');
  assert.equal(detectLanguage(['pl-PL', 'vi']), 'en');
  assert.equal(detectLanguage(['zh-TW', 'vi']), 'en');
  assert.equal(detectLanguage([], 'vi'), 'vi');
});

test('BHXH calculation accuracy: pre-2014 1.5x, 2014+ 2x, odd-month carryover, rounding, and <12m cap', () => {
  // Exact worked example: 3y 4m before 2014 + 5y 2m from 2014 (using 1.00 factor in 2025..2026? Let's test exact year math)
  // Test CPI factors directly
  assert.equal(calc.getCpiFactor(1994, '2026'), 5.81);
  assert.equal(calc.getCpiFactor(2013, '2026'), 1.42);
  assert.equal(calc.getCpiFactor(2014, '2026'), 1.36);
  assert.equal(calc.getCpiFactor(2025, '2026'), 1.00);
  assert.equal(calc.getCpiFactor(2013, '2025'), 1.37);
  assert.equal(calc.getCpiFactor(2014, '2025'), 1.32);

  // Odd-month carryover: 3y 4m pre-2014 (2010-09..2013-12 = 40 mos -> 3y + 4 odd)
  // + 5y 2m from 2014 (2014-01..2019-02 = 62 mos) -> post becomes 66 mos = 5y 6m -> rounds to 5.5y!
  const carryRes = calc.calculateBhxh({
    tableYear: '2026',
    periods: [
      { id: 1, startYear: 2010, startMonth: 9, endYear: 2013, endMonth: 12, salary: 5000000 },
      { id: 2, startYear: 2014, startMonth: 1, endYear: 2019, endMonth: 2, salary: 5000000 }
    ]
  });
  assert.equal(carryRes.pre2014Months, 40);
  assert.equal(carryRes.from2014Months, 62);
  assert.equal(carryRes.preWholeYears, 3);
  assert.equal(carryRes.preOddMonths, 4);
  assert.equal(carryRes.adjustedFrom2014Months, 66);
  assert.equal(carryRes.from2014OddMonths, 6);
  assert.equal(carryRes.roundedOddYears, 0.5);
  assert.equal(carryRes.effectivePreYears, 3);
  assert.equal(carryRes.effectiveFrom2014Years, 5.5);
  assert.equal(carryRes.equivalentMonths, 15.5);
  assert.equal(carryRes.totalAmount, carryRes.preAmount + carryRes.from2014Amount);

  // 7..11 odd months rounds up to 1.0 year: 2025-01..2025-07 + 2025-08..2026-07 = 19 mos -> 1y 7m -> 2.0 yrs
  const roundUpRes = calc.calculateBhxh({
    tableYear: '2026',
    periods: [
      { id: 1, startYear: 2025, startMonth: 1, endYear: 2026, endMonth: 7, salary: 6000000 }
    ]
  });
  assert.equal(roundUpRes.totalMonths, 19);
  assert.equal(roundUpRes.mbqtl, 6000000);
  assert.equal(roundUpRes.effectiveFrom2014Years, 2);
  assert.equal(roundUpRes.totalAmount, 2 * 2 * 6000000);

  // Under 12 months (< 1 year): 5 months at 10,000,000 -> 22% * 50M = 11,000,000 (< 2x cap 20M)
  const under5 = calc.calculateBhxh({
    tableYear: '2026',
    periods: [{ id: 1, startYear: 2025, startMonth: 1, endYear: 2025, endMonth: 5, salary: 10000000 }]
  });
  assert.equal(under5.underOneYear, true);
  assert.equal(under5.status, 'under1y');
  assert.equal(under5.totalAmount, 11000000);

  // Under 12 months cap: 11 months at 10,000,000 -> 22% * 110M = 24.2M, capped at 2 * 10M = 20M
  const under11 = calc.calculateBhxh({
    tableYear: '2026',
    periods: [{ id: 1, startYear: 2025, startMonth: 1, endYear: 2025, endMonth: 11, salary: 10000000 }]
  });
  assert.equal(under11.underOneYear, true);
  assert.equal(under11.totalAmount, 20000000);

  // Empty periods -> 0
  const emptyRes = calc.calculateBhxh({ tableYear: '2026', periods: [] });
  assert.equal(emptyRes.status, 'empty');
  assert.equal(emptyRes.totalAmount, 0);
});

test('one portable file with same version, full license, and exact whitelist', () => {
  const html = read('offline.html');
  assert.equal(html, offlineHTML(), 'Rebuild with node tools/offline.mjs');
  assert.ok(html.includes(read('LICENSE').trimEnd()));
  assert.match(read('version.js').trim(), /^const RELEASE = 'v(?:\d{3}|[1-9]\d{3,})';$/);
  assert.ok(html.includes(read('version.js').trim()));
  const stripped = html
    .replace(/<a id="moreApps" href="https:\/\/peterkuo\.github\.io\/webApps\/" target="_blank" rel="noopener noreferrer" data-text="moreApps">[^<]*<\/a>/g, '')
    .replace(/<a id="feedback" href="https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?[^"]*" target="_blank" rel="noopener noreferrer" data-text="feedback">[^<]*<\/a>/g, '');
  assert.doesNotMatch(stripped, /(?:href|src)\s*=|goatcounter|google-site-verification/i);
  assert.match(html, /id="moreApps" href="https:\/\/peterkuo\.github\.io\/webApps\/" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /id="feedback" href="https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?app=vn-bhxh-lump&amp;lang=en"/);
  assert.match(read('index.html'), /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="moreApps"[\s\S]*?<\/dialog>/);
  assert.match(read('index.html'), /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="share"[\s\S]*?<\/dialog>/);
  assert.doesNotMatch(read('index.html').replace(/<dialog\b[\s\S]*?<\/dialog>/, ''), /id="moreApps"|https:\/\/peterkuo\.github\.io\/webApps\//);
  assert.doesNotMatch(read('style.css'), /@import\b|url\(/i);
  assert.match(read('index.html'), /href="\.\/offline\.html" download=/);
});

test('keyboard shortcuts trigger the download link', () => {
  let keydown, calls = 0;
  runInNewContext(read('download.js'), { document: {
    addEventListener(type, fn) { if (type === 'keydown') keydown = fn; },
    getElementById(id) { assert.equal(id, 'offline'); return { click() { calls++; } }; }
  } });
  for (const [ctrlKey, metaKey] of [[false, true], [true, false], [false, false]]) {
    keydown({ ctrlKey, metaKey, key: 's', cancelable: true, preventDefault() {} });
  }
  assert.equal(calls, 2);
});

test('cache and home screen assets are local', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/project/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const f of files) assert.ok(f.startsWith('./') && existsSync(f), f);
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) assert.ok(files.has(url), url);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  for (const icon of manifest.icons) assert.ok(files.has(icon.src), icon.src);
});

test('Help distinguishes browser and installed updates from fixed offline files', () => {
  const page = read('index.html');
  const file = read('offline.html');
  assert.match(page, /id="update".*data-text="checkUpdate"/);
  assert.match(page, /id="update"[\s\S]*?data-text="browserUpdates"[\s\S]*?id="offline"[\s\S]*?data-text="downloadHelp"/);
  assert.match(file, /data-text="fixedVersion"/);
  assert.doesNotMatch(file, /data-text="updates"|serviceWorker|location\.reload|id="offline"|id="update"|\bfetch\(/);
  for (const t of Object.values(messages)) {
    for (const key of ['checking', 'latest', 'updated', 'updateFailed', 'checkUpdate']) assert.ok(t[key]?.trim());
    assert.ok(t.updates.includes(t.checkUpdate) && t.downloadHelp.includes('HTML'));
    assert.ok(t.updates && t.browserUpdates && t.updates !== t.browserUpdates && t.fixedVersion.includes('HTML'));
  }
  assert.match(page, /<dialog\b(?:(?!<\/dialog>)[\s\S])*id="update"/);
});

test('a download keeps the blank HTML for the displayed release', async () => {
  const file = read('offline.html');
  for (const match of [true, false]) {
    const link = { href: './offline.html' };
    const urls = [];
    runInNewContext(read('version.js') + '\n' + read('download.js'), {
      document: { getElementById: () => link, addEventListener() {} },
      installedMode: true, window: { caches: {} }, navigator: { serviceWorker: { ready: Promise.resolve({ scope: 'https://example.org/app/' }) } },
      caches: { match: async (url, options) => {
        assert.equal(options.cacheName, 'webapp:https://example.org/app/:manual');
        return new Response(match ? file : file.replace(read('version.js').trim(), "const RELEASE = 'other';"));
      } },
      URL: { createObjectURL(blob) { urls.push(blob); return 'blob:snapshot'; } }
    });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(link.href, match ? 'blob:snapshot' : './offline.html');
    if (match) assert.equal(await urls[0].text(), file);
  }
});

test('opening and worker replacement keep the installed release until a manual request', async () => {
  const events = {}, calls = [], replies = [];
  let online = 2, installed = 2;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const cache = {
    match: async () => version(installed),
    addAll: async requests => {
      calls.push('install');
      assert.ok(requests.length > 5);
      if (online === 4) throw Error('incomplete download');
      installed = online;
    }
  };
  const self = { registration: { scope: 'https://example.org/app/' },
    addEventListener(type, fn) { events[type] = fn; }, skipWaiting() {}, clients: { claim() {} } };
  runInNewContext(read('sw.js'), { self, Request: class {},
    caches: { open: async () => cache, keys: async () => ['webapp:https://example.org/other/:manual'] },
    fetch: async url => { calls.push(url); return version(online); } });
  let ready;
  const event = { waitUntil(p) { ready = p; }, ports: [{ postMessage: n => replies.push(n) }] };
  for (const stage of ['install', 'activate']) {
    events[stage](event);
    await ready;
  }
  assert.deepEqual(calls, []);
  for (online of [2, 3, 4]) {
    events.message({ ...event, data: 'check-and-update' });
    await ready;
  }
  assert.deepEqual(calls, ['./version.js', './version.js', 'install', './version.js', 'install']);
  assert.deepEqual(replies, [2, 3, null]);
  assert.equal(installed, 3);
});

test('only a click checks for updates and reloads only when dialog is open', async () => {
  for (const dialogOpen of [true, false]) {
    let checks = 0, reloads = 0;
    const hint = { dataset: { text: 'browserUpdates' } };
    const elements = { update: {}, updateStatus: { dataset: {} }, language: { addEventListener() {} } };
    const document = { documentElement: { lang: 'en' }, visibilityState: 'visible',
      getElementById: id => elements[id],
      querySelector: q => q === '[data-text="browserUpdates"]' ? hint : q === 'dialog' ? { open: dialogOpen } : null };
    const active = { postMessage(message, [port]) {
      assert.equal(message, 'check-and-update');
      checks++;
      port.postMessage(10);
    } };
    const navigator = { standalone: true, serviceWorker: { controller: active, register: async () => ({}), ready: Promise.resolve({ active }) } };
    runInNewContext(read('site.js'), { document, navigator, messages, RELEASE: 'v009',
      matchLanguage: () => null, URLSearchParams, MessageChannel, setTimeout, clearTimeout,
      location: { protocol: 'https:', search: '', reload: () => reloads++ } });
    assert.equal(hint.dataset.text, 'updates');
    assert.equal(hint.textContent, messages.en.updates);
    assert.equal(checks, 0);
    await elements.update.onclick();
    assert.equal(checks, 1);
    assert.equal(reloads, dialogOpen ? 1 : 0);
    assert.equal(elements.updateStatus.textContent, messages.en.updated);
  }
});

test('reserve extra space below the top inset', () => {
  assert.match(read('index.html'), /viewport-fit=cover/);
  const css = read('style.css');
  assert.match(css, /calc\(env\(safe-area-inset-top,\s*0px\) \+ var\(--top-gap\)\)/);
  assert.match(css, /--top-gap:\s*[1-9]\d*px/);
});

test('localized public directory names cover all 18 languages', () => {
  const names = JSON.parse(read('tools/directory-names.json'));
  assert.deepEqual(Object.keys(names).sort(),
    'en zh-TW zh-CN ja ko es pt fr de it ru tr ar hi bn id vi th'.split(' ').sort());
  validateDirectoryNames(names, 'vn-bhxh-lump');
});

test('browser launches advance independently from installed windows, including offline retries', async () => {
  const scope = 'https://example.org/app/';
  const events = {}, state = { manual: 1, browser: 1 };
  let online = 2, checks = 0, broken = false;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const mode = key => key.split(':').at(-1);
  const caches = {
    open: async key => ({
      match: async () => version(state[mode(key)]),
      addAll: async () => { if (broken) throw Error('offline'); state[mode(key)] = online; }
    }),
    match: async (file, { cacheName }) => new Response('<head></head><script src="./app.js"></script>' + state[mode(cacheName)])
  };
  const self = { registration: { scope }, addEventListener(k, fn) { events[k] = fn; } };
  runInNewContext(read('sw.js'), { self, caches, Request: class {}, Response, URL, setTimeout, clearTimeout,
    fetch: async () => { checks++; return version(online); } });
  async function open(search) {
    let result;
    events.fetch({ request: { url: scope + search, mode: 'navigate', method: 'GET' }, respondWith(p) { result = p; } });
    return (await result).text();
  }
  assert.match(await open('?lang=vi'), /navigator.standalone/);
  assert.match(await open('?__launch=installed'), /__assets=installed.*1$/);
  assert.equal(checks, 0);
  assert.match(await open('?__launch=browser'), /__assets=browser.*2$/);
  assert.equal(checks, 1);
  online = 3; broken = true;
  assert.match(await open('?__launch=browser'), /__assets=browser.*2$/);
  assert.equal(checks, 2);
  broken = false;
  assert.match(await open('?__launch=installed'), /__assets=installed.*1$/);
  assert.equal(checks, 2);
  assert.match(await open('?__launch=browser'), /__assets=browser.*3$/);
  assert.deepEqual(state, { manual: 1, browser: 3 });
});

test('one public GoatCounter visit, isolated from private URLs and offline use', () => {
  const entry = 'https://peterkuo.github.io/vn-bhxh-lump/';
  const code = read('site.js').split('// Count public page visits only.')[1].split('// End page count.')[0];
  function simulate(url, online = true, frame = false) {
    const hits = [], handlers = new Set();
    const document = {
      visibilityState: 'hidden', title: 'private',
      addEventListener: (_, fn) => handlers.add(fn),
      removeEventListener: (_, fn) => handlers.delete(fn)
    };
    const self = {};
    runInNewContext(code.slice(code.indexOf('\n')), {
      location: new URL(url), navigator: { onLine: online }, window: { self, top: frame ? {} : self },
      document, fetch: (u, options) => { hits.push([new URL(u), options]); return Promise.reject(Error('blocked')); }
    });
    assert.equal(hits.length, 0);
    document.visibilityState = 'visible';
    for (let i = 0; i < 2; i++) for (const fn of handlers) fn();
    return hits;
  }
  for (const suffix of ['?lang=vi&room=private#private', 'index.html']) {
    const hits = simulate(entry + suffix);
    assert.equal(hits.length, 1);
    const [[u, options]] = hits;
    assert.equal(u.origin + u.pathname, 'https://taione.goatcounter.com/count');
    assert.deepEqual([...u.searchParams.keys()], ['p', 't', 'rnd']);
    assert.equal(u.searchParams.get('p'), '/vn-bhxh-lump/');
    assert.equal(u.searchParams.get('t'), 'vn-bhxh-lump');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'origin');
  }
  for (const addr of ['file:///vn-bhxh-lump/index.html', 'http://localhost/vn-bhxh-lump/',
    'https://example.org/vn-bhxh-lump/', entry + 'other.html', entry + 'offline.html', entry + 'nested/']) {
    assert.equal(simulate(addr).length, 0);
  }
  assert.equal(simulate(entry, false).length, 0);
  assert.equal(simulate(entry, true, true).length, 0);
});

test('history stays on demand, separate from offline files and automatic upgrades', () => {
  const page = read('index.html'), worker = read('sw.js');
  assert.match(page, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="versions"[\s\S]*?<\/dialog>/);
  assert.match(page, /src="\.\/versions\.js"/);
  assert.ok(worker.includes("'./versions.js'"));
  assert.doesNotMatch(worker, /\.\/history\//);
  assert.doesNotMatch(read('offline.html'), /id="versions"|\.\/history\/|src="\.\/versions\.js"/);
  for (const t of Object.values(messages)) {
    for (const key of ['pastTitle', 'pastCurrent', 'pastHint', 'openPast', 'savePast', 'pastAll',
        'pastLoading', 'pastEmpty', 'pastUnavailable']) assert.ok(t[key]?.trim(), key);
  }
});

test('archive index is complete, newest first, with isolated, fixed, licensed copies', () => {
  const rows = JSON.parse(read('history/index.json'));
  const blocked = JSON.parse(read('tools/blocked-versions.json'));
  assert.ok(Array.isArray(rows) && Array.isArray(blocked));
  const files = ['index.json'];
  let previous = Infinity;
  for (const version of blocked) assert.match(version, /^v\d{3,}$/);
  for (const { version, date, commit } of rows) {
    assert.match(version, /^v\d{3,}$/);
    assert.ok(!blocked.includes(version), version + ' is blocked');
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(commit, /^[0-9a-f]{40}$/);
    const number = Number(version.slice(1));
    assert.ok(number > 0 && number < previous);
    previous = number;
    const file = version + '.html';
    files.push(file);
    const html = read('history/' + file);
    assert.ok(html.includes("const RELEASE = '" + version + "';"));
    assert.match(html, /Content-Security-Policy.*default-src 'none'/);
    assert.match(html, /MIT License/);
    assert.doesNotMatch(html, /serviceWorker|goatcounter|indexedDB|sessionStorage|\bfetch\s*\(/i);
    for (const call of html.matchAll(/localStorage\.\w+\((.*)/g)) {
      assert.ok(call[1].startsWith("'archive:vn-bhxh-lump:" + version + ":' + "), file);
    }
  }
  assert.deepEqual(readdirSync('history').sort(), files.sort());
});

test('archive builder refuses networked, unlicensed or unsupported storage copies', () => {
  const html = read('offline.html'), license = read('LICENSE');
  const version = html.match(/const RELEASE = '(v\d+)';/)[1];
  assert.match(fixedHTML(html, version, license), /Content-Security-Policy/);
  assert.throws(() => fixedHTML(html + 'fetch(url)', version, license));
  assert.throws(() => fixedHTML(html, version, ''));
  assert.throws(() => fixedHTML(html + 'localStorage.clear()', version, license));
});

test('preview server allows every local asset referenced by index.html and sw.js', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/project/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) files.add(url);
  for (const f of files) {
    if (f === './') continue;
    const rel = f.replace(/^\.\//, '');
    assert.ok(isAllowedPreviewFile(rel), 'preview.mjs must allow ' + rel);
  }
});

test('interactive controls with ids in index.html are wired in scripts', () => {
  const html = read('index.html');
  const scripts = readdirSync('.').filter(f => f.endsWith('.js') && f !== 'sw.js').map(read).join('\n');
  const dialogFormCloseIds = new Set(
    [...html.matchAll(/<form[^>]*method="dialog"[^>]*>[\s\S]*?<\/form>/gi)]
      .flatMap(m => [...m[0].matchAll(/<button\b[^>]*\bid="([^"]+)"/gi)].map(b => b[1]))
  );
  for (const [, tag, id] of html.matchAll(/<(button|select|input)\b[^>]*\bid="([^"]+)"/gi)) {
    if (dialogFormCloseIds.has(id)) continue;
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wired = new RegExp(`(['"\`#])${escaped}\\b`).test(scripts);
    assert.ok(wired, `Orphan <${tag} id="${id}"> in index.html is never referenced by any script`);
  }
});

test('calculator-kit adapter: LAW_META, reviewDue, strict salary parser, LAW-SPEC cases, and high CPI MBQTL', () => {
  assert.equal(calc.LAW_META.region, 'VN');
  assert.equal(calc.LAW_META.effectiveFrom, '2025-07-01');
  assert.equal(calc.LAW_META.effectiveTo, '2026-12-31');
  assert.equal(calc.LAW_META.reviewDue, '2027-01-15');
  assert.equal(calc.checkReviewDue(new Date('2027-01-15T10:00:00+07:00')).due, false);
  assert.equal(calc.checkReviewDue(new Date('2027-01-16T00:05:00+07:00')).due, true);

  // Strict salary parsing (VN-BHXH-LUMP-P2-001)
  for (const bad of ['', '   ', '-1', '−500', '100.5', '1,23', '1,2,3', '1e6', '500000001', 'abc']) {
    assert.equal(calc.parseSalaryDraft(bad).ok, false, `Should reject ${JSON.stringify(bad)}`);
  }
  assert.equal(calc.parseSalaryDraft('0').value, 0);
  assert.equal(calc.parseSalaryDraft('4,500,000').value, 4500000);
  assert.equal(calc.parseSalaryDraft('４５０００００').value, 4500000);
  assert.equal(calc.parseSalaryDraft('500000000').value, 500000000);

  // All 5 LAW-SPEC.md spot checks via calculator-kit summary API
  const spotChecks = [
    [{ avgIndexedSalaryVnd: 10000000, monthsPre2014: 0, monthsPost2014: 60 }, 100000000],
    [{ avgIndexedSalaryVnd: 10000000, monthsPre2014: 24, monthsPost2014: 36 }, 90000000],
    [{ avgIndexedSalaryVnd: 10000000, monthsPre2014: 0, monthsPost2014: 52 }, 90000000],
    [{ avgIndexedSalaryVnd: 10000000, monthsPre2014: 0, monthsPost2014: 55 }, 100000000],
    [{ avgIndexedSalaryVnd: 10000000, monthsPre2014: 16, monthsPost2014: 27 }, 75000000]
  ];
  for (const [inp, expected] of spotChecks) {
    const r = calc.computeFromSummary(inp);
    assert.equal(r.ok, true);
    assert.equal(r.lumpSumVnd, expected);
  }
  // Out-of-window evaluation date must be rejected (no silent stale-year fallback)
  assert.equal(calc.computeFromSummary({ avgIndexedSalaryVnd: 10000000, monthsPre2014: 0, monthsPost2014: 60 }, { evaluationDate: '2027-01-01' }).ok, false);

  // High pre-1995 CPI-indexed MBQTL (500M * 5.81 = 2,905,000,000 VND) must not overflow descriptor cap
  const high = calc.calculateBhxh({
    tableYear: '2026',
    periods: [{ id: 1, startYear: 1990, startMonth: 1, endYear: 1991, endMonth: 12, salary: 500000000 }]
  });
  assert.equal(high.mbqtl, 2905000000);
  assert.equal(high.totalAmount, 2 * 1.5 * 2905000000);

  // Persisted v1 state validator
  assert.equal(calc.isValidPersistedState({ schemaVersion: 1, tableYear: '2026', nextId: 4, periods: [...calc.DEFAULT_PERIODS] }), true);
  assert.equal(calc.isValidPersistedState({ schemaVersion: 2, tableYear: '2026', nextId: 4, periods: [] }), false);
  assert.equal(calc.isValidPersistedState({ schemaVersion: 1, tableYear: '2026', nextId: 4, periods: [{ id: 1, startYear: 2020, startMonth: 1, endYear: 2020, endMonth: 12, salary: -1 }] }), false);

  // Compiled calculator-kit bundles wired into index.html, sw.js, and offline.html
  const page = read('index.html');
  assert.match(page, /src="\.\/calc-kit\.js"/);
  assert.match(page, /src="\.\/calc-descriptor\.js"/);
  assert.match(read('sw.js'), /'\.\/calc-kit\.js'/);
  assert.match(read('sw.js'), /'\.\/calc-descriptor\.js'/);
  assert.match(read('offline.html'), /CalculatorDescriptor/);
});
