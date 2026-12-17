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
  function advise(pattern, completed, actual, verified = null) {
    const nvalid = n => Number.isInteger(n) && n >= 1 && n <= 9999;
    if (!nvalid(completed) || !nvalid(actual) || (verified !== null && (!nvalid(verified) || verified > completed))) {
      return 'Укажи целые числа от 1 до 9999. Последний точно сверенный ряд не может быть позже провязанного.';
    }
    if (typeof pattern !== 'string' || !pattern.trim() || pattern.includes('\0') || pattern.length > MAX ||
        new TextEncoder().encode(pattern).length > MAX) {
      return 'Нужна непустая схема текстом или TXT до 100 КБ.';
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
      ? body + '\n\n' + `Если ряд ${verified} действительно полностью совпадает со схемой, проверь ряды ${verified + 1}–${completed}. При необходимости распускай до конца ряда ${verified}, не дальше без новой сверки.`
      : body;
    if (duplicates.has(completed) || duplicates.has(completed + 1)) {
      return answer('В схеме повторяется номер текущего или следующего ряда. Не могу выбрать правильный вариант. Вставь нужный фрагмент.');
    }
    if (!expected) {
      return answer(`Не могу достоверно определить число петель после ряда ${completed}. Вставь точную запись этого ряда и расшифровку обозначений. Пока ничего не меняй.`);
    }
    const [n] = expected, delta = n - actual;
    if (!delta) {
      return answer(`После ряда ${completed} по схеме ${n} п., на спицах столько же. Поправка по количеству не нужна. Совпадение числа петель не проверяет рисунок.`);
    }
    const base = `После ряда ${completed} по схеме ${n} п., на спицах ${actual}: ` +
      (delta > 0 ? `не хватает ${delta} п.` : `лишних петель: ${-delta}.`);
    if (complex || !next || next[0] !== n || Math.abs(delta) > 2 || Math.min(n, actual) < 12) {
      return answer(base + ` Безопасную поправку в ряд ${completed + 1} не предлагаю: он может менять форму или рисунок, либо разница слишком велика для простой правки. Сначала найди место ошибки или сверь предыдущие ряды.`);
    }
    const kind = next[1] ? 'лицевыми' : 'изнаночными';
    const op = delta === 1 ? 'выполни 1 скрещённую прибавку из протяжки'
      : delta > 1 ? `выполни ${delta} скрещённые прибавки из протяжки в разных местах`
      : delta === -1 ? `провяжи две вместе ${kind}`
      : `провяжи ${-delta} раза по две вместе ${kind} в разных местах`;
    return answer(base + ` Если ряд ${completed + 1} действительно целиком провязывается ${kind}, без кромочных инструкций, узора, линии формы и специальных краёв, ${op} внутри полотна, оставив края нетронутыми. После ряда пересчитай: должно быть ${n} п. Это правка числа, не восстановление точного места ошибки.`);
  }

  function render(ctx) {
    ctx.page(`<div class="pet10">
      <h1>Клубок, я накосячил</h1>
      <p>Помощь со счётом петель на спицах. Поправка только для обычных рядов лицевыми или изнаночными. По числу петель нельзя проверить весь рисунок.</p>
      <form id="petRescueForm211" novalidate>
        <label for="petRescuePattern211">Схема</label>
        <textarea id="petRescuePattern211" maxlength="100000" rows="5" placeholder="Ряд 11: 48 лиц.&#10;Ряд 12: 48 изн.&#10;Ряд 13: 48 лиц."></textarea>
        <label for="petRescueFile211">Или выбери файл TXT до 100 КБ (UTF-8)</label>
        <input type="file" id="petRescueFile211" accept=".txt,text/plain">
        <p id="petRescueFileStatus211" role="status"></p>
        <label>Последний провязанный ряд
          <input id="petRescueRow211" inputmode="numeric" pattern="[0-9]{1,4}" maxlength="4" required>
        </label>
        <label>Фактическое число петель
          <input id="petRescueCount211" inputmode="numeric" pattern="[0-9]{1,4}" maxlength="4" required>
        </label>
        <label>Последний точно сверенный ряд (необязательно)
          <input id="petRescueVerified211" inputmode="numeric" pattern="[0-9]{1,4}" maxlength="4">
        </label>
        <button type="submit" class="cta">Проверить</button>
      </form>
      <div id="petRescueResult211" role="status" style="white-space:pre-wrap;overflow-wrap:anywhere"></div>
    </div>`);
    const get = id => ctx.main.querySelector('#petRescue' + id + '211');
    const field = get('Pattern'), picker = get('File'), status = get('FileStatus');
    const result = get('Result'), form = get('Form');
    const read = id => /^[1-9][0-9]{0,3}$/u.test(get(id).value.trim()) ? +get(id).value.trim() : NaN;
    let loadId = 0;
    field.addEventListener('input', () => { loadId++; status.textContent = ''; result.textContent = ''; });
    picker.addEventListener('change', async () => {
      const id = ++loadId, file = picker.files[0];
      picker.value = '';
      status.textContent = ''; result.textContent = '';
      if (!file) return;
      if (!/\.txt$/iu.test(file.name) || !file.size || file.size > MAX) {
        status.textContent = 'Выбери непустой файл TXT до 100 КБ.'; return;
      }
      try {
        const bytes = await file.arrayBuffer();
        if (bytes.byteLength > MAX) throw new Error();
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        if (!text.trim() || text.includes('\0')) throw new Error();
        if (id !== loadId) return;
        field.value = text;
        status.textContent = 'Схема загружена.';
      } catch {
        if (id === loadId) status.textContent = 'Не удалось прочитать файл. Сохрани как UTF-8 или вставь схему текстом.';
      }
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      result.textContent = advise(field.value, read('Row'), read('Count'),
        get('Verified').value.trim() ? read('Verified') : null);
    });
  }
  root.PetelkaTools ??= {};
  root.PetelkaTools.rescue = { render, advise };
})(typeof window === 'object' ? window : globalThis);
