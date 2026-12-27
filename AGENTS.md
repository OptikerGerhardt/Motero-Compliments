# Arbeitsregeln

Korrektheit, Codequalität und ausreichende Tests haben Vorrang vor Tokenersparnis.

- Antworte knapp; vermeide Einleitungen, Wiederholungen, lange Fortschrittsberichte und ausführliche Zusammenfassungen.
- Suche gezielt nach relevanten Dateien; lies keine vollständigen Verzeichnisbäume.
- Recherchiere vor Lösungen gezielt auf GitHub, im Zotero-Forum und geeigneten Quellen nach bestehenden PRs, Plugins und unabhängigen Implementierungen; berücksichtige auch Vorschläge und Fehlerberichte.
- Begrenze Dateiausgaben, Logs und Suchergebnisse auf relevante Ausschnitte.
- Wiederhole erfolglose Befehle nur bei neuer Erkenntnis; vermeide unnötige Untersuchungen.
- Ändere nur aufgabenrelevanten Code und bewahre bestehende Änderungen.
- Teste gezielt, ohne notwendige Prüfungen auszulassen.
- Halte wichtige Architekturinformationen und Projekterkenntnisse hier kompakt und aktuell.
- UI an Zotero ausrichten; native Schrift, Bedienelemente und passende Icongrößen übernehmen.
- Halte GitHub nachvollziehbar: fokussierte Commits, Issues/PRs, Changelog und versionierte Releases; nie bestehende Release-Assets überschreiben. Jede freigegebene stabile Version immer einschließlich automatischem Zotero-Update ausliefern. Dazu `npm run release:prepare` ausführen, die geprüfte XPI veröffentlichen, `update.json` mit SHA-256 auf `main` aktivieren und das öffentliche Update von der vorherigen stabilen XPI mit `--upgrade-from` testen. Das gehört ohne weitere Aufforderung zum Release. Siehe `docs/RELEASING.md`.

Desktop-Plugin: `src/`; originale Motero-Logik: `src/vendor/motero/` (AGPLv3, `COPYING`). Automatische Analyse in `content-analysis.mjs` im PDF-Kontext; nur geklonte Daten zurückgeben. Nativen Benutzerzoom respektieren. Dokumentweite Rahmenvorschau, Desktop-Prefetch 12/6 vor Restseiten, Queue 2, Pixelcache 64, Rahmen-Cache 512 pro PDF. Zuschnitt nur als lokale Ansicht; Lesezeichen als native Notizannotationen. Recherche/Architektur: `docs/RESEARCH.md`. Prüfen: `npm test`, `npm run build`; Desktop-Test: `scripts/test-zotero.py` (isoliertes Profil).

Zuschnittmodus ist allein `options.mode`; Randreferenzen/Randnotizen unabhängig in `crop-policy.mjs`. Native UI: `split-toggle`, 20px-Sidebar, `search-box`; PDF-Fahne 17,5×25 PDF-Einheiten, Randabstand 16, mit Seitenskalierung. MIT-Fallback: `src/vendor/crop-to-margin/`, Lizenz erhalten. Private PDFs/Inhalte nie veröffentlichen.

PDF-Seitenleiste in `sidebar.mjs`, Tag-Baum in `tag-tree.mjs` und `tag-panel.mjs`. Native Ansichten im React-Baum belassen. Nur für die Anzeige ein führendes # entfernen. Filter, Pins und gespeicherte Annotationen verwenden vollständige Originalnamen.

Bibliotheksbaum in `library-tags.mjs`, Zweige nur nach Vorschau über Zotero.Tags umbenennen. PDF-Buchseiten in `page-labels.mjs` und `label-editor.mjs`. Änderungen an /PageLabels verwenden die vorhandene Prüfsumme und Schreibwarteschlange des Gliederungseditors. Navigationsziele bleiben physische, nullbasierte Seitenindizes.

## Verbindlicher Motero-Upstream-Abgleich und Agentenübergaben

- Bei allen Aufgaben die Regeln in `docs/AGENT_WORKFLOW.md` beachten; GitHub-Issues, PRs, CI und Commit-SHAs sind der gemeinsame verlässliche Arbeitsstand. Nicht auf fremde Chat-Zwischenstände verlassen.
- Bei Änderungen an PDF-Zuschnitt, Lesezeichen, Annotationsformat, Navigation oder gemeinsamen Einstellungen zusätzlich `docs/MOTERO_COMPATIBILITY.md` lesen und einhalten.
- Relevante Änderungen aus `OptikerGerhardt/Motero` (`main` und tatsächlicher `reader`-Branch bzw. im Android-Build verankerter Submodule-SHA) anhand von Diffs und Tests prüfen; funktionale Kompatibilität zählt, nicht das Kopieren der Android-UI.
- Neue upstream Crop-Erkennungsregeln einschließlich negativer Regressionstests evaluieren und wo angemessen auf Desktop übertragen. Bookmark-Daten, Farben, Positionen und Zotero-Sync-Semantik nicht inkompatibel verändern.
- Erfasster Upstream-SHA ist **keine** abgeschlossene Kompatibilitätsprüfung. Prüfstände nur mit konkreter Commit-/Test-Evidenz als verifiziert markieren.
- Große Issues bei Bedarf in kleine, unabhängig reviewfähige Teil-Issues zerlegen; nur bestätigte native GitHub-Sub-Issue-Verknüpfungen als solche bezeichnen. Ein PR je fokussiertem Scope, außer technisch notwendige Abhängigkeiten verlangen eine andere Aufteilung.
- Die automatisierte Upstream-Beobachtung meldet nur neue Commits im Tracking-Issue #15. Sie übernimmt keinen Code und gibt keine Releases frei. Für kompatibilitätsrelevante PRs Motero-/Reader-SHAs, betroffene Verträge, Tests und begründete Plattformunterschiede dokumentieren.
