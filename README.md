# Motero Compliments

Ein unabhängiges Plugin für Zotero Desktop: Moteros PDF-Zuschnitt und
Lesezeichen im integrierten Reader. PDF-Dateien bleiben unverändert.

## Installation

[Aktuelles XPI herunterladen](https://github.com/OptikerGerhardt/Motero-Compliments/releases/latest)
und in Zotero unter **Werkzeuge → Plugins →
Zahnrad → Plugin aus Datei installieren…** auswählen. Anschließend ein PDF öffnen.

Das Manifest erlaubt Zotero 7–10. Der tatsächliche Desktop-Teststand steht in
[docs/TESTING.md](docs/TESTING.md); andere Plattformen/Versionen sind dadurch
nicht automatisch verifiziert.

## Anmerkungen und Überschriften als Markdown kopieren

Unter **Einstellungen → Zitieren → Motero – Anmerkungen kopieren…** die eigenen Vorlagen
aktivieren. Eine Farbe wählen, Platzhalter anklicken oder selbst schreiben und die
Vorschau prüfen. **Speichern** übernimmt die Vorlagen für alle PDFs in diesem Zotero-Profil.
Ein leeres Farbfeld verwendet die Standardvorlage.

Im PDF oder in der Seitenleiste eine oder mehrere Markierungen oder Unterstreichungen
auswählen und **Strg+C** (macOS **⌘C**) drücken. Die folgenden Vorlagen sind voreingestellt.

- **Standard, auch Grün** jeweils mit verlinkter Quelle
  `{{quote}} — [{{source}}]({{annotationLink}})`
- **Grau** als verlinkte Überschrift
  `[{{text}}]({{annotationLink}})`

`{{text}}` ist die markierte Passage, `{{quote}}` setzt die gewählten Anführungszeichen
darum. Nur `{{comment}}` fügt den Kommentar ein. `{{source}}` verwendet die Kurzangabe
des Autors, ersatzweise den Titel oder „PDF“. Verfügbar sind auch `{{author}}`,
`{{title}}`, `{{year}}` und `{{citationKey}}` (Zotero-Feld oder „Citation Key“ in Extra).
`{{page}}` ist die Seitenbezeichnung, `{{pageNumber}}` die PDF-Seite ab 1.
`{{annotationLink}}`, `{{pageLink}}` und `{{itemLink}}` verweisen auf die Markierung,
die PDF-Seite und den Bibliothekseintrag. Andere Annotationstypen, gemischte Auswahlen
mit solchen Typen und einfache Textauswahlen kopiert Zotero wie gewohnt.

In der **Gliederung** eine Überschrift mit Seitenziel rechts anklicken und
**Überschrift als Markdown-Link kopieren** wählen. Das funktioniert auch bei
deaktivierten Vorlagen.

## Bedienung

- **Aa → PDF-Zuschnitt** enthält die Zuschnitt-Einstellungen direkt im nativen
  Erscheinungsbild-Menü: Segmenttasten wie bei Scrolling, mit nativer Schrift
  und passenden Icons.
- **Automatisch** erkennt Textkörper, Kopf-/Fußzeilen und Marginalien mit Moteros
  Leserlogik, einschließlich Scans und lokaler Layoutanalyse. Die Option
  **Randnotizen** und **Randverweise** lassen sich unabhängig ein-/ausschließen.
  Letzteres betrifft etwa Editionsverweise und seitliche Zeilennummern.
- **Breite / Höhe / Ganze Seite** passt den zugeschnittenen Ausschnitt an.
  **Rand (%)** gibt bei automatischem Zuschnitt zusätzlichen Abstand.
- **Rahmen bearbeiten…** zeigt eine Vorschau mit verschiebbarem Rahmen,
  acht Griffen und Prozentfeldern. Pfeiltasten verschieben den fokussierten Rahmen,
  Umschalt vergrößert den Schritt. Der Rahmen gilt für **alle**, **ungerade** oder
  **gerade** PDF-Seiten, unabhängig von gedruckten Seitennummern. Ein neuer
  Alle-Seiten-Rahmen ersetzt die beiden Ausnahmen. Abbrechen verwirft die Bearbeitung.
- **Original** zeigt die vollständigen Seiten; **Automatisch** und **Manuell**
  aktivieren den jeweiligen Zuschnitt. Gespeicherte manuelle Rahmen bleiben beim
  Moduswechsel erhalten. **Zurücksetzen** löscht sie.
- **Oben rechts im sichtbaren PDF-Ausschnitt hovern** zeigt den Lesezeichen-Schalter.
  Ein gespeichertes Lesezeichen bleibt als 42×54-Pixel-Motero-Flagge mit 65% Deckkraft sichtbar;
  die Klickschaltfläche erscheint erst beim Überfahren oder Tastaturfokus.
- Der **Fähnchen-Tab rechts neben Outline** öffnet die Lesezeichen in Zoteros
  Sidebar: über die Lupe rechts filtern, direkt zur Seite springen und löschen. Gewöhnliche schwarze
  Notizen zählen nicht dazu. Zurück zu Outline/Annotationen/Vorschaubildern über
  deren unveränderte native Schaltflächen wechseln.

Zuschnitt und Modi werden lokal pro Bibliothek und Anhang gespeichert.
Lesezeichen sind normale Zotero-Notizannotationen mit `Bookmark ·` bzw.
`Lesezeichen ·`, kompatibel mit Motero. Vorhandene Farben bleiben erhalten;
schreibgeschützte Annotationen werden nicht verändert. Zotero übernimmt deren
normale Synchronisierung. Es werden keine PDF-Inhaltsverzeichnisse bearbeitet.

Der Desktop bereitet bis zu **12 Seiten voraus und 6 zurück** vor. Zwei Analyseaufgaben
und ein 64-Seiten-Cache begrenzen die Last; sichtbare Seiten haben Vorrang. Nativer
Reset Zoom und eigener Zoom bleiben wirksam, gespeicherte Rahmen bleiben erhalten.

## Entwicklung

![Aa-Zuschnitt und Lesezeichen-Sidebar in Zotero 10.0.8; synthetisches Test-PDF](docs/screenshots/native-reader-0.3.0.png)

Node.js 22+, npm und Python 3. Keine Laufzeit-Abhängigkeiten oder externen Dienste.

```sh
npm ci --cache /tmp/motero-npm-cache --no-audit --no-fund
npm test
npm run build
python3 scripts/test-zotero.py /absoluter/pfad/zu/zotero
```

Der letzte Befehl startet das fertige XPI in einem neuen temporären Profil mit
synthetischem PDF und eigener Datenbank. Persönliche Profile bleiben unberührt.
`dist/` ist generiert und nicht eingecheckt. Neue Versionen kommen über Zoteros
eingebaute Plugin-Updates; die veröffentlichte `update.json` bindet jede
Release-Datei an ihren SHA-256. [Release-/Update-Verfahren](docs/RELEASING.md).

[Recherche und Entscheidungen](docs/RESEARCH.md) ·
[Tests und Grenzen](docs/TESTING.md) · [Urheberhinweise](NOTICE.md) ·
[AGPLv3](COPYING)
