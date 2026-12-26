export const SIDEBAR_CSS = `
/* Keep the three original React views mounted and independently scrollable. */
#viewMoteroTags { position:relative }
#viewMoteroTags.mt-filtered:after { content:'';position:absolute;right:2px;top:3px;width:5px;height:5px;border-radius:50%;background:var(--accent-blue) }
#sidebarContainer .sidebar-toolbar .start .toolbar-button { width:26px;padding:0;touch-action:none }
#sidebarContainer .sidebar-toolbar .start { gap:1px }
#sidebarContainer .sidebar-toolbar .start button.mt-secondary { box-shadow:inset 0 -2px var(--accent-blue) }
#sidebarContainer .sidebar-toolbar .start button[aria-selected=false].active:not(:hover) { background:transparent }
#sidebarContainer .sidebar-toolbar .start button[aria-selected=true] { background:var(--fill-quaternary) }
.mt-tags-open .sidebar-toolbar .end, .mt-tags-open #sidebarContent>.viewWrapper,
#moteroTagsView,.mt-divider,.mt-lower,body:has(#viewMoteroTags) #selector .tags { display:none!important }
body:has(#viewMoteroTags) #selector:not(:has(.colors,.authors)) { display:none }
.mt-tags-open #sidebarContent>#moteroTagsView { display:flex!important }
#sidebarContent.mt-dual { display:grid;position:relative;grid-template-rows:minmax(0,calc(var(--mt-ratio) - 16px)) 7px 25px minmax(0,1fr);grid-template-columns:100%;overflow:hidden }
#sidebarContent.mt-dual>.viewWrapper:not([data-mt-pane]) { display:none!important }
#sidebarContent.mt-dual>.viewWrapper[data-mt-pane] { display:block!important;grid-column:1;min-height:0;overflow:auto;height:100%;box-sizing:border-box }
#sidebarContent.mt-dual>:is(#annotationsView,#moteroBookmarksView,#moteroTagsView)[data-mt-pane] { display:flex!important }
#sidebarContent.mt-dual>[data-mt-pane=top] { grid-row:1 }
#sidebarContent.mt-dual>[data-mt-pane=bottom] { grid-row:4 }
#sidebarContent.mt-dual>.mt-divider { display:block!important;grid-row:2;cursor:row-resize;position:relative;touch-action:none;outline-offset:-1px }
.mt-divider:before,.mt-divider:after { content:'';position:absolute;inset:3px 0;background:var(--fill-quaternary) }
.mt-divider:after { inset:2px calc(50% - 13px);border-radius:3px;background:var(--fill-tertiary) }
.mt-divider:hover:after,.mt-divider:focus-visible:after { background:var(--accent-blue) }
#sidebarContent.mt-dual>.mt-lower { display:flex!important;grid-row:3;align-items:center;justify-content:space-between;padding-inline:8px;min-width:0 }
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
#moteroTagsView .mt-tools>button:nth-child(3) { width:30px;font-weight:600 }
#moteroTagsView .mt-tools button:disabled { opacity:.38 }
#moteroTagsView svg { width:16px;height:16px;flex:none }
.mt-field { min-width:0;flex:1;position:relative }
.mt-field .motero-completion { inset:0 6px!important;width:auto!important;height:auto!important;gap:0;justify-content:flex-start }
.mt-field .motero-completion span { flex:none;margin:0;padding:0 }
.mt-field input { width:100%;min-width:0;box-sizing:border-box;font:inherit;color:inherit;background:var(--material-background);border:1px solid var(--fill-quaternary);border-radius:5px;height:24px;padding:0 6px;user-select:text }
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
