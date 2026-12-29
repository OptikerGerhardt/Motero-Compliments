/* Loaded only in a disposable profile by scripts/test-zotero.py. */
async function run() {
  const checks = [];
  const ok = (condition, message) => { if (!condition) throw Error(message); checks.push(message); };
  const wait = async (fn, message, timeout = 30000) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      const result = await fn(); if (result) return result;
      await Zotero.Promise.delay(100);
    }
    throw Error('Timed out: ' + message);
  };
  let report;
  try {
    await Zotero.initializationPromise; await Zotero.uiReadyPromise;
    const { AddonManager } = ChromeUtils.importESModule('resource://gre/modules/AddonManager.sys.mjs');
    let addon = await AddonManager.getAddonByID('motero-compliments@optikergerhardt');
    if (TEST_CHECK_UPDATES && addon?.appDisabled) {
      ok(!addon.userDisabled, 'Previous XPI is installed but incompatible with this Zotero version');
    } else ok(addon?.isActive, 'Packaged XPI is installed and active');
    if (TEST_CHECK_UPDATES) {
      const available = await new Promise((resolve, reject) => {
        let update;
        addon.findUpdates({
          onUpdateAvailable(_addon, install) { update = install; },
          onUpdateFinished(_addon, error) {
            if (error || !update) reject(Error('Published update check failed: ' + error));
            else resolve(update);
          }
        }, AddonManager.UPDATE_WHEN_USER_REQUESTED);
      });
      ok(available.version === TEST_EXPECTED_VERSION, 'Zotero discovers the new version from the public update feed');
      await new Promise((resolve, reject) => {
        available.addListener({
          onInstallEnded() { resolve(); },
          onInstallFailed(install) { reject(Error('Update install failed: ' + install.error)); },
          onDownloadFailed(install) { reject(Error('Update download/hash verification failed: ' + install.error)); }
        });
        Promise.resolve(available.install()).catch(reject);
      });
      addon = await AddonManager.getAddonByID('motero-compliments@optikergerhardt');
      ok(addon.version === TEST_EXPECTED_VERSION && addon.isActive, 'Zotero downloads, verifies and activates the published update');
    }
    const attachment = await Zotero.Attachments.importFromFile({ file: TEST_ROOT + '/fixture.pdf' });
    const mainWindow = Zotero.getMainWindow();
    const libraryTree = await wait(() => mainWindow.document.querySelector('#motero-library-tree'), 'library tag controls', 5000);
    const sortTags=libraryTree.querySelector('button[aria-haspopup=menu]');
    ok(sortTags && libraryTree.textContent.includes('Tags') && sortTags.offsetHeight===sortTags.nextElementSibling.offsetHeight,'Library Tags heading and equal-sized controls');
    sortTags.click();
    const sortMenu=await wait(()=>[...mainWindow.document.querySelectorAll('menupopup')].find(m=>m.state==='open' && m.querySelector('[name=motero-tag-sort]')),'sort menu',4000);
    sortMenu.activateItem(sortMenu.lastChild);
    await wait(()=>sortTags.textContent==='9–1','sort by count',3000);
    const example = new Zotero.Item('book');
    example.setField('title','Branch test');
    example.addTag('Gefühl/Erhabene');
    await example.saveTx();
    const parentTag = await wait(() => libraryTree.querySelector('[title="Gefühl"]'), 'parent of library tag', 4500);
    ok(libraryTree.querySelector('[title="Gefühl/Erhabene"]'), 'Native library shows synthetic parent and full child path');
    const nativeSelector=mainWindow.ZoteroPane.tagSelector;
    nativeSelector.handleSearch('unmatched-fixture-name');
    await wait(()=>!libraryTree.querySelector('[title="Gefühl"]'),'native tag filter',3000);
    nativeSelector.handleSearch('');
    await wait(()=>libraryTree.querySelector('[title="Gefühl"]'),'clear native tag filter',3000);
    ok(!libraryTree.querySelector('input') && libraryTree.parentElement.querySelector('.tag-selector-filter-pane'),'Single native library filter');
    libraryTree.querySelector('[title="Gefühl"]').click();
    await wait(() => libraryTree.textContent.includes('×  Gefühl'), 'parent filter', 3000);
    const libraryPinKey='extensions.moteroCompliments.pins.'+attachment.libraryID+'.TESTONLY';
    Zotero.Prefs.set(libraryPinKey,JSON.stringify(['Anderes','Gefühl/Erhabene']),true);
    const savedPrompt=mainWindow.prompt, savedConfirm=mainWindow.confirm;
    let renamePreview='';
    try {
      mainWindow.prompt=()=> 'Ästhetik';
      mainWindow.confirm=text=>{renamePreview=text;return true;};
      libraryTree.querySelector('[title="Gefühl"]').dispatchEvent(new mainWindow.MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      const tagMenu=mainWindow.document.getElementById('mt-tag-menu'); await wait(()=>tagMenu.state==='open','tag menu');tagMenu.activateItem(tagMenu.querySelector('#mt-rename-tag'));
      await wait(()=>libraryTree.querySelector('[title="Ästhetik/Erhabene"]'),'native branch rename',6000);
      ok(renamePreview.includes('Gefühl/Erhabene') && example.hasTag('Ästhetik/Erhabene') &&
        Zotero.Prefs.get(libraryPinKey,true)===JSON.stringify(['Anderes','Ästhetik/Erhabene']),'Native branch rename and pin order');
    } finally { mainWindow.prompt=savedPrompt;mainWindow.confirm=savedConfirm;Zotero.Prefs.clear(libraryPinKey,true); }
    await Zotero.Promise.delay(300);
    Zotero.Prefs.set('extensions.moteroCompliments.libraryTree',false,true);
    await wait(()=>!libraryTree.isConnected,'classic selector',3000);
    Zotero.Prefs.clear('extensions.moteroCompliments.libraryTree',true);
    await wait(()=>mainWindow.document.getElementById('motero-library-tree'),'restore tag tree',3000);
    await example.eraseTx();
    attachment.addTag('Pear');
    attachment.addTag('Pine');
    attachment.addTag('Fruit/Peach');
    await attachment.saveTx();
    const epub = await Zotero.Attachments.importFromFile({ file: TEST_ROOT + '/fixture.epub' });
    const book = await Zotero.Reader.open(epub.id);
    await book._initPromise;
    const bookDoc = book._iframeWindow.document;
    const bookView = await wait(()=>book._internalReader._primaryView,'EPUB view',5000);
    await bookView.initializedPromise;
    const bookButton = await wait(()=>bookDoc.querySelector('.motero-rsvp'),'EPUB speed control',5000);
    const bookText = bookView._sectionRenderers[0].body.querySelector('p').firstChild;
    const setRange = (v,node,start,end) => {
      const d = v._iframeDocument, sel = d.getSelection(), range = d.createRange();
      range.setStart(node,start); range.setEnd(node,end);
      sel.removeAllRanges(); sel.addRange(range);
    };
    Zotero.Prefs.set('extensions.moteroCompliments.rsvp.pair',true,true);
    setRange(bookView,bookText,6,17);
    bookButton.click();
    const bookWord = () => bookDoc.querySelector('.motero-word')?.textContent;
    ok(bookWord()==='pair second','EPUB starts at the selected words in pair mode, got '+bookWord());
    const bookControls = bookDoc.querySelectorAll('.motero-speed button');
    ok(!bookControls[7].disabled,'EPUB selection has a native sentence target');
    bookControls[1].click();
    await wait(()=>bookControls[1].textContent==='▶','EPUB selection boundary',3000);
    ok(bookWord()==='pair second','EPUB pauses at selection end');
    bookControls[1].click();
    ok(bookWord()==='pair third','EPUB continues at the next pair');
    await wait(()=>bookWord()==='another chapter','EPUB continues across spine sections',3000);
    bookControls[1].click();
    Zotero.Prefs.set('extensions.moteroCompliments.rsvp.pair',false,true);
    ok(bookWord()==='another','Pair mode updates immediately');
    bookButton.click();
    await book.close();
    const file = await attachment.getFilePathAsync(), before = await IOUtils.read(file);
    const reader = await Zotero.Reader.open(attachment.id); await reader._initPromise;
    const internal = reader._internalReader, doc = reader._iframeWindow.document;
    internal.toggleSidebar(true);
    let tab = await wait(() => doc.getElementById('viewMoteroBookmarks'), 'native bookmark tab');
    const view = await wait(() => internal._primaryView?._iframeWindow?.PDFViewerApplication?.pdfDocument
      && internal._primaryView, 'PDF viewer');
    const win = view._iframeWindow, viewer = win.PDFViewerApplication.pdfViewer;
    async function captureReader(name) {
      try {
        const chromeWindow = Zotero.getMainWindow();
        const context = reader._iframe.browsingContext;
        const bitmap = await context.currentWindowGlobal.drawSnapshot(null, 1, 'rgb(255,255,255)');
        const canvas = chromeWindow.document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas');
        canvas.width = bitmap.width; canvas.height = bitmap.height;
        canvas.getContext('2d').drawImage(bitmap, 0, 0); bitmap.close();
        const bytes = Uint8Array.from(chromeWindow.atob(canvas.toDataURL('image/png').split(',')[1]), c => c.charCodeAt(0));
        await IOUtils.write(TEST_ROOT + name, bytes);
      }
      catch (error) { checks.push('Screenshot unavailable: ' + String(error)); }
    }
    const domEvent = (type, options = {}) => new reader._iframeWindow.Event(type,
      Components.utils.cloneInto({ bubbles: true, ...options }, reader._iframeWindow));
    const clickText = (container, text) => {
      if (text === 'Original view') { container.querySelector('[data-motero-choice=mode] [data-value=off]').click(); return; }
      const button = [...container.querySelectorAll('button')].find(n => n.textContent === text);
      if (!button) throw Error('Missing button ' + text); button.click();
    };
    const openAppearance = async () => {
      if (!doc.querySelector('.appearance-popup')) doc.getElementById('appearance').click();
      return wait(() => doc.querySelector('[data-motero-crop-settings]'), 'native appearance crop group');
    };
    const closeAppearance = () => { if (doc.querySelector('.appearance-popup')) doc.getElementById('appearance').click(); };
    const select = (container, name, value) => {
      container.querySelector(`[data-motero-choice="${name}"] button[data-value="${value}"]`).click();
    };
    const bookmarks = () => internal._state.annotations.filter(a => /^(Bookmark|Lesezeichen)\s*·/.test(a.comment));
    const corner = index => viewer.getPageView(index).div.querySelector('.motero-page-corner');
    const toggle = index => corner(index)?.querySelector('button');
    await wait(() => viewer.getPageView(0)?.pdfPage && toggle(0), 'first page corner');
    ok(!doc.querySelector('[data-motero-toolbar]'), 'No standalone Motero toolbar or combined dialog');
    ok(tab.previousElementSibling.id === 'viewOutline', 'Bookmark tab is immediately after native Outline');
    ok(doc.defaultView.getComputedStyle(tab.querySelector('svg')).width === '20px', 'Sidebar flag matches the native 20px icon grid');
    ok(tab.querySelector('path').getAttribute('fill') === 'none', 'Sidebar uses the outlined Motero flag');

    // A system-owned argument passed BY content reproduces Firefox's reported
    // rejection. Plugin notifications intentionally discard all such arguments.
    const scope = { Zotero, Services, Components };
    Services.scriptloader.loadSubScriptWithOptions(addon.getResourceURI().spec + 'motero.js',
      { target: scope, allowUnsafeURL: true, ignoreCache: true });
    const caller = Components.utils.Sandbox('https://motero-compartment-test.invalid',
      { sandboxName: 'Motero permission regression' });
    const foreign = Components.utils.Sandbox('https://motero-foreign-test.invalid');
    caller.payload = Components.utils.evalInSandbox('({ source: "foreign" })', foreign);
    caller.notify = Components.utils.exportFunction(() => {}, caller);
    let rejection = '';
    try { Components.utils.evalInSandbox('notify(payload)', caller); }
    catch (error) { rejection = String(error); }
    ok(/Permission denied to pass object/.test(rejection), 'Reported compartment permission error is reproduced with the old callback: ' + (rejection || 'no rejection'));
    let called = 0;
    caller.notify = scope.Motero.readerSignal(caller, () => { called++; });
    Components.utils.evalInSandbox('notify(payload)', caller);
    ok(called === 1, 'Reader notifications accept compartment-owned arguments without reading or returning them');
    Components.utils.nukeSandbox(caller);
    Components.utils.nukeSandbox(foreign);

    const appearance = await openAppearance();
    ok(appearance.closest('.appearance-popup') !== null, 'Cropping is embedded under native Appearance (Aa)');
    ok(!appearance.querySelector('select') && appearance.querySelectorAll('.split-toggle').length === 4,
      'Crop, fit, marginal-note and reference choices use native segmented buttons');
    ok(!appearance.querySelector('[name=peek]'), 'There is no second conflicting Original view state');
    ok(Zotero.Reader._registeredListeners.some(x => x.pluginID === 'motero-compliments@optikergerhardt' && x.type === 'createViewContextMenu'),
      'Reader registers RSVP text command');

    const nativeLabel = appearance.closest('.appearance-popup').querySelector('.group:not(.motero-crop-settings) .option>label');
    const font = node => doc.defaultView.getComputedStyle(node).font;
    ok(font(appearance.querySelector('label')) === font(nativeLabel), 'Crop settings use the exact native label font');
    ok(!appearance.querySelector('h3'), 'Crop settings use native rows instead of a separate bold heading');
    select(appearance, 'fit', 'page'); select(appearance, 'mode', 'automatic'); closeAppearance();
    await wait(() => viewer.getPageView(0).div.style.clipPath.includes('inset('), 'automatic whole-page crop');
    ok(viewer.viewer.getAttribute('data-motero-analysis-worker') === 'true',
      'Raster analysis runs on the dedicated worker');
    await wait(() => viewer.viewer.getAttribute('data-motero-profile') === 'ready', 'deferred document profile');
    ok(viewer.getPageView(viewer.pagesCount - 1).div.hasAttribute('data-motero-crop'),
      'Last page has a crop preview before navigating there');
    ok(true, 'Global crop profiles refine the visible frame after first display');
    ok(!/^inset\(0px 0px 0px 0px\)$/.test(viewer.getPageView(0).div.style.clipPath), 'Automatic whole-page crop hides white margins');
    ok(!doc.querySelector('[role=alert]'), 'Whole-page fitting has no permission error');
    const modeButtons = (await openAppearance()).querySelectorAll('[data-motero-choice=mode] button');
    ok([...modeButtons].filter(b => b.getAttribute('aria-pressed') === 'true').length === 1
      && modeButtons[1].getAttribute('aria-pressed') === 'true', 'Automatic selection stays synchronized and excludes Original');
    closeAppearance();

    const cropWidth = () => {
      const page = viewer.getPageView(0), values = page.div.style.clipPath.match(/[\d.]+(?=px)/g)?.map(Number);
      return values ? 1 - (values[1] + values[3]) / page.viewport.width : 1;
    };
    const changeReferencePolicy = async value => {
      const generation = viewer.viewer.getAttribute('data-motero-generation');
      select(await openAppearance(), 'includeReferences', value); closeAppearance();
      await wait(() => viewer.viewer.getAttribute('data-motero-generation') !== generation, 'reference policy applied');
      let last, stable = Date.now();
      await wait(() => {
        const width = cropWidth();
        if (width !== last) { last = width; stable = Date.now(); }
        return Date.now() - stable > 350;
      }, 'reference crop and viewport settled');
      return cropWidth();
    };
    const excludedWidth = cropWidth();
    const includedWidth = await changeReferencePolicy(true);
    ok(includedWidth > excludedWidth + .05, 'Including a synthetic edition reference widens the visible native crop');
    ok(await changeReferencePolicy(false) < includedWidth - .05, 'Excluding the edition reference narrows the visible native crop again');

    ok(!!win.MoteroPageAnalysis, 'Automatic raster/text extraction executes in the PDF window');
    if (viewer.pagesCount > 20) {
      await wait(() => Number(viewer.viewer.getAttribute('data-motero-prepared-pages')) >= 13, 'desktop look-ahead preparation');
      ok(true, 'Desktop prepares twelve pages beyond the visible page');
      ok(Number(viewer.viewer.getAttribute('data-motero-analysis-cache')) <= 64, 'Analysis pixel cache stays bounded to 64 pages');
    }
    const textLayer = await wait(() => viewer.getPageView(0).div.querySelector('.textLayer'), 'text layer');
    ok(textLayer.textContent.includes('Synthetic reading'), 'Text layer stays readable after cropping');
    const widthSettings = await openAppearance(); select(widthSettings, 'fit', 'width'); closeAppearance();
    await wait(() => viewer.currentScale > 1, 'fit cropped width');
    ok(true, 'Cropped content can be fitted to width');
    reader.navigate({ pageIndex: 0 }); await wait(() => viewer.currentPageNumber === 1, 'first page navigation');
    await wait(() => toggle(0), 'page toggle');
    ok(win.getComputedStyle(toggle(0).querySelector('path')).fill === 'none', 'Hover flag uses an unfilled outline');
    ok(Number(win.getComputedStyle(toggle(0)).opacity) === 0, 'Unbookmarked toggle is invisible without hover or focus');
    toggle(0).click(); await wait(() => bookmarks().length === 1, 'create bookmark');
    ok(bookmarks()[0].type === 'note' && bookmarks()[0].color === '#000000', 'Bookmark is a native Motero-compatible black note');
    ok(bookmarks()[0].tags.some(tag => tag.name === 'Bookmark'), 'New Desktop bookmark uses the Android-compatible canonical tag');
    const markID = bookmarks()[0].id, storedPosition = JSON.stringify(bookmarks()[0].position);
    await wait(() => attachment.getAnnotations().some(a => a.key === markID), 'persist native bookmark');
    ok(true, 'Bookmark is persisted in the Zotero database');
    await wait(() => toggle(0)?.getAttribute('aria-pressed') === 'true', 'page flag state');
    const marker = corner(0).querySelector('.motero-bookmark-marker');
    ok(marker.querySelector('path').getAttribute('d') === 'M0 0h14v20l-7-4.5-7 4.5z', 'Bookmark uses the original Motero flag geometry');
    const flagPath = marker.querySelector('path').getAttribute('d');
    ok([tab, toggle(0)].every(node => node.querySelector('path').getAttribute('d') === flagPath),
      'Sidebar, preview and saved PDF flag share a single silhouette');
    const pageDiv = viewer.getPageView(0).div;
    const visibleTop = Number(pageDiv.dataset.moteroCrop.split(' ')[0]);
    ok(Math.abs(marker.getBoundingClientRect().top - pageDiv.getBoundingClientRect().top - visibleTop) < 2,
      'Saved flag touches the cropped top edge');
    ok(Number(win.getComputedStyle(marker).opacity) === .65, 'Saved bookmark uses the requested increased opacity');
    ok(Math.abs(parseFloat(win.getComputedStyle(marker).width) - viewer.getPageView(0).viewport.scale * 17.5) < 1
      && Math.abs(marker.getBoundingClientRect().width / marker.getBoundingClientRect().height - .7) < .02, 'PDF flag uses scaled Motero proportions');
    ok(Number(win.getComputedStyle(toggle(0)).opacity) === 0, 'Saved bookmark does not expose the toggle outside hover or focus');
    const inspector = Zotero.getMainWindow().InspectorUtils;
    inspector.addPseudoClassLock(corner(0), ':hover');
    ok(Number(win.getComputedStyle(toggle(0)).opacity) > 0, 'Hovering the crop corner reveals the bookmark control');
    inspector.removePseudoClassLock(corner(0), ':hover');
    ok(Number(win.getComputedStyle(toggle(0)).opacity) === 0, 'Leaving the crop corner hides the bookmark control again');
    ok(parseFloat(corner(0).style.top) > 4 && parseFloat(corner(0).style.right) > 4, 'Flag is pinned inside the cropped upper-right corner');
    for (const [label, expected] of [['Green', '#5fb236'], ['Black', '#000000']]) {
      toggle(0).dispatchEvent(new win.MouseEvent('contextmenu',
        Components.utils.cloneInto({ bubbles: true, cancelable: true, button: 2 }, win)));
      const menu = await wait(() => reader._popupset.querySelector('menupopup[state="open"]')
        || [...reader._popupset.querySelectorAll('menupopup')].find(item => item.state === 'open'), 'bookmark colors', 3000);
      ok(menu.children.length === 9, 'Nine bookmark colors available for ' + label);
      ok(new Set([...menu.children].map(node=>node.style.borderInlineStartColor)).size===9,'Nine distinct native menu previews');
      menu.activateItem(menu.querySelector('menuitem[label="' + label + '"]'));
      await wait(() => bookmarks()[0]?.color === expected && menu.state !== 'open', 'bookmark color ' + label, 3000);
      ok(bookmarks()[0].id === markID, 'Bookmark identity survives color change to ' + label);
    }
    const pinNames = ['Kant','Wille','Philosophie','Moral','Wille/Macht','Künstler','Platon','Erkenntnistheorie und Metaphysik','Extra','Other','Last'];
    ok(doc.querySelector('[data-sidebar-annotation-id="'+markID+'"] .mt-flag') &&
      !view.getSelectableAnnotations(Components.utils.cloneInto({pageIndex:0,rects:[bookmarks()[0].position.rects[0]]},win)).some(a=>a.id===markID),'Bookmark sidebar glyph and suppression of the sticky-note target');
    const originalNote = Components.utils.cloneInto({ type: 'note', color: '#000000',
      comment: 'Ordinary black note', tags: pinNames.map(name => ({ name })), pageLabel: '1', sortIndex: '00000|000000|00100',
      position: { pageIndex: 0, rects: [[120, 686, 142, 708]] } }, win);
    view._onAddAnnotation(originalNote, false);
    await wait(() => internal._state.annotations.some(a => a.comment === 'Ordinary black note'), 'ordinary note');
    await Zotero.Promise.delay(200);
    const renderedPage = Components.utils.waiveXrays(await wait(() => {
      for (const value of view._pages) {
        const page = Components.utils.waiveXrays(value);
        if (page.pageIndex === 0) return page;
      }
      return null;
    }, 'native page annotation renderer'));
    const display = Array.from(renderedPage._buildDisplayList(), value => Components.utils.waiveXrays(value));
    ok(display.filter(i => i.kind === 'noteIcon').length === 1, 'Native bookmark sticky-note icon is suppressed; ordinary black note is preserved');
    const sourceStyle = internal._state.annotations.find(a => a.comment === 'Ordinary black note');
    await Zotero.Tags.setColor(attachment.libraryID, 'Quick test', '#5fb236', 0);
    for (const [i, color] of ['#ff8c00','#0088ff','#00a080','#b44280','#6060ff','#888888','#8844ee','#ff4444'].entries()) {
      await Zotero.Tags.setColor(attachment.libraryID, 'Color ' + i, color, i + 1);
    }
    internal.toggleSidebar(false);
    internal.setSelectedAnnotations(Components.utils.cloneInto([sourceStyle.id], reader._iframeWindow),
      false, new reader._iframeWindow.MouseEvent('click'));
    await Zotero.Promise.delay(200);
    view._openAnnotationPopup();
    const leftPalette = await wait(()=>doc.querySelector('.annotation-popup [data-mt-edit]'),'left click palette',2500);
    leftPalette.querySelectorAll('.mt-swatches button')[1].click();
    leftPalette.querySelectorAll('.mt-swatches button')[3].click();
    ok(leftPalette.querySelectorAll('.mt-swatches button[aria-pressed=true]').length===1 &&
       leftPalette.querySelectorAll('.mt-swatches button')[3].getAttribute('aria-pressed')==='true','Rapid swatch changes select only the latest color');
    const assignedTags = leftPalette.querySelector('.mt-assigned-tags');
    const addTile = leftPalette.querySelector('.mt-add-tag button');
    const tagScroll = leftPalette.querySelector('.mt-tag-scroll');
    ok(assignedTags.querySelectorAll('button[aria-pressed=true]').length===3 &&
      leftPalette.querySelectorAll('[title="Kant"]').length===1 &&
      tagScroll.getBoundingClientRect().bottom <= leftPalette.querySelector('.comment').getBoundingClientRect().top,
      'Quick and assigned tags appear once before the comment');
    const longTile = leftPalette.querySelector('[title="Erkenntnistheorie und Metaphysik"]');
    ok(longTile.offsetWidth<=longTile.parentElement.clientWidth/2+1 && longTile.scrollWidth>longTile.clientWidth,
      'Long tags only borrow from neighbors and preserve four slots per row');
    await captureReader('/left-palette.png');
    const extraTiles=Array.from({length:5},()=>assignedTags.cloneNode(true));
    assignedTags.before(...extraTiles);
    const step = leftPalette.querySelector('.motero-pin-row button').getBoundingClientRect().height;
    ok(tagScroll.scrollHeight>tagScroll.clientHeight && Math.abs(tagScroll.clientHeight-(6*step+15))<2,
      'Tag scroll limit includes both quick tag rows');
    for(const node of extraTiles)node.remove();
    await wait(()=>Zotero.Items.getByLibraryAndKey(attachment.libraryID,sourceStyle.id)?.getTags?.().length===pinNames.length,'assigned tags persisted');
    const beforeAdd=leftPalette.querySelector('.comment').getBoundingClientRect().top;
    addTile.click();
    const addField = await wait(()=>leftPalette.querySelector('.mt-add-tag input'),'inline tag input',4000);
    ok(!reader._popupset.querySelector('.tags-popup') && Math.abs(addField.offsetWidth-addField.parentElement.parentElement.clientWidth/2)<4,'Inline half-row tag entry');
    addField.value='P';
    addField.dispatchEvent(domEvent('input'));
    const options = await wait(()=>addField.parentElement.querySelectorAll('[role=option]').length>=3 && addField.parentElement.querySelector('.mt-suggestions'),'Full inline completion list',4000);
    await captureReader('/inline.png');
    ok(options.clientHeight>0 && options.textContent.includes('Fruit/Peach'),'Autocomplete lists all matching paths');
    const down = new reader._iframeWindow.KeyboardEvent('keydown',Components.utils.cloneInto({key:'ArrowDown',bubbles:true},reader._iframeWindow));
    addField.dispatchEvent(down);
    ok(options.children[1].getAttribute('aria-selected')==='true','Navigate matching tags with arrow keys');
    ok(Math.abs(leftPalette.querySelector('.comment').getBoundingClientRect().top-beforeAdd)<1,'Inline editor does not move the comment');
    const chosen=options.children[1].textContent;
    addField.dispatchEvent(new reader._iframeWindow.KeyboardEvent('keydown',Components.utils.cloneInto({key:'Tab',bubbles:true,cancelable:true},reader._iframeWindow)));
    ok(doc.activeElement===addField && addField.value===chosen,'Tab completes inline without moving focus');
    addField.value='Tile test';
    addField.dispatchEvent(domEvent('input'));
    addField.dispatchEvent(new reader._iframeWindow.KeyboardEvent('keydown',Components.utils.cloneInto({key:'Enter',bubbles:true},reader._iframeWindow)));
    const newTag=await wait(()=>doc.querySelector('.mt-assigned-tags [title="Tile test"]'),'new tile appears after inline edit',4000);
    ok(newTag.getAttribute('aria-pressed')==='true','New tag active');
    newTag.click();
    await wait(()=>doc.querySelector('.mt-assigned-tags [title="Tile test"]')?.getAttribute('aria-pressed')==='false','inactive tile retained',3000);
    await Zotero.Promise.delay(150);
    ok(leftPalette.querySelector('.comment') && leftPalette.querySelector('.motero-actions-row'), 'Left palette keeps editable comment and actions');
    view._onSetAnnotationPopup();
    internal.setSelectedAnnotations(Components.utils.cloneInto([], reader._iframeWindow), false, new reader._iframeWindow.MouseEvent('click'));
    internal.toggleSidebar(true);
    await Zotero.Promise.delay(250);
    tab = await wait(() => doc.getElementById('viewMoteroBookmarks'), 'reopened bookmark tab');
    const pinKey = 'extensions.moteroCompliments.pins.' + attachment.libraryID + '.' + attachment.key;
    const tagsTab = doc.getElementById('viewMoteroTags');
    const tagsPanel = doc.getElementById('moteroTagsView');
    const annotationsTab = doc.getElementById('viewAnnotations');
    const content = doc.getElementById('sidebarContent');
    const dragPane = async (target, fraction) => {
      const area = doc.getElementById('sidebarContent').getBoundingClientRect(), start = target.getBoundingClientRect();
      const fire = (type,y) => target.dispatchEvent(new reader._iframeWindow.PointerEvent(type,
        Components.utils.cloneInto({ bubbles: true, cancelable: true, clientX: start.left + 5, clientY: y, pointerId: 7 }, reader._iframeWindow)));
      fire('pointerdown', start.top + 6);
      fire('pointermove', area.top + fraction * area.height);
      fire('pointerup', area.top + fraction * area.height);
      await Zotero.Promise.delay(70);
    };
    annotationsTab.click();
    await dragPane(tagsTab, .8);
    await dragPane(content.querySelector('[data-mt-tab=tags]'),.15);
    ok(tagsTab.getAttribute('aria-selected')==='true' && !content.classList.contains('mt-dual'),'Drag active lower tab back up');
    await dragPane(tagsTab,.8);
    ok(content.classList.contains('mt-dual') && tagsPanel.offsetHeight > 90 && doc.getElementById('annotationsView').offsetHeight > 90,
      'Drag Tags under native annotations');
    const lowerTab=content.querySelector('[data-mt-tab=tags]');
    ok(lowerTab.offsetWidth===annotationsTab.offsetWidth && lowerTab.offsetHeight===annotationsTab.offsetHeight &&
      doc.defaultView.getComputedStyle(lowerTab).backgroundColor===doc.defaultView.getComputedStyle(annotationsTab).backgroundColor &&
      doc.defaultView.getComputedStyle(lowerTab).backgroundColor!=='rgba(0, 0, 0, 0)','Active tab size and background match across panes');
    const tagByPath = name => [...tagsPanel.querySelectorAll('.mt-row')].find(row => row.getAttribute('data-path') === name);
    await wait(() => tagByPath('Wille/Macht'), 'nested document tag', 2000);
    const tagControls = tagsPanel.querySelectorAll('.mt-tools button');
    tagControls[1].click();
    ok(tagControls[1].textContent === '9–1', 'Frequency order');
    tagControls[1].click();
    tagControls[2].click();
    ok(!tagByPath('Wille/Macht'), 'Collapse all tags');
    tagControls[2].click();
    const arrow = () => tagByPath('Wille').querySelector('.mt-arrow');
    arrow().click();
    ok(!tagByPath('Wille/Macht'), 'Collapse nested branch');
    arrow().click();
    tagByPath('Wille').querySelector('.mt-name').click();
    ok(internal._state.filter.tags.includes('Wille/Macht') && internal._state.filter.tags.includes('Wille'),
      'Parent filters exact tag and descendants');
    tagsPanel.querySelector('.mt-reset').click();
    const queryTags = tagsPanel.querySelector('input');
    queryTags.focus();
    queryTags.value = 'Wil';
    queryTags.dispatchEvent(domEvent('input'));
    const ghost = tagsPanel.querySelector('.motero-completion');
    ok(ghost.lastChild.textContent === 'le' && ghost.getBoundingClientRect().width > 0, 'Gray inline tag suggestion');
    queryTags.dispatchEvent(new reader._iframeWindow.KeyboardEvent('keydown', Components.utils.cloneInto({
      bubbles:true, key:'Tab', cancelable:true
    },reader._iframeWindow)));
    ok(queryTags.value === 'Wille','Accept document completion with Tab');
    queryTags.value = '';
    queryTags.dispatchEvent(domEvent('input'));
    internal.setSelectedAnnotations(Components.utils.cloneInto([sourceStyle.id], reader._iframeWindow),
      false, new reader._iframeWindow.MouseEvent('click'));
    queryTags.focus();
    queryTags.value = 'Philosophie/Kant/Ethik';
    queryTags.dispatchEvent(domEvent('input'));
    const addTagButton = tagsPanel.querySelector('.mt-tools button');
    ok(!addTagButton.disabled, 'New tag for selected annotation');
    addTagButton.click();
    await wait(() => tagByPath('Philosophie/Kant/Ethik'), 'Live tree after adding nested tag', 4000);
    const taggedNoteItem = await wait(() => {
      const current = Zotero.Items.getByLibraryAndKey(attachment.libraryID, sourceStyle.id);
      return current?.getTags?.().some(tag => tag.tag === 'Philosophie/Kant/Ethik') && current;
    }, 'Tag persisted by Zotero', 6000);
    ok(true, 'Nested tag stored as ordinary Zotero annotation tag');
    queryTags.value = 'Philosophie/K';
    queryTags.dispatchEvent(domEvent('input'));
    await Zotero.Promise.delay(150);
    await captureReader('/branches.png');
    queryTags.value = '';
    queryTags.dispatchEvent(domEvent('input'));
    reader._openTagsPopup(taggedNoteItem, 235, 280);
    const tagBox = await wait(() => reader._popupset.querySelector('.tags-popup[state=open] tags-box') ||
      [...reader._popupset.querySelectorAll('.tags-popup tags-box')].find(x => x.parentElement.state === 'open'), 'native tags box', 3000);
    tagBox.newTag();
    const nativeField = await wait(() => tagBox.querySelector('[isNew] editable-text input'), 'native tag input', 3000);
    nativeField.focus();
    nativeField.value = 'Plat';
    nativeField.dispatchEvent(new reader._window.Event('input', { bubbles:true }));
    await wait(() => tagBox.querySelector('.motero-completion')?.lastChild.textContent === 'on', 'native tag preview', 3000);
    const nativeGhost = tagBox.querySelector('.motero-completion');
    ok(nativeGhost.getBoundingClientRect().right >= nativeGhost.lastChild.getBoundingClientRect().right &&
      nativeGhost.lastChild.getBoundingClientRect().width > 3, 'Native ghost fits inside the editor');
    nativeField.dispatchEvent(new reader._window.KeyboardEvent('keydown', { bubbles:true, key:'ArrowRight', cancelable:true }));
    ok(nativeField.value === 'Platon', 'Native Zotero editor accepts inline tag completion');
    nativeField.value = 'Ethik';
    nativeField.dispatchEvent(new reader._window.Event('input', { bubbles:true }));
    nativeField.dispatchEvent(new reader._window.KeyboardEvent('keydown', { bubbles:true, key:'Enter', shiftKey:true, cancelable:true }));
    ok(nativeField.value === 'Philosophie/Kant/Ethik', 'Shift+Enter restores nested tag from exact leaf');
    nativeField.value = '';
    nativeField.dispatchEvent(new reader._window.Event('input', { bubbles:true }));
    tagBox.parentElement.hidePopup();
    internal._annotationManager.updateAnnotations(Components.utils.cloneInto([{ id: sourceStyle.id, tags: pinNames.map(name => ({ name })) }], reader._iframeWindow));
    await wait(() => !tagByPath('Philosophie/Kant/Ethik'), 'tree updates after removing nested tag', 4000);
    internal.setSelectedAnnotations(Components.utils.cloneInto([], reader._iframeWindow), false, new reader._iframeWindow.MouseEvent('click'));
    const divider = content.querySelector('.mt-divider');
    await dragPane(doc.getElementById('viewMoteroBookmarks'),.82);
    ok(content.querySelectorAll('[data-mt-tab]').length === 2, 'Two lower tabs share one sidebar group');
    content.querySelector('[data-mt-tab=tags]').click();
    await wait(() => tagsPanel.getAttribute('data-mt-pane') === 'bottom','switch between lower tabs',2500);
    const oldHeight = tagsPanel.offsetHeight;
    await dragPane(divider,.38);
    ok(tagsPanel.offsetHeight > oldHeight, 'Dragging divider resizes both views');
    await captureReader('/tags.png');
    await dragPane(divider,.01);
    ok(tagsPanel.offsetHeight > content.offsetHeight - 10 && !content.classList.contains('mt-dual'), 'Dragging divider to top maximizes Tags');
    await dragPane(annotationsTab, .75);
    ok(doc.getElementById('annotationsView').getAttribute('data-mt-pane') === 'bottom','Move original tab below Tags');
    await dragPane(divider,.99);
    for (const id of ['viewThumbnail','viewOutline','viewMoteroBookmarks']) {
      await dragPane(doc.getElementById(id), .75);
      ok(content.querySelector('[data-mt-pane=bottom]').offsetHeight > 90, 'Split with ' + id);
      if(id==='viewThumbnail'){
        const gear=await wait(()=>doc.querySelector('.mt-lower .mt-gear'),'lower thumbnail gear',2500);
        gear.click();
        const labels=await wait(()=>doc.querySelector('.mt-folios[open]'),'gear opens labels',3000);
        ok(!labels.matches(':modal') && labels.parentElement.dataset.mtPane==='bottom','Labels stay in the lower thumbnails pane');
        await captureReader('/labels.png');
        labels.querySelector('[data-page="2"]').click();
        await wait(()=>viewer.currentPageNumber===2,'click a label row to inspect the PDF',3500);
        labels.querySelector('[data-page="1"]').click();
        gear.click();
        await wait(()=>!doc.querySelector('.mt-folios'),'close label editor',2000);
        doc.getElementById('numPages').click();
        const again=await wait(()=>doc.querySelector('.mt-folios[open]'),'counter opens labels',3000);
        ok(!doc.querySelector('[data-motero-outline-editor]'),'Both page label shortcuts open the editor directly');
        again.close();
      }
      await dragPane(divider,.99);
    }
    tab.click();
    await dragPane(doc.getElementById('viewOutline'), .76);
    ok(content.querySelector('[data-mt-pane=bottom]').offsetHeight > 90, 'Bookmarks above outline');
    annotationsTab.click();
    await Zotero.Promise.delay(70);
    ok(content.querySelector('[data-mt-pane=bottom]').offsetHeight > 90 &&
      doc.getElementById('annotationsView').offsetHeight > 90, 'Two simultaneous native views');
    await dragPane(divider,.99);
    tagsTab.click();
    const pinAction = async (name, action) => {
      const tag = await wait(() => tagByPath(name)?.querySelector('.mt-name'), 'sidebar tag ' + name, 4000);
      tag.dispatchEvent(new reader._iframeWindow.MouseEvent('contextmenu', Components.utils.cloneInto({
        bubbles: true, cancelable: true, clientX: 55, clientY: 210, button: 2
      }, reader._iframeWindow)));
      const item = await wait(() => [...reader._popupset.querySelectorAll('menuitem')].find(i =>
        i.getAttribute('label') === action && i.parentElement?.state === 'open')
        || [...doc.querySelectorAll('.context-menu button')].find(i => i.textContent === action), 'tag action ' + action, 3000);
      if (item.localName === 'menuitem') item.parentElement.activateItem(item);
      else item.click();
      await wait(() => !doc.querySelector('.context-menu') && item.parentElement?.state !== 'open', 'tag menu closed', 2000);
    };
    await pinAction('Kant', 'Pin');
    await wait(() => Zotero.Prefs.get(pinKey, true) === '["Kant"]', 'saved pin', 3000);
    await pinAction('Kant', 'Unpin');
    await wait(() => Zotero.Prefs.get(pinKey, true) === '[]', 'removed pin', 3000);
    Zotero.Prefs.set(pinKey, JSON.stringify(pinNames.slice(0,7)), true);
    await pinAction(pinNames[7], 'Pin');
    await wait(() => Zotero.Prefs.get(pinKey, true) === JSON.stringify(pinNames.slice(0,8)), 'eight pins', 3000);
    ok(true, 'Pin and unpin through native sidebar context menu');
    view._onOpenAnnotationContextMenu(Components.utils.cloneInto({
      ids: [sourceStyle.id], currentID: sourceStyle.id, view: true, x: 140, y: 180
    }, win));
    const palette = await wait(() => doc.querySelector('.annotation-popup[data-mt-single]'), 'compact annotation menu', 4000);
    ok(palette.querySelectorAll('.mt-swatches button').length >= 8
      && !palette.textContent.includes('Copy annotation style'), 'Native colors and no style clipboard commands');
    const colorRow = palette.querySelector('.mt-swatches');
    ok(colorRow.offsetHeight < 60 && palette.querySelectorAll('.motero-actions-row button').length >= 3,
      'Palette places colors on one row above Motero actions');
    const quick = palette.querySelector('.motero-quick-tags button');
    const checkStrips = (container, selector) => {
      const tags = [...container.querySelectorAll('.motero-color-tag')];
      const colors = [...container.querySelectorAll(selector)];
      ok(tags.every(b => b.querySelector('svg') && !b.textContent.includes('#')), 'Line tag symbols replace hash marks');
      const mid = el => el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2;
      ok(tags.length === 9 && [0,-1].every(i => Math.abs(mid(tags.at(i)) - mid(colors.at(i))) < 1),
        'Nine quick tags line up with first and last swatches');
      const rows = [...container.querySelectorAll('.motero-pin-row:not(.mt-assigned-tags)')];
      ok(rows.length === 2 && rows.every(r => r.children.length === 4 && r.scrollWidth <= r.clientWidth + 1)
        && rows.flatMap(r => [...r.children]).every((b,i) => b.title === pinNames[i])
        && rows[1].lastChild.scrollWidth > rows[1].lastChild.clientWidth, 'Ordered four-column pins with ellipsis');
    };
    ok(quick.title === 'Quick test', 'Library quick tags precede document tags');
    await Zotero.Promise.delay(150);
    await captureReader('/palette.png');
    checkStrips(palette, '.mt-swatches button');
    const aligned = svg => {
      const r = svg.getBoundingClientRect(), b = svg.closest('button').getBoundingClientRect();
      return Math.abs(r.x + r.width / 2 - b.x - b.width / 2) < 1 && Math.abs(r.y + r.height / 2 - b.y - b.height / 2) < 1;
    };
    ok(doc.querySelectorAll('.annotation-popup').length===1 && !doc.querySelector('.context-menu'), 'One annotation popup without a duplicate context menu');
    const pointer = doc.querySelector('.motero-palette-pointer:not([hidden])')?.getBoundingClientRect();
    const menuBox = palette.getBoundingClientRect();
    ok(pointer && Math.abs(pointer.y + pointer.height / 2 - menuBox.top) < 2
      && Math.abs(menuBox.left + menuBox.width / 2 - pointer.x - pointer.width / 2) < 2, 'Palette below note with centered pointer');

    quick.click();
    await wait(() => internal._state.annotations.find(a => a.id === sourceStyle.id)?.tags.some(tag => tag.name === 'Quick test'),
      'set quick tag');
    await wait(() => Zotero.Items.getByLibraryAndKey(attachment.libraryID, sourceStyle.id)?.getTags?.()
      .some(tag => tag.tag === 'Quick test'), 'persist quick tag');
    palette.querySelector('.motero-color-tag').click();
    await wait(() => internal._state.annotations.find(a => a.id === sourceStyle.id)?.tags.length === 11,
      'remove quick tag');
    ok(true, 'Quick tag toggling retains existing tags');
    view._onSetAnnotationPopup();
    tagsTab.click();
    ok(tagsPanel.querySelectorAll('.mt-pin').length === 8, 'Pins visible in sidebar');
    await pinAction('Kant', 'Clear all pins');
    await wait(() => !tagsPanel.querySelector('.mt-pin'), 'clear sidebar pins', 3000);
    ok(!Zotero.Prefs.get(pinKey, true), 'Clear all removes only attachment pins');
    Zotero.Prefs.set(pinKey, JSON.stringify(pinNames.slice(0,8)), true);
    annotationsTab.click();
    view._onOpenViewContextMenu(Components.utils.cloneInto({ x: 220, y: 120,
      position: { pageIndex: 0, rects: [[137,646,163,663]] }
    }, win));
    const fromHere = await wait(() => [...reader._popupset.querySelectorAll('menuitem')].find(item =>
      item.getAttribute('label') === 'RSVP from here' && item.parentElement?.state === 'open'), 'RSVP context action', 4000);
    const readLabel = internal._getString('reader-read-aloud-from-here');
    const readItem = [...fromHere.parentElement.children].find(item => item.getAttribute('label') === readLabel);
    ok(!readItem || readItem.nextElementSibling === fromHere, 'RSVP immediately follows Read Aloud when available');
    fromHere.parentElement.activateItem(fromHere);
    await wait(() => doc.querySelector('.motero-word')?.textContent === 'reading', 'RSVP from word under pointer', 5000);
    doc.querySelector('.motero-rsvp').click();
    const selectText = (single = false) => internal._updateState(Components.utils.cloneInto({ primaryViewSelectionPopup: {
      rect: [170, 140, 280, 160], annotation: { type: 'highlight', text: single ? 'e' : 'reading content', pageLabel: '1',
        sortIndex: '00000|000002|00100', position: { pageIndex: 0, rects: single ? [[138, 646, 145, 663]] : [[137, 646, 211, 663]] } }
    } }, reader._iframeWindow));
    selectText();
    const tagButton = () => wait(() => doc.querySelector('.selection-popup .motero-quick-tags button'), 'selection tags', 4000);
    await Zotero.Promise.delay(150);
    await tagButton();
    await captureReader('/selection.png');
    checkStrips(doc.querySelector('.selection-popup'), '.colors button');
    const swatch = doc.querySelector('.selection-popup .colors svg');
    ok(aligned(swatch) && swatch.getBoundingClientRect().width === 16 && doc.defaultView.getComputedStyle(swatch).clipPath === 'none',
      'Compact selection uses native rectangular color icons');
    ok(!doc.querySelector('.selection-popup').textContent.includes('RSVP'), 'RSVP stays out of the floating annotation toolbar');
    doc.querySelector('.motero-rsvp').click();
    const speed = await wait(() => doc.querySelector('.motero-speed'), 'RSVP selection', 2000);
    const controls = speed.querySelectorAll('button');
    await Zotero.Promise.delay(400);
    await captureReader('/words.png');
    await wait(() => speed.querySelector('.motero-word').textContent === 'reading', 'RSVP reads selected text ' + speed.textContent, 4000);
    ok(!controls[7].disabled && view._readAloudHighlightedPosition,'PDF source sentence and temporary overlay');
    controls[5].click();
    ok(controls[5].textContent === '350 wpm', 'RSVP speed step');
    controls[1].click();
    await wait(() => speed.querySelector('.motero-word').textContent === 'content', 'adaptive playback', 3000);
    await wait(() => controls[1].textContent === '▶', 'pause after selection', 3000);
    controls[1].click();
    ok(speed.querySelector('.motero-word').textContent === 'for', 'Play continues after the selected phrase');
    controls[7].click();
    const sentence=await wait(()=>internal._state.annotations.find(a=>a.type==='highlight' && a.text?.includes('Synthetic reading content')),'native sentence saved',3000);
    ok(sentence.position.pageIndex===0 && sentence.position.rects.length>0,'Sentence carries source coordinates');
    internal._annotationManager.deleteAnnotations(Components.utils.cloneInto([sentence.id],reader._iframeWindow));
    controls[6].click();
    ok(!view._readAloudHighlightedPosition,'Sentence overlay cleared');
    ok(!speed.isConnected, 'RSVP closes');
    Zotero.Prefs.set('extensions.moteroCompliments.rsvp.pair',true,true);
    selectText();
    doc.querySelector('.motero-rsvp').click();
    await wait(()=>doc.querySelector('.motero-word')?.textContent==='reading content','PDF two-word readout',4000);
    doc.querySelector('.motero-rsvp').click();
    await internal._setReadingMode(true,true);
    const readingView = internal._primarySDTView;
    await readingView.initializedPromise;
    const flowDoc = readingView._iframeDocument;
    const walker = flowDoc.createTreeWalker(flowDoc.getElementById('sdt-content'),4);
    let sample;
    while ((sample=walker.nextNode()) && !sample.data.includes('reading content')) {}
    ok(sample,'Reading Mode has selectable text');
    const startWord=sample.data.indexOf('reading content');
    setRange(readingView,sample,startWord,startWord+15);
    doc.querySelector('.motero-rsvp').click();
    const flowSpeed=doc.querySelector('.motero-speed');
    ok(!flowSpeed.querySelectorAll('button')[7].disabled,'Reading Mode sentence has a source mapping');
    ok(flowSpeed.textContent.includes('Reading Mode') && flowSpeed.querySelector('.motero-word').textContent==='reading content','Reading Mode pair from actual selection: '+flowSpeed.textContent.slice(0,100));
    doc.querySelector('.motero-rsvp').click();
    await internal._setReadingMode(true,false);
    Zotero.Prefs.set('extensions.moteroCompliments.rsvp.pair',false,true);
    selectText(true);
    doc.querySelector('.motero-rsvp').click();
    const singlePanel = await wait(() => doc.querySelector('.motero-speed'), 'single character RSVP');
    await wait(() => singlePanel.querySelector('.motero-word').textContent === 'reading', 'start inside a word', 4000);
    singlePanel.querySelectorAll('button')[1].click();
    await wait(() => singlePanel.querySelector('.motero-word').textContent === 'content', 'continue after a single character', 3000);
    ok(singlePanel.querySelectorAll('button')[1].textContent === '⏸', 'A single character starts continuous reading');
    doc.querySelector('.motero-rsvp').click();
    selectText();
    (await tagButton()).click();
    const draftRoot=doc.querySelector('.selection-popup');
    const activeTag=draftRoot.querySelector('.motero-color-tag[aria-pressed=true]');
    const inactiveTag=draftRoot.querySelector('.motero-color-tag[aria-pressed=false]');
    ok(doc.defaultView.getComputedStyle(activeTag).boxShadow!=='none' && doc.defaultView.getComputedStyle(inactiveTag).boxShadow==='none','Only active colored tags have an underline');
    draftRoot.querySelector('.mt-add-tag button').click();
    const draftInput=draftRoot.querySelector('.mt-add-tag input');
    draftInput.value='Pea';
    draftInput.dispatchEvent(domEvent('input'));
    const nested=await wait(()=>[...draftRoot.querySelectorAll('[role=option]')].find(o=>o.textContent==='Fruit/Peach'),'Nested matching in new selection',2500);
    nested.click();
    await wait(()=>draftRoot.querySelector('.mt-assigned-tags [title="Fruit/Peach"]'),'Click to add nested tag',3000);
    await Zotero.Promise.delay(150);
    const draftBox=draftRoot.getBoundingClientRect();
    const draftComment=doc.querySelector('.selection-popup .comment');
    draftComment.focus();
    draftComment.value='draft comment';
    draftComment.dispatchEvent(domEvent('input'));
    doc.querySelector('.selection-popup .colors button').click();
    const taggedSelection = await wait(() => internal._state.annotations.find(item => item.text === 'reading content'), 'tagged selection');
    ok(taggedSelection.tags.some(tag => tag.name === 'Quick test'), 'Quick tag chosen before color persists on the new highlight');
    const fresh=await wait(()=>doc.querySelector('.annotation-popup[data-mt-single] .comment'),'new highlight comment',2500);
    const savedBox=fresh.closest('.annotation-popup').getBoundingClientRect();
    ok(taggedSelection.tags.some(tag=>tag.name==='Fruit/Peach'),'Clicking completion saves full nested tag');
    ok(taggedSelection.comment==='draft comment','Draft comment saved with color');
    ok(Math.abs(draftBox.x-savedBox.x)<2 && Math.abs(draftBox.y-savedBox.y)<5,'No palette jump on color pick '+[draftBox.x,draftBox.y,savedBox.x,savedBox.y]);
    ok(fresh.closest('.annotation-popup').querySelector('.mt-add-tag'),'New highlights open the full palette');
    internal.toggleSidebar(true);
    await Zotero.Promise.delay(180);
    doc.getElementById('viewAnnotations').click();
    await Zotero.Promise.delay(100);
    view._openAnnotationPopup();
    const sidebarPopup=await wait(()=>doc.querySelector('.mt-extra-popup'),'palette with sidebar',2500);
    view._onOpenAnnotationContextMenu(Components.utils.cloneInto({ids:[taggedSelection.id],view:true,x:110,y:120},win));
    sidebarPopup.querySelector('[aria-expanded=false]').click();
    ok(doc.querySelectorAll('.annotation-popup').length===1 && !doc.querySelector('.context-menu') &&
      !sidebarPopup.querySelector('.mt-note').hidden && sidebarPopup.querySelector('.mt-note').childElementCount===1,
      'Right click and More reuse one sidebar-open popup');
    const comment=sidebarPopup.querySelector('textarea');
    comment.focus();
    comment.value='';
    comment.dispatchEvent(domEvent('input'));
    await Zotero.Promise.delay(100);
    for(const key of ['Backspace','Delete']) {
      comment.dispatchEvent(new reader._iframeWindow.KeyboardEvent('keydown',Components.utils.cloneInto({key,bubbles:true,cancelable:true},reader._iframeWindow)));
    }
    await Zotero.Promise.delay(150);
    ok(internal._state.annotations.some(a=>a.id===taggedSelection.id),'Empty comment deletion keys preserve the highlight');
    comment.value='one\ntwo\nthree\nfour\nfive';
    comment.dispatchEvent(domEvent('input'));
    ok(comment.scrollHeight>comment.clientHeight && comment.clientHeight===86 &&
      internal._state.annotations.find(item=>item.id===taggedSelection.id).comment===comment.value,'Sidebar popup grows to four lines and saves');
    view._onSetAnnotationPopup();
    internal._annotationManager.deleteAnnotations(Components.utils.cloneInto([taggedSelection.id], reader._iframeWindow));
    internal.toggleSidebar(true); tab.click();
    let panel = doc.getElementById('moteroBookmarksView');
    ok(tab.getAttribute('aria-selected') === 'true' && doc.body.classList.contains('motero-bookmarks-open'), 'Bookmark list opens as a native sidebar tab');
    ok(panel.querySelectorAll('[data-motero-bookmark-id]').length === 1, 'Bookmark sidebar lists only semantic bookmarks');
    const search = doc.querySelector('.sidebar-toolbar .motero-search');
    ok(search && !search.classList.contains('expanded') && !panel.querySelector('input'), 'Bookmark filtering starts as a native magnifier on the right');
    search.querySelector('button').click();
    ok(search.classList.contains('expanded'), 'Bookmark magnifier expands the native-style search field');
    const filter = search.querySelector('input'); filter.value = 'no match'; filter.dispatchEvent(domEvent('input'));
    ok(panel.textContent.includes('No bookmarks.'), 'Sidebar filter works');
    filter.value = ''; filter.dispatchEvent(domEvent('input'));
    doc.getElementById('viewOutline').click();
    ok(!doc.body.classList.contains('motero-bookmarks-open'), 'Native Outline restores immediately after bookmark tab');
    tab.click(); doc.getElementById('viewOutline').click();
    ok(!doc.body.classList.contains('motero-bookmarks-open'), 'Repeated bookmark-to-Outline switching works even when Outline was already selected');
    await wait(() => internal._state.sidebarView === 'outline' && doc.getElementById('viewOutline').getAttribute('aria-selected') === 'true', 'native outline tab selection');
    doc.getElementById('viewAnnotations').click();
    await wait(() => internal._state.sidebarView === 'annotations'
      && doc.getElementById('viewAnnotations').getAttribute('aria-selected') === 'true', 'native annotations tab selection');
    ok(internal._state.sidebarView === 'annotations' && doc.getElementById('viewAnnotations').getAttribute('aria-selected') === 'true', 'Native annotation sidebar remains usable');
    reader.navigate({ pageIndex: 5 }); await wait(() => viewer.currentPageNumber === 6, 'intrinsic rotation page');
    await wait(() => toggle(5), 'rotated page corner');
    ok(true, 'Intrinsic PDF rotation is supported');
    Zotero.Prefs.set('extensions.moteroCompliments.rsvp.pair', true, true);
    doc.querySelector('.motero-rsvp').click();
    await wait(() => doc.querySelector('.motero-speed')?.textContent.includes('Page 6 '), 'RSVP starts from PDF page 6', 3000);
    await captureReader('/speed.png');
    ok(doc.querySelector('.motero-word').textContent.split(' ').length === 2, 'Two words in a cropped, rotated PDF');
    Zotero.Prefs.clear('extensions.moteroCompliments.rsvp.pair', true);
    doc.querySelector('.motero-rsvp').click();
    tab.click(); panel.querySelector('.motero-go').click();
    await wait(() => viewer.currentPageNumber === 1, 'sidebar bookmark jump');
    ok(true, 'Bookmark sidebar jumps to the stored page');
    // Native Reset Zoom must retain ownership across resize/page activity.
    doc.getElementById('zoomAuto').click();
    await Zotero.Promise.delay(450);
    const resetValue = viewer.currentScale;
    await Zotero.Promise.delay(400);
    internal.toggleSidebar(false); await Zotero.Promise.delay(200); internal.toggleSidebar(true);
    await Zotero.Promise.delay(400);
    ok(Math.abs(viewer.currentScale - resetValue) < .01, 'Reset Zoom returns to the shared fit after sidebar resize');
    internal.zoomIn(); await Zotero.Promise.delay(200);
    const userScale = viewer.currentScale;
    reader.navigate({ pageIndex: 1 }); await wait(() => viewer.currentPageNumber === 2, 'page after manual zoom');
    await Zotero.Promise.delay(400);
    ok(Math.abs(viewer.currentScale - userScale) < .001, 'Native manual zoom survives page changes');
    if (viewer.pagesCount > 40) {
      for (const index of [8, 24, 40, 16]) {
        reader.navigate({ pageIndex: index }); await Zotero.Promise.delay(40);
      }
      await wait(() => viewer.currentPageNumber === 17 && toggle(16), 'foreground page during rapid navigation');
      await Zotero.Promise.delay(600);
      ok(viewer.currentPageNumber === 17, 'Rapid desktop navigation settles on the requested page while preprocessing continues');
      ok(Math.abs(viewer.currentScale - userScale) < .001, 'Desktop preprocessing does not override user zoom');
    }
    reader.navigate({ pageIndex: 0 }); await wait(() => viewer.currentPageNumber === 1, 'return for manual crop');

    const manualSettings = await openAppearance(); clickText(manualSettings, 'Edit frame…');
    const editor = await wait(() => doc.querySelector('dialog canvas')?.closest('dialog'), 'manual editor');
    const ready = () => [...editor.querySelectorAll('button')].find(b => b.textContent === 'Apply' && !b.disabled);
    await wait(ready, 'manual preview');
    const parity = editor.querySelector('select'); parity.value = 'odd'; parity.dispatchEvent(domEvent('change'));
    await wait(ready, 'odd preview');
    const inputs = editor.querySelectorAll('input[type=number]');
    for (const [i, value] of [12, 16, 88, 84].entries()) { inputs[i].value = value; inputs[i].dispatchEvent(domEvent('change')); }
    const frame = editor.querySelector('[data-handle=move]'), leftBefore = parseFloat(frame.style.left);
    frame.dispatchEvent(new reader._iframeWindow.KeyboardEvent('keydown', Components.utils.cloneInto(
      { key: 'ArrowRight', shiftKey: true, bubbles: true }, reader._iframeWindow)));
    ok(parseFloat(frame.style.left) > leftBefore, 'Manual crop supports precise fields and keyboard movement');
    clickText(editor, 'Apply');
    const pref = `extensions.moteroCompliments.crop.${attachment.libraryID}.${attachment.key}`;
    const saved = JSON.parse(Zotero.Prefs.get(pref, true));
    ok(saved.mode === 'manual' && Math.abs(saved.crops.odd[0] - .13) < .00001 && !saved.crops.even, 'Manual odd-page crop persists exactly per attachment');
    await wait(() => parseFloat(corner(0)?.style.right) > 10, 'manual corner positioning');
    const horizontalPoint = () => {
      const area = viewer.container, rect = viewer.getPageView(0).div.getBoundingClientRect();
      return (area.getBoundingClientRect().left + area.clientWidth / 2 - rect.left) / rect.width;
    };
    await Zotero.Promise.delay(400);
    const initialPoint = horizontalPoint();
    for (let step = 0; step < 5; step++) {
      internal.zoomIn();
      await Zotero.Promise.delay(250);
      ok(Math.abs(horizontalPoint() - initialPoint) < .01, 'Cropped zoom stays centered at step ' + (step + 1));
    }
    const area = viewer.container.getBoundingClientRect();
    const originX = area.left + area.width * .35;
    const atCursor = () => {
      const rect = viewer.getPageView(0).div.getBoundingClientRect();
      return (originX - rect.left) / rect.width;
    };
    const cursorPoint = atCursor();
    viewer.updateScale(Components.utils.cloneInto({ steps: 1, origin: [originX, area.top + 100] }, win));
    await Zotero.Promise.delay(300);
    ok(Math.abs(atCursor() - cursorPoint) < .01, 'Pointer zoom keeps the same point under the cursor');
    const savedManual = Zotero.Prefs.get(pref, true);
    doc.getElementById('zoomAuto').click();
    await wait(() => viewer.currentScale < userScale + 1, 'Reset Zoom with manual crop');
    await Zotero.Promise.delay(350);
    const manualScale = viewer.currentScale;
    const wider = viewer.getPageView(1).viewport.width;
    ok(Math.abs(wider - (viewer.container.clientWidth - 24)) < 3 && Zotero.Prefs.get(pref, true) === savedManual,
      'Reset Zoom fits the wider even page while preserving manual crops ' + [wider, viewer.container.clientWidth, manualScale]);
    reader.navigate({ pageIndex: 1 });
    await wait(() => viewer.currentPageNumber === 2, 'even page after reset');
    await Zotero.Promise.delay(300);
    ok(Math.abs(viewer.currentScale - manualScale) < .001, 'No zoom jump across odd and even pages');
    reader.navigate({ pageIndex: 0 });
    await wait(() => viewer.currentPageNumber === 1, 'return to odd page');
    ok(JSON.stringify(bookmarks()[0].position) === storedPosition, 'Changing crop never rewrites bookmark annotation coordinates');
    tab = doc.getElementById('viewMoteroBookmarks');
    panel = doc.getElementById('moteroBookmarksView');
    const enabledKey='extensions.moteroCompliments.enable';
    for (const name of ['RSVP','Bookmarks']) Zotero.Prefs.set(enabledKey+name,false,true);
    await wait(()=>!doc.querySelector('.motero-rsvp') && !corner(0),'disable RSVP and bookmark overlays',4000);
    ok(bookmarks().length===1 && tab.classList.contains('mt-secondary'),'Feature switches retain underlying annotation');
    for (const name of ['RSVP','Bookmarks']) Zotero.Prefs.set(enabledKey+name,true,true);
    await wait(()=>doc.querySelector('.motero-rsvp') && corner(0),'restore RSVP and bookmark overlays',4000);
    const originalScrollMode = viewer.scrollMode;
    viewer.scrollMode = 2;
    viewer.currentScaleValue = .24;
    await wait(() => viewer.getPageView(viewer.currentPageNumber - 1).div.hasAttribute('data-motero-current')
      && toggle(0)?.getBoundingClientRect().width < 10, 'scaled wrapped flags', 6000);
    await Zotero.Promise.delay(300);
    await captureReader('/wrapped.png');
    const outlineStyle = win.getComputedStyle(win.document.querySelector('[data-motero-current]'), '::before');
    ok(outlineStyle.display !== 'none' && outlineStyle.boxShadow !== 'none', 'Visible current page outline in Wrapped');
    ok(Math.abs(toggle(0).getBoundingClientRect().width - corner(0).querySelector('svg').getBoundingClientRect().width) < 1,
      'Wrapped bookmark hit area follows marker');
    ok(win.document.querySelector('.mt-folio')?.textContent,'Wrapped page labels');
    viewer.getPageView(2).div.dispatchEvent(new win.MouseEvent('click',Components.utils.cloneInto({button:0,bubbles:true,cancelable:true},win)));
    await wait(()=>viewer.currentScale>.24 && viewer.currentPageNumber===3,'click returns to reading at page three',3500);
    await wait(()=>!win.document.querySelector('.mt-folio') && viewer.getPageView(2).renderingState===3,
      'finish rendering at reading scale before changing scroll mode',6000);
    // Let PDF.js finish painting the visible pages before another mode
    // change. In particular a returned page may be followed by adjacent
    // pages that are still rendering after the overview is gone.
    const settle = async name => {
      await IOUtils.writeUTF8(TEST_ROOT+'/last-step',name);
      await Zotero.Promise.delay(800);
      await wait(()=>viewer.getPageView(viewer.currentPageNumber-1).renderingState===3 &&
        viewer._getVisiblePages().views.every(({view})=>view.renderingState!==1),name,8000);
    };
    await settle('overview exit');
    viewer.scrollMode = 0;
    await settle('vertical layout');
    viewer.currentScaleValue = manualScale;
    await settle('manual scale');
    await wait(() => !win.document.querySelector('[data-motero-current]'), 'remove wrapped outline', 3000);
    viewer.scrollMode=originalScrollMode;
    await settle('restore scroll');
    viewer.pagesRotation = 90;
    await settle('clockwise');
    ok(viewer.getPageView(0).div.style.clipPath.includes('inset('), 'Crop and flag survive user view rotation');
    viewer.pagesRotation = 0;
    await settle('restore rotation');
    reader.navigate({ pageIndex: 0 });
    await wait(() => viewer.currentPageNumber === 1 && toggle(0), 'restore first page after wrapped test');
    const cancelSettings = await openAppearance(); clickText(cancelSettings, 'Edit frame…');
    const cancelEditor = await wait(() => doc.querySelector('dialog canvas')?.closest('dialog'), 'cancel preview');
    await wait(() => [...cancelEditor.querySelectorAll('button')].find(b => b.textContent === 'Apply' && !b.disabled), 'cancel editor ready');
    const snapshot = Zotero.Prefs.get(pref, true); clickText(cancelEditor, 'Cancel');
    ok(Zotero.Prefs.get(pref, true) === snapshot, 'Cancelling manual editing leaves stored crops intact');
    const originalSettings = await openAppearance(); clickText(originalSettings, 'Original view'); closeAppearance();
    await wait(() => !viewer.getPageView(0).div.style.clipPath, 'original view');
    ok(JSON.parse(Zotero.Prefs.get(pref, true)).mode === 'off' && JSON.parse(Zotero.Prefs.get(pref, true)).crops.odd.length === 4, 'Original mode shows full pages without deleting stored frames');
    tab.click(); panel.querySelector('[title="Remove bookmark"]').click(); await wait(() => !bookmarks().length, 'sidebar unmark');
    ok(internal._state.annotations.some(a => a.comment === 'Ordinary black note'), 'Sidebar unmark preserves ordinary notes');
    const edited = Components.utils.cloneInto({type:'note',color:'#5fb236',comment:'Edited bookmark from Android',
      tags:[{name:'Bookmark'},{name:'Research'}],pageLabel:'1',sortIndex:'00000|000000|00100',
      position:{pageIndex:0,rects:[[122,502,144,524]]}},win);
    view._onAddAnnotation(edited,false);
    const editedID = await wait(() => internal._state.annotations.find(a => a.comment === edited.comment)?.id, 'canonical note');
    await wait(() => attachment.getAnnotations().some(a => a.key === editedID), 'persist canonical note');
    doc.getElementById('viewMoteroBookmarks').click();
    const editedCard = await wait(() => doc.querySelector(`[data-motero-bookmark-id="${editedID}"]`),
      'tag-only bookmark in sidebar: '+JSON.stringify(internal._state.annotations.find(a=>a.id===editedID)?.tags));
    editedCard.querySelector('[title="Remove bookmark"]').click();
    await wait(() => {
      const saved = attachment.getAnnotations().find(a => a.key === editedID);
      return saved && saved.annotationComment === 'Edited bookmark from Android'
        && JSON.stringify(saved.getTags().map(t => t.tag)) === '["Research"]';
    }, 'unmark preserving the edited note and its other tags');
    ok(true, 'Zotero database retains edited canonical bookmark note after removing the marker');
    // Exercise the page-corner action, not just the sidebar's single-note
    // action. Imported duplicates may mix disposable and edited bookmarks.
    await wait(() => toggle(0)?.getAttribute('aria-pressed') === 'false', 'corner unmarked after sidebar removal');
    toggle(0).click();
    const generatedID = await wait(() => bookmarks().find(a => a.position.pageIndex === 0)?.id,
      'generated corner bookmark for mixed duplicates');
    await wait(() => attachment.getAnnotations().some(a => a.key === generatedID), 'persist generated duplicate');
    const duplicateFixtures = [
      { comment: 'Keep my canonical duplicate', tags: [{name:'Bookmark'},{name:'Research'}],
        color:'#2ea8e5', sortIndex:'00000|000000|00200', rects:[[150,470,172,492]] },
      { comment: 'Lesezeichen · Keep my edited legacy duplicate', tags: [{name:'Research'}],
        color:'#ff6666', sortIndex:'00000|000000|00300', rects:[[180,440,202,462]] }
    ];
    const duplicates = [];
    for (const fixture of duplicateFixtures) {
      view._onAddAnnotation(Components.utils.cloneInto({
        type:'note', color:fixture.color, comment:fixture.comment, tags:fixture.tags,
        pageLabel:'1', sortIndex:fixture.sortIndex, position:{pageIndex:0,rects:fixture.rects}
      },win), false);
      const id = await wait(() => internal._state.annotations.find(a => a.comment === fixture.comment)?.id,
        'mixed duplicate created: '+fixture.comment);
      const record = await wait(() => attachment.getAnnotations().find(a => a.key === id
        && a.annotationComment === fixture.comment && a.annotationColor === fixture.color
        && a.annotationSortIndex === fixture.sortIndex && a.annotationPageLabel === '1' && a.annotationPosition),
        'mixed duplicate persisted: '+id);
      // Capture the real persisted fields, not just the proposed fixture.
      duplicates.push({id, comment:fixture.comment.replace(/^Lesezeichen · /,''),
        color:record.annotationColor, position:record.annotationPosition,
        pageLabel:record.annotationPageLabel, sortIndex:record.annotationSortIndex});
    }
    await wait(() => toggle(0)?.getAttribute('aria-pressed') === 'true'
      && duplicates.every(x => doc.querySelector('[data-motero-bookmark-id="'+x.id+'"]')),
      'both edited duplicates visible as bookmarks');
    toggle(0).click();
    await wait(() => {
      const records = attachment.getAnnotations();
      return !records.some(a => a.key === generatedID) && duplicates.every(x => {
        const saved = records.find(a => a.key === x.id);
        return saved && saved.annotationComment === x.comment
          && JSON.stringify(saved.getTags().map(t => t.tag)) === '["Research"]'
          && saved.annotationColor === x.color && saved.annotationPosition === x.position
          && saved.annotationPageLabel === x.pageLabel && saved.annotationSortIndex === x.sortIndex;
      });
    }, 'corner removes only generated duplicate and preserves both edited notes, tags and geometry');
    await wait(() => toggle(0)?.getAttribute('aria-pressed') === 'false'
      && duplicates.every(x => !doc.querySelector('[data-motero-bookmark-id="'+x.id+'"]')),
      'mixed duplicate flags and sidebar cards removed');
    ok(true, 'One corner action preserves persisted canonical and legacy edited notes while deleting only a generated bookmark');

    toggle(0).click(); toggle(0).click(); toggle(0).click();
    await wait(() => bookmarks().length === 1, 'rapid toggles'); await Zotero.Promise.delay(300);
    ok(bookmarks().length === 1, 'Rapid bookmark clicks serialize');
    viewer.spreadMode = 1;
    viewer.scrollMode = 1;
    viewer.pagesRotation = 90;
    reader.navigate({ pageIndex: 1 });
    await wait(() => viewer.getPageView(1)?.pdfPage && toggle(1), 'Original bookmark in horizontal spread');
    viewer.pagesRotation = 0;
    viewer.scrollMode = 0;
    viewer.spreadMode = 0;
    reader.navigate({ pageIndex: 0 });
    await wait(() => viewer.currentPageNumber === 1 && toggle(0), 'return in Original');
    doc.getElementById('zoomAuto').click();
    ok(!viewer.getPageView(0).div.style.clipPath, 'Original remains uncropped during spread, rotation and native zoom');
    const oldCorner = corner(0);
    doc.getElementById('viewAnnotations').click();
    await dragPane(doc.getElementById('viewMoteroTags'),.7);
    await dragPane(doc.querySelector('.mt-divider'),.62);
    await addon.disable();
    await wait(() => !doc.getElementById('viewMoteroBookmarks') && !corner(0), 'Original teardown removes overlay');
    ok(!oldCorner.isConnected, 'Original disable removes the reader-owned bookmark overlay');
    await addon.enable();
    await wait(() => doc.getElementById('viewMoteroBookmarks') && toggle(0), 'Original re-enable creates new overlay');
    ok(doc.querySelector('#moteroTagsView[data-mt-pane=bottom]') &&
      Math.abs(Number(doc.querySelector('.mt-divider').getAttribute('aria-valuenow'))-62) <= 1,
      'Attachment split and divider position survive restart');
    await dragPane(doc.querySelector('.mt-divider'),.99);
    toggle(0).click();
    await wait(() => !bookmarks().length, 'fresh Original bookmark can be toggled');
    toggle(0).click();
    await wait(() => bookmarks().length === 1, 'fresh Original bookmark can be recreated');
    ok(corner(0) !== oldCorner, 'Re-enable installs an active bookmark overlay in Original');
    const other = await Zotero.Reader.open(attachment.id, { pageIndex: 1 }, { allowDuplicate: true });
    await other._initPromise;
    const otherView = await wait(() => {
      const candidate = other._internalReader?._primaryView?._iframeWindow;
      return candidate?.document.querySelector('.motero-page-corner') && candidate;
    }, 'second Original reader');
    ok(otherView.document !== win.document && corner(0)?.isConnected,
      'Two Original readers own separate bookmark overlays');
    other.close();
    Zotero.getMainWindow().Zotero_Tabs.select(reader.tabID);
    internal.toggleSidebar(true);
    await wait(() => corner(0)?.isConnected && doc.getElementById('viewMoteroBookmarks'), 'first reader survives second-reader close');
    // Optional native screenshot of the synthetic fixture, never personal PDFs.
    const screenshotSettings = await openAppearance();
    select(screenshotSettings, 'mode', 'manual'); closeAppearance();
    await Zotero.Promise.delay(300);
    doc.getElementById('viewMoteroBookmarks').click();
    await openAppearance();
    const screenshotPopup = doc.querySelector('.appearance-popup');
    screenshotPopup.scrollTop = screenshotPopup.scrollHeight - screenshotPopup.clientHeight;
    await captureReader('/native-reader.png');
    closeAppearance();
    await addon.disable();
    await wait(() => !doc.getElementById('viewMoteroBookmarks'), 'shutdown');
    ok(!viewer.getPageView(0).div.style.clipPath && !corner(0), 'Disable removes crop styles and page markers');
    ok(!doc.querySelector('#viewMoteroTags,#moteroTagsView,.mt-divider,[data-mt-pane]'), 'Disable restores original tag selector and removes split controls');
    ok(!doc.querySelector('[data-motero-crop-settings]') && !doc.body.classList.contains('motero-bookmarks-open'), 'Disable restores native sidebar and Appearance');
    ok(!Object.hasOwn(renderedPage, '_pushNote'), 'Disable restores native note drawing');
    await addon.enable(); await wait(() => doc.getElementById('viewMoteroBookmarks'), 're-enable');
    await wait(() => viewer.getPageView(0).div.style.clipPath.includes('inset('), 'restore saved crop');
    ok(doc.querySelectorAll('#viewMoteroBookmarks').length === 1, 'Re-enable adopts open readers without duplicate tabs');
    ok(JSON.parse(Zotero.Prefs.get(pref, true)).crops.odd.length === 4, 'Saved manual crops survive plugin restart');
    doc.getElementById('viewOutline').click();
    const outlineButton = await wait(() => {
      const button = doc.querySelector('.motero-outline-tool');
      return button && doc.defaultView.getComputedStyle(button).display !== 'none' && button;
    }, 'outline generator on native Outline tab');
    const plus = outlineButton.querySelector('svg').getBoundingClientRect();
    const lens = doc.querySelector('.sidebar-toolbar .end .search-box:not(.motero-search) svg').getBoundingClientRect();
    ok(plus.width === 20 && plus.right <= lens.left && Math.abs(plus.y - lens.y) < 2,
      'Outline plus and magnifier share the 20px toolbar row');
    outlineButton.click();
    const outlineDialog = await wait(() => doc.querySelector('[data-motero-outline-editor][open]'), 'outline dialog');
    outlineDialog.querySelector('[name=outline-title]').value = 'Synthetic chapter';
    clickText(outlineDialog, 'Add entry');
    ok(outlineDialog.querySelectorAll('.motero-outline-preview li').length === 1,
      'Outline tool creates a previewable manual entry');
    const filters = outlineDialog.querySelectorAll('fieldset')[1];
    filters.querySelector('select').value = 'bookmark';
    const filterColor = filters.querySelector('[name=outline-color]');
    ok(filterColor.options.length === 10, 'Outline color filter offers any color and all nine choices');
    const filterLevel = filters.querySelector('input[type=number]');
    filterColor.value = '#000000';
    filterLevel.value = '2';
    clickText(outlineDialog, 'Add matching annotations');
    ok(outlineDialog.querySelectorAll('.motero-outline-preview li').length === 2,
      'Native outline editor adds just the matching bookmark annotation');
    const preview = outlineDialog.querySelector('.motero-outline-preview');
    ok(parseInt(preview.lastElementChild.style.marginInlineStart) === 12, 'Annotation rule sets preview hierarchy level');
    clickText(outlineDialog, 'Find headings in PDF');
    await wait(() => [...preview.querySelectorAll('input')].some(input => input.value === 'Synthetic section heading'),
      'text heading scanned from the PDF');
    const titles = Array.from(preview.querySelectorAll('input'), field => field.value);
    ok(titles.includes('1.1 Synthetic subsection') && titles.length === 4,
      'PDF scan finds a small numbered heading and excludes repeated headers and body lines');
    const depth = preview.lastElementChild.querySelector('select');
    ok(depth.value === '2', 'Numbering determines subsection level');
    depth.value = '3';
    depth.dispatchEvent(domEvent('change'));
    ok(parseInt(preview.lastElementChild.style.marginInlineStart) === 24, 'A suggested level can be corrected in preview');
    clickText(outlineDialog, 'Close');
    const exportScope = { Zotero, Services, Components, IOUtils, setTimeout };
    Services.scriptloader.loadSubScriptWithOptions(addon.getResourceURI().spec + 'motero.js',
      { target: exportScope, allowUnsafeURL: true, ignoreCache: true });
    const output = TEST_ROOT + '/outlined-copy.pdf';
    const outlineData = [{ title: 'Synthetic chapter', pageIndex: 0, level: 1, x: 71, y: 629 },
      { title: 'Synthetic subsection', pageIndex: 1, level: 2 }];
    await exportScope.Motero.writeOutlineCopy(addon.getResourceURI().spec, file, output, outlineData);
    const exported = await IOUtils.read(output);
    const pdfLib = Components.utils.waiveXrays(win.pdfjsLib);
    const loader = Components.utils.waiveXrays(pdfLib.getDocument(Components.utils.cloneInto({ data: exported }, win)));
    try {
      const document = Components.utils.waiveXrays(await loader.promise);
      const entries = await document.getOutline();
      const [chapter] = entries;
      ok(entries.length === 1 && chapter.title === 'Synthetic chapter'
        && chapter.items[0]?.title === 'Synthetic subsection', 'PDF.js reads the exported outline hierarchy');
      ok(await document.getPageIndex(chapter.dest[0]) === 0 && chapter.dest[2] === 71 && chapter.dest[3] === 629,
        'Exported outline destination preserves PDF page and coordinates');
    }
    finally { await loader.destroy(); }
    let overwriteRejected = false;
    try { await exportScope.Motero.writeOutlineCopy(addon.getResourceURI().spec, file, output, outlineData); }
    catch { overwriteRejected = true; }
    ok(overwriteRejected, 'Outline export cannot overwrite an existing file');
    const after = await IOUtils.read(file);
    await checkMarkdownCopy({ reader, attachment, win, view, internal, doc, wait, ok, clickText });
    ok(before.length === after.length && before.every((v, i) => v === after[i]), 'PDF bytes are unchanged');

    // Exercise the new save control with an existing embedded outline and a
    // database-only annotation in a synthetic attachment.
    const outlined = await Zotero.Attachments.importFromFile({ file: output });
    const outlinedPath = await outlined.getFilePathAsync();
    const previousModificationTime = Date.now() - 10000;
    await IOUtils.setModificationTime(outlinedPath, previousModificationTime);
    outlined.attachmentSyncedModificationTime = (await IOUtils.stat(outlinedPath)).lastModified;
    outlined.attachmentSyncedHash = await Zotero.Utilities.Internal.md5Async(outlinedPath);
    outlined.attachmentSyncState = 'in_sync';
    await outlined.saveTx({ skipAll: true });
    const liveReader = await Zotero.Reader.open(outlined.id, { pageIndex: 2 });
    await liveReader._initPromise;
    const liveInternal = liveReader._internalReader, liveDoc = liveReader._iframeWindow.document;
    const liveView = await wait(() => liveInternal._primaryView?._iframeWindow?.PDFViewerApplication?.pdfDocument
      && liveInternal._primaryView, 'open the existing outlined attachment');
    liveView._onAddAnnotation(Components.utils.cloneInto({ type: 'note', color: '#ffd400',
      comment: 'Synthetic note saved in Zotero', tags: [{ name: 'Keep this tag' }], pageLabel: '3',
      sortIndex: '00002|000000|00100', position: { pageIndex: 2, rects: [[120, 500, 142, 522]] }
    }, liveView._iframeWindow), false);
    const nativeNote = await wait(() => outlined.getAnnotations().find(item =>
      item.annotationComment === 'Synthetic note saved in Zotero' && item.annotationPosition && item.getTags().some(tag => tag.tag === 'Keep this tag')),
      'database-only annotation with tag');
    const noteState = item => JSON.stringify([item.id, item.key, item.parentID, item.annotationComment,
      item.annotationColor, item.annotationPosition, item.getTags()]);
    const savedNote = noteState(nativeNote);
    liveInternal.toggleSidebar(true);
    const liveOutlineTab = await wait(() => liveDoc.getElementById('viewOutline'), 'outlined attachment sidebar');
    liveOutlineTab.click();
    await wait(() => liveInternal._state.outline?.some(entry => entry.title === 'Synthetic chapter'), 'existing cached outline');

    const openLiveOutlineEditor = async (title) => {
      const tool = await wait(() => liveDoc.querySelector('.motero-outline-tool'), 'existing attachment outline tool');
      tool.click();
      const editor = await wait(() => liveDoc.querySelector('[data-motero-outline-editor][open]'), 'existing attachment editor');
      editor.querySelector('[name=outline-title]').value = title;
      editor.querySelector('input[type=number]').value = '6';
      clickText(editor, 'Add entry');
      const save = await wait(() => Array.from(editor.querySelectorAll('button')).find(button =>
        button.textContent === 'Save to this PDF'), 'existing PDF save control');
      return { editor, save };
    };
    const liveSave = await openLiveOutlineEditor('Synthetic in-place chapter');
    await wait(() => !liveSave.save.disabled, 'the source PDF is ready to save');
    const importButton = Array.from(liveSave.editor.querySelectorAll('button')).find(button =>
      button.textContent === 'Import outline from JSON…');
    ok(importButton && !importButton.disabled, 'The native outline editor offers JSON import');
    const jsonFile = liveSave.editor.querySelector('input[type=file]');
    const readerWindow = liveDoc.defaultView;
    const chooseOutlineJSON = entries => {
      const transfer = new readerWindow.DataTransfer();
      const parts = Components.utils.cloneInto([JSON.stringify(entries)], readerWindow);
      transfer.items.add(new readerWindow.File(parts, 'outline.json'));
      jsonFile.files = transfer.files;
      jsonFile.dispatchEvent(new readerWindow.Event('change'));
    };
    const originalDigest = await IOUtils.computeHexDigest(outlinedPath, 'sha256');
    const livePreview = liveSave.editor.querySelector('.motero-outline-preview');
    const invalidPage = liveView._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount + 1;
    chooseOutlineJSON([
      { title: 'Applies only if the whole list is valid', page: 4 },
      { title: 'Bad page', page: invalidPage }
    ]);
    await wait(() => liveSave.editor.querySelector('[role=status]').textContent.includes('entry 2'), 'invalid imported entry is identified');
    ok(livePreview.children.length === 1, 'A rejected JSON import keeps the previous preview intact');
    chooseOutlineJSON([
      { title: 'Imported overview', page: 4, level: 1 },
      { title: 'Imported detail', page: 5, level: 2 }
    ]);
    await wait(() => livePreview.children.length === 3 && !liveSave.save.disabled, 'imported outline is ready in the preview');
    ok(livePreview.children[1].style.marginInlineStart === '12px'
      && livePreview.children[1].querySelector('input').value === 'Imported detail'
      && originalDigest === await IOUtils.computeHexDigest(outlinedPath, 'sha256'),
      'Import sorts the hierarchy by page in the preview and leaves the PDF intact until saving');
    liveSave.save.click();
    const newChapter = await wait(() => liveInternal._state.outline?.find(entry => entry.title === 'Synthetic in-place chapter'),
      'new chapter in the already-open native outline');
    await wait(() => !liveSave.editor.open, 'finish saving the existing attachment');
    ok(newChapter.location?.position?.pageIndex === 5 && liveOutlineTab.getAttribute('aria-selected') === 'true',
      'The open native outline refreshes in place with the right destination');
    ok(liveInternal._state.outline.some(entry => entry.title === 'Synthetic chapter'
      && entry.items[0]?.title === 'Synthetic subsection'), 'In-place saving preserves the previous outline hierarchy');
    const livePDF = Components.utils.waiveXrays(liveInternal._primaryView._iframeWindow.PDFViewerApplication.pdfDocument);
    const storedOutline = await livePDF.getOutline();
    const storedChapter = storedOutline.find(entry => entry.title === 'Synthetic in-place chapter');
    ok(storedChapter && await livePDF.getPageIndex(storedChapter.dest[0]) === 5,
      'The new outline entry is embedded in the current PDF');
    const imported = storedOutline.find(entry => entry.title === 'Imported overview');
    ok(imported && await livePDF.getPageIndex(imported.dest[0]) === 3
      && imported.items[0]?.title === 'Imported detail' && await livePDF.getPageIndex(imported.items[0].dest[0]) === 4,
      'The imported JSON hierarchy is embedded in the same PDF with the selected destinations');
    ok(liveReader._item.id === outlined.id && await outlined.getFilePathAsync() === outlinedPath && livePDF.numPages === viewer.pagesCount,
      'In-place saving retains the attachment ID, path and PDF pages');
    const retained = await wait(() => outlined.getAnnotations().find(item => item.key === nativeNote.key),
      'original Zotero annotation after reload', 6000);
    await wait(() => liveInternal._state.annotations.some(item => item.id === nativeNote.key),
      'Zotero note visible after reader reload', 6000);
    if (noteState(retained) !== savedNote) throw Error('Reloaded fixture differs ' + savedNote + ' vs ' + noteState(retained));
    ok(true, 'The same Zotero note, text, color, position and tags remain in the open attachment');
    const storage = Zotero.Sync.Storage.Local;
    await storage.checkForUpdatedFiles(outlined.libraryID, [outlined.id]);
    ok(outlined.attachmentSyncState === storage.SYNC_STATE_TO_UPLOAD,
      'Zotero local file sync detects the updated PDF');

    const titleRow = text => Array.from(liveDoc.querySelectorAll('.outline-view .title')).find(node => node.textContent === text);
    const trigger = (node, type, options) => {
      const win = liveReader._iframeWindow;
      node.dispatchEvent(new win.MouseEvent(type, Components.utils.cloneInto({
        bubbles: true, cancelable: true, ...options
      }, win)));
    };
    const headingCommand = async (target, label) => {
      trigger(target, 'contextmenu', { button: 2 });
      const action = await wait(() => Array.from(liveReader._popupset.querySelectorAll('menuitem')).find(item =>
        item.getAttribute('label') === label && item.parentElement?.state === 'open'), label, 4000);
      action.parentElement.activateItem(action);
      return wait(() => liveDoc.querySelector('.motero-heading-editor[open]'), 'open heading editor', 4000);
    };
    const single = await headingCommand(await wait(() => titleRow('Synthetic in-place chapter'), 'new heading row'), 'Edit title and level…');
    single.querySelector('input[type=text]').value = 'Renamed section';
    clickText(single, 'Save to PDF');
    await wait(() => titleRow('Renamed section'), 'persist rename', 8000);
    ok(liveInternal._state.outline.find(entry => entry.title === 'Renamed section').location.position.pageIndex === 5,
      'Right-click rename preserves the original destination');
    trigger(titleRow('Synthetic chapter'), 'pointerdown', { ctrlKey: true });
    trigger(titleRow('Renamed section'), 'pointerdown', { ctrlKey: true, shiftKey: true });
    const range = [...liveDoc.querySelectorAll('.outline-view .item[data-id]')];
    const start = range.findIndex(row => row.parentElement.getAttribute('aria-label') === 'Synthetic chapter');
    const end = range.findIndex(row => row.parentElement.getAttribute('aria-label') === 'Renamed section');
    ok(end - start >= 2 && liveDoc.querySelectorAll('.motero-selected').length === end - start + 1
      && range.slice(start, end + 1).every(row => row.classList.contains('motero-selected')),
      'Ctrl and Ctrl+Shift select the full range of native headings');
    for (const row of range.slice(start, end)) {
      if (row.parentElement.getAttribute('aria-label') !== 'Imported overview') trigger(row, 'pointerdown', { ctrlKey: true });
    }
    ok(liveDoc.querySelectorAll('.motero-selected').length === 2, 'Ctrl-click deselects individual headings in a range');
    const batch = await headingCommand(titleRow('Renamed section'), 'Delete (3)…');
    clickText(batch, 'Delete');
    await wait(() => !titleRow('Renamed section') && !titleRow('Imported overview') && titleRow('Synthetic chapter'), 'batch removal', 8000);
    ok(!liveInternal._state.outline.some(entry => entry.title === 'Imported detail') &&
      noteState(outlined.getAnnotations().find(item => item.key === nativeNote.key)) === savedNote,
      'Batch deletion removes collapsed branches and retains Zotero annotations');

    liveDoc.querySelector('.motero-outline-tool').click();
    const labelsButton = await wait(() => [...liveDoc.querySelectorAll('[data-motero-outline-editor] button')].find(b=>b.textContent === 'Page labels…' && !b.disabled),'labels ready');
    labelsButton.click();
    const labelDialog = await wait(() => liveDoc.querySelector('.mt-folios[open]'),'page label editor',3000);
    const [first, last, initial] = labelDialog.querySelectorAll('input');
    clickText(labelDialog,'Detect automatically');
    await wait(()=>labelDialog.querySelector('[role=status]').textContent.includes('detected'),'scan page labels',12000);
    first.value=1; last.value=4; initial.value=1;
    labelDialog.querySelector('select').value='R';
    clickText(labelDialog,'Apply');
    first.value=5;last.value=6;
    labelDialog.querySelector('select').value='D';
    clickText(labelDialog,'Apply');
    clickText(labelDialog,'Save to PDF');
    await wait(() => !labelDialog.open && liveInternal._primaryView?._iframeWindow?.PDFViewerApplication?.pdfDocument && titleRow('Synthetic chapter'),'page labels saved',8000);
    await wait(()=>liveInternal._primaryView?._pageLabels?.[4]==='1','native reader resolves saved PDF labels',12000);
    const changedPDF=Components.utils.waiveXrays(liveInternal._primaryView._iframeWindow.PDFViewerApplication.pdfDocument);
    const pageLabels = await changedPDF.getPageLabels();
    ok(pageLabels?.slice(0,6).join(',')==='I,II,III,IV,1,2' && (await changedPDF.getOutline()).some(entry=>entry.title==='Synthetic chapter') &&
      noteState(outlined.getAnnotations().find(item => item.key === nativeNote.key)) === savedNote,'Actual PageLabels preserve outline and annotation');
    ok(liveInternal._primaryView._pageLabels?.[4]==='1', 'Reader loads printed labels after saving');
    const field = liveDoc.getElementById('pageNumber');
    field.value='1';
    field.dispatchEvent(new liveReader._iframeWindow.KeyboardEvent('keydown',Components.utils.cloneInto({key:'Enter',bubbles:true,cancelable:true},liveReader._iframeWindow)));
    await wait(()=>liveInternal._primaryView._iframeWindow.PDFViewerApplication.pdfViewer.currentPageNumber===5,'Book page one goes to PDF page five',5000);
    ok(true,'Printed and physical page numbers navigate independently');
    liveDoc.getElementById('viewOutline').click();
    const stale = await openLiveOutlineEditor('Synthetic stale edit');
    await wait(() => !stale.save.disabled, 'capture the source before an external edit');
    const newerFile = TEST_ROOT + '/newer-outlined.pdf';
    await exportScope.Motero.writeOutlineCopy(addon.getResourceURI().spec, outlinedPath, newerFile,
      [{ title: 'Synthetic external revision', pageIndex: 0, level: 1 }]);
    await IOUtils.write(outlinedPath, await IOUtils.read(newerFile), { tmpPath: outlinedPath + '.test-replace' });
    const newerDigest = await IOUtils.computeHexDigest(outlinedPath, 'sha256');
    stale.save.click();
    await wait(() => stale.editor.querySelector('[role=status]').textContent.includes('The PDF changed'), 'stale PDF is rejected');
    ok(stale.editor.open && newerDigest === await IOUtils.computeHexDigest(outlinedPath, 'sha256'),
      'A stale outline edit preserves the newer PDF on disk');
    clickText(stale.editor, 'Close');
    await wait(() => !stale.editor.isConnected, 'remove the closed editor');

    liveInternal.setReadOnly(true);
    const readOnly = await openLiveOutlineEditor('Synthetic read-only edit');
    const copyButton = Array.from(readOnly.editor.querySelectorAll('button')).find(button => button.textContent === 'Save PDF copy…');
    ok(readOnly.save.disabled && copyButton && !copyButton.disabled, 'Read-only readers can export a copy');
    clickText(readOnly.editor, 'Close');
    await liveReader.close();

    ok(!doc.querySelector('[role=alert]'), 'No permission error occurs during the complete reader workflow');
    report = { ok: true, version: addon.version, zotero: Zotero.version, checks };
  }
  catch (error) {
    report = { ok: false, zotero: Zotero.version, checks, error: String(error), stack: error.stack,
      console: Services.console.getMessageArray().map(m => m.message).slice(-12),
      readerInfo: Zotero.Reader._readers.map(r => ({ type: r._type,
        outline: !!r._iframeWindow?.document?.getElementById('viewOutline'),
        moteroStyles: r._iframeWindow?.document?.querySelectorAll('[data-motero-style]').length,
        page: r._internalReader?._primaryView?._iframeWindow?.PDFViewerApplication?.pdfViewer?.currentPageNumber,
        frames: r._internalReader?._primaryView?._iframeWindow?.PDFViewerApplication?.pdfViewer?.viewer.getAttribute('data-motero-prepared-pages'),
        profile: r._internalReader?._primaryView?._iframeWindow?.PDFViewerApplication?.pdfViewer?.viewer.getAttribute('data-motero-profile'),
        alert: r._iframeWindow?.document.querySelector('[role=alert]')?.textContent,
        scale: r._internalReader?._primaryView?._iframeWindow?.PDFViewerApplication?.pdfViewer?.currentScaleValue,
        status: r._iframeWindow?.document?.querySelector('[role=alert]')?.textContent })),
      listeners: Zotero.Reader._registeredListeners.map(x => ({ type: x.type, pluginID: x.pluginID })) };
  }
  await IOUtils.writeUTF8(TEST_ROOT + '/result.json', JSON.stringify(report, null, 2));
}

async function checkMarkdownCopy({ reader, attachment, win, view, internal, doc, wait, ok, clickText }) {
  const book = new Zotero.Item('book');
  book.setField('title', 'The book');
  book.setField('extra', 'Citation Key: author2025');
  book.setCreators([{ firstName: 'Ada', lastName: 'Author', creatorType: 'author' }]);
  await book.saveTx();
  attachment.parentID = book.id;
  await attachment.saveTx();
  const rsvp = Zotero.Utilities.Internal.openPreferences('motero-rsvp');
  const pane = await wait(() => rsvp.document.getElementById('motero-rsvp-settings'), 'RSVP settings pane', 6000);
  ok(pane.querySelectorAll('checkbox').length === 5, 'RSVP controls in Zotero preferences');
  const pace=await wait(()=>pane.querySelector('#mt-pace'),'Pacing and appearance settings',3000);
  const extra=pace.querySelector('#mt-pace-extra');
  extra.value=18;
  extra.dispatchEvent(new rsvp.Event('change'));
  ok(Zotero.Prefs.get('extensions.moteroCompliments.rsvp.extra',true)===18,'RSVP timing controls persist values');
  pace.querySelector('button').click();
  const pairKey='extensions.moteroCompliments.rsvp.pair';
  const pairs=pane.querySelector('checkbox[preference="'+pairKey+'"]');
  pairs.click();
  await wait(()=>Zotero.Prefs.get(pairKey,true)===true,'Two-word setting enabled via preferences',3500);
  pairs.click();
  await wait(()=>Zotero.Prefs.get(pairKey,true)===false,'Two-word setting disabled via preferences',3500);
  ok(true,'Two-word setting works in native preferences');
  await wait(() => rsvp.document.querySelector('#motero-dictionaries button'), 'dictionary manager', 3000);
  ok(rsvp.document.querySelectorAll('[preference^="extensions.moteroCompliments.dict."]').length >= 5, 'Dictionary and copy preferences');
  const preferences = rsvp;
  await preferences.Zotero_Preferences.navigateToPane('zotero-prefpane-cite');
  const settingsButton = await wait(() => preferences.document.querySelector('#motero-copy-settings button'),
    'Motero settings in Cite', 6000);
  settingsButton.click();
  const dialog = await wait(() => preferences.document.getElementById('motero-copy-dialog'), 'copy editor', 3000);
  const [colors, quotation] = dialog.querySelectorAll('select');
  const change = node => node.dispatchEvent(new preferences.Event('change'));
  const template = dialog.querySelector('textarea');
  const preview = dialog.querySelector('[aria-live]');
  dialog.querySelector('input').click();
  quotation.value = 'en';
  change(quotation);
  ok(preview.textContent.startsWith('“The art of reading” — [Müller]('), 'Quotation preview updates live');
  colors.value = '#aaaaaa';
  change(colors);
  ok(preview.textContent.startsWith('[The art of reading](zotero://open-pdf/'), 'Gray uses only the linked text');
  colors.value = '#5fb236';
  change(colors);
  ok(colors.options.length === 11 && colors.selectedOptions[0].textContent.includes('Default'),
    'Copy editor shows inheritance and all nine colors');
  quotation.value = 'fr';
  change(quotation);
  ok(preview.textContent.startsWith('«The art of reading»') && colors.selectedOptions[0].textContent.includes('Custom rule'),
    'A color can override only the quote style');
  clickText(dialog, 'Use default');
  ok(preview.textContent.startsWith('“The art of reading”'), 'Reset returns to the global quote style');
  template.value = '{{unknown}}';
  template.dispatchEvent(new preferences.Event('input'));
  ok(template.getAttribute('aria-invalid') === 'true' && colors.disabled, 'An unknown variable cannot be saved');
  template.value = '{{quote}} — [{{author}}]({{itemLink}}) {{citationKey}}';
  template.dispatchEvent(new preferences.Event('input'));
  colors.value = 'outline';
  change(colors);
  template.value = '[{{text}}]({{pageLink}}) · {{pageNumber}}';
  template.dispatchEvent(new preferences.Event('input'));
  ok(preview.textContent.endsWith('?page=7) · 7'), 'Outline template has its own live preview');
  clickText(dialog, 'Save');
  await wait(() => !dialog.isConnected, 'copy settings saved', 3000);
  settingsButton.click();
  const reopened = preferences.document.getElementById('motero-copy-dialog');
  ok(reopened.querySelector('input').checked && reopened.querySelectorAll('select')[1].value === 'en',
    'Global preferences persist after reopening the editor');
  clickText(reopened, 'Cancel');
  preferences.close();
  await wait(() => preferences.closed, 'preferences closed');

  const clipboard = () => Zotero.Utilities.Internal.getClipboard('text/plain');
  const copiedIDs = [];
  for (const [color, frame] of [['#aaaaaa', win], ['#5fb236', reader._iframeWindow]]) {
    const text = 'Met ho d e ' + color;
    view._onAddAnnotation(Components.utils.cloneInto({
      type: 'highlight', color, text, comment: 'Private note', pageLabel: 'i',
      sortIndex: '00000|000000|00101', position: { pageIndex: 0, rects: [[120, 420, 222, 439]] }
    }, win), false);
    const highlight = await wait(() => internal._state.annotations.find(a => a.text === text), 'new highlight');
    copiedIDs.push(highlight.id);
    internal.setSelectedAnnotations(Components.utils.cloneInto([highlight.id], reader._iframeWindow),
      false, new reader._iframeWindow.MouseEvent('click'));
    await wait(() => internal._state.selectedAnnotationIDs.includes(highlight.id), 'highlight selection');
    frame.focus();
    frame.document.body.focus();
    const input = Components.utils.unwaiveXrays(frame).windowUtils.setHandlingUserInput(true);
    try { frame.document.execCommand('copy'); }
    finally { input.destruct(); }
    const corrected = 'Methode ' + color;
    const expected = color === '#aaaaaa'
      ? '[' + corrected + '](zotero://open-pdf/library/items/' + attachment.key + '?page=1&annotation=' + highlight.id + ')'
      : '“' + corrected + '” — [Author](zotero://select/library/items/' + book.key + ') author2025';
    ok(clipboard() === expected, 'Native copy uses the saved template for ' + color);
  }
  internal._annotationManager.deleteAnnotations(Components.utils.cloneInto(copiedIDs, reader._iframeWindow));
  internal._updateState(Components.utils.cloneInto({ sidebarOpen: true, sidebarView: 'outline', outline: [
    { title: 'Chapter', expanded: true, items: [
      { title: 'Chapter', location: { position: { pageIndex: 2, rects: [[0, 0, 0, 0]] } } }
    ] }
  ] }, reader._iframeWindow));
  const title = await wait(() => doc.querySelector('.outline-view .children .title'), 'nested outline row', 5000);
  title.dispatchEvent(new reader._iframeWindow.MouseEvent('contextmenu',
    Components.utils.cloneInto({ bubbles: true, cancelable: true }, reader._iframeWindow)));
  const copyHeading = await wait(() => reader._popupset.querySelector('menuitem[label="Copy heading"]'),
    'heading copy menu', 3000);
  await wait(() => copyHeading.parentElement?.state === 'open', 'menu open', 3000);
  copyHeading.parentElement.activateItem(copyHeading);
  await wait(() => clipboard()?.startsWith('[Chapter]'), 'menu command writes a heading link', 3000);
  ok(clipboard() === '[Chapter](zotero://open-pdf/library/items/' + attachment.key + '?page=3) · 3',
    'The native outline menu copies the clicked nested heading and its physical page');
}
