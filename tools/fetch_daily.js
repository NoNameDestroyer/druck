// Holt die offiziellen Tagesrätsel der sechs Vorbilder und schreibt sie roh nach data/daily/raw-<datum>.json.
// Aufruf: node tools/fetch_daily.js [YYYY-MM-DD]   (Datum = Europe/Berlin, Standard: heute)
// Braucht: Node 18+, Playwright (für Perceptle und Magnitudle).
const fs = require('fs');
const path = require('path');
const UA = 'Mozilla/5.0 (DRUCK Daily; private Freundesrunde)';
const day = process.argv[2] || new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const out = { date: day, fetchedAt: new Date().toISOString(), errors: {} };

async function get(url, type = 'text') {
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(url + ' -> HTTP ' + r.status);
  return type === 'json' ? r.json() : r.text();
}
async function step(name, fn) {
  try { out[name] = await fn(); console.log('ok   ' + name); }
  catch (e) { out.errors[name] = String(e && e.message || e); console.log('FAIL ' + name + ': ' + out.errors[name]); }
}

(async () => {
  // 1 Wordle (NYT): blockt automatische Abrufe. Das Wort des Tages trägt der tägliche Lauf
  //   per Websuche in data/daily/<datum>.json ein (siehe DAILY_JOB.md).

  // 2 Travle
  await step('travle', async () => {
    const h = await get('https://travle.earth/');
    const m = h.match(/from <b>([^<]+)<\/b> to <b>([^<]+)<\/b>/);
    if (!m) throw new Error('Route nicht gefunden');
    return { from: m[1].trim(), to: m[2].trim() };
  });

  // 3 Krillion
  await step('krillion', async () => {
    const j = await get('https://krillion.io/api/today', 'json');
    return { date: j.date, dayNumber: j.dayNumber, prompts: j.prompts.map(p => p.text) };
  });

  // 4 Fermi.gg
  await step('fermi', async () => {
    const h = await get('https://fermi.gg/');
    const chunks = [...new Set([...h.matchAll(/(?:href|src)="\.?(\/_app\/immutable\/[^"]+\.js)"/g)].map(m => m[1]))];
    for (const c of chunks) {
      const js = await get('https://fermi.gg' + c);
      const dm = js.match(new RegExp('"' + day + '":\\{dateStr:"[^"]*",questions:\\[([^\\]]*)\\]'));
      if (!dm) continue;
      const ids = [...dm[1].matchAll(/"(q\d+)"/g)].map(m => m[1]);
      const qs = ids.map(id => {
        const i = js.indexOf('{id:"' + id + '"');
        if (i < 0) return { id };
        const seg = js.slice(i, i + 4000);
        const pick = re => { const m = seg.match(re); return m ? m[1] : null; };
        return {
          id,
          prompt: pick(/prompt:"((?:[^"\\]|\\.)*)"/),
          unit: pick(/unit:"((?:[^"\\]|\\.)*)"/),
          answer: Number(pick(/answer:([0-9.e+]+)/)),
          lead: pick(/lead:"((?:[^"\\]|\\.)*)"/),
          source: pick(/source:"((?:[^"\\]|\\.)*)"/),
        };
      });
      return { ids, questions: qs };
    }
    throw new Error('Datum nicht im Fragenkatalog');
  });

  // 5 + 6 brauchen einen Browser
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { out.errors.browser = 'playwright fehlt'; }
  if (chromium) {
    const browser = await chromium.launch();
    // 5 Perceptle: Parameter mit dem Generator der Seite für das heutige Datum berechnen
    await step('perceptle', async () => {
      const page = await browser.newPage();
      let patched = false;
      await page.route(/perceptle\.com\/assets\/main-.*\.js/, async route => {
        const res = await route.fetch(); let js = await res.text();
        const run = js.match(/const (\w+)=new (\w+)\((\w)\.seed\),(\w+)=(\w+)\.map\((\w)=>\6\.generate\(/);
        const variant = js.match(/function (\w+)\((\w)\)\{return new Date\(\w+\(\2\)\)\.getUTCDay\(\)/);
        const sig = js.match(/(\w+)=\{count:\{sigma:/);
        if (run && variant) {
          js += `;window.__PX=(seed)=>{const v=${variant[1]}(seed);const e=new ${run[2]}(seed);return {variant:v,items:${run[5]}.map(s=>s.generate(e,v)),sigma:${sig ? sig[1] : 'null'}}};`;
          patched = true;
        }
        await route.fulfill({ response: res, body: js, headers: { ...res.headers(), 'content-type': 'application/javascript' } });
      });
      await page.goto('https://perceptle.com/', { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForFunction(() => window.__PX, null, { timeout: 20000 });
      if (!patched) throw new Error('Generator nicht gefunden');
      const r = await page.evaluate(d => window.__PX(d), day);
      await page.close();
      return r;
    });
    // 6 Magnitudle Size It Up: Tagesrunden über die Seite abgreifen
    await step('magnitudle', async () => {
      const page = await browser.newPage();
      let data = null;
      page.on('response', async res => { if (/\/api\/size-it-up\/puzzle\/regular\//.test(res.url())) { try { data = await res.json(); } catch (e) {} } });
      await page.goto('https://magnitudle.com/size-it-up', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
      for (let i = 0; i < 40 && !data; i++) await page.waitForTimeout(500);
      await page.close();
      if (!data) throw new Error('Keine Tagesdaten');
      const strip = o => o && ({ name: o.name, sub: o.sub || '', realM: o.realM, horiz: !!o.horiz, fact: o.fact || '' });
      return { date: data.puzzle_date, rounds: (data.rounds || []).map(r => ({ target: strip(r.target), reference: strip(r.reference || r.ref || r.known) })) };
    });
    await browser.close();
  }

  const dir = path.join(__dirname, '..', 'data', 'daily');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'raw-' + day + '.json'), JSON.stringify(out, null, 1));
  console.log('geschrieben: data/daily/raw-' + day + '.json');
})();
