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
  function fileBody(raw, extension, l) {
    const value = typeof raw === 'string' ? raw.replace(/^\uFEFF/,'') : '';
    if (!value.trim() || value.length > MAX_FILE || value.indexOf('\x00') >= 0 || /[\uD800-\uDFFF]/u.test(value) || new TextEncoder().encode(value).byteLength > MAX_FILE) {
      throw Error(l('Нужен непустой TXT или JSON до 512 КиБ без повреждённых символов.','Use a non-empty TXT or JSON up to 512 KiB without invalid characters.','გამოიყენე არაცარიელი TXT ან JSON 512 KiB-მდე დაზიანებული სიმბოლოების გარეშე.'));
    }
    if (extension === 'json') {
      try {
        const parsed=window.KlubokStudioParseFile(value);
        const valid=x=>typeof x==='string' ? !/[\uD800-\uDFFF]/u.test(x)
          : x===null || typeof x!=='object' || Object.entries(x).every(([key,child])=>valid(key)&&valid(child));
        if(!valid(parsed)) throw Error('invalid_unicode_scalar');
      } catch { throw Error(l('Не удалось прочитать JSON. Выбери файл схемы или вставь текст в формате TXT.','Could not read JSON. Choose a pattern file or paste TXT.','JSON ვერ წავიკითხე. აირჩიე სქემის ფაილი ან ჩასვი TXT ტექსტი.')); }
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
    return true;
  }
  function render(ctx) {
    const l=(ru,en,ka)=>({ru,en,ka}[ctx.lang]||ru);
    ctx.page('<section class="pet10"><h1>'+l('Вяжем вдвоём','Knit together','ერთად ქსოვა')+'</h1><p>'+
      l('Приглашение и счётчики работают в личном чате. Здесь можно подготовить схему; ничего не отправляется автоматически.', 'Invites and counters work in private chat. Prepare a pattern here; nothing is sent automatically.', 'მოწვევა და მთვლელები პირად ჩატში მუშაობს. აქ მოამზადე სქემა; არაფერი გაიგზავნება ავტომატურად.')+'</p><div id="together211"></div></section>');

    const host = ctx.main.querySelector('#together211');
    const active=()=>host.isConnected&&window.KlubokStudioSession?.live()===true;
    const status = el('p'); status.setAttribute('role','status');
    const source = el('select');
    const label = el('label',l('Схема из текущей сессии','Pattern from this session','სქემა მიმდინარე სესიიდან')); label.append(source);
    const pasteLabel = el('label',l('Или вставь текст схемы','Or paste pattern text','ან ჩასვი სქემის ტექსტი'));
    const text = el('textarea'); text.rows = 5; text.maxLength = MAX_FILE; pasteLabel.append(text);
    const uploadLabel = el('label',l('Или выбери свой файл TXT / JSON','Or choose your TXT / JSON file','ან აირჩიე შენი TXT / JSON ფაილი'));
    const upload = el('input'); upload.type = 'file'; upload.accept = '.txt,.json,text/plain,application/json';
    uploadLabel.append(upload);
    const options = [];
    function addOption(title, get) {
      const option = el('option', title);
      option.value = get ? String(options.push(get) - 1) : '';
      source.append(option);
    }
    addOption(l('Не выбрана','None selected','არ არის არჩეული'), null);
    try {
      const saved = namespace.schemes?.listTexts?.() || [];
      for (const r of saved.slice(0,60)) if (r && typeof r.text === 'string') {
        addOption('TXT: ' + String(r.title || l('Схема','Pattern','სქემა')).slice(0,100), () => ({text:r.text,extension:'txt'}));
      }
    } catch { status.textContent = l('Не удалось прочитать локальные TXT. Можно выбрать файл или вставить текст.','Could not read local TXT copies. Choose a file or paste text.','ადგილობრივი TXT ასლები ვერ წავიკითხე. აირჩიე ფაილი ან ჩასვი ტექსტი.'); }
    if (typeof projects !== 'undefined' && Array.isArray(projects)) {
      for (const p of projects.slice(0,100)) if (p && typeof p === 'object') {
        addOption(l('Из редактора: ','From editor: ','რედაქტორიდან: ') + String(p.name || l('Схема','Pattern','სქემა')).slice(0,100),
                  () => ({text:JSON.stringify(p),extension:'json'}));
      }
    }
    let uploaded = null;
    let selectionEpoch = 0;
    upload.addEventListener('change', async () => {
      const epoch = ++selectionEpoch;
      uploaded = null;
      const f = upload.files?.[0];
      if (!f||!active()) return;
      source.value = ''; text.value = '';
      try {
        const ext = /\.(txt|json)$/i.exec(f.name)?.[1]?.toLowerCase();
        if (!ext || !f.size || f.size > MAX_FILE) throw Error(l('Выбери непустой TXT или JSON до 512 КиБ.','Choose a non-empty TXT or JSON up to 512 KiB.','აირჩიე არაცარიელი TXT ან JSON 512 KiB-მდე.'));
        const raw=await f.arrayBuffer();
        if (epoch !== selectionEpoch||!active()) return;
        if(raw.byteLength!==f.size||raw.byteLength>MAX_FILE)throw Error(l('Размер файла изменился. Открой его заново.','File size changed. Reopen it.','ფაილის ზომა შეიცვალა. ხელახლა გახსენი.'));
        const contents = new TextDecoder('utf-8',{fatal:true}).decode(raw);
        uploaded = {text:fileBody(contents,ext,l), extension:ext};
        status.textContent = l('Файл готов к скачиванию или копированию. Ничего не отправлено.','Ready to download or copy. Nothing was sent.','ფაილი მზადაა ჩამოსატვირთად ან დასაკოპირებლად. არაფერი გაგზავნილა.');
      } catch (e) { if (epoch === selectionEpoch&&active()) status.textContent = e instanceof TypeError
        ? l('Файл должен быть в UTF-8.','Use a UTF-8 file.','გამოიყენე UTF-8 ფაილი.') :e.message; }
    });
    function clearUpload() { selectionEpoch++; uploaded = null; upload.value = ''; status.textContent = ''; }
    source.addEventListener('change', () => { clearUpload(); text.value = ''; });
    text.addEventListener('input', () => { clearUpload(); source.value = ''; });
    function selected() {
      if(!active())return null;
      const r = uploaded || (source.value !== '' && /^\d+$/.test(source.value) ? options[Number(source.value)]?.() : {text:text.value,extension:'txt'});
      if (!r || !r.text?.trim()) throw Error(l('Выбери свою схему или вставь текст.','Choose your pattern or paste text.','აირჩიე შენი სქემა ან ჩასვი ტექსტი.'));
      return {text:fileBody(r.text,r.extension,l),extension:r.extension};
    }
    const controls = el('div',undefined,'bar');
    controls.append(button(l('Скопировать короткий TXT','Copy short TXT','მოკლე TXT-ის კოპირება'), async () => {
      if(!active())return;
      const epoch=selectionEpoch;
      try {
        const r = selected();
        if(!r)return;
        if (r.extension !== 'txt' || r.text.length > MAX_CLIPBOARD) throw Error(l('Для JSON или длинного TXT скачай файл.','Download JSON or long TXT instead.','JSON ან გრძელი TXT ჩამოტვირთე.'));
        if (!navigator.clipboard?.writeText) throw Error(l('Буфер обмена недоступен. Скачай файл.','Clipboard unavailable. Download the file.','ბუფერი მიუწვდომელია. ჩამოტვირთე ფაილი.'));
        await navigator.clipboard.writeText(r.text);
        if(active()&&epoch===selectionEpoch)status.textContent = l('TXT скопирован. В чате отправь команду, затем вставь схему.','TXT copied. Send the command in chat, then paste the pattern.','TXT დაკოპირდა. ჩატში გააგზავნე ბრძანება, შემდეგ ჩასვი სქემა.');
      } catch (e) { if(active()&&epoch===selectionEpoch)status.textContent = e.name === 'NotAllowedError' ? l('Копирование недоступно. Скачай файл.','Copying unavailable. Download the file.','კოპირება მიუწვდომელია. ჩამოტვირთე ფაილი.') : e.message; }
    }),button(l('Скачать файл схемы','Download pattern file','სქემის ფაილის ჩამოტვირთვა'), async () => {
      if(!active())return;
      const epoch=selectionEpoch;
      try {const r=selected();if(!r)return;const saved=await exportSelection(r);
        if(active()&&epoch===selectionEpoch)status.textContent=saved===false?l('Скачивание отменено.','Download cancelled.','ჩამოტვირთვა გაუქმდა.'):
          l('Открой чат, отправь команду и прикрепи скачанный файл.','Open chat, send the command and attach the file.','გახსენი ჩატი, გააგზავნე ბრძანება და მიამაგრე ჩამოტვირთული ფაილი.');}
      catch (e) {if(active()&&epoch===selectionEpoch)status.textContent = e.message;}
    }));
    const start = button(l('Открыть чат с командой /savepattern','Open chat with /savepattern','ჩატის გახსნა /savepattern ბრძანებით'), () => {if(active())launch(draft('/savepattern'))});
    const open = button(l('Открыть мои совместные проекты','Open my shared projects','ჩემი ერთობლივი პროექტების გახსნა'), () => {if(active())launch(draft('/together'))});
    const inviteBox = el('input'); inviteBox.type = 'url'; inviteBox.maxLength = 220; inviteBox.autocapitalize = 'off'; inviteBox.autocomplete = 'off'; inviteBox.spellcheck = false;
    const inviteLabel = el('label',l('Уже есть приглашение? Вставь ссылку.','Already invited? Paste the link.','მოწვევა უკვე გაქვს? ჩასვი ბმული.')); inviteLabel.append(inviteBox);
    const join = button(l('Открыть приглашение в Telegram','Open invite in Telegram','მოწვევის გახსნა Telegram-ში'), () => {
      if(!active())return;
      const link = invitation(inviteBox.value);
      if (!link) { status.textContent=l('Нужна точная ссылка-приглашение от Петельки:','Use an exact invitation link from Petelka:','გამოიყენე პეტელკას ზუსტი მოწვევის ბმული:')+' https://t.me/petelkastudioapp?start=p21_…'; return; }
      status.textContent = ''; launch(link);
    });
    const steps=el('p',l('В чате отправь /savepattern и добавь TXT или файл. Затем открой схему и выбери «Вяжем вдвоём». Перешли приглашение только нужному человеку.',
      'Send /savepattern and add text or a file. Open that pattern and choose Knit together. Forward the invite only to your intended partner.',
      'გააგზავნე /savepattern და დაამატე ტექსტი ან ფაილი. გახსენი სქემა და აირჩიე ერთად ქსოვა. მოწვევა მხოლოდ სასურველ პარტნიორს გაუგზავნე.'));
    host.append(el('h2',l('Создать приглашение','Create an invitation','მოწვევის შექმნა')),label,pasteLabel,uploadLabel,controls,start,steps,
      el('h2',l('Продолжить или присоединиться','Continue or join','გაგრძელება ან შემოერთება')),open,inviteLabel,join,status);
  }
  namespace.together = {render};
})();
