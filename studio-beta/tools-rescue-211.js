(function (root) {
  "use strict";
  const MAX = 100000;
  const ROW = /^\s*ряд\s+(\d{1,4})\s*[:.)–—-]\s*(.*?)\s*$/iu;
  const PLAIN = /^(?:все\s+)?(?:(\d{1,4})\s+)?(лиц(?:евые|евыми|евая)?|изн(?:аночные|аночными|аночная)?)\.?(?:\s+(?:петель|петли|петля|п\.))?\s*(?:=\s*(\d{1,4})\s*(?:п\.?|петель)?)?\s*\.?$/iu;
  const COMPLEX = /кромоч|раппорт|повтор|кос[аы]|(?:при|у)бав|скос|пройм|горловин|накид|резинк|ажур|кайм|жгут|поворот|укороченн|петл[ия] подъ[её]ма|снят[а-я]* петл|(?:спицами )?по кругу/iu;
  function plain(s) {
    const m = typeof s === 'string' && s.match(PLAIN);
    if (!m || (!m[1] && !m[3]) || (m[1] && m[3] && +m[1] !== +m[3])) return null;
    const n = +(m[1] || m[3]);
    return n ? [n, m[2].toLowerCase().startsWith('лиц')] : null;
  }
  const words=(lang,ru,en,ka)=>({ru,en,ka}[lang]||ru);
  function advise(pattern,completed,actual,verified=null,lang='ru') {
    const l=(ru,en,ka)=>words(lang,ru,en,ka);
    const nvalid = n => Number.isInteger(n) && n >= 1 && n <= 9999;
    if (!nvalid(completed) || !nvalid(actual) || (verified !== null && (!nvalid(verified) || verified > completed))) {
      return l('Укажи целые числа от 1 до 9999. Последний точно сверенный ряд не может быть позже провязанного.',
        'Enter whole numbers from 1 to 9999. The last verified row cannot be after the last finished row.',
        'მიუთითე მთელი რიცხვები 1-დან 9999-მდე. ბოლო შემოწმებული რიგი დასრულებულ რიგზე გვიან ვერ იქნება.');
    }
    if (typeof pattern !== 'string' || !pattern.trim() || pattern.includes('\0') || pattern.length > MAX ||
        new TextEncoder().encode(pattern).length > MAX) {
      return l('Нужна непустая схема текстом или TXT до 100 КБ.',
        'Enter non-empty pattern text or a TXT file up to 100 KB.','შეიყვანე სქემის ტექსტი ან ატვირთე TXT ფაილი 100 კბ-მდე.');
    }
    const rows = new Map(), duplicates = new Set();
    let complex = false;
    for (const line of pattern.replace(/^\uFEFF/, '').split(/\r\n|\n|\r|\u0085|\u2028|\u2029/u)) {
      const m = line.match(ROW);
      // Never offer a stitch correction if the scheme contains shaping or special
      // edges, even when the warning is embedded in a different numbered row.
      if (COMPLEX.test(line)) complex = true;
      if (!m) continue;
      const n = +m[1];
      if (rows.has(n)) duplicates.add(n);
      rows.set(n, m[2]);
    }
    const expected = plain(rows.get(completed)), next = plain(rows.get(completed + 1));
    const answer = body => (verified !== null && verified < completed && rows.has(verified) && !duplicates.has(verified))
      ? body + '\n\n' + l(
        `Если ряд ${verified} действительно полностью совпадает со схемой, проверь ряды ${verified + 1}–${completed}. При необходимости распускай до конца ряда ${verified}, не дальше без новой сверки.`,
        `If row ${verified} truly matches the pattern, check rows ${verified+1}–${completed}. If needed, undo only as far as the end of row ${verified}, and check again before undoing further.`,
        `თუ ${verified}-ე რიგი სქემას სრულად ემთხვევა, შეამოწმე რიგები ${verified+1}–${completed}. საჭიროებისას დაშალე მხოლოდ ${verified}-ე რიგის ბოლომდე; მანამდე კიდევ შეამოწმე.`)
      : body;
    if (duplicates.has(completed) || duplicates.has(completed + 1)) {
      return answer(l('В схеме повторяется номер текущего или следующего ряда. Не могу выбрать правильный вариант. Вставь нужный фрагмент.',
        'The current or next row is numbered twice. I cannot choose the right instruction. Paste the relevant section.',
        'მიმდინარე ან შემდეგი რიგის ნომერი მეორდება. სწორი ინსტრუქციის არჩევა შეუძლებელია. ჩასვი შესაბამისი მონაკვეთი.'));
    }
    if (!expected) {
      return answer(l(`Не могу достоверно определить число петель после ряда ${completed}. Вставь точную запись этого ряда и расшифровку обозначений. Пока ничего не меняй.`,
        `Cannot verify the stitch count after row ${completed}. Paste the exact row and notation key. Keep the work unchanged for now.`,
        `${completed}-ე რიგის შემდეგ მარყუჟების რაოდენობა ვერ დამოწმდა. ჩასვი ზუსტი რიგი და აღნიშვნების განმარტება. ჯერ არაფერი შეცვალო.`));
    }
    const [n] = expected, delta = n - actual;
    if (!delta) {
      return answer(l(`После ряда ${completed} по схеме ${n} п., на спицах столько же. Поправка по количеству не нужна. Совпадение числа петель не проверяет рисунок.`,
        `Row ${completed} calls for ${n} stitches, matching your needles. The count needs no correction. This does not verify the pattern.`,
        `${completed}-ე რიგში სქემის მიხედვით ${n} მარყუჟია და ჩხირებზე იმდენივეა. რაოდენობის შეცვლა არ სჭირდება. ეს ნახატს არ ამოწმებს.`));
    }
    const base=l(`После ряда ${completed} по схеме ${n} п., на спицах ${actual}: `+(delta>0?`не хватает ${delta} п.`:`лишних петель: ${-delta}.`),
      `Row ${completed}: expected ${n} stitches, counted ${actual}. `+(delta>0?`Missing ${delta}.`:`Extra stitches: ${-delta}.`),
      `${completed}-ე რიგი: სქემით ${n} მარყუჟია, ჩხირებზე ${actual}. `+(delta>0?`აკლია ${delta}.`:`ზედმეტია ${-delta}.`));
    if (complex || !next || next[0] !== n || Math.abs(delta) > 2 || Math.min(n, actual) < 12) {
      return answer(base+l(` Безопасную поправку в ряд ${completed + 1} не предлагаю: он может менять форму или рисунок, либо разница слишком велика для простой правки. Сначала найди место ошибки или сверь предыдущие ряды.`,
        ` No safe correction suggested for row ${completed+1}: it may shape the work or change the pattern, or the difference is too large. Locate the error or check earlier rows first.`,
        ` ${completed+1}-ე რიგისთვის უსაფრთხო შესწორებას ვერ გთავაზობ: შესაძლოა ფორმა ან ნახატი იცვლებოდეს, ან სხვაობა მეტისმეტად დიდი იყოს. ჯერ იპოვე შეცდომა ან გადაამოწმე წინა რიგები.`));
    }
    const kind=next[1]?'лицевыми':'изнаночными';
    const op=delta===1?'выполни 1 скрещённую прибавку из протяжки':delta>1?`выполни ${delta} скрещённые прибавки из протяжки в разных местах`:
      delta===-1?`провяжи две вместе ${kind}`:`провяжи ${-delta} раза по две вместе ${kind} в разных местах`;
    const kindEn=next[1]?'knit':'purl',kindKa=next[1]?'წაღმა':'უკუღმა';
    const opEn=delta>0?`make ${delta} twisted increase${delta===1?'':'s'} from the bar`:`${kindEn} two together ${-delta===1?'once':'twice in separate places'}`;
    const opKa=delta>0?`შუალედური ძაფიდან გააკეთე ${delta} გადაჯვარედინებული მომატება`:`${-delta}-ჯერ ორი მარყუჟი ერთად მოქსოვე ${kindKa}`;
    return answer(base+l(
      ` Если ряд ${completed+1} действительно целиком провязывается ${kind}, без кромочных инструкций, узора, линии формы и специальных краёв, ${op} внутри полотна, оставив края нетронутыми. После ряда пересчитай: должно быть ${n} п. Это правка числа, не восстановление точного места ошибки.`,
      ` Only if row ${completed+1} is plain ${kindEn}, with no shaping, stitch pattern or special edges, ${opEn} inside the row, away from the edges. Recount afterward: expect ${n} stitches. This fixes the count, not the exact error location.`,
      ` მხოლოდ მაშინ, თუ ${completed+1}-ე რიგი მთლიანად ${kindKa} იქსოვება და ფორმის, ნახატის ან კიდის სპეციალური წესები არ აქვს, ${opKa} რიგის შიგნით, კიდეებისგან მოშორებით. ბოლოს გადაათვალე: უნდა იყოს ${n} მარყუჟი. ეს რაოდენობას ასწორებს და არა შეცდომის ზუსტ ადგილს.`));
  }

  function render(ctx) {
    const l=(ru,en,ka)=>words(ctx.lang,ru,en,ka);
    ctx.page(`<div class="pet10">
      <h1>${l('Клубок, я накосячил','Klubok, I made a mistake','კლუბოკ, შეცდომა დავუშვი')}</h1>
      <p>${l('Поправка только для обычных рядов лицевыми или изнаночными. Вставь русскую запись как в примере; рисунок целиком не проверяется.','Only plain knit or purl rows. Enter Russian row notation as shown in the example; the full chart is not checked.','მხოლოდ ჩვეულებრივი წაღმა ან უკუღმა რიგები. ჩასვი რიგის რუსული ჩანაწერი მაგალითის მიხედვით; მთლიანი სქემა არ მოწმდება.')}</p>
      <form id="petRescueForm211" novalidate>
        <label for="petRescuePattern211">${l('Схема','Pattern','სქემა')}</label>
        <textarea id="petRescuePattern211" maxlength="100000" rows="5" placeholder="Ряд 11: 48 лиц.&#10;Ряд 12: 48 изн.&#10;Ряд 13: 48 лиц."></textarea>
        <label for="petRescueFile211">${l('Или выбери файл TXT до 100 КБ (UTF-8)','Or choose a UTF-8 TXT file up to 100 KB','ან აირჩიე UTF-8 TXT ფაილი 100 კბ-მდე')}</label>
        <input type="file" id="petRescueFile211" accept=".txt,text/plain">
        <p id="petRescueFileStatus211" role="status"></p>
        <label>${l('Последний провязанный ряд','Last finished row','ბოლო დასრულებული რიგი')}
          <input id="petRescueRow211" inputmode="numeric" pattern="[0-9]{1,4}" maxlength="4" required>
        </label>
        <label>${l('Фактическое число петель','Actual stitch count','მარყუჟების ფაქტობრივი რაოდენობა')}
          <input id="petRescueCount211" inputmode="numeric" pattern="[0-9]{1,4}" maxlength="4" required>
        </label>
        <label>${l('Последний точно сверенный ряд (необязательно)','Last verified row (optional)','ბოლო შემოწმებული რიგი (არასავალდებულო)')}
          <input id="petRescueVerified211" inputmode="numeric" pattern="[0-9]{1,4}" maxlength="4">
        </label>
        <button type="submit" class="cta">${l('Проверить','Check','შემოწმება')}</button>
      </form>
      <div id="petRescueResult211" role="status" style="white-space:pre-wrap;overflow-wrap:anywhere"></div>
    </div>`);
    const get = id => ctx.main.querySelector('#petRescue' + id + '211');
    const field = get('Pattern'), picker = get('File'), status = get('FileStatus');
    const result = get('Result'), form = get('Form');
    const read = id => /^[1-9][0-9]{0,3}$/u.test(get(id).value.trim()) ? +get(id).value.trim() : NaN;
    const active=()=>form.isConnected&&root.KlubokStudioSession?.live()===true;
    let loadId = 0;
    field.addEventListener('input', () => { loadId++; status.textContent = ''; result.textContent = ''; });
    picker.addEventListener('change', async () => {
      const id = ++loadId, file = picker.files[0];
      picker.value = '';
      status.textContent = ''; result.textContent = '';
      if(!file||!active())return;
      if (!/\.txt$/iu.test(file.name) || !file.size || file.size > MAX) {
        status.textContent = l('Выбери непустой файл TXT до 100 КБ.','Choose a nonempty TXT file up to 100 KB.','აირჩიე არაცარიელი TXT ფაილი 100 კბ-მდე.'); return;
      }
      try {
        const bytes = await file.arrayBuffer();
        if(id!==loadId||!active())return;
        if(bytes.byteLength!==file.size||bytes.byteLength>MAX)throw new Error();
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        if (!text.trim() || text.includes('\0')) throw new Error();
        if (id !== loadId) return;
        field.value = text;
        status.textContent=l('Схема загружена.','Pattern loaded.','სქემა ჩაიტვირთა.');
      } catch {
        if(id===loadId&&active())status.textContent=l('Не удалось прочитать файл. Сохрани как UTF-8 или вставь схему текстом.','Could not read the file. Use UTF-8 or paste the pattern.','ფაილი ვერ წავიკითხე. შეინახე UTF-8-ით ან ჩასვი სქემის ტექსტი.');
      }
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if(!active())return;
      result.textContent = advise(field.value, read('Row'), read('Count'),
        get('Verified').value.trim() ? read('Verified') : null,ctx.lang);
    });
  }
  root.PetelkaTools ??= {};
  root.PetelkaTools.rescue = { render, advise };
})(typeof window === 'object' ? window : globalThis);
