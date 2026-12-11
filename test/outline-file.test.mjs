import assert from 'node:assert/strict';
import test from 'node:test';
import { snapshotOutlineSource, writeOutlineInPlace } from '../src/outline-file.mjs';

test('a PDF change during staging keeps the newer source and removes the staged file', async () => {
  const path = '/fixture/attachment.pdf';
  const staged = '/fixture/.motero-outline.tmp';
  let contents = 'original';
  const removed = [];
  globalThis.Zotero = {
    File: { pathToFile: () => ({ isFile: () => true, isWritable: () => true, isSymlink: () => false }) },
    PDFWorker: { _enqueue: async run => run() },
    logError: error => { throw error; }
  };
  globalThis.PathUtils = { parent: () => '/fixture' };
  globalThis.Services = { scriptloader: {
    loadSubScriptWithOptions(_uri, { target }) {
      target.MoteroOutlinePDF = { appendOutline: async () => new Uint8Array([37, 80, 68, 70]) };
    }
  } };
  globalThis.IOUtils = {
    computeHexDigest: async () => contents,
    read: async () => new Uint8Array(),
    createUniqueFile: async () => staged,
    write: async destination => { assert.equal(destination, staged); contents = 'newer PDF'; },
    stat: async () => ({ permissions: 0o644 }),
    setPermissions: async () => {},
    move: async () => assert.fail('The newer attachment must not be overwritten'),
    remove: async destination => { removed.push(destination); }
  };
  const state = {
    reader: { _item: { library: { filesEditable: true }, getFilePathAsync: async () => path } },
    canEdit: () => true, t: (_de, en) => en, rootURI: '/addon/'
  };
  const source = await snapshotOutlineSource(state);
  await assert.rejects(writeOutlineInPlace(state, source, [{ title: 'New', pageIndex: 0, level: 1 }], 1), /PDF changed/);
  assert.equal(contents, 'newer PDF');
  assert.deepEqual(removed, [staged]);
});
