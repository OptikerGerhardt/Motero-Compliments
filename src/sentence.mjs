import {contentData,waive} from './bridge.mjs';
import {sentenceMap} from './pace.mjs';

export const traceText=skip=>({skip,nodes:[],tokens:[],breaks:[],headings:new Set()});

export function mapTrace(trace,words,offset){
  trace.words=words;trace.spans=sentenceMap(words,trace.breaks);
  trace.offset=offset;
  return trace;
}

export function lineRects(chars){
  const lines=[];
  for(const {rect} of chars){
    if(!rect?.every(Number.isFinite))continue;
    const [x,y,r,t]=rect;
    const last=lines.at(-1);
    if(last && Math.abs(last[1]-y)<(t-y)*.35 && x<=last[2]+(t-y) && r>=last[0]-(t-y)){
      last[0]=Math.min(last[0],x);last[1]=Math.min(last[1],y);
      last[2]=Math.max(last[2],r);last[3]=Math.max(last[3],t);
    }else lines.push([...rect]);
  }
  return lines;
}
function intersect(nodes,start,end){
  let lo=0,hi=nodes.length;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(nodes[mid].end<=start)lo=mid+1;else hi=mid;
  }
  let right=lo;
  while(right<nodes.length && nodes[right].start<end)right++;
  return nodes.slice(lo,right);
}
export function clearSentence(player){
  try { player.cleanupSentence?.(); } catch { /* The reader may already be closed. */ }
  player.cleanupSentence=null;
  player.segment=null;
  player.makeMark=null;
  if(player.annotate)player.annotate.disabled=true;
}
export function followSentence(player,segment){
  if(player.segment===segment)return;
  clearSentence(player);
  if(!segment)return;
  player.segment=segment;
  const {trace,dom,settings,state}=player;
  const start=trace.tokens[segment.first].start,end=trace.tokens[segment.last].end;
  const nodes=intersect(trace.nodes,start,end);
  if(!nodes.length)return;
  const view=dom?.view || player.view.view;
  const win=view._iframeWindow;
  const canFollow=settings.follow && !state.internal._state.readAloudState?.active;
  const type='highlight',color='#ffd400';
  try {
    if(dom){
      const first=nodes[0],last=nodes.at(-1);
      const doc=view._iframeDocument;
      const range=doc.createRange();
      range.setStart(first.node,start-first.start);
      range.setEnd(last.node,end-last.start);
      if(!first.node.isConnected && canFollow && view.flow?.scrollIntoView) {
        view.flow.scrollIntoView(range,contentData(win,{behavior:'instant'}));
      }
      if(!first.node.isConnected)return;
      player.makeMark=()=>view.getAnnotationFromRange(range,type,color);
      if(canFollow){
        const rect=range.getBoundingClientRect();
        if(rect.top<0||rect.bottom>win.innerHeight||rect.left>win.innerWidth||rect.right<0){
          const position=view.toSelector(range);
          if(position){
            try { view.navigate(contentData(win,{position:JSON.parse(JSON.stringify(position))})); }
            catch { /* The range can still be highlighted locally. */ }
          }
        }
        if(win.CSS?.highlights && win.Highlight){
          const style=doc.createElement('style');
          style.textContent='::highlight(motero-rsvp){background:rgba(70,130,245,.32)}';
          doc.head.append(style);
          win.CSS.highlights.set('motero-rsvp',new win.Highlight(range));
          player.cleanupSentence=()=>{style.remove();win.CSS.highlights.delete('motero-rsvp');};
        }
      }
    }else{
      const rects=lineRects(nodes);
      if(!rects.length)return;
      const position=contentData(win,{pageIndex:player.page-1,rects});
      player.makeMark=()=>{
        const meta=view.getAnnotationMeta?.(position);
        if(!meta?.sortIndex)return null;
        return {position,type,color,text:trace.words.slice(segment.first,segment.last+1).join(' '),
          sortIndex:meta.sortIndex,pageLabel:meta.pageLabel};
      };
      if(canFollow && !view._readAloudHighlightedPosition){
        view._readAloudHighlightedPosition=position;
        player.cleanupSentence=()=>{
          if(!view._destroyed && waive(view._readAloudHighlightedPosition)===position){
            view._readAloudHighlightedPosition=null;
            view._render();
          }
        };
        view._render();
        const box=view.getClientRectForPopup(position);
        if(box && (box[1]<0 || box[3]>win.innerHeight))
          view.navigate(contentData(win,{position:{pageIndex:player.page-1,rects}}));
      }
    }
    player.annotate.disabled=!!state.internal._state.readOnly || !state.reader._item.isEditable() || !player.makeMark();
  }catch(e){Zotero.logError(e);}
}
export function annotateSentence(){
  this.pause();
  const {state}=this;
  if(this.annotate.disabled || state.internal._state.readOnly || !state.reader._item.isEditable())return;
  try {
    const mark=this.makeMark?.();
    if(!mark?.position || !mark.text || !mark.sortIndex)return;
    const data=contentData(state.reader._iframeWindow,JSON.parse(JSON.stringify(mark)));
    state.markingSentence=true;
    try{state.internal._annotationManager.addAnnotation(data);}
    finally{state.markingSentence=false;}
    this.annotate.disabled=true;
  }catch(e){Zotero.logError(e);}
}
