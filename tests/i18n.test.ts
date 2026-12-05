import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createContext, runInContext } from 'node:vm';
import { Window } from 'happy-dom';
import { transform } from 'esbuild';
import { translations, resolveLanguage, initializeLanguage, getLanguage, setLanguage, translate, t as tr, formatPay, joinList, wrapText } from '../web/i18n.js';

function installGlobals(t: TestContext, values: Record<string, unknown>) {
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(values)) Object.defineProperty(globalThis, key, { configurable: true, value });
  t.after(() => {
    setLanguage('en');
    for (const key of Object.keys(values)) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]!);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
}

test('locale detection distinguishes scripts, regions, and unsupported languages', () => {
  for (const locale of ['zh-TW', 'zh-HK', 'zh-MO', 'zh-Hant', 'zh-Hant-CN', 'ZH_tw']) assert.equal(resolveLanguage(locale), 'zh-Hant');
  for (const locale of ['zh-CN', 'zh-SG', 'zh', 'zh-Hans', 'zh-Hans-TW']) assert.equal(resolveLanguage(locale), 'zh-Hans');
  for (const locale of ['en', 'en-US', 'fr-FR', '', 'invalid']) assert.equal(resolveLanguage(locale), 'en');
});

test('language preference persists, updates document lang, and tolerates blocked storage', t => {
  const values = new Map<string, string>();
  const document = { documentElement: { lang: '' } };
  installGlobals(t, {
    document, navigator: { languages: ['zh-TW'], language: 'zh-TW' },
    localStorage: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) },
  });
  assert.equal(initializeLanguage(), 'zh-Hant');
  setLanguage('zh-Hans');
  assert.equal(initializeLanguage(), 'zh-Hans');
  assert.equal(document.documentElement.lang, 'zh-Hans');
  values.set('interview-language', 'unsupported');
  assert.equal(initializeLanguage(), 'zh-Hant');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('Storage blocked'); } });
  assert.equal(initializeLanguage(), 'zh-Hant');
  assert.equal(setLanguage('en'), 'en');
});

test('both catalogs preserve interpolation placeholders and provide Chinese translations', t => {
  installGlobals(t, { localStorage: { setItem() {} } });
  const placeholders = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
  for (const [key, variants] of Object.entries(translations)) {
    assert.equal(variants.length, 2, key);
    for (const value of variants) {
      assert.match(value, /\p{Script=Han}/u, key);
      assert.deepEqual(placeholders(value), placeholders(key), key);
    }
  }
  assert.equal(translate('Begin interview', 'zh-Hant'), '開始面試');
  assert.equal(translate('Begin interview', 'zh-Hans'), '开始面试');
  assert.equal(translate('Stubs {count}/3', 'zh-Hant', { count: 2 }), '職缺存根 2/3');
  assert.equal(translate('Unknown key {value}', 'en', { value: '$&' }), 'Unknown key $&');
  assert.equal(translate('toString', 'zh-Hant'), 'toString');
  setLanguage('zh-Hant');
  assert.equal(formatPay('$18/hr'), '每小時 $18');
  assert.equal(formatPay('$95k/yr'), '年薪 $95 千');
  setLanguage('en');
  assert.equal(formatPay('$18/hr'), '$18/hr');
});

test('canvas wrapping supports unspaced Chinese, Latin words, and supplementary characters', () => {
  const measure = (text: string) => [...text].length;
  assert.deepEqual(wrapText('資深軟體工程師', 4, measure), ['資深軟體', '工程師']);
  assert.deepEqual(wrapText('高级软件工程师', 4, measure), ['高级软件', '工程师']);
  assert.deepEqual(wrapText('Senior Software Engineer', 10, measure), ['Senior', 'Software', 'Engineer']);
  const mixed = '軟體Software𠮷工程師';
  const lines = wrapText(mixed, 4, measure);
  assert.equal(lines.join(''), mixed);
  assert.ok(lines.every(line => measure(line) <= 4 && !/[\uD800-\uDFFF]/u.test(line)));
});

test('the lobby, retained stubs, scene code, and interview UI switch languages coherently', async t => {
  const html = await readFile(new URL('../interview.html', import.meta.url), 'utf8');
  const script = /<script type="module">([\s\S]*?)<\/script>/u.exec(html)![1]!;
  // Type checking does not parse the inline module; compile it as part of this regression.
  assert.equal((await transform(script, { loader: 'js', format: 'esm' })).warnings.length, 0);
  const window = new Window();
  window.document.body.innerHTML = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gu, '');
  t.after(() => window.close());
  installGlobals(t, { document: window.document, navigator: { languages: ['en'], language: 'en' }, localStorage: window.localStorage });
  const draw = new Proxy({}, { get: (_target, key) => {
    if (key === 'measureText') return (value: string) => ({ width: [...value].length * 16 });
    if (key === 'createLinearGradient') return () => ({ addColorStop() {} });
    return () => {};
  }, set: () => true });
  Object.defineProperty(window.HTMLCanvasElement.prototype, 'getContext', { value: () => draw });
  const THREE = createRequire(import.meta.url)('three');
  class RendererStub {
    domElement = window.document.getElementById('c');
    setPixelRatio() {}
    setSize() {}
    setAnimationLoop() {}
  }
  const missing = new Set<string>();
  const contexts: string[] = [];
  const context = createContext({
    THREE: { ...THREE, WebGLRenderer: RendererStub },
    document: window.document, navigator: window.navigator, HTMLElement: window.HTMLElement,
    matchMedia: () => ({ matches: true }), devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800,
    addEventListener: window.addEventListener.bind(window),
    setTimeout: () => 0, clearTimeout: () => {}, btoa, atob, TextDecoder,
    initializeLanguage, getLanguage, setLanguage, formatPay, joinList, wrapText,
    tr: (key: string, values?: Record<string, string | number>) => {
      if (!Object.hasOwn(translations, key)) missing.add(key);
      return tr(key, values);
    },
    mountInterview: (_root: unknown, scene: string) => { contexts.push(scene); return () => {}; },
  });
  runInContext(script.replace(/^import .*;$/mu, ''), context);
  const get = (id: string) => window.document.getElementById(id)!;
  assert.equal(get('language').querySelectorAll('option').length, 3);
  runInContext('openJob(JOBS[0],false)', context);
  (get('take') as unknown as HTMLButtonElement).click();
  const initialJob = runInContext('stubs[0]', context);
  for (const language of ['zh-Hant', 'zh-Hans', 'en'] as const) {
    (get('language') as unknown as HTMLSelectElement).value = language;
    get('language').dispatchEvent(new window.Event('change'));
    assert.equal(window.document.documentElement.lang, language);
    assert.equal(window.localStorage.getItem('interview-language'), language);
    assert.equal(runInContext('stubs.length', context), 1);
    assert.equal(runInContext('stubs[0]', context), initialJob);
    assert.ok(get('stubs').textContent.includes(tr('Stubs {count}/3', { count: 1 })));
    // Exercise every role's duties and requirements, even if not on this random board.
    runInContext(`for(const level of Object.keys(ROLES))for(const [title,duties,requirements] of ROLES[level]){
      openJob({...JOBS[0],t:title,d:duties,r:requirements,lv:level},false);
    }`, context);
    assert.ok(get('card').textContent.includes(tr("What you'll do")));
    runInContext('chosen=stubs[0];place("interview","wait");updateLanguage();showScene()', context);
    assert.equal((get('language') as unknown as HTMLSelectElement).disabled, true);
    assert.equal(get('voice-start').textContent, tr('Begin interview'));
    assert.equal(get('voice-log').getAttribute('aria-label'), tr('Interview conversation'));
    assert.equal(JSON.parse(contexts.at(-1)!).language, language);
    for (let i = 0; i < 15; i++) {
      const scene = runInContext('buildInterview(chosen)', context);
      const decoded = JSON.parse(Buffer.from(scene.code.slice(4), 'base64').toString('utf8'));
      assert.equal(decoded.language, language);
      assert.equal(decoded.opening, scene.text);
      if (language !== 'en') assert.doesNotMatch(scene.text, /[a-z]{3}/i);
    }
    (get('language') as unknown as HTMLSelectElement).value = language === 'en' ? 'zh-Hant' : 'en';
    get('language').dispatchEvent(new window.Event('change'));
    assert.equal(getLanguage(), language, 'The active interview language must not change.');
    runInContext('place("wait","interview");updateLanguage()', context);
    assert.equal((get('language') as unknown as HTMLSelectElement).disabled, false);
  }
  assert.deepEqual([...missing], []);
});
