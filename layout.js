/* =====================================================================
 * layout.js — A4のプリントをHTMLで組む。
 * ここで作ったHTMLをそのままブラウザに印刷させてPDFにする。
 * ブラウザでもNodeでも同じ関数を使う。
 * ===================================================================== */
(function (root) {
  'use strict';

  // 「3/4」を上下に積んだ分数の形にする。帯分数「1 2/3」にも対応。
  function frac(html) {
    return String(html).replace(/(?:(\d+)\s)?(\d+)\/(\d+)/g, function (_, w, n, d) {
      const whole = w ? '<span class="w">' + w + '</span>' : '';
      return whole + '<span class="f"><span class="n">' + n + '</span><span class="d">' + d + '</span></span>';
    });
  }

  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  /**
   * 1枚ぶんのHTML（本文だけ。<html>は包まない）
   * @param {object} sheet  core.makeSheet の返り値
   * @param {object} opt    { name, date, no, answer }
   */
  function sheetHtml(sheet, opt) {
    opt = opt || {};
    const u = sheet.unit;
    const isAns = !!opt.answer;
    const cols = u.cols;
    const showEq = u.eq !== false && u.cols !== 1;
    const spaceStyle = u.space ? ' style="height:' + u.space + 'mm"' : '';
    const cells = sheet.items.map(function (it, i) {
      const no = '<span class="no">' + (i + 1) + '</span>';
      const q = frac(esc(it.q));
      if (!isAns) {
        return '<div class="cell"><div class="qline">' + no + '<span class="q">' + q + '</span>'
          + (showEq ? '<span class="eq">=</span>' : '') + '</div>'
          + '<div class="space"' + spaceStyle + '></div></div>';
      }
      const work = it.work ? '<span class="work">' + frac(esc(it.work)) + '</span>' : '';
      return '<div class="cell ans"><div class="qline">' + no + '<span class="q">' + q + '</span>'
        + (showEq ? '<span class="eq">=</span>' : '<span class="eq">→</span>')
        + '<span class="a">' + frac(esc(it.a)) + '</span></div>' + work + '</div>';
    }).join('');

    const badge = isAns ? '<span class="badge">こたえ</span>' : '';
    return '<section class="sheet c' + cols + (isAns ? ' answer' : '') + '">'
      + '<header>'
      + '<div class="ttl">' + badge + '<span class="grade">' + u.grade + '</span>'
      + '<span class="label">' + esc(u.label) + '</span></div>'
      + '<div class="meta">'
      + '<span class="box">なまえ<i>' + esc(opt.name || '') + '</i></span>'
      + '<span class="box">日づけ<i>' + esc(opt.date || '') + '</i></span>'
      + '<span class="box">ぜんぶで ' + sheet.items.length + ' もん</span>'
      + '</div></header>'
      + '<div class="grid">' + cells + '</div>'
      + '<footer><span>No.' + (opt.no || 1) + '</span><span>ID ' + u.id + '-' + sheet.seed + '</span></footer>'
      + '</section>';
  }

  /** 4週間の記録表（1枚） */
  function recordHtml(plan, opt) {
    opt = opt || {};
    // 28日ぶんを1列に並べるとA4から54mmはみ出した。左右2列に分ける。
    const row = (d, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(d.date) + '</td><td class="l">' + esc(d.label) + '</td>'
      + '<td class="w">　</td><td class="w">　</td></tr>';
    const half = Math.ceil(plan.length / 2);
    const head = '<thead><tr><th>日</th><th>日づけ</th><th>やること</th><th>時間</th><th>まる</th></tr></thead>';
    const tbl = (list, off) => '<table>' + head + '<tbody>'
      + list.map((d, i) => row(d, i + off)).join('') + '</tbody></table>';
    const rows = '<div class="two">' + tbl(plan.slice(0, half), 0) + tbl(plan.slice(half), half) + '</div>';
    return '<section class="sheet record"><header>'
      + '<div class="ttl"><span class="grade">きろく</span><span class="label">' + esc(opt.course || '') + ' ' + plan.length + '日ぶんの記録表</span></div>'
      + '<div class="meta"><span class="box">なまえ<i>' + esc(opt.name || '') + '</i></span></div>'
      + '</header>'
      + rows
      + '<p class="note">「まる」の数が少なかった日の単元を、つぎの月のメモに多めに書いておくと、同じところをもう一度まわせます。</p>'
      + '<footer><span>記録表</span><span>sansu-print-kobo</span></footer></section>';
  }

  /** 印刷用のCSS。fontUrl を渡すとそのフォントを埋め込む。 */
  function css(fontUrl, fontBoldUrl) {
    const face = fontUrl
      ? "@font-face{font-family:'ZenMaru';src:url('" + fontUrl + "') format('truetype');font-weight:500;}"
      + (fontBoldUrl ? "@font-face{font-family:'ZenMaru';src:url('" + fontBoldUrl + "') format('truetype');font-weight:700;}" : '')
      : '';
    return face + `
@page{size:A4 portrait;margin:0;}
*{box-sizing:border-box;}
html,body{margin:0;padding:0;}
body{font-family:'ZenMaru','Zen Maru Gothic','Hiragino Sans',sans-serif;color:#1b2430;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
.sheet{width:210mm;height:297mm;padding:14mm 13mm 10mm;page-break-after:always;display:flex;flex-direction:column;background:#fff;position:relative;}
.sheet:last-child{page-break-after:auto;}
header{border-bottom:2.2mm solid #2f7f6f;padding-bottom:3mm;margin-bottom:6mm;}
.ttl{display:flex;align-items:baseline;gap:3mm;}
.grade{background:#2f7f6f;color:#fff;border-radius:2mm;padding:0.8mm 3mm;font-size:5mm;font-weight:700;}
.label{font-size:7.4mm;font-weight:700;letter-spacing:.02em;}
.badge{background:#c4543c;color:#fff;border-radius:2mm;padding:0.8mm 3mm;font-size:5mm;font-weight:700;}
.meta{margin-top:3mm;display:flex;gap:5mm;font-size:4.2mm;color:#45515f;}
.box{border-bottom:0.4mm solid #9fb0bd;min-width:34mm;padding-bottom:1mm;}
.box i{font-style:normal;margin-left:2mm;color:#1b2430;}
.grid{flex:1;display:grid;gap:2.5mm 6mm;align-content:start;}
.c1 .grid{grid-template-columns:1fr;}
.c2 .grid{grid-template-columns:1fr 1fr;}
.c3 .grid{grid-template-columns:1fr 1fr 1fr;}
.c4 .grid{grid-template-columns:1fr 1fr 1fr 1fr;}
.cell{border-bottom:0.3mm dashed #c6d2da;padding-bottom:2mm;}
.qline{display:flex;align-items:center;gap:2mm;font-size:5.6mm;line-height:1.1;}
.c1 .qline{font-size:4.8mm;line-height:1.5;display:block;}
.c3 .qline{font-size:6mm;}
.c4 .qline{font-size:5.4mm;}
.no{display:inline-flex;align-items:center;justify-content:center;min-width:6.5mm;height:6.5mm;border-radius:50%;background:#e8f1ee;color:#2f7f6f;font-size:3.6mm;font-weight:700;flex:none;}
.q{display:inline-flex;align-items:center;gap:1.6mm;white-space:nowrap;}
.c1 .q{display:inline;white-space:normal;}
.eq{color:#7b8a97;}
.space{height:6mm;}
.c1 .space{height:15mm;}
.cell.ans .space{display:none;}
.a{color:#c4543c;font-weight:700;}
.work{display:inline-flex;align-items:center;gap:1.2mm;margin-left:8.5mm;font-size:3.2mm;color:#6b7a88;}
.answer header{border-bottom-color:#c4543c;}
.answer .grade{background:#c4543c;}
.answer .cell{padding-bottom:1mm;}
.answer .grid{gap:1.4mm 6mm;}
.answer.c2 .qline{font-size:5.1mm;}
.f{display:inline-flex;flex-direction:column;align-items:center;line-height:1.05;}
.f .n{border-bottom:0.35mm solid currentColor;padding:0 .8mm;}
.f .d{padding:0 .8mm;}
.w{margin-right:1.4mm;font-size:1em;}
footer{margin-top:4mm;display:flex;justify-content:space-between;font-size:3.2mm;color:#9aa8b4;border-top:0.3mm solid #dde5ea;padding-top:2mm;}
.record .two{display:grid;grid-template-columns:1fr 1fr;gap:5mm;}
.record table{width:100%;border-collapse:collapse;font-size:3.5mm;}
.record th,.record td{border:0.3mm solid #b9c6d0;padding:1.7mm 2mm;text-align:center;}
.record th{background:#e8f1ee;color:#2f5f55;}
.record td.w{min-width:13mm;}
.record td.l{text-align:left;font-size:3.1mm;}
.record td:nth-child(2){white-space:nowrap;}
.record .note{margin-top:5mm;font-size:3.6mm;color:#55646f;}
`;
  }

  /** 1つのHTMLファイルにまとめる */
  function page(bodies, fontUrl, fontBoldUrl) {
    return '<!doctype html><html lang="ja"><head><meta charset="utf-8">'
      + '<title>さんすうプリント</title><style>' + css(fontUrl, fontBoldUrl) + '</style></head><body>'
      + bodies.join('\n') + '</body></html>';
  }

  const api = { sheetHtml, recordHtml, css, page, frac };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.SansuLayout = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
