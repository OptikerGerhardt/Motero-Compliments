export const SIDEBAR_CSS = `
#sidebarContent>.viewWrapper:has(>.mt-folios[open]){height:100%;overflow:auto}
.viewWrapper:has(>.mt-folios[open])>.thumbnails-view{display:none}
.mt-folios[open]{position:static;display:flex;flex-direction:column;box-sizing:border-box;width:100%;height:100%;margin:0;gap:5px;padding:7px;overflow:auto;background:transparent;color:inherit;font:inherit;border:0}
.mt-folios :is(h2,p){margin:0;font:inherit;color:var(--fill-secondary)}
.mt-folios h2{color:inherit;font-weight:600}
.mt-folios fieldset,.mt-folios footer{display:flex;align-items:center;flex-wrap:wrap;gap:4px;padding:0;min-width:0;border:0;margin:0}
.mt-folios label{display:flex;align-items:center;gap:3px}
.mt-folios :is(input,button,select){padding:3px 4px;border:var(--material-border);border-radius:4px;background:var(--fill-quinary);color:inherit;font:inherit}
.mt-folios input{width:7ch;user-select:text}
.mt-folios button:disabled{opacity:.5}
.mt-folios .mt-folio-list{flex:1;min-height:84px;overflow:auto;scrollbar-width:thin}
.mt-folios .mt-folio-list>button{width:100%;display:grid;grid-template-columns:1fr .75fr 1.3fr;gap:3px;text-align:start;min-height:24px;overflow-wrap:anywhere;border:0;background:transparent}
.mt-folios button:enabled:hover{background:var(--fill-quarternary)}
.mt-folios .mt-folio-list>button[aria-current]{background:var(--accent-blue50)}
#moteroTagsView .mt-unpin{width:18px;height:20px;color:var(--fill-secondary)}
.mt-colors{display:flex;padding-inline:8px;gap:2px;justify-content:space-between}
.mt-colors button{height:24px;flex:1}
.mt-colors button[aria-pressed=true]{background:var(--fill-quarternary)!important}
.mt-colors button:disabled{opacity:.55}
#annotationsView .selector{order:-1;border-top:none!important;border-bottom:var(--material-panedivider);flex:none}
.mt-lower .mt-switches{display:flex;gap:1px;min-width:0;flex:1}
#sidebarContainer :is(.sidebar-toolbar .start,.mt-switches) button[role=tab]{box-sizing:border-box;display:grid;place-items:center;width:26px;height:26px;flex:none;color:var(--fill-secondary)!important;opacity:1;pointer-events:auto!important;padding:0;cursor:grab;border-radius:4px}
#sidebarContainer :is(.sidebar-toolbar .start,.mt-switches) button[role=tab] svg{width:20px;height:20px;pointer-events:none}
#sidebarContainer :is(.sidebar-toolbar .start,.mt-switches) button[role=tab]:hover{background:var(--fill-quinary)!important}
#sidebarContainer :is(.sidebar-toolbar .start,.mt-switches) button[role=tab][aria-selected=true]{background:var(--fill-quarternary)!important}
#sidebarContainer :is(.sidebar-toolbar .start,.mt-switches) button[role=tab][aria-selected=true]:hover{background:var(--fill-tertiary)!important}
#annotationsView .selector .colors{align-items:center;padding-bottom:3px}
#annotationsView .selector .colors .color svg{width:16px;height:16px}
.mt-lower>button{flex:none;width:24px;padding:2px}
#sidebarContainer .mt-lower .mt-switches button[role=tab]{flex-shrink:1;min-width:20px}

.annotation-popup:has([data-mt-edit]){width:min(292px,94vw)!important;max-height:88vh;overflow:auto}
.annotation-popup .preview[data-mt-edit]{display:flex;flex-direction:column;padding:7px;gap:4px}
.annotation-popup [data-mt-edit]>header{display:none}
/* The color shortcuts stay visible. Pins and assigned tags share six rows. */
:is(.selection-popup,.annotation-popup) .mt-tag-stack{--tile-height:calc(1.35em + 8px);--gap:3px;flex:none}
:is(.selection-popup,.annotation-popup) .mt-tag-scroll{display:flex;flex-direction:column;gap:var(--gap);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;max-height:calc(6 * var(--tile-height) + 5 * var(--gap))}
:is(.selection-popup,.annotation-popup) .mt-tag-scroll .motero-pin-row{flex:none}
:is(.selection-popup,.annotation-popup) .mt-tag-scroll button{height:var(--tile-height);font-size:inherit}
:is(.selection-popup,.annotation-popup) .mt-assigned-tags .mt-add-tag{display:flex;align-items:center;justify-content:center;gap:3px;color:var(--fill-secondary)}
:is(.selection-popup,.annotation-popup) .mt-add-tag svg{width:14px;height:14px;flex:none}
.annotation-popup [data-mt-edit]>button.tags{display:none!important}
.annotation-popup [data-mt-edit] .comment{order:2;max-height:min(336px,45vh)!important;overflow:auto}
.annotation-popup [data-mt-edit] .comment .content{max-height:min(336px,45vh)!important;overflow:auto}
.annotation-popup [data-mt-edit] .motero-actions-row{order:4;flex:none}
.mt-swatches{display:flex;order:-3}
.mt-swatches button{flex:1;display:grid;place-items:center;height:28px;border-radius:4px}
.mt-swatches button:hover,.mt-swatches button[aria-pressed=true]{background:var(--fill-quinary)}
.mt-swatches button:before{content:'';width:15px;height:15px;background:var(--swatch);border-radius:2px}
.outline-view .item[data-mt-label]:after{content:attr(data-mt-label);margin-inline-start:auto;padding-inline:5px;color:var(--fill-secondary);font-variant-numeric:tabular-nums}
 /* Keep the three original React views mounted and independently scrollable. */
#viewMoteroTags { position:relative }
#viewMoteroTags.mt-filtered:after { content:'';position:absolute;right:2px;top:3px;width:5px;height:5px;border-radius:50%;background:var(--accent-blue) }
#sidebarContainer .sidebar-toolbar .start .toolbar-button { width:26px;padding:0;touch-action:none }
#sidebarContainer .sidebar-toolbar .start { gap:1px }
#sidebarContainer .sidebar-toolbar .start button.mt-secondary { display:none!important }
#sidebarContainer .sidebar-toolbar .start button[aria-selected=false].active:not(:hover) { background:transparent }
#sidebarContainer .sidebar-toolbar .start button[aria-selected=true] { background:var(--fill-quarternary) }
.mt-tags-open .sidebar-toolbar .end, .mt-tags-open #sidebarContent>.viewWrapper,
#moteroTagsView,.mt-divider,.mt-lower,body:has(#viewMoteroTags) #selector .tags { display:none!important }
body:has(#viewMoteroTags) #selector:not(:has(.colors,.authors)) { display:none }
.mt-tags-open #sidebarContent>#moteroTagsView { display:flex!important }
#sidebarContent.mt-dual { display:grid;position:relative;grid-template-rows:minmax(0,calc(var(--mt-ratio) - 16px)) 7px 28px minmax(0,1fr);grid-template-columns:100%;overflow:hidden }
#sidebarContent.mt-dual>.viewWrapper:not([data-mt-pane]) { display:none!important }
#sidebarContent.mt-dual>.viewWrapper[data-mt-pane] { display:block!important;grid-column:1;min-height:0;overflow:auto;height:100%;box-sizing:border-box }
#sidebarContent.mt-dual>:is(#annotationsView,#moteroBookmarksView,#moteroTagsView)[data-mt-pane] { display:flex!important }
#sidebarContent.mt-dual>[data-mt-pane=top] { grid-row:1 }
#sidebarContent.mt-dual>[data-mt-pane=bottom] { grid-row:4 }
#sidebarContent.mt-dual>.mt-divider { display:block!important;grid-row:2;cursor:row-resize;position:relative;touch-action:none;outline-offset:-1px }
.mt-divider:before,.mt-divider:after { content:'';position:absolute;inset:3px 0;background:var(--fill-quarternary) }
.mt-divider:after { inset:2px calc(50% - 13px);border-radius:3px;background:var(--fill-tertiary) }
.mt-divider:hover:after,.mt-divider:focus-visible:after { background:var(--accent-blue) }
#sidebarContent.mt-dual>.mt-lower { display:flex!important;grid-row:3;align-items:center;justify-content:flex-start;padding-inline:6px;min-width:0 }
.mt-lower button,#moteroTagsView button { background:transparent;color:inherit;font:inherit;display:flex;align-items:center;justify-content:center;min-width:0;padding:0;border:0;border-radius:4px;box-sizing:border-box }
.mt-lower button { gap:6px;font-weight:500;touch-action:none;padding:2px 4px }
.mt-lower button:first-child { cursor:grab }
.mt-lower svg { width:16px;height:16px }
.mt-lower button:hover,#moteroTagsView button:enabled:hover,.mt-over { background:var(--fill-quinary) }
#sidebarContent:has(.mt-lower) { position:relative }
#sidebarContent:is([data-mt-drop=above],[data-mt-drop=below],[data-mt-drop=up],[data-mt-drop=down]):after {
 content:'';position:absolute;inset:4px;z-index:10;pointer-events:none;border-radius:6px;
 background:color-mix(in srgb,var(--accent-blue) 14%,transparent);border:1px solid var(--accent-blue)
}
#sidebarContent[data-mt-drop=above]:after { bottom:50% }
#sidebarContent[data-mt-drop=below]:after { top:50% }

#moteroTagsView { height:100%;flex-direction:column;user-select:none;color:var(--fill-primary);min-width:0 }
#moteroTagsView .mt-tools { display:flex;align-items:center;padding:4px 7px;gap:2px }
#moteroTagsView .mt-tools>button { flex:none;width:24px;height:24px;font-size:11px }
#moteroTagsView .mt-tools>button:nth-child(3) { width:30px;font-weight:400;color:var(--fill-secondary) }
#moteroTagsView .mt-tools button:disabled { opacity:.38 }
#moteroTagsView svg { width:16px;height:16px;flex:none }
.mt-field { min-width:0;flex:1;position:relative }
.mt-field .motero-completion { inset:0 6px!important;width:auto!important;height:auto!important;gap:0;justify-content:flex-start }
.mt-field .motero-completion span { flex:none;margin:0;padding:0 }
.mt-field input { width:100%;min-width:0;box-sizing:border-box;font:inherit;color:inherit;background:var(--material-background);border:1px solid var(--fill-quarternary);border-radius:5px;height:24px;padding:0 6px;user-select:text }
#moteroTagsView .mt-reset { justify-content:start;margin:1px 9px 5px;padding:3px 5px;gap:4px;background:var(--fill-quinary);color:var(--accent-blue) }
#moteroTagsView .mt-reset[hidden] { display:none }
#moteroTagsView .mt-reset span,.mt-name span { text-overflow:ellipsis;white-space:nowrap;overflow:hidden }
.mt-tree { flex:1;min-height:0;overflow:auto;padding:2px 7px 8px }
.mt-tree p { text-align:center;color:var(--fill-secondary) }
.mt-row { display:flex;align-items:center;min-height:25px }
.mt-row.mt-break { margin-top:5px;border-top:var(--material-panedivider);padding-top:5px }
.mt-row .mt-dot { width:8px;height:8px;border-radius:50%;margin:0 5px;flex:none }
.mt-row.mt-pin>svg { width:14px!important;margin:0 2px;color:var(--fill-secondary) }
.mt-leaf:before { content:'';flex:none;width:18px }
#moteroTagsView .mt-arrow { flex:none;width:18px;height:21px;color:var(--fill-secondary) }
#moteroTagsView .mt-arrow svg { width:13px }
.mt-arrow[aria-expanded=true] svg { transform:rotate(90deg) }
#moteroTagsView .mt-name { justify-content:space-between;flex:1;gap:8px;padding:4px 6px;text-align:start }
#moteroTagsView .mt-name small { color:var(--fill-secondary);font-variant-numeric:tabular-nums;font-size:.92em }
#moteroTagsView .mt-name[aria-pressed=true] { background:var(--accent-blue);color:white }
#moteroTagsView .mt-name[aria-pressed=true] small { color:inherit }
#moteroTagsView .mt-name[aria-pressed=mixed] { color:var(--accent-blue) }
#moteroTagsView .mt-name:disabled { opacity:.6 }
.motero-color-tag svg { width:17px;height:17px;pointer-events:none }
.motero-color-tag svg path { stroke-width:2 }
`;
