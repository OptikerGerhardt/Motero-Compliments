import { waive, contentData } from './bridge.mjs';

async function buildOutline(rootURI, source, entries, options) {
  const scope = { setTimeout };
  Services.scriptloader.loadSubScriptWithOptions(rootURI + 'outline-pdf.js', { target: scope, allowUnsafeURL: true });
  return scope.MoteroOutlinePDF.appendOutline(await IOUtils.read(source), entries, options);
}

export async function writeOutlineCopy(rootURI, source, destination, entries) {
  if (source === destination) throw Error('Choose a new PDF path');
  await IOUtils.write(destination, await buildOutline(rootURI, source, entries), { mode: 'create' });
}

export function canWriteOutline(state) {
  const item = state.reader._item;
  return state.canEdit() && item.library.filesEditable && !item.deleted && !item.parentItem?.deleted
    && typeof Zotero.PDFWorker?._enqueue === 'function';
}

async function writablePath(state) {
  const { t } = state;
  const path = await state.reader._item.getFilePathAsync();
  if (!path) throw Error(t('PDF-Datei nicht gefunden.', 'PDF file not found.'));
  const file = Zotero.File.pathToFile(path);
  if (!canWriteOutline(state) || !file.isFile() || !file.isWritable()) {
    throw Error(t('Die PDF ist schreibgeschützt.', 'The PDF is read-only.'));
  }
  // Replacing a symlink would detach the linked attachment from its target.
  if (file.isSymlink()) throw Error(t('Bei einem symbolischen Link kannst du eine PDF-Kopie speichern.',
    'For a symbolic link, save a PDF copy instead.'));
  return path;
}

async function fileDigest(path) {
  const digest = await (typeof IOUtils.computeHexDigest === 'function' ? IOUtils.computeHexDigest(path, 'sha256')
    : Zotero.Utilities.Internal.md5Async(path));
  if (!digest) throw Error('Cannot read the PDF file');
  return digest;
}

export async function snapshotOutlineSource(state) {
  const path = await writablePath(state);
  return { path, digest: await fileDigest(path) };
}

export async function writeOutlineInPlace(state, source, entries, pageCount, edit) {
  const { t } = state;
  async function checkSource() {
    if (await writablePath(state) !== source.path || await fileDigest(source.path) !== source.digest) {
      throw Error(t('Die PDF wurde geändert. Öffne den Gliederungseditor erneut.',
        'The PDF changed. Reopen the outline editor.'));
    }
  }
  // Share the queue used by Zotero's own PDF edits, including page rotation.
  await Zotero.PDFWorker._enqueue(async () => {
    await checkSource();
    const bytes = await buildOutline(state.rootURI, source.path, entries, { inPlace: true, pageCount, edit });
    const staged = await IOUtils.createUniqueFile(PathUtils.parent(source.path), '.motero-outline.tmp', 0o600);
    try {
      await IOUtils.write(staged, bytes, { flush: true });
      const { permissions } = await IOUtils.stat(source.path);
      await IOUtils.setPermissions(staged, permissions, false);
      await checkSource();
      await IOUtils.move(staged, source.path);
    }
    finally {
      await IOUtils.remove(staged, { ignoreAbsent: true }).catch(error => Zotero.logError(error));
    }
  }, true);
}

export async function refreshAttachmentOutline(attachmentID) {
  const readers = Zotero.Reader._readers.filter(reader => reader._item?.id === attachmentID);
  const results = await Promise.allSettled(readers.map(async reader => {
    if (reader._isUninitialized || reader._isTabClosed) return;
    await reader.reload();
    const internal = waive(reader._internalReader);
    const view = waive(internal?._primaryView);
    if (!view) return;
    // Zotero 11 resets the outline on reload while the sidebar can still
    // have a current path. Supply a safe empty list until document data arrives.
    if (typeof view._updateOutlineData === 'function') {
      if (internal._state.outline == null) internal._updateState(contentData(reader._iframeWindow, { outline: [] }));
      return;
    }
    await view.initializedPromise;
    if (reader._isUninitialized || reader._isTabClosed || view._destroyed || waive(internal._primaryView) !== view) return;
    // On some reader builds the view is initialized before PDF.js has
    // assigned its document. setSidebarView would call getOutline2 on null.
    const app = waive(view._iframeWindow?.PDFViewerApplication);
    if (app) {
      await app.initializedPromise;
      if (!app.pdfDocument) await app.pdfLoadingTask?.promise;
      if (view._destroyed || waive(internal._primaryView) !== view) return;
      if (!app.pdfDocument) throw Error('Reopen the PDF to refresh its outline.');
    }
    // Reload carries the previous outline forward. Invalidate the view's copy
    // and request the PDF's new outline through Zotero's native sidebar path.
    view.setOutline(null);
    await view.setSidebarView('outline');
  }));
  for (const result of results) if (result.status === 'rejected') throw result.reason;
}
