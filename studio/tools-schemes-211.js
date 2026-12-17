/* Read existing editor projects without rewriting them. TXT copies are separate. */
(() => {
  'use strict';
  const PREFIX = 'knit6.schemeText211.';
  const LIMIT = 60, MAX_TEXT = 120000;
  const namespace = (window.PetelkaTools ||= {});
  const userKey = () => PREFIX + (window.Telegram?.WebApp?.initDataUnsafe?.user?.id || 'guest');
  const sanitize = value => typeof value === 'string' ? value.trim().slice(0,100) : '';
  function readCopies() {
    const raw = window.localStorage.getItem(userKey());
    if (raw === null) return [];
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved) || !saved.every(r => r && typeof r.id === 'string' && typeof r.title === 'string' && typeof r.text === 'string' && Number.isFinite(r.at))) {
      throw new Error('Сохранённые копии не прочитаны. Ничего не перезаписываю.');
    }
    return saved;
  }

  function saveText(title, content) {
    const text = typeof content === 'string' ? content.replace(/^\uFEFF/,'') : '';
    if (!text.trim() || text.length > MAX_TEXT) {
      throw new Error('Для сохранения нужен непустой TXT до 120 000 символов.');
    }
    const name = sanitize(title) || 'Исправленная схема';
    const prior = readCopies();
    const same = prior.find(item => item.text === text && item.title === name);
    if (same) return same;
    if (prior.length >= LIMIT) throw new Error('Лимит 60 копий. Скачай TXT или удали ненужную копию.');
    const id = window.crypto?.randomUUID?.() || (Date.now() + '-' + Math.random().toString(36).slice(2));
    const item = {id,title:name,text,at:Date.now()};
    try { window.localStorage.setItem(userKey(), JSON.stringify([item, ...prior])); }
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
    ctx.page('<section class="pet10"><h1>Мои схемы</h1><p>Схемы из редактора и копии TXT хранятся на этом устройстве. Для переноса скачай файл.</p><div id="savedSchemes211"></div></section>');
    const host = ctx.main.querySelector('#savedSchemes211');
    const label = el('label','Поиск по названию');
    const search = el('input');
    search.type = 'search'; search.placeholder = 'Например, шарф';
    label.append(search);
    const tools = el('div',undefined,'bar');
    const list = el('div');
    const status = el('p');
    status.setAttribute('role','status');
    host.append(label,tools,status,list);
    let filter = 'all';
    const choices = new Map([['all','Все'],['project','Из редактора'],['txt','Копии TXT']].map(([value,name]) => [
      value,button(name,() => { filter = value; refresh(); })
    ]));
    tools.append(...choices.values(),button('Импорт / облако',() => library6()));

    function refresh() {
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
        card.append(el('b',title),el('p', Number.isInteger(p.w) && Number.isInteger(p.h) ? 'Редактор · ' + p.w + ' × ' + p.h : 'Редактор'),controls);
        controls.append(button('Открыть',() => loadP(structuredClone(p))),
                        button('Скачать JSON',() => exportFile(new Blob([JSON.stringify(p)],{type:'application/json'}),'petelka.json')));
        list.append(card);
      }
      if (filter !== 'project') for (const item of copies) {
        if (!matches(item.title)) continue;
        const card = el('article',undefined,'card');
        const details = el('details');
        const preview = el('pre',item.text);
        preview.style.whiteSpace = 'pre-wrap';
        preview.style.overflowWrap = 'anywhere';
        details.append(el('summary','Открыть текст'),preview);
        const controls = el('div',undefined,'bar');
        controls.append(button('Скачать TXT',() => exportFile(new Blob(['\uFEFF',item.text],{type:'text/plain;charset=utf-8'}),filename(item.title))),
                        button('Проверить',() => patternReview11(item.text)),
                        button('Удалить копию',() => {
                          if (!window.confirm('Удалить только эту копию TXT с устройства?')) return;
                          try {
                            window.localStorage.setItem(userKey(), JSON.stringify(readCopies().filter(r => r.id !== item.id)));
                            refresh();
                          } catch { status.textContent = 'Не удалось удалить копию. Данные не изменены.'; }
                        }));
        card.append(el('b',item.title),el('p','TXT · ' + new Date(item.at).toLocaleDateString('ru-RU')),details,controls);
        list.append(card);
      }
      if (!list.childElementCount) list.append(el('p','Подходящих схем пока нет.'));
    }
    search.addEventListener('input',refresh);
    refresh();
  }

  namespace.schemes = {render,saveText,listTexts:readCopies};
})();
