# Verifikation für 0.14.0

Die Desktop-Tests nutzen isolierte Profile mit Beispieldateien unter Zotero 10 und 11.
Sie prüfen unter anderem das Löschen im leeren Kommentar, die Tab-Vervollständigung,
die Seitenzahlenansicht und die Satzmarkierung. Der PDF-Test speichert die
Annotation. Die Tests für EPUB und Lesemodus prüfen die Zuordnung zum Text.
Große produktive Bibliotheken und mobile Geräte sind nicht Teil dieses Tests.

# Verifikation für 0.13.0

Der isolierte Desktop-Test erzeugt zusätzlich zur PDF ein EPUB mit zwei
Kapiteln. Er prüft Wortpaare im EPUB, im PDF-Lesemodus und in der normalen
PDF-Ansicht. Er wählt eine Textstelle aus, prüft Pause, Fortsetzung und
Kapitelwechsel und schaltet die Paaranzeige in Zoteros Einstellungen um.

Zu den UI-Prüfungen gehören die Sortierauswahl in der Bibliothek, die
Seitenzahlprüfung in der geteilten Seitenleiste und die anklickbare
Trefferliste für Untertags. Der Test vergleicht die Position der Palette vor
und nach dem Anlegen der Markierung und liest den gespeicherten Kommentar
sowie die Tags zurück. Für reproduzierbare Ergebnisse die beiden Zotero-
Versionen nacheinander starten. Ein paralleler Linux-Durchlauf überschritt
beim Öffnen der Einstellungen die Zeitgrenze.

Die lokalen Modultests prüfen zusätzlich Wortgrenzen bei Inline-Formatierung,
ausgeblendete Inhalte, OCR-Korrektur und die Wahl der aktiven Leseansicht.
Der Vergleich von Motero main, Reader und eingebundenem Reader ergab dieselben
Stände wie bei 0.12.0. Die Änderungen betreffen Desktop-Bedienelemente und
Textauswahl. Keine Änderung des mobilen Datenformats, keine Android- oder
Live-Sync-Prüfung.

# Verifikation für 0.12.0

Die Tests verwenden eine synthetische PDF mit 64 Seiten in isolierten
Linux-Profilen. Die Erweiterungen prüfen die Bibliotheksfilter und die
Rückkehr zur klassischen Ansicht, Pin-Migration, aktive Tabs beim Verschieben,
beide zusätzlichen Seitenzahlzugänge, das Löschen eingeklappter Kapitel,
Farbwechsel, Tag-Eingabe ohne Zusatzfenster, das Kommentarfeld mit offener
Seitenleiste und das Ausblenden der zugrunde liegenden Notiz beim Anklicken.
Modultests decken zusätzlich leere Gliederungen mit verborgenem Wurzelknoten,
Pfadänderungen und den Schutz ausgeschlossener Randspalten ab.

Für Zotero 10.0.10 unter Linux kann der Test über einen eigenen X11-Testbildschirm
mit `--rich-pdf --windowed` laufen. In dieser Umgebung beendete sich Gecko
ohne Bildschirm beim Drehen um 90 Grad nach dem Wechsel aus der Seitenübersicht
mit einem Segmentierungsfehler. Auch die veröffentlichte 0.11.0 zeigte das bei
gleichen Wartezeiten zwischen den Ansichtswechseln. Die Ursache ist offen.
Mit Testbildschirm bestanden 201 Prüfungen. Bei der Fehlersuche protokolliert
`last-step` im temporären Testprofil die letzte Ansichtsänderung.

Der erneute Vergleich mit den unten aufgeführten Motero-Ständen ergab
unveränderte SHAs. Der Desktop-Adapter nutzt die übliche Breite je Blattseite
und respektiert manuelle Rahmen. Er filtert die Klickziele der Lesezeichen
im Reader. Die gespeicherten Notizkoordinaten und das Tag-Format bleiben
erhalten. Keine Prüfung auf Android-Hardware oder mit einem Sync-Konto.

# Verifikation für 0.11.0

Getestet mit der synthetischen 64-Seiten-PDF unter Linux x86_64 in
isolierten Profilen von Zotero 10.0.10 und 11.0. Die Tests verwenden
simulierte Eingaben im nativen Reader und vergleichen gespeicherte Daten.

- Bibliotheksbaum mit virtuellem Elternknoten, Filter, Umbenennung samt
  lokaler Pin-Reihenfolge und Übernahme von `Ethik` als vollständigem Pfad.
- Zwei Tabs unten, Wiederherstellen der Teilung, Linksklick-Palette samt
  Kommentar, neun unterschiedliche Farbvorschauen und Plugin-Schalter.
  Die Tag-Kacheln im Popup werden auf Breite, Reihenfolge, die native
  Tag-Eingabe und die gemeinsame Scrollgrenze von sechs Zeilen geprüft.
- Manuelle und automatische Rahmen, Breitenanpassung an die breitere
  Seite eines Paares, Reset nach Größenwechsel, gedrehte Seiten, Fahnen,
  Seitenzahlen und Sprung aus Wrapped. In der Rasteransicht korrigiert
  der Desktop-Adapter die Sichtbarkeit der letzten Spalte.
- Texterkennung starten, I bis IV und 1 bis 2 als zwei Abschnitte schreiben,
  PDF erneut einlesen und mit PDF.js die gespeicherten Labels prüfen.
  Die Gliederung und die Zotero-Notiz samt Schlüssel, Position, Farbe,
  Kommentar und Tags müssen erhalten bleiben. Externe Dateiänderungen
  und Schreibschutz bleiben Abbruchgründe.
- Modultests für widersprüchliche Nummernfolgen, Jahreszahlen, wörtliche
  Labels, Namenskonflikte, Zeitstempel und den Schutz eigener Notizen.

Motero 1.2.0-354 wurde mit Android-main
`8b7c05ddda692e35a6b7401ae0c63d49bdfef2a2`, Reader-Branch
`1fb693098e4fc2137f219163561cbaebd6c3754e` und Reader-Pin
`5837998cb32e50ef9a3389c14310b4901eed5840` abgeglichen.
Die Funktion `getReadingFit` entspricht dem Pin. Bei 1024 × 768 px
nutzbarem Reader und einem Referenzrahmen von 800 × 1000 px ergeben sich
nach Abzug von je 12 px pro Rand 1,25 für Breite und 0,744 für Höhe und
ganze Seite. Im Desktop-Reader liefert die breitere typische gerade oder
ungerade Seite die Referenz. Die Übersicht und Navigation verwenden
Zoteros PDF.js und dessen Scrollcontainer. Der Abgleich betrifft diese
Funktionen und den Bookmark-Vertrag, keine vollständige Android-Abnahme.

Nicht verifiziert sind macOS, Windows, echte Gerätesynchronisierung oder
die Erkennungsqualität an privaten Scans. Das sporadische Ausgrauen unter
Highlights (#57) und eine beim Löschen eines Highlights neu erzeugte
Haftnotiz (#59) waren mit der Testdatei nicht reproduzierbar.

# Verifikation für 0.10.0

Linux x86_64 mit isolierten Zotero-Profilen und einer synthetischen
64-Seiten-PDF. Die Tests simulieren Pointer- und Tastaturereignisse im
echten Reader. Sie prüfen die fünf Tab-Positionen, zwei parallele native
Ansichten, den verschiebbaren Trenner, das Maximieren und den Plugin-Neustart.

Die Tag-Tests prüfen die Reihenfolge der Pins, das Umschalten der Sortierung,
Zweigfilter, das Ein- und Ausklappen, die Vorschau und Annahme mit Tab im
Suchfeld sowie mit Pfeil rechts in Zoteros Tag-Editor. Ein neuer Untertag
muss als vollständiger Pfad am ausgewählten Zotero-Eintrag ankommen.
Weitere Tests betreffen Altbestände mit führendem `#`, eindeutige Zählung
und die Trennung ähnlich benannter Pfade. Kein Test mit persönlicher
Bibliothek, realer Maus, macOS, Windows oder Android-Synchronisierung.

# Verifikation für 0.9.0

Isolierte Linux-Profile mit einer synthetischen 64-Seiten-PDF. Die nativen
Tests prüfen unter anderem das Kopieren von „Met ho d e“, den RSVP-Start
per Kontextmenü, Pins und das Löschen aller Pins, das Verkleinern der
Lesezeichen und die aktuelle Seite in der umbrochenen Ansicht. Die
Modultests prüfen die Tag-Häufigkeit, mehrere Sprachen, Dokumentwortschatz
und die unabhängigen Optionen für Randnotizen und Randreferenzen.
Echte historische Scans, benutzerdefinierte Dateien im Systemdialog,
Windows und macOS sind nicht abgedeckt.

# Verifikation für 0.8.0

Zotero Desktop unter Linux x86_64, synthetische PDF mit 64 Seiten.
Die Integrationstests prüfen das Anheften und Lösen im nativen Filtermenü,
die Ausrichtung der neun farbigen Tags an den äußeren Farbfeldern und
die Reihenfolge und Kürzung der acht Pins in beiden Paletten. Die Modultests
prüfen die Trennung nach Anhang und Bibliothek sowie das Verhalten bei
vollem Raster. Windows und macOS wurden nicht getestet.

# Verifikation für 0.7.0

Linux x86_64, isolierte Profile mit Zotero Desktop 11.0 und 10.0.10,
synthetische PDF mit 64 Seiten. Die Tests umfassen folgende Fälle.

- Zwölf Tags passen in die Palette. Die Klickflächen der Farben sind
  zentriert und der Pfeil zeigt oberhalb des Menüs zur Notiz.
- Ein Zeichen startet den Lesefluss. Eine Phrase pausiert und Play
  setzt ihn direkt danach fort. Zwei Wörter erscheinen auf einer
  zugeschnittenen und gedrehten Seite. Das RSVP-Einstellungsfenster öffnet sich.
- Die Modultests prüfen Ausschnittgrenzen, wiederholte Wörter,
  OCR-Abstände, Editionsstriche und die Wiederherstellung von Text im
  simulierten Lesemodus. Der native Lesemodus mit echten OCR-Büchern,
  manuelles Ziehen mit der Maus, macOS und Windows bleiben ungeprüft.

# Verifikation für 0.6.0

Unter Linux x86_64 bestanden Zotero Desktop 11.0 und 10.0.10 in isolierten
Profilen mit einer synthetischen PDF mit 64 Seiten jeweils 136 Prüfungen.
Die 191 Node-Tests umfassen auch Worterkennung, Lesetempo und adaptive Dauer.

- Die Bildkontrolle unter Zotero 11 zeigt die kompakten rechteckigen Farben
  mit Quick Tags bei Textauswahl und Rechtsklick sowie das RSVP-Fenster.
- Die nativen Tests prüfen die Trennung von RSVP und Auswahlmenü, Auswahl, Tempo, Schließen und Lesen ab der
  angezeigten Seite sowie Zuschnitt und Gliederung nach erneutem Laden.
- Windows, macOS und Zotero 7 bis 9 wurden für diese Version nicht getestet.

# Verifikation für 0.5.0

Getestet unter Linux x86_64 mit Zotero Desktop 10.0.10 in isolierten Profilen.
Die Testdateien mit 64 und 500 Seiten stammen aus dem lokalen PDF-Generator.
Der Durchlauf mit 64 Seiten bestand 131 native Prüfungen.
Die 189 Node-Tests umfassen unter anderem beide Blattbreiten, ein übergroßes
Deckblatt, den lokalen Cache, Gliederungsziele und ausgeblendete PDF-Wurzelknoten.

- Die letzte Seite hat bereits vor dem ersten Sprung einen Rahmen. Bei
  unterschiedlichem Zuschnitt passt Reset Zoom die breitere Seite ein.
  Schnelle Seitensprünge, eigener Zoom und die Position unter dem Mauszeiger
  sind im nativen Test abgedeckt.
- Die Quick-Tags wurden bei Textauswahl und Rechtsklick getestet. Die
  Screenshots aus dem Testprofil zeigen Farben, Tags und Werkzeuge in eigenen
  Zeilen. Das gespeicherte Lesezeichen bleibt eine Zotero-Notiz. Die native
  Zeichenliste enthält das Symbol einer gewöhnlichen Notiz und keine zweite
  Notiz für das Fähnchen.
- Der Test öffnet die Kopiervorlagen unter Zitieren, kopiert eine Überschrift,
  mischt Quellen im Editor und öffnet die gespeicherte Gliederung wieder.
  Die Tests prüfen Titel, Hierarchie, Ziele, Anhang-ID, Zotero-Annotationen,
  Schreibschutz und eine während der Bearbeitung ausgetauschte Datei.

Die private PDF, andere Betriebssysteme, Android-Hardware und der Abgleich
mit einem Live-Konto wurden nicht getestet. Die Erkennung benötigt eine
Textschicht und kann Überschriften übersehen. Der öffentliche Update-Test
von 0.4.1 erfolgt nach Veröffentlichung mit dem unveränderten alten XPI.

# Verifikation für 0.4.1

Zotero 10.0.10 unter Linux x86_64. Der Reader-Stand aus PR #39 bestand 184
Logiktests und 123 native Prüfungen mit 64 synthetischen PDF-Seiten. Abgedeckt
sind unter anderem Zoom per Schaltfläche und Mauszeiger, die neun Farben,
Kopierregeln und nummerierte Überschriften. Der öffentliche Update-Test
von 0.4.0 wird separat nach Veröffentlichung durchgeführt.

# Verifikation 0.3.0

15.11.2026, Linux x86_64, offizielles Zotero 10.0.8.

- **118 Logiktests bestanden**, keine fehlgeschlagenen oder übersprungenen Tests.
  Enthält Motero-Regressionen, Schreibschutz, native Koordinaten, Prioritätsqueue,
  begrenzte Vorverarbeitung und Diagnostik bei Raster-/Textanalysefehlern.
- **64 native Funktionstests bestanden** mit 64 synthetischen PDF-Seiten,
  eingebetteten Farbbildern, Softmasken und einer Editionsreferenz am Rand.
  [Bericht](zotero-0.3.0-linux.json).
- **13 Prüfungen mit der privat bereitgestellten PDF bestanden.** Automatisch
  entfernt auf der geprüften Seite sichtbar etwa 37,5% der Papierfläche, auch bei
  Breite/Höhe/Ganzseite und nach Original→Automatisch. Referenzoptionen lassen
  sich verlustfrei umschalten; schneller Seitenwechsel und Reset Zoom funktionieren.
  Die PDF-Bytes bleiben identisch. [Inhaltsfreier Nachweis](private-document-regression-0.3.0.json).

Die gezielt erzeugte Editionsreferenz verbreitert beim Einschließen den sichtbaren
nativen Ausschnitt und verschwindet beim Ausschließen wieder. Die geprüfte private
Seite enthält keine entsprechend erkannten Seitenreferenzen; dort erwartet der
Test einen unveränderten Rahmen nach dem Umschalten. Vier Kombinationen von
Randnotizen/Randverweisen sowie leere und getönte Seiten sind zusätzlich durch
Logiktests abgedeckt. Bei getönten Textseiten wird der tatsächlich übernommene
MIT-Detektor als Fallback geprüft.

Ein numerischer Vergleich auf der privaten Prüfseite ergibt 63,4% Restfläche für
Crop to Margins rohen `inkBox`-Detektor und 62,5% für Moteros integrierte Richtlinie
mit Rand. Das vergleicht weder komplette Plugins noch allgemeine Erkennungsqualität.
Der Fehler des veralteten Maßstabs wurde korrigiert: Pixelbeschnitt wird erst nach
dem automatischen Fit auf den aktuellen Viewport angewendet.

Die automatische Raster-/Textanalyse läuft im PDF-Fenster und gibt nur geklonte
Daten an das Plugin zurück. Das native Langdokument-Szenario prüft Vorverarbeitung
über mindestens zwölf zusätzliche Seiten, den 64-Seiten-Cache, schnelle Navigation
während der Vorbereitung und den Vorrang von Benutzerzoom. Reset Zoom wird auch
nach Speicherung eines manuellen Rahmens geprüft: Maßstab und Rahmen bleiben
unverändert erhalten. Sichtbarkeit und Seitensprünge berücksichtigen die sichtbaren
Zuschnitte, ohne PDF- oder Annotationskoordinaten umzuschreiben.

Weitere native Prüfungen: exakt gleiche Schrift wie Zoteros Labels, ausgerichtete
Appearance-Segmenttasten, 20px-Fähnchen-Tab rechts neben Outline, 65% Deckkraft,
42×54-Pixel-PDF-Flagge, Hover-/Fokus-Sichtbarkeit, native Notizen, Toolbar-Lupe/Sprung/
Löschen, wiederholte Outline-Wechsel, manuelle Rahmen, Rotation, Abbrechen,
Originalansicht und Wiederherstellung beim Deaktivieren/Reaktivieren.

![Native Oberfläche; ausschließlich synthetisches Test-PDF](screenshots/native-reader-0.3.0.png)

Der Screenshot wurde aus dem echten Zotero-Reader erzeugt und visuell geprüft.
Von der privat bereitgestellten PDF wurden keine Screenshots angefertigt und
weder Datei, Text, Bilder noch Titel in das Repository übernommen.

## Grenzen

Windows/macOS, Zotero 7–9, andere Crop-Plugins und gleichzeitige Split-Views sind
nicht durch diese Tests abgedeckt. Konto-/Gerätesynchronisierung wurde nicht
getestet. Maus-/Touch-Hardware wurde nicht bedient; Rahmenalgorithmus,
Tastatur/Prozentfelder und berechnete Hover-Zustände wurden geprüft. Tests großer
Dateien ersetzen keine Prüfung beliebiger PDF-Layouts.

Alle nativen Prüfungen verwenden neue temporäre Profile und eigene Datenbanken.
Vorhandene System-Proxy-CAs werden ausschließlich in diese Testprofile importiert;
TLS-Prüfung bleibt aktiv. Persönliche Zotero-Profile bleiben unberührt.

## Öffentlicher Update-Test 0.2.1→0.3.0

Nach Veröffentlichung hat Zotero das unveränderte öffentliche 0.2.1-XPI über den
eingebauten Updater auf 0.3.0 aktualisiert. Feed-Erkennung, Download, Hashprüfung
und Aktivierung sowie anschließend alle **66 Prüfungen** bestanden.
[Bericht](zotero-upgrade-0.2.1-to-0.3.0.json).

Öffentlicher Feed, heruntergeladenes Release-Asset und lokal vorbereitetes Paket
haben denselben SHA-256:
`ab2d0575a37b721c5a013769b733d5aa2f0b350287cf4889e757cab559b1a803`.
Das Release wurde aus dem getesteten Merge-Commit
`a630ef2e1b3ce63d0a7c61d245b65f261b3af106` gebaut. Frühere Assets und Feed-Hashes
bleiben unverändert; dieser nachträgliche Nachweis ersetzt das Release-Paket nicht.

## Frühere Versionen

Die Berichte zu [0.2.0](zotero-10.0.8.json) und zum öffentlichen
[0.1.0→0.2.0-Update](zotero-upgrade-0.1.0-to-0.2.0.json) bleiben für die Historie erhalten.
Auch [0.2.1](zotero-0.2.1-linux.json) und dessen
[private Fehlerregression](private-document-regression-0.2.1.json) bleiben erhalten.

## Öffentlicher Update-Test 0.2.0→0.2.1

Nach Veröffentlichung hat Zotero das unveränderte öffentliche 0.2.0-XPI über den
eingebauten Updater auf 0.2.1 aktualisiert: Feed-Erkennung, Download, Hashprüfung
und Aktivierung erfolgreich. Danach bestanden alle **58 Prüfungen** einschließlich
des 64-Seiten-Szenarios, der Desktop-Vorbereitung und beider Reset-Zoom-Fälle.
[Bericht](zotero-upgrade-0.2.0-to-0.2.1.json). Das veröffentlichte Asset wurde
nicht ersetzt.
