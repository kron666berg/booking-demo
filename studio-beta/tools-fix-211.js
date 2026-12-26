/* Petelka Mini App: deterministic, explicitly confirmed TXT copy. */
(function (root) {
  'use strict';
  const ns = root.PetelkaTools ||= {};
  const MAX_BYTES = 96000, MAX_EDITS = 8;
  const total = /^Указано ([0-9]+) п\., по действиям получается ([0-9]+)\.$/u;
  const tail = /(?:=|итого\s*:?)\s*([0-9]+)\s*(?:п(?:ет(?:ля|ли|ель))?\.?)?\s*$/iu;
  function counts(list, key) {
    const m = new Map();
    for (const item of list || []) {
      const k = key(item);
      m.set(k, (m.get(k) || 0) + 1);
    }
    return m;
  }
  const issueKey = item => JSON.stringify([item.line ?? null, item.message]);
  function propose(text, result, run, choice = 'auto') {
    if (typeof text !== 'string' || typeof run !== 'function' || result?.type !== 'rows'
        || /^[\s\uFEFF]*[<[{]/u.test(text) || text.includes('\0')
        || text.length>MAX_BYTES || new TextEncoder().encode(text).length > MAX_BYTES) return null;
    const issues = result.issues || [];
    const lines = text.split(/(\r\n|\r|\n)/u), edits = [];
    const byLine = counts(issues, item => item.line);
    const expected = counts(issues, issueKey);
    for (const item of issues) {
      const line = item.line, found = total.exec(item.message);
      if (!found || !Number.isInteger(line) || line < 1 || line > Math.ceil(lines.length/2) || byLine.get(line) !== 1) continue;
      const pos = (line - 1) * 2, raw = lines[pos], m = tail.exec(raw);
      const [, old, next] = found;
      if (!m || m[1] !== old || old === next || +next < 1 || +next > 10000) continue;
      const start = m.index + m[0].indexOf(m[1]);
      lines[pos] = raw.slice(0, start) + next + raw.slice(start + old.length);
      edits.push({line, old, next});
      expected.delete(issueKey(item));
      if (edits.length >= MAX_EDITS) break;
    }
    if (!edits.length) return null;
    let verified;
    const corrected = lines.join('');
    try { verified = run(corrected, choice); } catch { return null; }
    if (verified?.type !== 'rows') return null;
    const got = counts(verified.issues, issueKey);
    if (got.size !== expected.size || [...got].some(([k,n]) => expected.get(k) !== n)) return null;
    const priorWarnings = counts(result.warnings, x => x);
    if ([...counts(verified.warnings, x => x)].some(([k,n]) => (priorWarnings.get(k) || 0) < n)) return null;
    return {text: corrected, edits: edits.sort((a,b) => a.line - b.line), unresolved: (verified.issues || []).length,
      title: (text.split(/\r\n?|\n/u).find(line => line.trim()) || result.title || 'Схема').trim().slice(0,90)};
  }
  function append(host,text,result,run,choice='auto',lang='ru') {
    if(!host?.isConnected||root.KlubokStudioSession?.live()!==true)return false;
    const l=(ru,en,ka)=>({ru,en,ka}[lang]||ru);
    const p = propose(text, result, run, choice);
    if (!p) return false;
    const doc = host.ownerDocument || root.document;
    const node = (tag, value) => { const el = doc.createElement(tag); if (value) el.textContent = value; return el; };
    const button = (caption, action) => { const el = node('button',caption); el.type = 'button'; el.onclick = action; return el; };
    const box = node('section'); box.className = 'card';
    const active=()=>host.isConnected&&box.isConnected&&root.KlubokStudioSession.live();
    const heading=node('h3',l('Предлагаемые исправления','Suggested corrections','შემოთავაზებული შესწორებები'));
    const changes=node('ul');for(const {line,old,next} of p.edits)changes.append(node('li',l('Строка ','Line ','სტრიქონი ')+line+': '+old+' → '+next));
    box.append(heading,node('p',l('Меняются только заявленные итоги. Оригинал и инструкции рядов остаются как есть.',
      'Only the declared totals change. Original text and row instructions are untouched.',
      'იცვლება მხოლოდ მითითებული ჯამები. ორიგინალი და რიგების ინსტრუქციები უცვლელია.')),changes);
    if(p.unresolved)box.append(node('p',l('Неисправленных замечаний: ','Remaining findings: ','დარჩენილი შენიშვნები: ')+p.unresolved));
    const bar=node('div');bar.className='bar';
    const status=node('p');status.setAttribute('role','status');
    let accepted=false;
    bar.append(button(l('Подтвердить и создать копию','Confirm and create a copy','დადასტურება და ასლის შექმნა'),()=>{
      if(!active()||accepted)return;
      accepted=true;
      bar.replaceChildren(button(l('Скачать исправленный TXT','Download corrected TXT','შესწორებული TXT-ის ჩამოტვირთვა'),async()=>{
        if(!active()||typeof file6!=='function')return;
        try{
          const saved=await file6(new root.Blob([p.text],{type:'text/plain;charset=utf-8'}),'Petelka_Corrected.txt');
          if(active()&&saved===false)status.textContent=l('Скачивание отменено.','Download cancelled.','ჩამოტვირთვა გაუქმდა.');
        }catch{if(active())status.textContent=l('Не удалось скачать копию.','Could not download the copy.','ასლის ჩამოტვირთვა ვერ მოხერხდა.');}
      }));
      if(typeof ns.schemes?.saveText==='function')bar.append(button(l('Сохранить копию в сессии','Save copy in this session','ასლის შენახვა ამ სესიაში'),()=>{
        if(!active())return;
        try{
          const saved=ns.schemes.saveText([...p.title].slice(0,72).join('')+' · '+l('исправленная копия','corrected copy','შესწორებული ასლი'),p.text);
          if(active())status.textContent=saved?l('Исправленная копия сохранена.','Corrected copy saved.','შესწორებული ასლი შენახულია.'):
             l('Не удалось сохранить копию. Можно скачать TXT.','Could not save the copy. Download TXT instead.','ასლი ვერ შეინახა. შეგიძლია ჩამოტვირთო TXT.');
        }catch{if(active())status.textContent=l('Не удалось сохранить копию. Можно скачать TXT.','Could not save the copy. Download TXT instead.','ასლი ვერ შეინახა. შეგიძლია ჩამოტვირთო TXT.');}
      }));
      status.textContent=l('Копия готова. Исходник не изменён.','Copy ready. Original unchanged.','ასლი მზადაა. ორიგინალი უცვლელია.');
    }),button(l('Не исправлять','Do not correct','არ შეასწორო'),()=>{if(active())box.remove()}));
    box.append(bar,status); host.append(box);
    return true;
  }
  ns.fix = {propose, append};
})(typeof window === 'undefined' ? globalThis : window);
