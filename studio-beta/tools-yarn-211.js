/* Project suggestions and explicit shelf-file transfer. No network or account storage here. */
(() => {
  'use strict';
  const prefix = 'knit6.den.';
  const presets = [
    ['Небольшой чехол для очков',110,125,450,'полоска у края'],
    ['Повязка на голову для взрослого',170,100,330,'полоска вдоль края'],
    ['Шапка для взрослого без отворота',300,100,330,'полоски на тулье'],
    ['Простой короткий шарф',470,100,400,'полоски на концах'],
  ];
  const valid = (n, min, max) => typeof n === 'number' && Number.isFinite(n) && min <= n && n <= max;
  const shade = s => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : '';
  const clean = (s, size) => typeof s === 'string' ? s.trim().slice(0,size) : '';
  function shelf(storage, uid) {
    let saved;
    try { saved = JSON.parse(storage.getItem(prefix + (uid || 'guest'))); }
    catch { return []; }
    return stockEntries(saved);
  }
  // Number -> shortest decimal, as used by the bot, then exact integer floor.
  function meters(g,m) {
    if(!valid(g,0,100000)||!valid(m,0,10000))return null;
    const decimal=n=>{
      const [mantissa,exponent='0']=String(n).split('e'),[whole,part='']=mantissa.split('.');
      const scale=part.length-Number(exponent);
      return scale>=0?[BigInt(whole+part),10n**BigInt(scale)]:[BigInt(whole+part)*10n**BigInt(-scale),1n];
    };
    const [a,b]=decimal(g),[c,d]=decimal(m);
    return Number(a*c/(b*d*100n));
  }
  // M09 exact rational planning. Display ceiling and shelf floor are
  // intentionally different: never buy too little or claim stock you lack.
  function yarnExact15(mode,measures,target,reserve){
    const finite=(n,a,b)=>typeof n==='number'&&Number.isFinite(n)&&a<=n&&n<=b;
    const decimal=n=>{
      const [mantissa,exponent='0']=String(n).split('e'),[whole,part='']=mantissa.split('.');
      const scale=part.length-Number(exponent);
      return scale>=0?[BigInt(whole+part),10n**BigInt(scale)]:[BigInt(whole+part)*10n**BigInt(-scale),1n];
    };
    const mul=(a,b)=>[a[0]*b[0],a[1]*b[1]],div=(a,b)=>[a[0]*b[1],a[1]*b[0]];
    if(mode==='lot'){
      const [g,m]=measures||[];
      if(!finite(g,1,100000)||!finite(m,1,10000)||!(target===null||finite(target,1,10000)))return null;
      const [n,d]=div(mul(decimal(g),decimal(m)),[100n,1n]);
      let comparable=true;
      if(target!==null){
        const [a,b]=decimal(m),[c,f]=decimal(target),diff=a*f-c*b;
        comparable=(diff<0n?-diff:diff)*100n<=15n*c*b;
      }
      return {remaining:Number(n/d),comparable};
    }
    if(!Array.isArray(measures)||!finite(reserve,0,100))return null;
    let base;
    if(mode==='swatch'){
      if(measures.length!==5||!measures.every(n=>finite(n,.001,10000))||!finite(target,1,10000))return null;
      const [w,h,g,a,b]=measures.map(decimal);
      base=div(mul(mul(g,a),mul(b,decimal(target))),mul(mul(w,h),[100n,1n]));
    }else if(mode==='meters'){
      if(measures.length!==1||!finite(measures[0],.001,1000000)||!(target===null||finite(target,1,10000)))return null;
      base=decimal(measures[0]);
    }else return null;
    const [rn,rd]=decimal(reserve),[n,d]=mul(base,[100n*rd+rn,100n*rd]);
    if(n*100n<d||n>1000000n*d)return null;
    return Number((n+d-1n)/d);
  }
  const shelfKind='petelka-yarn-shelf-v1';
  const keys=(o,names)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===names.length&&names.every(k=>Object.hasOwn(o,k));
  const lotText=s=>{
    if(typeof s!=='string'||s.length>160||/[\u0000-\u001f]/u.test(s))throw Error('bad_shelf');
    let n=0;for(const x of s){const cp=x.codePointAt(0);if(++n>80||cp>=0xd800&&cp<=0xdfff)throw Error('bad_shelf')}
    // Python's strip/split does not count the embedded BOM as whitespace.
    return s.replace(/[^\S\uFEFF]+|\u0085/gu,' ').replace(/^ | $/g,'');
  };
  function transferBase(x) {
    if(!keys(x,['name','g','m','c','fiber'])||!valid(x.g,1,100000)||!valid(x.m,1,10000))throw Error('bad_shelf');
    const name=lotText(x.name),fiber=lotText(x.fiber),originalColor=lotText(x.c);
    if(!name||name!==x.name||fiber!==x.fiber||originalColor!==x.c)throw Error('noncanonical_shelf');
    return {name,g:x.g,m:x.m,c:originalColor,fiber};
  }
  function transferRow(x) {
    const row=transferBase(x),color=shade(row.c);
    if(!color)throw Error('color_shelf');
    return {...row,c:color};
  }
  // Never infer hexadecimal colors or mutate the selected original file.
  function inspectShelf(doc){
    if(!keys(doc,['kind','stock'])||doc.kind!==shelfKind||!Array.isArray(doc.stock)||doc.stock.length<1||doc.stock.length>100)throw Error('bad_shelf');
    const rows=doc.stock.map(transferBase);
    const identity=x=>JSON.stringify([fold(x.name),x.m,shade(x.c)||fold(x.c),fold(x.fiber)]);
    if(new Set(rows.map(identity)).size!==rows.length)throw Error('duplicate_shelf');
    return {rows,unresolved:rows.map((row,index)=>({index,row})).filter(x=>!shade(x.row.c))};
  }
  function resolveShelf(doc,choices){
    const {rows,unresolved}=inspectShelf(doc);
    if(!Array.isArray(choices)||choices.length!==unresolved.length)throw Error('color_shelf');
    const pending=new Set(unresolved.map(x=>x.index)),chosen=new Map();
    for(const item of choices){
      if(!keys(item,['index','color'])||!Number.isSafeInteger(item.index)||!pending.has(item.index)||chosen.has(item.index)||!shade(item.color))throw Error('color_shelf');
      chosen.set(item.index,shade(item.color));
    }
    // Already exact rows cannot be silently recolored; reject post-map duplicates.
    return shelfFile(rows.map((x,i)=>chosen.has(i)?{...x,c:chosen.get(i)}:x));
  }
  // Normalize for preview only; never infer that a lookalike is the same lot.
  const fold=s=>[...s].map(c=>c.toLowerCase()).join('').replace(/ß/g,'ss').replace(/ς/g,'σ');
  const lotKey=x=>JSON.stringify([fold(x.name),x.m,x.c,fold(x.fiber)]);
  const exactLot=(a,b)=>['name','g','m','c','fiber'].every(k=>Object.is(a[k],b[k]));
  function mergeIdentity(row) {
    const canonical=transferRow(row);
    if(!exactLot(canonical,row))throw Error('noncanonical_shelf');
    return lotKey(canonical);
  }
  function shelfFile(stock) {
    if(!Array.isArray(stock)||stock.length<1||stock.length>100)throw Error('size_shelf');
    const rows=stock.map(transferRow);
    if(new Set(rows.map(lotKey)).size!==rows.length)throw Error('duplicate_shelf');
    return {kind:shelfKind,stock:rows};
  }
  function shelfImport(doc,stock) {
    if(!keys(doc,['kind','stock'])||doc.kind!==shelfKind||!Array.isArray(stock)||stock.length>200)throw Error('bad_shelf');
    const input=shelfFile(doc.stock).stock,next=stock.slice(),matched=new Set(),changes=[];
    for(const incoming of input){
      const candidates=[];
      stock.forEach((prior,i)=>{
        // Unnormalized legacy labels aren't an authority for overwriting or merging.
        if(fold(lotText(prior.name))===fold(incoming.name)&&prior.m===incoming.m&&shade(prior.c)===incoming.c&&fold(lotText(prior.fiber))===fold(incoming.fiber))candidates.push(i);
      });
      if(candidates.length>1||candidates.some(i=>matched.has(i)))throw Error('duplicate_shelf');
      const i=candidates[0];
      if(i===undefined){next.push(incoming);changes.push({prior:null,incoming});continue}
      matched.add(i);
      const prior=stock[i];
      // No case-based overwrite: two similarly named lots can be distinct.
      if(prior.name!==incoming.name||prior.fiber!==incoming.fiber)throw Error('duplicate_shelf');
      if(!exactLot(prior,incoming)){next[i]=incoming;changes.push({prior,incoming})}
    }
    if(next.length>200)throw Error('size_shelf');
    return {next,changes};
  }
  function stockEntries(saved) {
    if (!Array.isArray(saved?.stock)) return [];
    return saved.stock.filter(s => s && typeof s === 'object').map(s => {
      const name = clean(s.name,80) || 'Без названия';
      const grams = valid(s.g,1,100000) ? s.g : null;
      const density = valid(s.m,1,10000) ? s.m : null;
      return {name, grams, density, color:shade(s.c), fiber:clean(s.fiber,80),
        meters:grams != null && density != null ? meters(grams,density) : null};
    });
  }
  function compatible(a,b) {
    if (a===b || !a.color || !b.color || !a.fiber || a.fiber.toLowerCase()!==b.fiber.toLowerCase()
      || !a.density || !b.density || Math.min(a.density,b.density)/Math.max(a.density,b.density)<.90) return false;
    return Math.hypot(...[1,3,5].map(i => parseInt(a.color.slice(i,i+2),16)-parseInt(b.color.slice(i,i+2),16))) >= 64;
  }
  function ideas(stock) {
    const result=[];
    for (const [title,base,low,high,accentDetail] of presets) {
      const candidates=stock.filter(s => s.meters!=null && low<=s.density && s.density<=high)
        .sort((a,b)=>a.meters-b.meters);
      const need=Math.ceil(base*1.25);
      const single=candidates.find(x=>x.meters>=need);
      if (single) result.push({title,main:single,need});
      const mainNeed=Math.ceil(base*.85*1.25), accentNeed=Math.ceil(base*.15*1.25);
      for (const main of candidates) {
        if (main.meters<mainNeed) continue;
        const accent=candidates.find(x=>x.meters>=accentNeed && compatible(main,x));
        if (!accent) continue;
        if (!single) result.push({title,main,need:mainNeed,accent,accentNeed,accentDetail});
        else result[result.length-1].alternate = { main, need:mainNeed, accent, accentNeed, accentDetail };
        break;
      }
    }
    return result;
  }
  function add(to,tag,value) {
    const node=document.createElement(tag);
    if (value!=null) node.textContent=value;
    to.append(node);
    return node;
  }
  function button(to,label,action) {
    const b=add(to,'button',label);
    b.type='button';
    b.addEventListener('click',action);
    return b;
  }
  function colorText(s) { return s.color ? ' · оттенок на полке '+s.color : ' · цвет не указан'; }
  function render(ctx) {
    let entries=[];
    try { entries=stockEntries(window.KlubokStudioSession.read('den',{})); } catch {}
    ctx.page('<div class="pet10"><h1>Свяжем из того, что есть</h1><p>Выбери один или два остатка с полки. Пряжу не списываю.</p><div data-yarn-select-211></div><div data-yarn-controls-211 class="bar"></div><div data-yarn-result-211 aria-live="polite"></div></div>');
    const picker=ctx.main.querySelector('[data-yarn-select-211]');
    const controls=ctx.main.querySelector('[data-yarn-controls-211]');
    const result=ctx.main.querySelector('[data-yarn-result-211]');
    button(controls,entries.length ? 'Открыть полку и изменить остатки' : 'Добавить пряжу на полку',()=>ctx.go('stock'));
    button(controls,'Рассчитать расход по образцу',()=>ctx.go('yarn'));
    if (!entries.length) {
      add(result,'p','На полке пока нет остатков. Добавь пряжу: остаток в граммах, метраж на 100 г, состав и цвет с этикетки.');
      return;
    }
    const selected=new Set(), toggles=[];
    entries.forEach((s,i)=>{
      const card=add(picker,'div');
      card.className='card';
      const b=button(card,s.name,()=>{
        if (selected.has(i)) selected.delete(i);
        else if (selected.size<2) selected.add(i);
        else {
          result.replaceChildren();
          add(result,'p','Можно выбрать два остатка. Сними одну отметку.');
          return;
        }
        toggles.forEach((node,j)=>{
          const chosen=selected.has(j);
          node.textContent=(chosen?'✓ ':'')+entries[j].name;
          node.setAttribute('aria-pressed',String(chosen));
        });
        result.replaceChildren();
      });
      b.setAttribute('aria-pressed','false');
      toggles.push(b);
      add(card,'p',(s.meters==null?'Не указан подтверждённый остаток или метраж':s.grams+' г · '+s.density+' м/100 г · '+s.meters+' м')+colorText(s));
    });
    const choose=button(controls,'Подобрать идеи',()=>{
      result.replaceChildren();
      const items=[...selected].map(i=>entries[i]);
      if (!items.length) { add(result,'p','Сначала выбери один или два остатка.'); return; }
      if (items.some(s=>s.meters==null))
        add(result,'p','Позиции без веса или метража не учитываю. Уточни данные на полке.');
      const rec=ideas(items);
      function pairText(r) {
        return `Основа: ${r.main.name}${colorText(r.main)}, ${r.need} м из ${r.main.meters} м. Акцент: ${r.accent.name}${colorText(r.accent)}, ${r.accentNeed} м из ${r.accent.meters} м, ${r.accentDetail}.`;
      }
      for (const r of rec) {
        const card=add(result,'div'); card.className='card';
        add(card,'b',r.title);
        add(card,'p',r.accent?pairText(r):`${r.main.name}${colorText(r.main)}: нужно около ${r.need} м из ${r.main.meters} м.`);
        if (r.alternate) add(card,'p','Вариант из двух остатков: '+pairText(r.alternate));
      }
      if (!rec.length) add(result,'p','Пока не вижу проекта, для которого выбранных остатков уверенно хватит.');
      if (items.length===2 && !compatible(...items))
        add(result,'p','Эти остатки по умолчанию считаю отдельно: данных о совместимости либо контрасте не хватает. Если хочешь сочетать их, свяжи образец обеими нитями и проверь его после стирки.');
      add(result,'p','Расход приблизительный и уже включает запас 25%. Свяжи образец выбранным узором и сверь метраж с описанием. Цвет указан так, как сохранён на полке.');
    });
    choose.classList.add('cta');
  }
  function renderMeasure(ctx){
    const l=(ru,en,ka)=>({ru,en,ka}[ctx.lang]||ru),status=(ru,en,ka)=>l(ru,en,ka);
    ctx.page('<div class="pet10"><h1>'+l('Хватит ли пряжи?','Enough yarn?','ძაფი საკმარისია?')+'</h1><p>'+
      l('Оцени расход по образцу или исходному метражу. Остатки разных мотков не складываются и не списываются.','Estimate from a swatch or a known length. Lots are neither pooled nor reduced.','ხარჯი გამოთვალე ნიმუშით ან ცნობილი სიგრძით. პარტიები არ ჯამდება და მარაგი არ მცირდება.')+
      '</p><div data-yarn-measure-15></div></div>');
    const node=ctx.main.querySelector('[data-yarn-measure-15]'),form=add(node,'form'),result=add(node,'div');
    result.setAttribute('aria-live','polite');const group=add(form,'div');
    const modeLabel=add(group,'label',l('Способ','Method','მეთოდი')),mode=add(modeLabel,'select');
    for(const [v,t] of [['swatch',l('По образцу','From swatch','ნიმუშიდან')],['meters',l('По метражу','From length','სიგრძიდან')]])add(mode,'option',t).value=v;
    const fields=add(form,'div'),choose=add(form,'fieldset');
    add(choose,'legend',l('Сравнить с позициями на полке (необязательно)','Compare with yarn lots (optional)','შეადარე მარაგის პარტიებს (არასავალდებულო)'));
    let snapshot=[];
    try{const all=window.KlubokStudioSession.read('den',{}).stock;if(Array.isArray(all)&&all.length<=200)snapshot=all.slice()}catch{}
    const readouts=[],stockFingerprint=JSON.stringify(snapshot);
    for (const lot of snapshot){
      let raw;try{raw=transferRow(lot)}catch{continue}
      const label=add(choose,'label'),input=add(label,'input');input.type='checkbox';
      label.append(document.createTextNode(' '+raw.name+' · '+raw.g+' '+l('г','g','გ')+' · '+raw.c));
      readouts.push([input,raw]);
    }
    if(!readouts.length)add(choose,'p',l('Подходящих позиций на полке пока нет.','No valid lots are available yet.','მარაგში შესაბამისი პარტიები ჯერ არ არის.'));
    if(readouts.length!==snapshot.length)add(choose,'p',l('Некоторые позиции пропущены: проверь остаток, метраж и цвет на полке.','Some lots were skipped. Check their weight, length and color.','ზოგი პარტია გამოტოვებულია. შეამოწმე წონა, სიგრძე და ფერი.'));
    const submit=add(form,'button',l('Посчитать','Calculate','გამოთვლა'));submit.classList.add('cta');submit.type='submit';
    button(node,l('Открыть полку','Open shelf','მარაგის გახსნა'),()=>ctx.go('stock'));
    const vars={};
    const field=(id,label,example,optional=false)=>{
      const row=add(fields,'label',label),input=add(row,'input');
      input.inputMode='decimal';input.maxLength=12;input.placeholder=example;input.required=!optional;
      vars[id]=input;return input;
    };
    function redraw(){
      result.replaceChildren();fields.replaceChildren();
      if(mode.value==='swatch'){
        field('w',l('Ширина образца, см','Swatch width, cm','ნიმუშის სიგანე, სმ'),'10').value='10';
        field('h',l('Высота образца, см','Swatch height, cm','ნიმუშის სიმაღლე, სმ'),'10').value='10';
        field('g',l('Вес образца, г','Swatch weight, g','ნიმუშის წონა, გ'),'5');
        field('a',l('Ширина детали, см','Piece width, cm','დეტალის სიგანე, სმ'),'30');
        field('b',l('Высота детали, см','Piece height, cm','დეტალის სიმაღლე, სმ'),'40');
      }else field('met',l('Исходный метраж, м','Required length before reserve, m','სიგრძე მარაგის გარეშე, მ'),'200');
      field('target',l('Метраж выбранной пряжи, м/100 г','Chosen yarn length, m/100 g','შერჩეული ძაფის სიგრძე, მ/100 გ'),'220',mode.value==='meters');
      field('reserve',l('Запас, %','Reserve, %','დანამატი, %'),'25').value='25';
    }
    mode.value='swatch';mode.addEventListener('change',redraw);redraw();
    form.addEventListener('input',()=>result.replaceChildren());
    function value(k){
      const raw=vars[k].value.trim().replace(',','.');
      return /^\d{1,7}(?:\.\d{1,3})?$/.test(raw)?Number(raw):NaN;
    }
    function active(){return form.isConnected&&window.KlubokStudioSession.live()}
    form.addEventListener('submit',e=>{
      e.preventDefault();result.replaceChildren();
      if(!active())return;
      if(JSON.stringify(window.KlubokStudioSession.read('den',{}).stock||[])!==stockFingerprint){
        add(result,'p',status('Полка изменилась. Открой расчёт заново.','Shelf changed. Reopen this calculation.','მარაგი შეიცვალა. გამოთვლა ხელახლა გახსენი.'));return;
      }
      const measures=(mode.value==='swatch'?['w','h','g','a','b']:['met']).map(value),
        target=mode.value==='meters'&&!vars.target.value.trim()?null:value('target'),reserve=value('reserve'),
        required=yarnExact15(mode.value,measures,target,reserve);
      if(required===null){add(result,'p',status('Проверь мерки, метраж и запас 0–100%. До трёх знаков после запятой.','Check measurements, length and 0–100% reserve. Use up to three decimal places.','შეამოწმე ზომები, სიგრძე და 0–100% დანამატი. გამოიყენე მაქსიმუმ სამი ათწილადი.'));return}
      const label=l('Хватит ли пряжи?','Enough yarn?','ძაფი საკმარისია?');
      add(result,'h2',l('Нужно около ','Need about ','საჭიროა დაახლოებით ')+required+l(' м',' m',' მ'));
      const picked=readouts.filter(([input])=>input.checked);
      if(picked.length>100){add(result,'p',l('Выбери не больше 100 позиций для одного расчёта.','Select up to 100 lots per calculation.','ერთი გამოთვლისთვის მაქსიმუმ 100 პარტია აირჩიე.'));return;}
      const stock=picked.map(([,v])=>({...v,...yarnExact15('lot',[v.g,v.m],target,0)}));
      for(const lot of stock){
        const enough=lot.remaining>=required;
        const units=l(' м',' m',' მ');
        const text=!lot.comparable?l('метраж отличается больше чем на 15%','length differs by more than 15%','სიგრძე 15%-ზე მეტად განსხვავდება'):
          !enough?l('не хватает ','short by ','აკლია ')+(required-lot.remaining)+units:l('хватает; останется ','enough; remaining ','საკმარისია; დარჩება ')+(lot.remaining-required)+units;
        add(result,'p',lot.name+' · '+lot.remaining+units+' · '+text);
      }
      add(result,'p',l('Сверь состав, номер партии и плотность образца. Сравнение метража не гарантирует замену пряжи.',
        'Check fiber, dye lot and swatch gauge. Length alone does not establish suitability.',
        'შეამოწმე ბოჭკო, პარტიის ნომერი და ნიმუშის სიმკვრივე. მხოლოდ სიგრძე თავსებადობას არ ადასტურებს.'));
      const audit={app:'petelka-audit',version:1,kind:'yarn',data:{label,math_revision:15,mode:mode.value,measures,target,reserve,required,stock}};
      button(result,l('Проверить расчёт','Check estimate','გამოთვლის შემოწმება'),()=>{if(active())ctx.check(JSON.stringify(audit))});
      button(result,l('Выгрузить расчёт JSON','Export estimate JSON','JSON გამოთვლის ჩამოტვირთვა'),()=>{if(active())ctx.download(new Blob([JSON.stringify(audit)],{type:'application/json'}),'petelka-yarn-estimate.json')});
    });
  }
  window.PetelkaTools=window.PetelkaTools||{};
  window.PetelkaTools.yarn={render,meters,shelfFile,shelfImport,transferRow,inspectShelf,resolveShelf,mergeIdentity};
  window.PetelkaTools.yarnMeasure={render:renderMeasure};
  // CommonJS exports are only used by offline tests, not the Mini App.
  if (typeof module!=='undefined' && module.exports) module.exports={shelf,ideas,compatible,meters,shelfFile,shelfImport,transferRow,inspectShelf,resolveShelf,mergeIdentity,renderMeasure,yarnExact15};
})();
