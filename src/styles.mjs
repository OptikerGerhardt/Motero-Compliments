import { SIDEBAR_CSS } from "./sidebar-style.mjs";
export const SPEED_CSS = `
.toolbar .motero-rsvp,.motero-rsvp.toolbar-button{width:auto;padding-inline:5px;font:inherit;font-weight:600;font-size:11px;display:inline-flex;align-items:center;justify-content:center;line-height:1;padding-block:1px 0}
.motero-speed button:hover{background:var(--fill-quinary)}
.motero-speed{position:fixed;bottom:8%;left:50%;transform:translateX(-50%);z-index:10000;width:min(410px,94vw);height:186px;display:flex;flex-direction:column;box-sizing:border-box;min-width:min(310px,96vw);max-width:98vw;min-height:145px;max-height:96vh;resize:both;overflow:auto;padding:12px;background:var(--material-background);color:var(--fill-primary);border:var(--material-panedivider);border-radius:12px;box-shadow:0 6px 26px #0003;text-align:center;outline:none}
.motero-speed>div:first-child{cursor:move;user-select:none;touch-action:none;padding:4px;font-size:12px;color:var(--fill-secondary)}
.motero-word{flex:1;min-height:0;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;font:26px monospace;white-space:pre;direction:ltr}
.motero-word.center,.motero-word:not(:has(strong)){display:flex;justify-content:center}
.motero-word span:first-child{text-align:right}
.motero-word span:last-child{text-align:left}
.motero-word strong{color:var(--mt-accent,var(--accent-blue,#4072e5))}
.motero-speed progress{width:100%;height:4px;accent-color:var(--mt-accent,var(--accent-blue,#4072e5))}
.motero-speed-controls{display:flex;align-items:center;justify-content:space-between;margin-top:8px}
.motero-speed button{font-size:17px;border-radius:6px;padding:4px 8px;min-width:28px;color:inherit}
.motero-speed button:nth-child(6){font-size:13px}


.motero-speed{min-width:min(342px,96vw);min-height:170px;height:212px;border-radius:8px;resize:both}
.motero-speed>div:first-child{padding-inline:26px;height:24px;flex:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.motero-speed-controls{display:grid;grid-template-columns:repeat(5,1fr) 2.4fr 1fr 1fr;gap:2px;height:30px;flex:none;align-items:center}
.motero-speed button{display:grid;place-items:center;box-sizing:border-box;height:28px;line-height:1;padding:0;white-space:nowrap;font-variant-numeric:tabular-nums}
.motero-speed .mt-speed-icon{font-size:0;display:flex;align-items:center;justify-content:center}
.motero-speed button:disabled{opacity:.42}
.motero-speed button:nth-child(7){grid-column:8;grid-row:1}
.motero-speed button:nth-child(8){grid-column:7;grid-row:1}
.motero-speed .mt-speed-gear{position:absolute;top:7px;right:9px}
.motero-speed svg{width:17px;height:17px}
.mt-speed-context{height:19px;flex:none;font:inherit;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;color:var(--fill-secondary)}
.mt-playing .mt-speed-context{visibility:hidden}
.motero-speed:after{content:'';position:absolute;right:3px;bottom:3px;width:10px;height:10px;pointer-events:none;background:repeating-linear-gradient(135deg,transparent 0 3px,currentColor 3px 4px);clip-path:polygon(100% 0,100% 100%,0 100%);opacity:.5}
`;
export const READER_CSS = SIDEBAR_CSS + SPEED_CSS + `
#selector .tags .tag.color{order:-9}
#selector .tags .tag.motero-pinned:before{content:'';flex:none;width:12px;height:12px;margin-inline-end:4px;background:currentColor;opacity:.65;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.4' stroke-linejoin='round' stroke-linecap='round'%3E%3Cpath d='m9 1 6 6-2 1-3 3-1 3-7-7 3-1 3-3zM5.5 10.5 1 15'/%3E%3C/svg%3E") center/contain no-repeat}
.context-menu.motero-palette{left:var(--motero-left)!important;top:var(--motero-top)!important;display:flex;flex-flow:row wrap;width:min(292px,96vw);max-height:92vh;overflow:auto;align-items:center;padding:7px;gap:4px;border-radius:6px}
.context-menu.motero-palette .group{display:contents}
.context-menu.motero-palette .group:before,.context-menu.motero-palette .group:after{display:none}
.context-menu.motero-palette .row.basic{width:auto;flex:1 1 auto;padding:7px 10px;justify-content:center;text-align:center;border-radius:7px;font-size:13px;white-space:normal;height:auto}
.context-menu.motero-palette .row.slider{flex-basis:100%}
.context-menu.motero-palette .group.motero-palette-colors{display:flex;flex-direction:row;order:-2;flex:1 0 100%;justify-content:center;align-items:center;border:0;padding:0;margin:0}
.context-menu.motero-palette .motero-palette-colors .row.basic{font-size:0;padding:0;display:grid;place-items:center;min-width:0;height:30px;flex:1;position:relative}
.context-menu.motero-palette .motero-palette-colors .row.basic:before{display:none}
.context-menu.motero-palette .motero-palette-colors .icon{position:absolute;inset:0;transform:none;width:100%;height:100%;display:grid;place-items:center;margin:0;pointer-events:none}
.context-menu.motero-palette .motero-palette-colors svg,.selection-popup .colors .color-button svg{width:16px;height:16px;margin:0;transform:none;position:static;pointer-events:none}
.context-menu.motero-compact:not(.motero-expanded) .group:not(.motero-palette-colors) .basic,.context-menu.motero-compact .group .motero-native-action{display:none}
.motero-actions-row{display:flex;order:-1;flex:1 0 100%;border-top:1px solid var(--fill-quinary)}
.motero-actions-row button{height:28px;flex:1;display:grid;place-items:center;border-radius:6px;color:inherit;font-size:20px}
.motero-actions-row button:is(:hover,[aria-pressed=true]){background:var(--fill-quinary)}
.motero-actions-row button:disabled:not([aria-pressed=true]){opacity:.4}
.motero-quick-tags button.motero-color-tag{font-size:19px;line-height:1;text-align:center;color:var(--tag-color);height:30px;flex:0 0 calc(100% / 9);display:grid;place-items:center;border:0;border-radius:6px;padding:0;background:transparent}
.motero-quick-tags button.motero-color-tag[aria-pressed=true]{background:var(--fill-quinary);box-shadow:inset 0 -2px var(--tag-color)}
.context-menu.motero-palette .motero-palette-colors .checked svg{border-radius:3px;outline:2px solid var(--fill-secondary);outline-offset:1px}
.motero-palette-pointer{position:fixed;z-index:2147483647;width:12px;height:12px;background:var(--material-background);transform:translate(-50%,-50%) rotate(45deg);pointer-events:none;clip-path:polygon(0 0,100% 0,0 100%);box-shadow:inset 1px 1px var(--fill-quarternary)}
.selection-popup{width:min(292px,90vw);max-width:90vw;gap:4px;padding:6px;border-radius:6px}
.selection-popup .colors{gap:0;padding:0}
.selection-popup .colors .color-button{display:grid;place-items:center;flex:1;min-width:0;padding:0;height:30px}
.selection-popup .tool-toggle{height:24px}
.selection-popup .tool-toggle :is(.highlight,.underline){height:22px}
.selection-popup .custom-sections:has(.motero-quick-tags){display:contents}
.selection-popup .section:has(.motero-quick-tags){display:contents}
.selection-popup:has(.motero-quick-tags) .colors{order:-2}
.motero-quick-tags{display:flex;flex-direction:column;order:-1;flex:0 0 auto;box-sizing:border-box;gap:3px;min-width:0;width:100%;padding:0}
.context-menu .motero-quick-tags{flex-basis:100%}
/* Nine equal targets span eight swatches. Insetting each edge by 1/128
   places the outer target centres at 1/16 and 15/16 of the row. */
.motero-color-tags{display:flex;justify-content:space-between;box-sizing:border-box;padding-inline:.78125%}
.motero-pin-row{display:grid;grid-template-columns:repeat(4,minmax(18%,auto));gap:3px;min-width:0}
/* An empty slot reserves its full quarter. Only a shorter neighbor in
   this row can lend space. Four 18% minima cap the widest tag below half. */
.motero-pin-row{--slot:calc((100% - 9px) / 4)}
.motero-pin-row:has(> :only-child){grid-template-columns:repeat(4,var(--slot))}
.motero-pin-row:has(> :nth-child(2):last-child){grid-template-columns:repeat(2,minmax(18%,auto)) repeat(2,var(--slot))}
.motero-pin-row:has(> :nth-child(3):last-child){grid-template-columns:repeat(3,minmax(18%,auto)) var(--slot)}
.motero-pin-row button{min-width:0;text-align:center;box-sizing:border-box;padding:3px 5px;border-radius:5px;font:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:inherit;background:var(--fill-quinary);border:1px solid transparent}
.motero-quick-tags button:hover{background:var(--fill-quarternary)}
.motero-pin-row button[aria-pressed=true]{background:var(--accent-blue,#3080ff);color:white}

.toolbar #numPages,.toolbar #numPages div{cursor:pointer;border-radius:4px;-moz-window-dragging:no-drag}
.toolbar #numPages:hover div{background:var(--fill-quinary)}
.toolbar #numPages:hover,.mt-gear:hover,#moteroBookmarksView .motero-card-header button:hover{background:var(--fill-quinary)}
.mt-gear,#moteroBookmarksView .motero-card-header button:last-child{flex:none;padding:2px;display:grid;place-items:center;border-radius:4px}
#moteroBookmarksView .motero-go{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.preview header .icon:has(.mt-flag)>:not(.mt-flag){display:none}
.preview header .mt-flag{width:16px;height:16px}
.outline-view .item.motero-selected .title{background:var(--accent-blue50)!important;color:inherit!important;border-radius:5px}
.selection-popup[data-mt-draft],.annotation-popup[data-mt-single]{box-sizing:border-box;position:fixed!important;z-index:500;left:var(--motero-left)!important;top:var(--motero-top)!important;transform:none!important;background:var(--material-background);border:var(--material-border);border-radius:6px;box-shadow:0 3px 12px #0003}
.selection-popup[data-mt-draft]:before,.selection-popup[data-mt-draft]:after,.annotation-popup[data-mt-single]:before,.annotation-popup[data-mt-single]:after{display:none}
:is([data-mt-single],.mt-draft) .mt-add-tag{grid-column:span 2;position:relative;min-width:0}
:is([data-mt-single],.mt-draft) .mt-add-tag button{display:grid;place-items:center;padding:0;text-align:center}
:is([data-mt-single],.mt-draft) .mt-add-tag :is(button,input){box-sizing:border-box;width:100%;height:var(--tile-height);font:inherit}
:is([data-mt-single],.mt-draft) .mt-add-tag input{padding:0 5px;color:inherit;appearance:none;background:var(--fill-quinary);border:1px solid var(--accent-blue50);outline:none;border-radius:5px;user-select:text;min-width:0}
.mt-suggestions{position:fixed;inset:auto;margin:0;padding:3px;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;z-index:10001;background:var(--material-background,Canvas);color:var(--fill-primary,CanvasText);font:inherit;border:var(--material-border);border-radius:5px;box-shadow:0 3px 12px #0003}
.mt-suggestions [role=option]{text-align:start;overflow-wrap:anywhere;border-radius:3px;padding:4px 6px}
.mt-suggestions [aria-selected=true]{background:var(--accent-blue50)}
.mt-suggestions [role=option]:hover{background:var(--fill-quarternary)}
.mt-draft{display:flex;flex-direction:column;gap:4px;order:-1}
.selection-popup[data-mt-draft]{padding:7px;box-sizing:border-box;max-height:88vh;overflow:auto}
.selection-popup[data-mt-draft] .colors button{height:28px}
.selection-popup[data-mt-draft] .tool-toggle{height:29px}
:is([data-mt-single],.mt-draft) textarea.comment{font:inherit;line-height:20px;box-sizing:border-box;min-height:26px;padding:3px 6px;background:transparent;color:inherit;resize:none;user-select:text;border:0;outline:none}
[data-mt-single] [data-mt-edit] .comment .editor .content{line-height:20px;padding:3px 6px;background:transparent}
[data-mt-single] [data-mt-edit] .comment .content:empty::before,:is([data-mt-single],.mt-draft) textarea.comment::placeholder{color:var(--fill-secondary);opacity:1}
:is([data-mt-single],.mt-draft) .mt-add-tag .motero-completion{justify-content:flex-start;gap:0;margin:0;padding:0;inset:0 6px!important;width:auto!important;height:auto!important}
:is([data-mt-single],.mt-draft) .mt-add-tag .motero-completion span{flex:none;margin:0;padding:0;border:none}
:is([data-mt-single],.mt-draft) .mt-tag-scroll .motero-pin-row:has(.mt-add-tag){grid-template-columns:repeat(4,var(--slot))}
:is([data-mt-single],.mt-draft) .mt-tag-scroll .motero-pin-row:has(> .mt-add-tag:nth-child(3)){grid-template-columns:repeat(2,minmax(18%,auto)) repeat(2,var(--slot))}
[data-mt-single] .mt-note{order:5}
[data-mt-single] .mt-note button{width:100%;padding:5px}
[data-mt-single] .mt-note button:disabled{opacity:.5}
[data-mt-single] .mt-note button:hover{background:var(--fill-quinary)}
[data-mt-single] [data-mt-edit] .comment{border:0;min-height:0;flex:none}
[data-mt-single] [data-mt-edit] .comment .content{min-height:1lh;max-height:4lh!important;box-sizing:content-box;overflow-y:auto}

.motero-heading-editor{width:min(420px,86vw)}
.motero-heading-editor label{display:flex;align-items:center;gap:8px;margin-block:12px}
.motero-heading-editor input{flex:1;min-width:0}
.motero-heading-editor footer{display:flex;justify-content:end;gap:8px;margin-top:12px}
.sidebar-toolbar:has(#viewOutline[aria-selected=true]) .end{display:flex;align-items:center;min-width:0;gap:2px}
.sidebar-toolbar .motero-outline-tool{display:flex;align-items:center;justify-content:center;flex:none;padding:0;width:28px;height:28px}
.sidebar-toolbar .motero-outline-tool svg{width:20px;height:20px}
.sidebar-toolbar .end:has(.search-box.expanded) .motero-outline-tool{display:none}
.sidebar-toolbar:not(:has(#viewOutline[aria-selected=true])) .motero-outline-tool{display:none}
[data-motero-outline-editor] fieldset{margin-block:8px;display:flex;gap:8px;flex-wrap:wrap}
[data-motero-outline-editor] :is(fieldset,li) label{display:inline-flex;align-items:center;gap:5px}
[data-motero-outline-editor] input[type=number]{width:5ch}
[data-motero-outline-editor] .motero-outline-sources{display:flex;flex-wrap:wrap;gap:8px}
[data-motero-outline-editor] .motero-outline-preview{max-height:25vh;overflow:auto}
[data-motero-outline-editor] li button{margin-inline-start:5px}
.motero-crop-settings,.motero-crop-settings :is(label,button,input,select,output){font:inherit;color:inherit}
.motero-crop-settings .motero-margin-control{width:187px;display:flex;align-items:center;gap:8px}
.motero-crop-settings .motero-margin-control input{min-width:0;flex:1;width:130px}
.motero-crop-settings .motero-margin-control .value{min-width:28px;text-align:end}
.motero-crop-settings .motero-actions{display:flex;justify-content:flex-end;gap:8px}
.motero-crop-settings .motero-action,.motero-crop-editor button:not(.toolbar-button){border:var(--material-border-quarternary);border-radius:5px;background:var(--material-button,var(--material-background));color:inherit;padding:3px 8px;font:inherit}
.motero-crop-settings .motero-action:hover,.motero-crop-editor button:hover{background:var(--material-mix-quinary,var(--fill-quinary))}
#viewMoteroBookmarks svg{width:20px;height:20px}
.appearance-popup{max-height:calc(100vh - 60px);overflow:auto}
#moteroBookmarksView{display:none;height:100%;flex-direction:column;user-select:none}
.motero-bookmarks-open #moteroBookmarksView{display:flex}
.motero-bookmarks-open #sidebarContent>.viewWrapper{display:none!important}
.motero-bookmarks-open .sidebar-toolbar .end>:not(.motero-search){display:none!important}
.motero-bookmarks-open .sidebar-toolbar .toolbar-button.active:not(#viewMoteroBookmarks){background:transparent}
.motero-search[hidden]{display:none!important}
.motero-search button svg{width:20px;height:20px}
.motero-search.expanded button svg{width:16px;height:16px}
.motero-search input{font:inherit;color:inherit}
.motero-bookmarks-open .sidebar-toolbar .end{min-width:0}
.motero-search input{min-width:0}
#moteroBookmarksView .motero-bookmarks{overflow:auto;padding:3px 7px 8px;flex:1}
#moteroBookmarksView .annotation{background:var(--material-background);outline:1px solid var(--fill-quinary);border-radius:5px;overflow:hidden;margin:1px 1px 8px}
#moteroBookmarksView .motero-card-header{display:flex;align-items:center;padding:4px 6px;gap:6px;border-bottom:1px solid var(--fill-quinary)}
#moteroBookmarksView .motero-card-header>svg{width:16px;height:16px;flex:none}
#moteroBookmarksView .motero-go{color:var(--fill-primary);text-align:start;flex:1;padding:4px;min-width:0}
#moteroBookmarksView .motero-go:hover{color:var(--accent-blue)}
#moteroBookmarksView .motero-comment{padding:8px 10px;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--fill-secondary)}
#moteroBookmarksView .motero-empty{padding:12px;color:var(--fill-secondary)}
.motero-crop-editor{color:var(--fill-primary);background:var(--material-background);border:var(--material-panedivider);border-radius:8px;padding:16px;max-width:min(620px,90vw);max-height:88vh;overflow:auto;font:inherit;box-shadow:0 4px 24px #0004}
.motero-crop-editor::backdrop{background:#0003}
.motero-crop-editor input,.motero-crop-editor select{font:inherit;color:inherit;background:var(--material-background);border:1px solid var(--fill-quinary);border-radius:4px;padding:3px}
.motero-crop-editor h2{font:inherit;font-weight:600;margin:0 0 12px}
`;

export const PDF_CSS = `
#viewerContainer>.mt-folio{position:absolute;box-sizing:border-box;text-align:center;pointer-events:none;user-select:none;z-index:20;color:CanvasText;background:Canvas;border-radius:3px;font:11px/13px system-ui;padding:0 4px;max-width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pdfViewer .page[data-motero-current]::before{content:'';position:absolute;inset:var(--motero-inset,0);box-shadow:inset 0 0 0 1px color-mix(in srgb, CanvasText 42%, transparent);pointer-events:none;z-index:19}
.motero-page-corner{position:absolute;z-index:20;pointer-events:none;display:grid;place-items:start end;color:var(--primary-color,#000)}
.motero-bookmark-marker{width:100%;height:100%;opacity:.65;pointer-events:none}
.motero-bookmark-marker[hidden]{display:none}
.motero-page-toggle{position:absolute;inset:0;width:100%;height:100%;padding:0;border:0;background:transparent;color:inherit;cursor:pointer;opacity:0;pointer-events:auto;display:grid;place-items:start end}
.motero-page-toggle svg{width:100%;height:100%;pointer-events:none}
.motero-page-toggle svg path{fill:none;stroke:currentColor;stroke-width:1;stroke-linejoin:round}
.motero-page-corner:hover .motero-page-toggle,.motero-page-toggle:focus-visible{opacity:.55}
.motero-page-toggle[aria-pressed=true] svg{visibility:hidden}
.motero-page-toggle:focus-visible{outline:2px solid var(--accent-blue,#3080ff);outline-offset:-2px}
.motero-page-toggle:disabled{cursor:default}
`;
