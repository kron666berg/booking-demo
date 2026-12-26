/* R13: volatile, single document workspace. No origin-global storage,
   username-derived persistence, or claim that browser hints authenticate a user.
   Account authority is the private Telegram bot, never this module. */
(function(root){
  'use strict';
  function create(hint, invalidated){
    const first=hint(); const data=new Map(); let dead=false;
    const clone=v=>JSON.parse(JSON.stringify(v));
    function live(){
      if(dead)return false;
      if(hint()!==first){
        dead=true;data.clear();invalidated();return false;
      }
      return true;
    }
    function clear(){dead=true;data.clear();}
    return {
      read(k,d){return live()&&data.has(k)?clone(data.get(k)):d},
      write(k,v){if(!live())return false;data.set(k,clone(v));return true},
      writeMany(values){
        if(!live()||!values||typeof values!=='object'||Array.isArray(values))return false;
        let staged;
        try{staged=Object.entries(values).map(([k,v])=>[k,clone(v)])}catch{return false}
        if(!live())return false;
        for(const [k,v] of staged)data.set(k,v);
        return true;
      },
      live,clear
    };
  }
  const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
  const num=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
  // Match Python's length in Unicode code points and reject invalid JSON text
  // before it can pass the browser validator but fail the UTF-8 serializer.
  const str=(v,n)=>{
    if(typeof v!=='string'||v.length>2*n)return false;
    let len=0;
    for(const s of v){const c=s.codePointAt(0);if(c>=0xd800&&c<=0xdfff||++len>n)return false}
    return true;
  };
  const arr=(v,n)=>Array.isArray(v)&&v.length<=n;
  const obj=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>ks.includes(k));
  const color=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
  function parseFile(text){
    if(typeof text!=='string'||!text.length||text.length>2*1024*1024+1024||new TextEncoder().encode(text).byteLength>2*1024*1024+1024)throw Error('studio_file_format');
    // Keep track of exact keys before JSON.parse can silently discard an older
    // duplicate. Strings (including braces) are one token; keys are recognized
    // by the colon that follows, then JSON.parse checks the full grammar.
    const parents=[],tokens=/"(?:[^"\\]|\\[\s\S])*"|[{}\[\]]/g;
    for(const token of text.matchAll(tokens)){
      const value=token[0];
      if(value==='{'||value==='['){
        parents.push(value==='{'?new Set():null);if(parents.length>64)throw Error('studio_file_depth');
      }else if(value==='}'||value===']'){
        if(!parents.length)throw Error('studio_file_format');parents.pop();
      }else if(parents.at(-1) instanceof Set){
        let end=token.index+value.length;
        while(end<text.length&&/[ \t\r\n]/.test(text[end]))end++;
        if(text[end]===':'){
          const key=JSON.parse(value),keys=parents.at(-1);
          if(keys.has(key))throw Error('studio_file_duplicate_key');keys.add(key);
        }
      }
    }
    if(parents.length)throw Error('studio_file_format');
    return JSON.parse(text);
  }
  function project(p){
    return obj(p,['id','name','tech','w','h','pal','cells','r','gauge24','fav','done','checked']) &&
     int(p.w,1,180)&&int(p.h,1,250)&&str(p.name,60)&&str(p.tech,30)&&int(p.r,0,p.h-1)&&
     arr(p.pal,24)&&p.pal.length>0&&p.pal.every(color)&&arr(p.cells,p.w*p.h)&&
     p.cells.length===p.w*p.h&&p.cells.every(v=>int(v,-1,p.pal.length-1))&&
     (!Object.hasOwn(p,'id')||int(p.id,1,Number.MAX_SAFE_INTEGER))&&
     (!Object.hasOwn(p,'gauge24')||(arr(p.gauge24,2)&&p.gauge24.length===2&&p.gauge24.every(v=>num(v,.01,1000))))&&
     ['fav','done'].every(k=>!Object.hasOwn(p,k)||typeof p[k]==='boolean')&&
     (!Object.hasOwn(p,'checked')||(arr(p.checked,p.h)&&p.checked.every(v=>int(v,0,p.h-1))&&new Set(p.checked).size===p.checked.length));
  }
  function den(d){
    if(!obj(d,['stock','time','xp','coins','days','wins','owned','cat','deco','extras','accessory','nick','custom']))return false;
    return arr(d.stock,200)&&d.stock.every(s=>obj(s,['name','fiber','g','m','c'])&&str(s.name,80)&&str(s.fiber,80)&&num(s.g,0,100000)&&num(s.m,0,10000)&&color(s.c))&&
      ['time','xp','coins'].every(k=>int(d[k],0,1000000000))&&
      d.days&&typeof d.days==='object'&&!Array.isArray(d.days)&&Object.keys(d.days).length<=3660&&Object.entries(d.days).every(([k,v])=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&v===1)&&
      ['wins','extras'].every(k=>arr(d[k],3660)&&d[k].every(s=>str(s,40)))&&
      arr(d.owned,12)&&d.owned.every(v=>int(v,0,11))&&arr(d.deco,12)&&d.deco.every(v=>int(v,0,2))&&
      int(d.cat,0,11)&&str(d.accessory,20)&&str(d.nick,36)&&(!Object.hasOwn(d,'custom')||typeof d.custom==='boolean');
  }
  function valid(data){
    if(!obj(data,['projects','history','plan','row','lang','dark','den','copies']))return false;
    if(!arr(data.projects,100)||!data.projects.every(project))return false;
    const ids=data.projects.filter(p=>Object.hasOwn(p,'id')).map(p=>p.id);
    return new Set(ids).size===ids.length&&arr(data.history,25)&&data.history.every(s=>str(s,500))&&
      ['Free','Premium','Pro'].includes(data.plan)&&['ru','en','ka'].includes(data.lang)&&
      int(data.row,0,1000000000)&&typeof data.dark==='boolean'&&den(data.den)&&arr(data.copies,60)&&
      data.copies.every(c=>obj(c,['id','title','text','at'])&&str(c.id,100)&&str(c.title,100)&&str(c.text,120000)&&int(c.at,0,Number.MAX_SAFE_INTEGER));
  }
  const API={create,valid,validProject:project,validDen:den,parseFile};
  if(typeof module!=='undefined'&&module.exports)module.exports=API;
  if(!root.document)return;
  // This is a reset hint only. Actual authenticated ID is derived by PTB.
  const hint=()=>JSON.stringify([root.Telegram?.WebApp?.initData||'',root.Telegram?.WebApp?.initDataUnsafe?.user?.id||null]);
  let refreshing=false;
  function reset(){
    if(refreshing)return;
    refreshing=true;
    const doc=root.document;
    try{if(doc.body)doc.body.replaceChildren(doc.createTextNode('Сессия изменена. Открываем пустую мастерскую.'));}catch{}
    // No stale document state survives account change or BFCache restoration.
    root.location.reload();
  }
  const session=create(hint,reset);
  root.KlubokStudioSession=session;
  root.KlubokStudioValidate=valid;
  root.KlubokStudioValidateProject=project;
  root.KlubokStudioValidateDen=den;
  root.KlubokStudioParseFile=parseFile;
  root.document.addEventListener('pointerdown',e=>{if(!session.live()){e.stopImmediatePropagation();e.preventDefault()}},true);
  root.document.addEventListener('keydown',e=>{if(!session.live()){e.stopImmediatePropagation();e.preventDefault()}},true);
  root.document.addEventListener('click',e=>{if(!session.live()){e.stopImmediatePropagation();e.preventDefault()}},true);
  root.document.addEventListener('visibilitychange',()=>session.live());
  root.addEventListener('pagehide',()=>session.clear());
  root.addEventListener('pageshow',e=>{if(e.persisted)reset()});
  root.setInterval(()=>session.live(),500);
})(typeof window==='undefined'?globalThis:window);

