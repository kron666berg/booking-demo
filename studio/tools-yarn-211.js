/* Read-only project suggestions for the current Mini App yarn shelf. */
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
    if (!Array.isArray(saved?.stock)) return [];
    return saved.stock.filter(s => s && typeof s === 'object').map(s => {
      const name = clean(s.name,80) || 'Без названия';
      const grams = valid(s.g,1,100000) ? s.g : null;
      const density = valid(s.m,1,10000) ? s.m : null;
      return {name, grams, density, color:shade(s.c), fiber:clean(s.fiber,80),
        meters:grams != null && density != null ? Math.floor(grams*density/100) : null};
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
    try { entries=shelf(window.localStorage, window.Telegram?.WebApp?.initDataUnsafe?.user?.id); } catch {}
    ctx.page('<div class="pet10"><h1>Свяжем из того, что есть</h1><p>Выбери один или два остатка с полки. Пряжу не списываю.</p><div data-yarn-select-211></div><div data-yarn-controls-211 class="bar"></div><div data-yarn-result-211 aria-live="polite"></div></div>');
    const picker=ctx.main.querySelector('[data-yarn-select-211]');
    const controls=ctx.main.querySelector('[data-yarn-controls-211]');
    const result=ctx.main.querySelector('[data-yarn-result-211]');
    button(controls,entries.length ? 'Открыть полку и изменить остатки' : 'Добавить пряжу на полку',()=>ctx.go('stock'));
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
    button(controls,'Рассчитать расход по образцу',()=>ctx.go('yarn'));
  }
  window.PetelkaTools=window.PetelkaTools||{};
  window.PetelkaTools.yarn={render};
  // CommonJS exports are only used by offline tests, not the Mini App.
  if (typeof module!=='undefined' && module.exports) module.exports={shelf,ideas,compatible};
})();
