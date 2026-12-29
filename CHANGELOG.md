# Changelog

## 0.14.0

- Protect annotations while editing comments, restore Tab completion, limit initial suggestion rendering and keep deselected custom tags available until the popup closes.
- Open color assignment from library tag dots and toggle page label review from the thumbnail gear.
- Resize RSVP, open settings directly and adjust word groups, timing, headings, font size and accent color.
- Follow the current sentence and save a highlight from mapped text in PDFs, Reading Mode and EPUBs.

## 0.13.0

- Start RSVP from selected text or the current reading position in EPUBs and Zotero Reading Mode. Resume after a selection, continue across EPUB chapters and switch word pairs on or off during playback.
- Review printed page numbers in the thumbnails pane. Click a row to inspect the PDF while keeping the pending changes visible.
- Enter tags and comments before picking a highlight color. Keep the palette anchored, underline active color tags and show matching paths in a scrollable autocomplete list.
- Restore the Tags heading in the library, group the sort options under a filter icon and match the PDF outline selection to Zotero’s native outline color.

## 0.12.0

- Use one anchored palette for new and existing PDF highlights, including when the annotations sidebar is open. Enter tags inline, keep suggestions stable and resize comments from one to four lines.
- Match active and hover states across sidebar panes. Drag active tabs in both directions. Use flag icons and compact removal buttons for bookmarks and suppress the underlying sticky-note hit target.
- Delete folded outline branches with their descendants and keep unselected children of expanded headings. Edit page labels from the page counter or thumbnail settings.
- Show a library tag tree by default, with the original filter and tag actions. Rename full paths or individual branch segments with a preview. Restore the classic selector in preferences.
- Keep overview numbers inside their pages, clear them immediately on scale changes and widen narrow automatic crops within the available margins.

## 0.11.0

- Store printed page labels in the original PDF with an editable preview, Roman and decimal sections, restarts, unlabeled pages and optional text-layer detection. Keep existing destinations and annotation labels.
- Group multiple reader tabs above and below the divider. Move annotation filters to the top, show colored tag icons in a row and unpin by clicking a pin. Complete nested paths from a leaf with Shift+Enter.
- Add a library tag tree with branch filters, rename preview, conflict checks and local pin migration.
- Extend the native annotation popup with color, tags and actions. Give each tag row four slots. Long names borrow only unused space from their neighbors. The Add Tag tile follows the assigned tags above the comment and the tag area scrolls after six rows. Defer the context palette until its position is known.
- Use Wrapped by default with a reading-scale return on page click, individual page numbers and a subtle current-page outline. Stabilize small automatic crops and account for spreads in fit calculations.
- Group settings under Motero Compliments, add RSVP and bookmark switches, restore distinct flag previews and support additional timestamp formats.

## 0.10.0

- Add a PDF Tags tab with expandable slash paths, branch filters and distinct annotation counts. Sort siblings alphabetically or by frequency.
- Preserve original Zotero tag names, including optional leading hashes. Keep attachment pins and colored shortcuts above the tree and use line icons in the palette.
- Suggest library tags inline while editing annotation tags or searching the tree. Accept with Tab or Right Arrow and add paths to selected annotations.
- Drag any reader tab below another, resize the split or maximize either pane. Remember active splits per attachment.

## 0.9.0

- Fill eight document tag slots with pins first and frequently used tags next. Keep pins above ordinary tags in the filter, clear all pins per PDF and toggle both tag groups independently.
- Add local German, English, French and custom word lists plus document vocabulary for OCR repair in copied annotations, RSVP and reading mode.
- Align RSVP with the appearance control and add RSVP from here to the PDF context menu.
- Scale bookmark flags, hit areas and offsets with zoom. Mark the current wrapped page and stabilize cropped overview cells across unusually sized pages.
- Distinguish marginal notes from marginal references in automatic cropping.

## 0.8.0

- Keep colored library quick tags in one row. Align the outer hashtags with the outer annotation colors and increase the button height.
- Right-click a tag in the PDF sidebar filter to pin or unpin it. Show up to eight local pins per attachment in click order below the colored tags, replacing the list of all document tags.
- Share space between four labels per row. Truncate long names with an ellipsis and show the full tag on hover.

## 0.7.0

- Anchor the right-click palette to the annotation, wrap all quick tags, center color hit areas and put underline to the right of More.
- Start RSVP at a selected character or word. Pause after a selected passage and resume with Play. Filter glyphs using the PDF crop.
- Move and resize the RSVP panel. Choose word pairs, adaptive timing, whole-word centering, crop filtering and OCR cleanup in Settings → RSVP.
- Join spaced letters and editorial bars in RSVP and Zotero 11 PDF Reading Mode without changing the source PDF.

## 0.6.0

- Support Zotero 11, including packaged PDF crop analysis and outline refresh after saving.
- Make the selection and annotation palettes smaller. Match the rectangular color swatches in Zotero's sidebar and keep quick tags below them.
- Add an adaptive RSVP speed reader for selected PDF text or consecutive pages starting at the current page. Use Space to play or pause and the arrow keys to step through words or change speed.

## 0.5.0

- Apply manual crops to all pages immediately. Preview automatic frames throughout the document and refine them in the background. Fit to the wider typical page across odd and even pages, including Reset Zoom.
- Sort combined outline suggestions by PDF page, improve heading detection in narrow columns and add an independent heading copy template in Cite.
- Edit heading titles and levels from the outline. Select multiple headings with Ctrl and Shift to change their level or delete them together. Preserve unselected descendants.
- Remember the last bookmark color, outline the hover flag, suppress the transient note icon and match the native sidebar search icon.
- Add quick tags below colors in both annotation palettes. Replace the style clipboard commands with direct color and tag controls. Keep additional Zotero commands under More.

## 0.4.1

- Align the outline button with search, use the same top-aligned Motero flag for preview and saved bookmarks, and offer nine colors in the bookmark menu and outline filter.
- Show custom and inherited copy rules and allow quotation marks to be set per color.
- Keep the horizontal reading position when zooming a cropped PDF.
- Detect numbered, wrapped and isolated headings, filter running headers and allow level changes in the preview.

## 0.4.0

- Create PDF outlines manually, from headings or annotations, or import JSON. Preview entries and save them in the existing Zotero attachment or export a copy.
- Configure Markdown templates by highlight color under Cite and copy outline headings as page links.
- Copy annotation colors and tags while protecting bookmark markers and external annotations.
- Recognize Android bookmark tags and preserve edited notes.
- Prioritize the visible PDF page and improve automatic cropping for scanned pages, columns and marginal content.

## 0.3.0

- Replace crop/fit dropdowns and include/exclude switches with native Appearance segmented buttons, matching fonts and 20×20 line icons.
- Make Original/Automatic/Manual a single synchronized mode, eliminating the conflicting Original view state; prevent broad document profiles from erasing useful automatic body crops.
- Apply pixel crop insets after fitting the current viewport, avoiding stale-scale crops during automatic zoom changes.
- Add independent include/exclude choices for side edition/line references and general marginal notes. Stable profiles cannot reintroduce excluded reference columns.
- Reuse Crop to Margin's MIT ink detector as a conservative fallback for tinted text-bearing pages; retain Motero's semantic analysis and full license attribution.
- Move bookmark filtering to the right-hand sidebar magnifier with an expanding search field; keep the native-sized flag immediately after Outline.
- Enlarge the PDF flag threefold to 42×54 px, retaining 65% saved-marker opacity and hover/focus-only toggling.
- Remove plugin cropping/bookmark entries from the reader context menu; preserve native Reset Zoom, manual frames, desktop preparation and original PDF bytes.
- Verify 118 logic tests, 64 native checks and 13 content-free private-document checks in Zotero 10.0.8 on Linux.

## 0.2.1

- Fix the automatic-analysis permission failure reproduced with the privately supplied PDF: execute PDF.js raster/text extraction in the PDF window and transfer only cloned data. Errors now identify page and analysis stage.
- Prepare up to 12 pages ahead and 6 behind for desktop scrolling, with two analysis jobs, foreground priority and a 64-page pixel cache.
- Make PDF.js visibility/page navigation honor cropped frames while preserving native coordinates.
- Respect native Reset Zoom and manual zoom through page changes and sidebar resizing; never erase manual crop frames.
- Match native Appearance typography and aligned controls; remove the separate bold heading.
- Move the smaller bookmark tab immediately after Outline. Reduce the PDF flag to 14×18 px and increase saved-marker opacity to 65%; keep the toggle hover/focus-only.
- Verify 111 tests, 56 native checks on a 64-page image/soft-mask fixture, and 9 checks on the privately supplied document. No private document or image was published.

## 0.2.0

- Integrate PDF cropping into Zotero's Appearance (Aa) popup; remove the separate
  Motero toolbar and combined settings/bookmark dialog.
- Add an outlined Motero flag tab immediately before Outline in the native
  sidebar, with bookmark filtering, direct page navigation and deletion.
- Pin saved bookmark flags inside the cropped page's upper-right corner with
  25% opacity. Show the toggle affordance on corner hover or keyboard focus only.
  Hide the corresponding sticky-note glyph while preserving ordinary notes,
  annotation coordinates, colors and native storage.
- Handle compartment-owned reader notification arguments without consuming
  those arguments or exposing privileged return values.
- Restore native sidebar selection, note drawing and crop styles on disable;
  adopt existing reader windows when enabled.
- Add a checksum-bound Zotero update feed, reproducible XPI packaging and
  release preparation checks.

## 0.1.0

- Initial desktop implementation of Motero's automatic and manual PDF view
  crops, parity-specific frames, and native bookmark annotations.
- Preserve Motero's reader algorithms, regression tests and AGPL attribution.
