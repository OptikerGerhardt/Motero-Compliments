# Motero Compliments

Das Plugin ergänzt Zotero Desktop um PDF-Zuschnitt, Lesezeichen, einen
Gliederungseditor, einen Speed Reader und Kopiervorlagen für Markdown.

## Installation

[Aktuelles XPI herunterladen](https://github.com/OptikerGerhardt/Motero-Compliments/releases/latest)
und in Zotero unter **Werkzeuge → Plugins →
Zahnrad → Plugin aus Datei installieren…** auswählen. Anschließend ein PDF öffnen.

Das Manifest erlaubt Zotero 7–11. Der tatsächliche Desktop-Teststand steht in
[docs/TESTING.md](docs/TESTING.md); andere Plattformen/Versionen sind dadurch
nicht automatisch verifiziert.

## Tags in der Bibliothek

Der Tag-Baum ist standardmäßig aktiv. Unter **Einstellungen → Motero Compliments
→ Bibliothek** wechselst du zur klassischen Liste. Das Filterfeld unten bleibt
erhalten. Über das Filtersymbol neben **Tags** wählst du **A–Z** oder
**Häufigkeit (9–1)**. Der Doppelpfeil klappt alle Zweige ein oder aus.
Ein Klick auf einen Zweig erfasst alle Untertags. Bei einem
einzelnen Tag verwendet der Baum Zoteros Tag-Filter.

**Tag umbenennen** (auch **F2**) bearbeitet den vollständigen Pfad.
**Zweig umbenennen** ändert bei Untertags nur den letzten Teil. Beide
Befehle aktualisieren alle Unterebenen. Prüfe vor dem Bestätigen
alle betroffenen Pfade. Das Umbenennen betrifft die **gesamte gewählte
Bibliothek** und aktualisiert die dortigen PDF-Pins in diesem Profil.
Bestehende Zielzweige werden nicht zusammengeführt.

## Tags und geteilte Seitenleiste im PDF-Reader

Der Tab mit dem Etikett zeigt die Tags der **Anmerkungen dieser PDF**.
Ziehe einen der fünf Tabs in die untere Hälfte der Seitenleiste oder wähle
per Rechtsklick **Unten öffnen**. Auch Alt-Klick öffnet unten. Oben bleibt
der bisherige Tab. Ziehst du den aktiven Tab nach unten, öffnet sich oben
eine andere Ansicht. Du kannst unten mehrere Tabs ablegen und zwischen
ihnen umschalten. Ziehe einen Tab wieder nach oben oder wähle per Rechtsklick
**Nach oben verschieben**. Beide Bereiche scrollen unabhängig.

- Ziehe die Trennlinie zum Anpassen. Ganz oben bleibt nur der untere,
  ganz unten nur der obere Bereich. Mit **Maximieren** in der unteren Leiste füllt der aktive Tab die Sidebar. Ein Doppelklick auf die Linie teilt die Höhe gleichmäßig.
  Eine aktive Teilung wird lokal pro PDF gespeichert.
- Wähle eine Anmerkung aus, gib im Tag-Tab etwa `Philosophie/Kant/Moral`
  ein und klicke **+** oder drücke **Strg+Enter**. In macOS funktioniert
  auch **⌘+Enter**. Der Tag wird als normaler Zotero-Tag gespeichert.
- Im Suchfeld und in Zoteros Tag-Eingabe für Anmerkungen zeigt grauer
  Text eine mögliche Ergänzung aus dieser Bibliothek. Mit **Tab**,
  **→** oder **Umschalt+Enter** übernimmst du den Vorschlag.
  Bei mehreren Treffern wechselt **↓** den Vorschlag. So genügt auch
  `Erhabene`, um `Gefühl/Erhabene` zu finden. Ein vorangestelltes `#` ist optional. Der Baum blendet
  es aus und erhält die Originalnamen in Zotero.
- Ein Klick auf einen Zweig filtert auch seine Untertags. **Strg** oder
  **⌘** kombiniert mehrere Filter. **×** neben dem aktiven Filter löscht
  die Tag-Auswahl. Die Farb- und Autorenfilter bleiben erhalten.
- Die Pfeile öffnen oder schließen einzelne Zweige oder den ganzen Baum.
  **A–Z** wechselt zur Häufigkeit und **9–1** zurück. Die Zahl am Zweig
  zählt jede passende Anmerkung einmal. Die Suche zeigt auch Treffer in
  eingeklappten Zweigen.
- Per Rechtsklick auf gespeicherte Tags lassen sich bis zu acht Pfade
  anheften. Farbige Tags und Pins stehen in eigener Reihenfolge über dem
  Baum. Ein Klick auf die Pinnadel löst den Pin. Ein angehefteter Untertag bleibt zusätzlich im Zweig erreichbar.
  Reine Zwischenebenen ohne eigenen Tag dienen als Filter.

## Schnelllesen mit RSVP

**RSVP** steht oben neben **Aa**. Im PDF, in Zoteros Lesemodus und in EPUBs
startest du per Rechtsklick auf Text mit **RSVP ab hier**. Ohne Auswahl
beginnt RSVP auf der aktuellen PDF-Seite oder am sichtbaren Textabschnitt. Ein markierter Buchstabe oder ein Wort
legt den Startpunkt fest. Bei mehreren Wörtern pausiert die Wiedergabe am
Ende der Auswahl. Mit **Play** oder der **Leertaste** geht es direkt weiter.

Das Fenster lässt sich an der Seitenangabe ziehen und an der unteren rechten
Ecke vergrößern. **← / →** wechseln die Leseposition, **↑ / ↓** ändern das
Grundtempo zwischen 150 und 900 Wörtern pro Minute. **P** wechselt zur
aktuellen Leseposition, **Esc** schließt den Reader. Bei EPUBs geht die
Wiedergabe am Kapitelende im nächsten Abschnitt weiter. Die Einstellung
**Zwei Wörter gleichzeitig anzeigen** wirkt auch während des Lesens.

Unter **Einstellungen → Motero Compliments** lassen sich Wortpaare, längere Anzeige langer
Wörter, Zentrierung, Zuschnitt und OCR-Korrektur einstellen. Standardmäßig
steht das ganze Wort mittig. Ohne diese Option bleibt im Einzelwortmodus der
Fokusbuchstabe an derselben Stelle. Das Zahnrad öffnet die RSVP-Einstellungen.
Dort kannst du die blaue Akzentfarbe, Schriftgröße, Gruppengröße, Pausen und
Zeitzuschläge ändern. Im Lesemodus und in EPUBs erkennt RSVP strukturierte
Überschriften. In normalen PDFs schätzt es sie anhand der Schriftgröße.

RSVP markiert den aktuellen Satz vorübergehend. Mit der Satzaktion kannst
du ihn als gelbe Zotero-Markierung speichern, wenn der Text eindeutig
zugeordnet werden kann und du Schreibrechte hast. Die Zuordnung endet
an PDF-Seiten- und EPUB-Kapitelgrenzen. Bei mehrspaltigen PDFs empfiehlt
sich Zoteros Lesemodus.

Im Annotationsfenster übernimmt **Tab** einen Tag-Vorschlag. Neu ergänzte
Tags bleiben nach dem Abwählen bis zum Schließen grau und lassen sich erneut
anklicken. Im Bibliotheksfenster öffnet der Farbpunkt die Farbauswahl.
Ein zweiter Klick auf das Zahnrad der Miniaturansicht schließt die
Seitenzahlenprüfung und verwirft ungespeicherte Eingaben.

Die Verarbeitung erfolgt lokal und benötigt eine Textschicht. Der Zuschnitt
filtert Zeichen nach ihrer Position. Fußnoten innerhalb des sichtbaren Bereichs
bleiben erhalten. Die OCR-Korrektur verbindet z. B. „W o r t“ und „Zei|chen“.
Im PDF-Lesemodus von Zotero 11 bleiben die Zeichenpositionen durch unsichtbare
Verbindungszeichen erhalten. Das PDF wird nicht umgeschrieben.

Unter **Einstellungen → Motero Compliments** kannst du Deutsch, Englisch, Französisch
und den Wortschatz der aktuellen PDF einzeln aktivieren. So kann der Reader
„Met ho d e“ als „Methode“ erkennen. Die Erkennung nutzt Wörter aus dem
lokalen Zotero-Volltextcache und den verarbeiteten Seiten. Die Korrektur
beim Kopieren lässt sich separat abschalten. Eigene UTF-8-Wortlisten
(.txt oder .dic, ein Eintrag pro Zeile, ohne Auswertung von Beugungsregeln)
bleiben am ausgewählten Pfad. Entfernen löst die Verknüpfung.

## Übersicht und Lesezeichen

Die umbrochene Ansicht ist die Voreinstellung. **Aa → Scrollen** speichert
eine andere Wahl. In der Übersicht steht die Seitenzahl unter jedem Blatt.
Eine dezente Kontur markiert die aktuelle Seite. Klicke mit dem Zeiger auf
eine Seite, um sie wieder in Leseskalierung zu sehen.
Unter **Einstellungen → Motero Compliments** kannst du RSVP und Lesezeichen
einzeln ausschalten und das Datumsformat für neue Fahnen wählen.
Vorhandene Kommentare bleiben beim Wechsel unverändert.
Bei aktivem Zuschnitt orientiert sich das Raster an typischen Seitenmaßen.
Beim Herauszoomen wird mehr vom automatisch beschnittenen Rand sichtbar.
Fahnen und ihr Abstand zum Rand skalieren mit der PDF-Seite.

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
**Überschrift als Markdown-Link kopieren** wählen. Unter **Kopierregel für → Gliederung**
kannst du dafür eine eigene Vorlage festlegen. Der Standard lautet
`[{{text}}]({{pageLink}})`. Für einen Link mit Seitenzahl verwende etwa
`[{{text}} · S. {{page}}]({{pageLink}})`. Diese Regel gilt auch bei deaktivierten
Strg+C-Vorlagen. Bei einer eigenen Vorlage heißt der Menübefehl **Überschrift kopieren**.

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
  Die Vorschau zeigt nur den Umriss, die gespeicherte Fahne ist ausgefüllt.
  Ein Rechtsklick öffnet neun Farben. Neue Lesezeichen übernehmen die zuletzt
  gewählte Farbe dieses Zotero-Profils.
- Der **Fähnchen-Tab rechts neben Outline** öffnet die Lesezeichen in Zoteros
  Sidebar: über die Lupe rechts filtern, direkt zur Seite springen und löschen. Gewöhnliche schwarze
  Notizen zählen nicht dazu. Zurück zu Outline/Annotationen/Vorschaubildern über
  deren unveränderte native Schaltflächen wechseln.

- **Quick-Tags** stehen unter den Annotationsfarben. Zuerst kommen die farbigen
  Tags der Bibliothek in Zotero-Reihenfolge als Etiketten mit Namen beim Darüberfahren.
  Rechtsklick auf einen normalen Tag im Tag-Tab
  und **Anheften** fügt ihn nur für dieses PDF hinzu. **Lösen** gibt den Platz
  wieder frei. **Alle Pins lösen** setzt die Auswahl für diese PDF zurück.
  Angeheftete Tags stehen im Tag-Tab unter den farbigen Tags in Pin-Reihenfolge.
  Die Palette füllt freie Plätze mit den häufigsten übrigen Tags der PDF auf.
  Unter **Einstellungen → Motero Compliments → Quick Tags** sind beide Gruppen einzeln
  abschaltbar. Die acht Dokument-Tags erscheinen
  in zwei Zeilen mit je vier Feldern. Bei langen Namen zeigt der Tooltip den
  vollständigen Text. Farbige Quick-Tags belegen keinen Pin. Die Pins werden
  lokal im Zotero-Profil pro Bibliothek und Anhang gespeichert.
  Schon während der Textauswahl kannst du einen Kommentar schreiben und Tags
  hinzufügen. Die Farbwahl speichert beides mit der Markierung. Bei **Tag
  hinzufügen** erscheinen passende Tags mit vollständigem Pfad. Klicke einen
  Vorschlag an oder wähle ihn mit den Pfeiltasten und **Enter** aus.
  Neue Highlights sowie Links- und Rechtsklick auf eine einzelne bearbeitbare
  Markierung öffnen dieselbe Palette. Bereits zugeordnete Tags sind direkt
  abwählbar. **Tag hinzufügen** öffnet die Eingabe mit Autovervollständigung
  an Ort und Stelle. Vier Kacheln teilen sich eine Zeile. Nach sechs Zeilen
  scrollt die Tagliste. Der Kommentar wächst von einer auf vier Zeilen.
  Über **…** erreichst du **Zur Notiz hinzufügen**.

Zuschnitt und Modi werden lokal pro Bibliothek und Anhang gespeichert.
Lesezeichen sind normale Zotero-Notizannotationen mit `Bookmark ·` bzw.
`Lesezeichen ·`, kompatibel mit Motero. Vorhandene Farben bleiben erhalten;
schreibgeschützte Annotationen werden nicht verändert. Zotero übernimmt deren
normale Synchronisierung. Beim Export einer separaten Kopie bleibt der Originalanhang unverändert.

Manuelle Rahmen gelten sofort für das gesamte Dokument. Im Automatikmodus
bekommen die Seiten zunächst einen vorläufigen Rahmen. Der Reader misst sichtbare
Seiten zuerst, dann 12 voraus und 6 zurück und in Ruhe den Rest des Dokuments.
Er speichert bis zu 512 gemessene Rahmen pro Dokument lokal. **Zoom zurücksetzen**
verwendet bei zugeschnittener PDF eine gemeinsame Größe für beide Blattseiten.
Bei Breitenanpassung zählt die breitere der beiden typischen Seiten. Für ungewöhnlich
große Seiten kann man manuell herauszoomen.

## Gedruckte Buchseiten in der PDF speichern

Klicke oben auf den Seitenzähler neben dem Eingabefeld oder auf das
Zahnrad im Tab **Miniaturansichten**. Alternativ wähle **Gliederung → + →
Seitenzahlen…** vor dem Hinzufügen neuer Einträge. Die Vorschau öffnet sich
im Miniaturansichten-Tab. Klicke auf eine Zeile mit **Prüfen**, um direkt zur
entsprechenden PDF-Seite zu springen. Die bisherigen Eingaben bleiben stehen.
**Automatisch erkennen** sucht in der Textschicht am oberen und unteren Rand
nach zusammenhängenden Zahlenfolgen. Ohne verwertbare Textschicht trägst
du Bereiche manuell ein. Die Erkennung lässt manuell festgelegte Bereiche
unverändert. **Zurücksetzen** verwirft die Vorschau.

Für ein Vorwort kannst du etwa PDF-Blätter 1 bis 17 römisch zählen und
ab PDF-Blatt 18 mit 1 neu beginnen. Bestätige jeden Abschnitt mit **Anwenden**.
Prüfe in der Vorschau die Seiten ohne sicheren Treffer und doppelte Zahlen
mit Sternchen. **In PDF speichern** schreibt die Zuordnung als `/PageLabels`
in denselben Anhang. Der Inhalt der Seiten, Gliederungsziele und bestehende
Anmerkungsbeschriftungen bleiben erhalten. Bei schreibgeschützten oder
signierten Dateien wird das Schreiben verhindert.

Im oberen Seitenfeld führt **7** im Beispiel zu PDF-Seite 24. Bei mehreren
Treffern bietet **Enter** die PDF-Positionen zur Auswahl an. Im Gliederungseditor
kannst du die Buchseite oder die PDF-Seite eingeben. Bei mehrdeutiger Zählung
wähle die eindeutige PDF-Position.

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
optional und beginnt für Hauptkapitel bei `1`. Die Vorschau sortiert alle Quellen
nach der physischen PDF-Seite, bei bekannten Positionen von oben nach unten. Der Import unterstützt auch Gliederungs-JSON aus
Coherent PDF mit `text`, `page` und `level` ab `0`. Er übernimmt daraus Titel, PDF-Seiten und Ebenen. [Coherent-PDF-Format](https://www.coherentpdf.com/cpdfmanual/bookmarks/#list-bookmarks)

**In dieser PDF speichern** fügt die neuen Einträge in die vorhandene Gliederung
des Zotero-Anhangs ein und aktualisiert den offenen Reader. Markierungen und
Notizen bleiben mit demselben Anhang verknüpft.

Ein **Rechtsklick auf einen Gliederungseintrag** öffnet die Befehle für Titel,
Ebene und Löschen. Mit **Strg+Klick** (macOS **⌘+Klick**) wählst du mehrere aus,
mit **Strg+Umschalt+Klick** einen Bereich. Für mehrere Einträge kannst du die
Ebene ändern oder alle ausgewählten Einträge löschen. Beim Löschen einer
eingeklappten Überschrift werden alle Unterpunkte mitgelöscht. Bei einer
ausgeklappten Überschrift bleiben nicht ausgewählte Unterpunkte erhalten. Bestätigte Änderungen werden in die PDF geschrieben.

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
