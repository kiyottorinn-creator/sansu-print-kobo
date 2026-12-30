/* 見本ページの動き。問題を作るところは core.js、紙に組むところは layout.js。
   画面に出すものと印刷するものを別々に作ると必ずズレるので、
   同じHTMLを1つ作って、それを枠の中に表示し、同じものを印刷する。 */
(function () {
  'use strict';
  const C = window.SansuCore, L = window.SansuLayout;
  const $ = (id) => document.getElementById(id);
  const FONT_CSS = "@import url('https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700&display=swap');";

  // 単元のえらび肢
  C.UNITS.forEach((u) => {
    const o = document.createElement('option');
    o.value = u.id; o.textContent = u.grade + '　' + u.label;
    $('unit').appendChild(o);
  });

  function fillCount() {
    const u = C.UNIT_BY_ID[$('unit').value];
    const max = u.cols * u.rows;
    const sel = $('count');
    const keep = +sel.value;
    sel.innerHTML = '';
    const list = [];
    for (let n = Math.min(8, max); n <= max; n += (max > 20 ? 4 : 2)) list.push(n);
    if (list[list.length - 1] !== max) list.push(max);
    list.forEach((n) => {
      const o = document.createElement('option');
      o.value = n; o.textContent = n + ' もん';
      sel.appendChild(o);
    });
    sel.value = list.indexOf(keep) >= 0 ? keep : list[list.length - 1];
    $('hint').textContent = 'この単元は1枚に ' + max + ' 問まで入ります。印刷のダイアログで「送信先：PDFに保存」をえらぶとPDFになります。余白は「なし」。';
  }

  let lastHtml = '';

  function build() {
    const unit = $('unit').value;
    const count = +$('count').value;
    const seed = Math.max(1, Math.min(9999, +$('seed').value || 1));
    const name = $('name').value.slice(0, 12);
    const sheet = C.makeSheet({ unit, count, seed });
    const bodies = [L.sheetHtml(sheet, { name, date: '　／　', no: seed })];
    if ($('showAns').checked) bodies.push(L.sheetHtml(sheet, { name, date: '　／　', no: seed, answer: true }));
    return '<!doctype html><html lang="ja"><head><meta charset="utf-8"><style>'
      + FONT_CSS + L.css() + '</style></head><body>' + bodies.join('\n') + '</body></html>';
  }

  function make() {
    lastHtml = build();
    const stage = $('stage');
    stage.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'paperbox';
    const f = document.createElement('iframe');
    f.className = 'paper';
    f.title = 'できたプリント';
    f.srcdoc = lastHtml;
    box.appendChild(f);
    stage.appendChild(box);
    stage.dataset.pages = $('showAns').checked ? '2' : '1';
  }

  function doPrint() {
    if (!lastHtml) make();
    const f = $('stage').querySelector('iframe');
    if (!f) return;
    f.contentWindow.focus();
    f.contentWindow.print();
  }

  ['unit', 'count', 'seed', 'name', 'showAns'].forEach((id) => {
    $(id).addEventListener('change', () => { if (id === 'unit') fillCount(); make(); });
  });
  $('make').addEventListener('click', make);
  $('print').addEventListener('click', doPrint);

  // 1か月ぶんのファイル
  const FILES = [
    { f: 'pdf/mondai.pdf', n: '28日ぶんの問題（28ページ・1.0MB）' },
    { f: 'pdf/kotae.pdf', n: '28日ぶんのこたえ（28ページ・1.3MB）' },
    { f: 'pdf/kiroku.pdf', n: '28日ぶんの記録表（1ページ）' },
    { f: 'pdf/day01.pdf', n: '1日目だけ 問題とこたえ（2ページ）' },
  ];
  FILES.forEach((x) => {
    const li = document.createElement('li');
    li.innerHTML = '<a href="' + x.f + '">' + x.n + '</a>';
    $('files').appendChild(li);
  });

  $('unit').value = 'bunsuu_kagen';
  fillCount();
  make();
})();
