/* Read existing editor projects without rewriting them. TXT copies are separate. */
(() => {
  'use strict';
  const LIMIT = 60, MAX_TEXT = 120000, PREVIEW = 4000;
  const namespace = (window.PetelkaTools ||= {});
  const session=()=>window.KlubokStudioSession;
  const sanitize = value => typeof value === 'string' ? [...value.trim()].slice(0,100).join('') : '';
  const validText=(value,max)=>{
    if(typeof value!=='string'||value.length>max*2)return false;
    let n=0;
    for(const c of value){const cp=c.codePointAt(0);if(++n>max||cp===0||cp>=0xd800&&cp<=0xdfff)return false}
    return true;
  };
  const exactCopy=(a,b)=>a.id===b.id&&a.title===b.title&&a.text===b.text&&a.at===b.at;
  const sameCopies=(a,b)=>a.length===b.length&&a.every((v,i)=>exactCopy(v,b[i]));
  function readCopies() {
    const saved = session().read('copies',[]);
    if (!Array.isArray(saved)||saved.length>LIMIT||!saved.every(r=>r&&validText(r.id,100)&&validText(r.title,100)&&
         validText(r.text,MAX_TEXT)&&Number.isSafeInteger(r.at)&&r.at>=0)) {
      throw new Error('Сохранённые копии не прочитаны. Ничего не перезаписываю.');
    }
    return saved;
  }

  function saveText(title, content) {
    const text = typeof content === 'string' ? content.replace(/^\uFEFF/,'') : '';
    if (!text.trim()||!validText(text,MAX_TEXT)) {
      throw new Error('Для сохранения нужен непустой TXT до 120 000 символов.');
    }
    const name = sanitize(title) || 'Исправленная схема';
    if(!validText(name,100))throw Error('Проверь название схемы.');
    const prior = readCopies();
    const same = prior.find(item => item.text === text && item.title === name);
    if (same) return same;
    if (prior.length >= LIMIT) throw new Error('Лимит 60 копий. Скачай TXT или удали ненужную копию.');
    const id = window.crypto?.randomUUID?.() || (Date.now() + '-' + Math.random().toString(36).slice(2));
    if(prior.some(item=>item.id===id))throw Error('Не удалось выделить отдельный номер. Полка не изменена.');
    const item = {id,title:name,text,at:Date.now()};
    try { if(!session().write('copies',[item,...prior]))throw Error('session ended'); }
    catch { throw new Error('На устройстве не удалось сохранить копию. Скачай TXT, чтобы её не потерять.'); }
    return item;
  }

  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function button(text, fn) {
    const b = el('button',text);
    b.type = 'button';
    b.onclick = fn;
    return b;
  }
  function filename(name) {
    return (sanitize(name).replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_') || 'petelka') + '.txt';
  }
  function exportFile(blob, name) {
    if (typeof file6 === 'function') return file6(blob,name);
    const a = el('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href),60000);
  }
  function render(ctx) {
    const l=(ru,en,ka)=>({ru,en,ka}[ctx.lang]||ru);
    ctx.page('<section class="pet10"><h1>'+l('Мои схемы','My patterns','ჩემი სქემები')+'</h1><p>'+
      l('Проекты и копии TXT хранятся в этой сессии. Для переноса скачай файл.','Projects and TXT copies stay in this session. Download a file to transfer them.','პროექტები და TXT ასლები ამ სესიაში ინახება. გადასატანად ჩამოტვირთე ფაილი.')+
      '</p><div id="savedSchemes211"></div></section>');
    const host = ctx.main.querySelector('#savedSchemes211');
    const active=()=>host.isConnected&&session()?.live()===true;
    const label = el('label',l('Поиск по названию','Search by name','სახელით ძებნა'));
    const search = el('input');
    search.type = 'search'; search.placeholder = l('Например, шарф','For example, scarf','მაგალითად, შარფი');
    label.append(search);
    const tools = el('div',undefined,'bar');
    const list = el('div');
    const status = el('p');
    status.setAttribute('role','status');
    host.append(label,tools,status,list);
    let filter = 'all';
    const choices = new Map([['all',l('Все','All','ყველა')],['project',l('Из редактора','From editor','რედაქტორიდან')],['txt',l('Копии TXT','TXT copies','TXT ასლები')]].map(([value,name]) => [
      value,button(name,() => { if(active()){filter = value; refresh()} })
    ]));
    tools.append(...choices.values(),button(l('Импорт и приватные копии','Import and private copies','შემოტანა და პირადი ასლები'),() => {if(active())library6()}));

    function refresh() {
      if(!active())return;
      for (const [value, b] of choices) b.setAttribute('aria-pressed',String(filter === value));
      list.replaceChildren();
      status.textContent = '';
      let copies = [];
      try { copies = readCopies(); }
      catch { status.textContent = 'Локальные TXT не прочитаны. Проекты редактора не изменены.'; }
      const existing = typeof projects === 'undefined' || !Array.isArray(projects) ? [] : projects;
      const matches = title => title.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase());
      if (filter !== 'txt') for (const p of existing) {
        if (!p || typeof p !== 'object') continue;
        const title = sanitize(p.name) || 'Проект без названия';
        if (!matches(title)) continue;
        const card = el('article',undefined,'card');
        const controls = el('div',undefined,'bar');
        const heading=el('b',title);heading.setAttribute('data-no-translate','');card.append(heading,el('p', Number.isInteger(p.w) && Number.isInteger(p.h) ? 'Редактор · ' + p.w + ' × ' + p.h : 'Редактор'),controls);
        const projectActive=()=>active()&&card.isConnected&&projects===existing&&existing.includes(p);
        controls.append(button(l('Открыть','Open','გახსნა'),()=>{if(projectActive())loadP(structuredClone(p))}),
                        button(l('Скачать JSON','Download JSON','JSON-ის ჩამოტვირთვა'),()=>{
                          if(projectActive())return exportFile(new Blob([JSON.stringify(p)],{type:'application/json'}),'petelka.json');
                        }));
        list.append(card);
      }
      if (filter !== 'project') copies.forEach((item,index)=>{
        if (!matches(item.title)) return;
        const card = el('article',undefined,'card'),details=el('details');
        const itemActive=()=>active()&&card.isConnected;
        details.append(el('summary',l('Открыть текст','Open text','ტექსტის გახსნა')));
        details.addEventListener('toggle',()=>{
          if(!details.open||!itemActive()||details.children.length>1)return;
          const shown=[...item.text.slice(0,2*PREVIEW)].slice(0,PREVIEW).join('');
          const preview=el('pre',shown);
          preview.style.whiteSpace='pre-wrap';preview.style.overflowWrap='anywhere';
          details.append(preview);
          if(shown.length<item.text.length)details.append(el('p',l('Показано начало. Полный текст доступен в TXT.','Showing the beginning. Download TXT for the full text.','ნაჩვენებია დასაწყისი. სრული ტექსტისთვის ჩამოტვირთე TXT.')));
        });
        const controls = el('div',undefined,'bar');
        controls.append(button(l('Скачать TXT','Download TXT','TXT-ის ჩამოტვირთვა'),()=>{
                          if(itemActive())return exportFile(new Blob(['\uFEFF',item.text],{type:'text/plain;charset=utf-8'}),filename(item.title));
                        }),
                        button(l('Проверить','Check','შემოწმება'),()=>{if(itemActive())patternReview11(item.text)}),
                        button(l('Удалить копию','Remove copy','ასლის წაშლა'),()=>{
                          if(!itemActive()||!window.confirm(l('Удалить только эту копию TXT из текущей сессии?','Remove only this TXT copy from the current session?','წაიშალოს მხოლოდ ეს TXT ასლი მიმდინარე სესიიდან?')))return;
                          try{
                            const current=readCopies();
                            if(!itemActive()||!sameCopies(current,copies)||
                               !session().write('copies',current.filter((_,i)=>i!==index)))throw Error('stale copies');
                            refresh();
                          }catch{if(itemActive())status.textContent=l('Список изменился или недоступен. Открой его заново; ничего не удалено.',
                            'The list changed or is unavailable. Reopen it; nothing was removed.',
                            'სია შეიცვალა ან მიუწვდომელია. ხელახლა გახსენი; არაფერი წაშლილა.');}
                        }));
        const heading=el('b',item.title);heading.setAttribute('data-no-translate','');card.append(heading,el('p','TXT · '+new Date(item.at).toLocaleDateString({ru:'ru-RU',en:'en-GB',ka:'ka-GE'}[ctx.lang]||'ru-RU')),details,controls);
        list.append(card);
      });
      if (!list.childElementCount) list.append(el('p',l('Подходящих схем пока нет.','No matching patterns.','შესაბამისი სქემები ჯერ არ არის.')));
    }
    search.addEventListener('input',refresh);
    refresh();
  }

  namespace.schemes = {render,saveText,listTexts:readCopies};
})();
