// Prüft eine Tagesdatei data/daily/<datum>.json auf das erwartete Format.
// Aufruf: node tools/check_daily.js data/daily/2026-12-16.json
const fs = require('fs');
const f = process.argv[2];
const d = JSON.parse(fs.readFileSync(f, 'utf8'));
const err = [];
const ok = (c, m) => { if (!c) err.push(m); };
ok(/^\d{4}-\d{2}-\d{2}$/.test(d.date), 'date fehlt');
if (d.wordle) { ok(/^[a-z]{5}$/.test(d.wordle.word), 'wordle.word: 5 Kleinbuchstaben'); ok(d.wordle.de, 'wordle.de fehlt'); ok(d.wordle.hint, 'wordle.hint fehlt'); }
if (d.travle) { ok(d.travle.from && d.travle.to, 'travle.from/to (englisch wie bei Travle)'); ok(d.travle.de_from && d.travle.de_to, 'travle.de_from/de_to fehlt'); }
if (d.krillion) {
  ok(Array.isArray(d.krillion.prompts) && d.krillion.prompts.length >= 5, 'krillion.prompts: 5–7 Einträge');
  (d.krillion.prompts || []).forEach((p, i) => {
    ok(p.en && p.de, 'krillion ' + i + ': en/de fehlt');
    ok(Array.isArray(p.answers) && p.answers.length >= 40, 'krillion ' + i + ': mindestens 40 Antworten');
    (p.answers || []).forEach(a => ok(Array.isArray(a) && typeof a[0] === 'string' && Number.isInteger(a[1]) && a[1] >= 0 && a[1] <= 5 && (a[2] === undefined || Array.isArray(a[2])), 'krillion ' + i + ': Antwort ' + JSON.stringify(a)));
    const tiers = new Set((p.answers || []).map(a => a[1]));
    ok(tiers.has(0) && tiers.has(4), 'krillion ' + i + ': braucht Plankton (0) und Deep Cut (4)');
  });
}
if (d.fermi) {
  ok(d.fermi.questions && d.fermi.questions.length === 3, 'fermi: genau 3 Fragen');
  (d.fermi.questions || []).forEach((q, i) => ok(q.q && q.unit && q.answer > 0 && q.lead, 'fermi ' + i + ': q/unit/answer/lead'));
}
if (d.perceptle) ok(Array.isArray(d.perceptle.items) && d.perceptle.items.length === 5, 'perceptle.items: 5 Einträge (aus raw übernehmen)');
if (d.magnitudle) {
  ok(d.magnitudle.rounds && d.magnitudle.rounds.length === 5, 'magnitudle: 5 Runden');
  (d.magnitudle.rounds || []).forEach((r, i) => ok(r.t && r.r && r.t.n && r.r.n && r.t.e && r.r.e && r.t.m > 0 && r.r.m > 0, 'magnitudle ' + i + ': t/r mit n, e, m'));
}
if (err.length) { console.log('FEHLER:\n- ' + err.join('\n- ')); process.exit(1); }
console.log('OK: ' + f);
