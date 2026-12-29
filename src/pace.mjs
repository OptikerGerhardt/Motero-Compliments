const prefix='extensions.moteroCompliments.rsvp.';
const fields={
  tempo:[300,50,1200,'Wörter pro Minute','Words per minute'],
  group:[1,1,10,'Wörter je Schritt (ohne Zweiermodus)','Words per step (pair mode off)'],
  threshold:[4,1,30,'Längenzuschlag ab Zeichen','Length threshold'],
  extra:[12,0,100,'Zeit je weiterem Zeichen (%)','Extra time per character (%)'],
  cap:[280,100,800,'Maximale Wortdauer (%)','Maximum word duration (%)'],
  comma:[80,0,2000,'Kommapause (ms)','Comma pause (ms)'],
  sentence:[180,0,3000,'Satzpause (ms)','Sentence pause (ms)'],
  paragraph:[300,0,4000,'Absatzpause (ms)','Paragraph pause (ms)'],
  heading:[450,0,5000,'Überschrift (ms)','Heading pause (ms)'],
  size:[48,14,120,'Maximale Schriftgröße (px)','Maximum font size (px)'],
  skip:[false,0,0,'Überschriften überspringen','Skip headings'],
  context:[true,0,0,'Satz bei Pause anzeigen','Show sentence when paused'],
  follow:[true,0,0,'Satz im Dokument markieren','Follow sentence in document'],
  accent:['',0,0,'Akzentfarbe','Accent color']
};
export function pacing(){
  const result={};
  for(const [key,[fallback,min,max]] of Object.entries(fields)){
    const value=Zotero.Prefs.get(prefix+key,true);
    result[key]=typeof value!==typeof fallback ? fallback : typeof value==='number'
      ? Math.min(max,Math.max(min,value)) : key==='accent'&&!/^#[a-f0-9]{6}$/i.test(value)?'':value;
  }
  return result;
}
export function mountPace(doc,t){
  const host=doc.getElementById('motero-rsvp-settings');
  if(!host||host.querySelector('#mt-pace'))return;
  const make=(parent,name,text)=>{
    const node=doc.createElementNS('http://www.w3.org/1999/xhtml',name);
    if(text)node.textContent=text;
    parent.append(node);return node;
  };
  const grid=make(host,'div');
  grid.id='mt-pace';
  grid.style.cssText='display:grid;grid-template-columns:1fr auto;align-items:center;gap:6px 12px';
  const values=pacing();
  for(const [key,[fallback,min,max,de,en]] of Object.entries(fields)){
    const label=make(grid,'label',t(de,en));
    const input=make(grid,'input');
    input.id=label.htmlFor='mt-pace-'+key;
    input.type=key==='accent'?'color':typeof fallback==='boolean'?'checkbox':'number';
    if(input.type==='number'){input.min=min;input.max=max;input.style.width='7em';}
    if(input.type==='checkbox')input.checked=values[key];
    else input.value=values[key]|| (key==='accent'?'#4072e5':'0');
    input.addEventListener('change',()=>{
      if(!input.checkValidity()||!input.value)return;
      Zotero.Prefs.set(prefix+key,input.type==='checkbox'?input.checked:key==='accent'?input.value:+input.value,true);
    });
  }
  const reset=make(grid,'button',t('Lesetempo und Darstellung zurücksetzen','Reset pacing and appearance'));
  reset.type='button';
  reset.onclick=()=>{
    for(const key of Object.keys(fields))Zotero.Prefs.clear(prefix+key,true);
    grid.remove();mountPace(doc,t);
  };
}
export function sentenceMap(words,breaks=[]){
  const spans=[];
  let first=0;
  for(let i=0;i<words.length;i++){
    const word=words[i].replace(/[”’»“"')\]]+$/u,'');
    const end=/[.!?…]$/u.test(word)&&!/(?:^(?:Dr|Mr|Mrs|Prof|Nr|vgl|bzw|etc|z\.B|e\.g|i\.e|\p{Lu})\.$)/iu.test(word);
    if(end||breaks[i]||i===words.length-1){
      const span={first,last:i,kind:breaks[i]||(end?'sentence':null)};
      while(first<=i)spans[first++]=span;
    }
  }
  return spans;
}
