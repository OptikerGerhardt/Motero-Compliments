# Attribution

Motero Compliments is an independent, unofficial Zotero Desktop plugin, licensed
under GNU AGPL version 3 (COPYING). The original repository's GPLv3 LICENSE is
preserved. It is not affiliated with Zotero or Digital Scholar.

`src/vendor/motero/` and `test/vendor/` preserve algorithms and regression tests
from OptikerGerhardt/Motero's reader branch, commit
6114aeb26daf02104c9757423183994b31df27e9 (AGPLv3), derived from Zotero Reader.
The newer crop cases, scan-paper detection and text-column geometry also adapt
the Motero Beta 346 Reader pin 338e46d8a7396857f0c71dfd72ec568ce923f5ec.
The search, highlight and underline paths in `src/icons.mjs` use the Zotero Reader
icons in that same Beta 346 pin. The Desktop palettes adapt its quick-tag behavior.
Original authors retain their copyright. Source: https://github.com/OptikerGerhardt/Motero/tree/reader

`src/vendor/crop-to-margin/ink-box.mjs` adapts the inkBox detector from
[Crop to Margin](https://github.com/waelitani/crop-to-margin), commit
993326d8be23b2741809c1217c21490786bd4b3c, Copyright (c) 2026 Wael Itani (MIT).
Its complete license is included alongside the source and as
`licenses/crop-to-margin-MIT.txt` in the XPI. Detection logic is preserved;
background/confidence fields were added for conservative fallback selection.

Desktop integration is implemented here. Research references and design decisions
are in docs/RESEARCH.md. No PDF.js engine is bundled.

The optional PDF outline exporter bundles pdf-lib 1.17.1 (MIT) and its dependencies. Their notices are included in the XPI’s licenses directory.

The focal letter, speed steps and adaptive timing in `src/rsvp.mjs` are
adapted from the user-supplied RSVP Reader 1.0.2 (dark adaptive strong).
The Desktop reader controls and PDF integration are maintained here.

The XPI includes unmodified dictionary data from dictionary-de 3.0.0
(igerman98, Björn Jacke, GPL v3 option), dictionary-en 4.0.0 (en_US,
SCOWL) and dictionary-fr 3.0.0 (Grammalecte, MPL 2.0). Each language
directory under dictionaries contains the source .dic and .aff files,
package metadata and the respective license and attribution notices.
