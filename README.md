# Motero Compliments

Das Plugin ergänzt Zotero Desktop um PDF-Zuschnitt, Lesezeichen, einen
Gliederungseditor und Kopiervorlagen für Markdown.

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
Unter **Kopierregel für** zeigt jede der neun Farben **Standard** oder **Eigene Regel**.
Wähle z. B. Grün und ändere die Vorlage oder die Anführungszeichen. Wechsle dann zu
Grau und bearbeite die nächste Regel. **Standard verwenden** setzt die gewählte Farbe
zurück. Ist nur das Vorlagenfeld leer, gilt die Standardvorlage mit den gewählten Anführungszeichen.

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
  Die Vorschau und das gespeicherte Fähnchen hängen an der sichtbaren Blattoberkante.
  Ein Rechtsklick öffnet neun Farben zum Setzen oder Umfärben eines Lesezeichens.
- Der **Fähnchen-Tab rechts neben Outline** öffnet die Lesezeichen in Zoteros
  Sidebar: über die Lupe rechts filtern, direkt zur Seite springen und löschen. Gewöhnliche schwarze
  Notizen zählen nicht dazu. Zurück zu Outline/Annotationen/Vorschaubildern über
  deren unveränderte native Schaltflächen wechseln.

- **Anmerkungsstil kopieren.** Wähle eine PDF-Annotation und drücke **Strg+C**
  (macOS **⌘C**) oder wähle **Anmerkungsstil kopieren** im Annotationsmenü.
  Wähle an den Zielannotationen **Farbe und Tags übernehmen**. Neue Tags ergänzen
  vorhandene Tags. Bei Notizen bleibt der Lesezeichenstatus erhalten.

Zuschnitt und Modi werden lokal pro Bibliothek und Anhang gespeichert.
Lesezeichen sind normale Zotero-Notizannotationen mit `Bookmark ·` bzw.
`Lesezeichen ·`, kompatibel mit Motero. Vorhandene Farben bleiben erhalten;
schreibgeschützte Annotationen werden nicht verändert. Zotero übernimmt deren
normale Synchronisierung. Der Originalanhang bleibt beim Export eines PDF-Inhaltsverzeichnisses unverändert.

Der Desktop bereitet bis zu **12 Seiten voraus und 6 zurück** vor. Zwei Analyseaufgaben
und ein 64-Seiten-Cache begrenzen die Last; sichtbare Seiten haben Vorrang. Nativer
Reset Zoom und eigener Zoom bleiben wirksam, gespeicherte Rahmen bleiben erhalten.

## PDF-Inhaltsverzeichnis

Öffne **Gliederung** im Reader und wähle die **+**-Schaltfläche links neben der Lupe.
Erstelle Einträge manuell, suche Überschriften im Text oder filtere Annotationen
nach Typ, Tag und Farbe. Wähle die Titelquelle und Hierarchieebene und prüfe die
Einträge per Seitensprung in der Vorschau. Titel und Ebene lassen sich dort ändern.
Die Suche prüft Schriftgröße, Schriftwechsel, Abstände und Nummerierung über mehrere
Seiten. Sie benötigt eine Textschicht.

**Gliederung aus JSON importieren…** fügt die Einträge einer UTF-8-JSON-Datei zur
Vorschau hinzu. So kannst du dir z. B. von ChatGPT eine Gliederung für die PDF im
folgenden Format erzeugen lassen.

```json
[
  { "title": "Einleitung", "page": 3, "level": 1 },
  { "title": "Fragestellung", "page": 4, "level": 2 },
  { "title": "Ergebnisse", "page": 12, "level": 1 }
]
```

`page` zählt ab dem ersten PDF-Blatt, einschließlich Deckblatt. `level` ist
optional und beginnt für Hauptkapitel bei `1`. Die Reihenfolge in der Datei
bestimmt die Gliederung. Der Import unterstützt auch Gliederungs-JSON aus
Coherent PDF mit `text`, `page` und `level` ab `0`. Er übernimmt daraus Titel,+PDF-Seiten und Ebenen. [Coherent-PDF-Format](https://www.coherentpdf.com/cpdfmanual/bookmarks/#list-bookmarks)

**In dieser PDF speichern** hängt die neuen Einträge an die Gliederung des
vorhandenen Zotero-Anhangs an und lädt sie im offenen Reader. Markierungen und
Notizen bleiben mit demselben Anhang verknüpft.

Mit **PDF-Kopie speichern…** kannst du weiterhin eine separate Datei exportieren.
Die Zotero-Annotationen bleiben am bestehenden Anhang.

## Entwicklung

![Aa-Zuschnitt und Lesezeichen-Sidebar in Zotero 10.0.8; synthetisches Test-PDF](docs/screenshots/native-reader-0.3.0.png)

Node.js 22+, npm und Python 3. Keine externen Laufzeitdienste.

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
