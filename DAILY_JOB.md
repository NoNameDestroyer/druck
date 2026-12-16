# Täglicher Lauf: DRUCK Daily mit den echten Tagesrätseln

Jeden Morgen (gegen 6:45 Uhr Berliner Zeit) entsteht `data/daily/<datum>.json`. Die Seite `daily.html` lädt diese Datei. Fehlt sie, nimmt sie `data/daily/latest.json`.

## Ablauf

1. Datum bestimmen (Europe/Berlin): `TZ=Europe/Berlin date +%F`.
2. Rohdaten holen: `node tools/fetch_daily.js` → schreibt `data/daily/raw-<datum>.json` (wird nicht committet). Fehler einzelner Spiele stehen unter `errors`.
3. Wordle-Wort des Tages per Websuche finden (z. B. „NYT Wordle answer <Monat Tag Jahr>“). Nur übernehmen, wenn mindestens zwei Quellen dasselbe Wort nennen. Sonst `wordle` weglassen; dann spielt die Seite ein deutsches Wort.
4. `data/daily/<datum>.json` schreiben (Schema unten). Alles Sichtbare auf Deutsch, natürlich formuliert, keine wörtliche Übersetzung.
5. Prüfen: `node tools/check_daily.js data/daily/<datum>.json` muss `OK` melden.
6. `cp data/daily/<datum>.json data/daily/latest.json`, committen („Daily <datum>“), auf `main` pushen.

## Schema

```json
{
  "date": "2026-12-16",
  "wordle": {"word": "layup", "lang": "en", "de": "Korbleger", "hint": "Basketball: ein Wurf aus dem Lauf, nah am Korb"},
  "travle": {"from": "Paraguay", "to": "Canada", "de_from": "Paraguay", "de_to": "Kanada"},
  "krillion": {"day": 153, "prompts": [
    {"en": "Name an animal with spots or stripes", "de": "Nenne ein Tier mit Flecken oder Streifen",
     "answers": [["Zebra", 0], ["Gepard", 0, ["Cheetah"]], ["Okapi", 3], ["Numbat", 5, ["Ameisenbeutler"]]]}
  ]},
  "fermi": {"questions": [
    {"q": "Deutsche Frage", "unit": "Meter", "answer": 7.9, "lead": "Rechenweg auf Deutsch", "source": "Quelle aus raw"}
  ]},
  "perceptle": "<aus raw unverändert übernehmen: variant, items, sigma>",
  "magnitudle": {"rounds": [
    {"t": {"n": "Neptun", "e": "🔵", "i": "mdi:circle", "h": 1, "m": 49528000, "f": "Äquatordurchmesser: 49.528 km"}, "r": {"n": "Jupiter", "e": "🪐", "i": "mdi:circle", "h": 1, "m": 142984000}}
  ]}
}
```

### Hinweise je Spiel

- **wordle**: `de` = deutsche Übersetzung, `hint` = kurze Umschreibung ohne das Wort selbst.
- **travle**: `from`/`to` genau wie in raw (englische Travle-Namen), dazu deutsche Namen.
- **krillion**: alle Prompts aus raw, Reihenfolge beibehalten. Pro Prompt 50–120 gültige Antworten. Format `[Anzeigename, Stufe, [Aliase]]`. Anzeigename bevorzugt deutsch, Aliase enthalten englische Namen, gängige Schreibweisen und Abkürzungen. Stufen nach geschätzter Häufigkeit unter Spielenden: 0 Plankton (die offensichtlichsten 4–8), 2 Schulwissen (geläufig), 3 Selten, 4 Deep Cut (Kenner), 5 One in a Krillion (sehr obskur, aber eindeutig gültig). Stufe 1 nicht verwenden. Bedingungen im Prompt (z. B. „englischer Name endet nicht auf -an“) streng einhalten und im deutschen Text erklären.
- **fermi**: drei Fragen aus raw. Imperiale Einheiten in metrische umrechnen (Antwort und Rechenweg), US-Bezüge beibehalten, aber verständlich machen.
- **perceptle**: das Objekt `perceptle` aus raw 1:1 kopieren.
- **magnitudle**: je Runde `t` = target (zu schätzen), `r` = reference. `n` deutscher Name (Zusatz aus `sub` in Klammern, falls hilfreich), `m` = `realM` aus raw, `h` = 1 wenn `horiz` in raw true ist (dann wird die Länge verglichen, sonst die Höhe), `f` = Fakt auf Deutsch mit metrischen Einheiten, `e` = passendes Emoji (nur Ersatz).
  - `i` = Iconify-Icon-ID für die Silhouette. Suchen mit `curl -s "https://api.iconify.design/search?query=<englischer begriff>&limit=30"`. Nur gefüllte Icons aus frei lizenzierten Sets nehmen: game-icons, pinhead, mingcute (…-fill), mdi, material-symbols, healthicons, iconoven, uix-solid, twemoji, fluent-emoji-flat, noto. Bevorzugt die ganze Form in Seitenansicht (ganzer Körper statt Kopf, ganzes Bauwerk). Planeten, Kugeln, Münzen, Kekse: `mdi:circle`. Prüfen, dass `https://api.iconify.design/<set>/<name>.svg` 200 liefert.

Fällt eine Quelle aus, den Abschnitt weglassen. Die Seite spielt dann für dieses Spiel ein eigenes Rätsel.
