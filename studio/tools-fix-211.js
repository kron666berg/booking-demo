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
        || new TextEncoder().encode(text).length > MAX_BYTES) return null;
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
  function append(host, text, result, run, choice = 'auto') {
    if (!host) return false;
    const p = propose(text, result, run, choice);
    if (!p) return false;
    const doc = host.ownerDocument || root.document;
    const node = (tag, value) => { const el = doc.createElement(tag); if (value) el.textContent = value; return el; };
    const button = (caption, action) => { const el = node('button',caption); el.type = 'button'; el.onclick = action; return el; };
    const box = node('section'); box.className = 'card';
    const heading = node('h3','Предлагаемые исправления');
    const changes = node('ul'); for (const {line,old,next} of p.edits) changes.append(node('li','Строка '+line+': итог '+old+' → '+next+' п.'));
    box.append(heading,node('p','Меняю только заявленные итоги. Описания рядов и исходник остаются как есть.'),changes);
    if (p.unresolved) box.append(node('p','Неисправленных замечаний: '+p.unresolved+'.'));
    const bar = node('div'); bar.className = 'bar';
    const status = node('p'); status.setAttribute('role','status');
    bar.append(button('Подтвердить и создать копию', () => {
      bar.replaceChildren(button('Скачать исправленный TXT', () => {
        const url = root.URL.createObjectURL(new root.Blob([p.text],{type:'text/plain;charset=utf-8'}));
        const a = node('a'); a.href=url; a.download='Petelka_Corrected.txt';
        box.append(a); a.click(); a.remove(); root.setTimeout(() => root.URL.revokeObjectURL(url),60000);
      }));
      if (typeof ns.schemes?.saveText === 'function') bar.append(button('Сохранить копию на устройстве', async () => {
        try {
          const saved = await ns.schemes.saveText(p.title.slice(0,72)+' · исправленная копия',p.text);
          status.textContent = saved === false ? 'Не удалось сохранить копию. Можно скачать TXT.' : 'Исправленная копия сохранена.';
        } catch {status.textContent='Не удалось сохранить копию. Можно скачать TXT.';}
      }));
      status.textContent='Копия готова. Исходник не изменён.';
    }),button('Не исправлять',() => box.remove()));
    box.append(bar,status); host.append(box);
    return true;
  }
  ns.fix = {propose, append};
})(typeof window === 'undefined' ? globalThis : window);
