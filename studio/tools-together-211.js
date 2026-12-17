/* The static Mini App hands participation off to the existing Telegram bot. */
(() => {
  'use strict';
  const namespace = (window.PetelkaTools ||= {});
  const BOT = 'petelkastudioapp';
  const MAX_FILE = 512 * 1024;
  const MAX_CLIPBOARD = 3000;
  const INVITE = /^p21_[A-Za-z0-9_-]{32}$/;
  const rootUrl = 'https://t.me/' + BOT;
  function el(tag, content, cls) {
    const n = document.createElement(tag);
    if (content !== undefined) n.textContent = content;
    if (cls) n.className = cls;
    return n;
  }
  function button(text, action) {
    const n = el('button', text); n.type = 'button'; n.onclick = action; return n;
  }
  function draft(command) {
    if (command !== '/savepattern' && command !== '/together') throw Error('Неизвестная команда.');
    return rootUrl + '?text=' + encodeURIComponent(command);
  }
  function invitation(value) {
    if (typeof value !== 'string' || value.length > 220) return null;
    const m = /^https:\/\/t\.me\/petelkastudioapp\?start=([^&#]+)$/i.exec(value.trim());
    if (!m || !INVITE.test(m[1])) return null;
    return rootUrl + '?start=' + m[1];
  }
  function launch(url) {
    if (window.Telegram?.WebApp?.openTelegramLink) window.Telegram.WebApp.openTelegramLink(url);
    else window.open(url, '_blank', 'noopener,noreferrer');
  }
  function fileBody(raw, extension) {
    const value = typeof raw === 'string' ? raw.replace(/^\uFEFF/,'') : '';
    if (!value.trim() || value.indexOf('\x00') >= 0 || new TextEncoder().encode(value).byteLength > MAX_FILE) {
      throw Error('Нужен непустой TXT или JSON до 512 КиБ.');
    }
    if (extension === 'json') {
      try { JSON.parse(value); } catch { throw Error('Не удалось прочитать JSON. Выбери файл схемы или вставь текст в формате TXT.'); }
    }
    return value;
  }
  function exportSelection(selection) {
    const name = 'petelka-scheme.' + selection.extension;
    const blob = new Blob([selection.text], {type: selection.extension === 'json' ? 'application/json' : 'text/plain;charset=utf-8'});
    if (typeof file6 === 'function') return file6(blob, name);
    const url = URL.createObjectURL(blob);
    const a = el('a'); a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function render(ctx) {
    ctx.page('<section class="pet10"><h1>Вяжем вдвоём</h1><p>Приглашение и общие счётчики работают в личном чате бота. Мини-приложение подготавливает схему или открывает приглашение; ничего не отправляется автоматически.</p><div id="together211"></div></section>');
    const host = ctx.main.querySelector('#together211');
    const status = el('p'); status.setAttribute('role','status');
    const source = el('select');
    const label = el('label','Схема с этого устройства'); label.append(source);
    const pasteLabel = el('label','Или вставь схему в текстовом виде');
    const text = el('textarea'); text.rows = 5; text.maxLength = MAX_FILE; pasteLabel.append(text);
    const uploadLabel = el('label','Или выбери свой файл TXT / JSON');
    const upload = el('input'); upload.type = 'file'; upload.accept = '.txt,.json,text/plain,application/json';
    uploadLabel.append(upload);
    const options = [];
    function addOption(title, get) {
      const option = el('option', title);
      option.value = get ? String(options.push(get) - 1) : '';
      source.append(option);
    }
    addOption('Не выбрана', null);
    try {
      const saved = namespace.schemes?.listTexts?.() || [];
      for (const r of saved.slice(0,60)) if (r && typeof r.text === 'string') {
        addOption('TXT: ' + String(r.title || 'Схема').slice(0,100), () => ({text:r.text,extension:'txt'}));
      }
    } catch { status.textContent = 'Не удалось прочитать локальные TXT. Можно выбрать файл или вставить текст.'; }
    if (typeof projects !== 'undefined' && Array.isArray(projects)) {
      for (const p of projects.slice(0,60)) if (p && typeof p === 'object') {
        addOption('Из редактора: ' + String(p.name || 'Схема').slice(0,100),
                  () => ({text:JSON.stringify(p),extension:'json'}));
      }
    }
    let uploaded = null;
    let selectionEpoch = 0;
    upload.addEventListener('change', async () => {
      const epoch = ++selectionEpoch;
      uploaded = null;
      const f = upload.files?.[0];
      if (!f) return;
      source.value = ''; text.value = '';
      try {
        const ext = /\.(txt|json)$/i.exec(f.name)?.[1]?.toLowerCase();
        if (!ext || !f.size || f.size > MAX_FILE) throw Error('Выбери непустой TXT или JSON до 512 КиБ.');
        const contents = new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
        if (epoch !== selectionEpoch) return;
        uploaded = {text:fileBody(contents,ext), extension:ext};
        status.textContent = 'Файл готов к скачиванию или копированию. Ничего не отправлено.';
      } catch (e) { if (epoch === selectionEpoch) status.textContent = e instanceof TypeError ? 'Файл должен быть в UTF-8.' : e.message; }
    });
    function clearUpload() { selectionEpoch++; uploaded = null; upload.value = ''; status.textContent = ''; }
    source.addEventListener('change', () => { clearUpload(); text.value = ''; });
    text.addEventListener('input', () => { clearUpload(); source.value = ''; });
    function selected() {
      const r = uploaded || (source.value !== '' ? options[Number(source.value)]?.() : {text:text.value,extension:'txt'});
      if (!r || !r.text?.trim()) throw Error('Выбери свою схему или вставь текст.');
      return {text:fileBody(r.text,r.extension),extension:r.extension};
    }
    const controls = el('div',undefined,'bar');
    controls.append(button('Скопировать короткий TXT', async () => {
      try {
        const r = selected();
        if (r.extension !== 'txt' || r.text.length > MAX_CLIPBOARD) throw Error('Для JSON или длинного TXT скачай файл.');
        if (!navigator.clipboard?.writeText) throw Error('Буфер обмена недоступен. Скачай файл.');
        await navigator.clipboard.writeText(r.text);
        status.textContent = 'TXT скопирован. Открой чат, отправь команду, затем вставь схему.';
      } catch (e) { status.textContent = e.name === 'NotAllowedError' ? 'Копирование недоступно. Скачай файл.' : e.message; }
    }),button('Скачать файл схемы', async () => {
      try { await exportSelection(selected()); status.textContent = 'Затем открой чат, отправь команду и прикрепи скачанный файл.'; }
      catch (e) { status.textContent = e.message; }
    }));
    const start = button('Открыть чат с командой /savepattern', () => launch(draft('/savepattern')));
    const open = button('Открыть мои совместные проекты', () => launch(draft('/together')));
    const inviteBox = el('input'); inviteBox.type = 'url'; inviteBox.maxLength = 220; inviteBox.autocapitalize = 'off'; inviteBox.autocomplete = 'off'; inviteBox.spellcheck = false;
    const inviteLabel = el('label','Уже есть ссылка-приглашение? Вставь её сюда.'); inviteLabel.append(inviteBox);
    const join = button('Открыть приглашение в Telegram', () => {
      const link = invitation(inviteBox.value);
      if (!link) { status.textContent = 'Нужна ссылка-приглашение от Петельки формата https://t.me/petelkastudioapp?start=p21_…'; return; }
      status.textContent = ''; launch(link);
    });
    const steps = el('p','В чате отправь /savepattern, затем вставь TXT или прикрепи файл. Открой сохранённую схему в «Мои схемы» и нажми «Вяжем вдвоём». Ссылку получит только тот, кому ты её перешлёшь.');
    host.append(el('h2','Создать приглашение'),label,pasteLabel,uploadLabel,controls,start,steps,
      el('h2','Продолжить или присоединиться'),open,inviteLabel,join,status);
  }
  namespace.together = {render};
})();
