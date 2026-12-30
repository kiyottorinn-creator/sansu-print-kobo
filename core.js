/* =====================================================================
 * core.js — 問題をつくる中核。ブラウザでもNodeでも同じものが動く。
 * 文章を書くAIは使わない。問題も答えも、ここの計算だけで作る。
 * 同じ種（seed）を渡せば、何度走らせても同じ問題が出る。
 * ===================================================================== */
(function (root) {
  'use strict';

  // ---- 種から乱数を作る（同じ種なら同じ並び） ----
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a += 0x6D2B79F5;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1)); // lo以上hi以下
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

  // ---- 分数の道具 ----
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a || 1; }
  function lcm(a, b) { return a / gcd(a, b) * b; }
  function red(n, d) { const g = gcd(n, d); return [n / g, d / g]; }
  // 分数を「帯分数の文字列」にする。1/1→1、5/2→"2 1/2"
  function fracStr(n, d) {
    if (d === 0) return 'エラー';
    let sign = (n < 0) !== (d < 0) ? '-' : '';
    n = Math.abs(n); d = Math.abs(d);
    [n, d] = red(n, d);
    if (d === 1) return sign + n;
    if (n < d) return sign + n + '/' + d;
    const w = Math.floor(n / d), rest = n - w * d;
    return sign + w + ' ' + rest + '/' + d;
  }
  // 1より小さい分数を1つ作る。かならず約分した形で返す（2/4 は出さない）
  function properFrac(r) {
    let n, d;
    do { d = ri(r, 2, 9); n = ri(r, 1, d - 1); [n, d] = red(n, d); } while (d < 2);
    return [n, d];
  }
  // 小数を「余計な0を付けない文字列」にする
  function numStr(x) {
    const s = (Math.round(x * 1e6) / 1e6).toString();
    return s;
  }

  // =====================================================================
  // 単元ごとの出題。すべて { q, a, work, check } を返す。
  //   q     … 印刷される問題文（検算はこの文字列を読み直して行う）
  //   a     … 答え
  //   work  … 途中の式（解答のプリントに小さく出る）
  //   check … 検算のための素データ
  // =====================================================================
  const GEN = {
    // 小1 たし算（くり上がりなし）
    tashizan1(r) {
      const a1 = ri(r, 11, 89), ones = a1 % 10;
      const b1 = ri(r, 1, 9 - ones);          // くり上がりが起きない相手だけ選ぶ
      return { q: `${a1} + ${b1}`, a: String(a1 + b1), work: '', check: { t: 'arith' } };
    },
    // 小2 たし算（くり上がりあり・2けた＋2けた）
    tashizan2(r) {
      let a1, b1;
      do { a1 = ri(r, 15, 89); b1 = ri(r, 15, 89); } while ((a1 % 10) + (b1 % 10) < 10);
      return { q: `${a1} + ${b1}`, a: String(a1 + b1), work: '', check: { t: 'arith' } };
    },
    // 小2 ひき算（くり下がりあり）
    hikizan(r) {
      let a1, b1;
      do { a1 = ri(r, 21, 98); b1 = ri(r, 12, 89); } while (b1 >= a1 || (a1 % 10) >= (b1 % 10));
      return { q: `${a1} - ${b1}`, a: String(a1 - b1), work: '', check: { t: 'arith' } };
    },
    // 小2 九九
    kuku(r) {
      const a1 = ri(r, 2, 9), b1 = ri(r, 2, 9);
      return { q: `${a1} × ${b1}`, a: String(a1 * b1), work: '', check: { t: 'arith' } };
    },
    // 小4 かけ算の筆算（3けた×2けた）
    kakezan_hissan(r) {
      const a1 = ri(r, 103, 989), b1 = ri(r, 12, 98);
      return { q: `${a1} × ${b1}`, a: String(a1 * b1), work: '', check: { t: 'arith' } };
    },
    // 小3 わり算（あまりあり）
    warizan_amari(r) {
      const b1 = ri(r, 3, 9);
      let a1;
      do { a1 = ri(r, 13, 99); } while (a1 % b1 === 0);
      return {
        q: `${a1} ÷ ${b1}`, a: `${Math.floor(a1 / b1)} あまり ${a1 % b1}`,
        work: `${b1} × ${Math.floor(a1 / b1)} = ${b1 * Math.floor(a1 / b1)}`, check: { t: 'divmod' },
      };
    },
    // 小4 わり算の筆算（3けた÷2けた・わりきれる）
    warizan_hissan(r) {
      const b1 = ri(r, 12, 48), q1 = ri(r, 11, 40);
      const a1 = b1 * q1;
      return { q: `${a1} ÷ ${b1}`, a: String(q1), work: `${b1} × ${q1} = ${a1}`, check: { t: 'arith' } };
    },
    // 小5 小数の計算
    shousuu(r) {
      const op = pick(r, ['+', '-', '×', '÷']);
      if (op === '+' || op === '-') {
        let x = ri(r, 11, 199) / 10, y = ri(r, 11, 199) / 10;
        if (op === '-' && y > x) { [x, y] = [y, x]; }
        const v = op === '+' ? x + y : x - y;
        return { q: `${numStr(x)} ${op} ${numStr(y)}`, a: numStr(Math.round(v * 100) / 100), work: '', check: { t: 'arith' } };
      }
      if (op === '×') {
        const x = ri(r, 11, 99) / 10, y = ri(r, 2, 9) / 10;
        return { q: `${numStr(x)} × ${numStr(y)}`, a: numStr(Math.round(x * y * 100) / 100), work: '', check: { t: 'arith' } };
      }
      const y = ri(r, 2, 9) / 10, q1 = ri(r, 2, 40) / 10;
      const x = Math.round(y * q1 * 100) / 100;
      return { q: `${numStr(x)} ÷ ${numStr(y)}`, a: numStr(q1), work: '', check: { t: 'arith' } };
    },
    // 小5 分数のたし算・ひき算（通分・約分あり）
    bunsuu_kagen(r) {
      const op = pick(r, ['+', '-']);
      // 出す分数はかならず約分しておく（2/4 と書かない）
      let n1, d1, n2, d2;
      do {
        [n1, d1] = properFrac(r);
        [n2, d2] = properFrac(r);
      } while (d1 === d2 || n1 / d1 === n2 / d2);
      if (op === '-' && n1 / d1 < n2 / d2) { [n1, d1, n2, d2] = [n2, d2, n1, d1]; }
      const L = lcm(d1, d2);
      const num = op === '+' ? n1 * (L / d1) + n2 * (L / d2) : n1 * (L / d1) - n2 * (L / d2);
      return {
        q: `${n1}/${d1} ${op} ${n2}/${d2}`, a: fracStr(num, L),
        work: `${n1 * (L / d1)}/${L} ${op} ${n2 * (L / d2)}/${L}`, check: { t: 'frac' },
      };
    },
    // 小6 分数のかけ算・わり算
    bunsuu_joujo(r) {
      const op = pick(r, ['×', '÷']);
      const [n1, d1] = properFrac(r);
      const [n2, d2] = properFrac(r);
      const num = op === '×' ? n1 * n2 : n1 * d2;
      const den = op === '×' ? d1 * d2 : d1 * n2;
      return {
        q: `${n1}/${d1} ${op} ${n2}/${d2}`, a: fracStr(num, den),
        work: op === '×' ? `${n1}×${n2} / ${d1}×${d2}` : `${n1}/${d1} × ${n2 === 1 ? d2 : d2 + '/' + n2}`, check: { t: 'frac' },
      };
    },
    // 小5 四則混合（かっこあり）
    shisoku(r) {
      const a1 = ri(r, 2, 19), b1 = ri(r, 2, 9), c1 = ri(r, 2, 9);
      const form = ri(r, 1, 3);
      if (form === 1) return { q: `${a1} + ${b1} × ${c1}`, a: String(a1 + b1 * c1), work: `${b1}×${c1}=${b1 * c1}`, check: { t: 'arith' } };
      if (form === 2) return { q: `(${a1} + ${b1}) × ${c1}`, a: String((a1 + b1) * c1), work: `${a1}+${b1}=${a1 + b1}`, check: { t: 'arith' } };
      const d1 = b1 * c1;
      return { q: `${a1 * d1} ÷ ${b1} - ${c1}`, a: String(a1 * d1 / b1 - c1), work: `${a1 * d1}÷${b1}=${a1 * d1 / b1}`, check: { t: 'arith' } };
    },
    // 中1 正負の数
    seifu(r) {
      const op = pick(r, ['+', '-', '×']);
      const sgn = () => (r() < 0.5 ? -1 : 1);
      const x = sgn() * ri(r, 2, 19), y = sgn() * ri(r, 2, 12);
      const ys = y < 0 ? `(${y})` : String(y);
      const v = op === '+' ? x + y : op === '-' ? x - y : x * y;
      return { q: `${x} ${op} ${ys}`, a: String(v), work: '', check: { t: 'arith' } };
    },
    // 中1 一次方程式（解は整数）
    houteishiki(r) {
      const x = ri(r, -9, 9) || 2;
      const a1 = ri(r, 2, 9), b1 = ri(r, -9, 9), c1 = ri(r, 1, 6);
      // a1x + b1 = c1x + (a1x+b1 - c1x) を作る
      if (a1 === c1) return GEN.houteishiki(r);
      const right = (a1 - c1) * x + b1;
      const co = (n) => (n === 1 ? 'x' : n === -1 ? '-x' : n + 'x');   // 1x とは書かない
      const side = (k, c) => (c === 0 ? co(k) : c < 0 ? `${co(k)} - ${-c}` : `${co(k)} + ${c}`); // +0 とも書かない
      const rs = side(c1, right);
      const ls = side(a1, b1);
      return { q: `${ls} = ${rs}`, a: `x = ${x}`, work: `${a1 - c1}x = ${right - b1}`, check: { t: 'eq', a1, b1, c1, right, x } };
    },
    // 小5-6 文章題（買い物・速さ・割合）
    bunshoudai(r, i) {
      // 3つの型を順ぐりに出す（まかせると割合ばかりになった）
      const kind = ['kaimono', 'hayasa', 'wariai'][(i || 0) % 3];
      if (kind === 'kaimono') {
        const price = ri(r, 2, 18) * 10, n = ri(r, 3, 9), pay = Math.ceil((price * n + 50) / 100) * 100;
        return {
          q: `1こ ${price}円のおかしを ${n}こ 買って、${pay}円 はらいました。おつりはいくらですか。`,
          a: `${pay - price * n}円`, work: `${price}×${n}=${price * n}、${pay}-${price * n}`,
          check: { t: 'word', vals: [price, n, pay], ans: pay - price * n },
        };
      }
      if (kind === 'hayasa') {
        const speed = ri(r, 3, 18) * 5, hour = ri(r, 2, 6);
        return {
          q: `時速 ${speed}km で ${hour}時間 走りました。進んだ道のりは何kmですか。`,
          a: `${speed * hour}km`, work: `${speed}×${hour}`,
          check: { t: 'word', vals: [speed, hour], ans: speed * hour },
        };
      }
      let base, pct;
      // かけて100で割り切れないと、答えが487.5円のような小数になる
      do { base = ri(r, 2, 40) * 50; pct = pick(r, [10, 20, 25, 30, 40, 50, 60, 75, 80]); }
      while ((base * pct) % 100 !== 0);
      return {
        q: `${base}円の ${pct}% は何円ですか。`,
        a: `${base * pct / 100}円`, work: `${base}×${pct}÷100`,
        check: { t: 'word', vals: [base, pct], ans: base * pct / 100 },
      };
    },
  };

  // 単元の一覧（並び順＝学年順）
  const UNITS = [
    { id: 'tashizan1', grade: '小1', label: 'たし算（くり上がりなし）', cols: 3, rows: 10 },
    { id: 'tashizan2', grade: '小2', label: 'たし算（くり上がりあり）', cols: 3, rows: 10 },
    { id: 'hikizan', grade: '小2', label: 'ひき算（くり下がりあり）', cols: 3, rows: 10 },
    { id: 'kuku', grade: '小2', label: 'かけ算（九九）', cols: 4, rows: 10 },
    { id: 'warizan_amari', grade: '小3', label: 'わり算（あまりあり）', cols: 3, rows: 10 },
    { id: 'kakezan_hissan', grade: '小4', label: 'かけ算の筆算（3けた×2けた）', cols: 2, rows: 6 },
    { id: 'warizan_hissan', grade: '小4', label: 'わり算の筆算（3けた÷2けた）', cols: 2, rows: 6 },
    { id: 'shousuu', grade: '小5', label: '小数の計算', cols: 3, rows: 10 },
    { id: 'bunsuu_kagen', grade: '小5', label: '分数のたし算・ひき算', cols: 2, rows: 10 },
    { id: 'shisoku', grade: '小5', label: '四則混合（かっこあり）', cols: 2, rows: 10 },
    { id: 'bunsuu_joujo', grade: '小6', label: '分数のかけ算・わり算', cols: 2, rows: 10 },
    { id: 'bunshoudai', grade: '小6', label: '文章題（買い物・速さ・割合）', cols: 1, rows: 8, eq: false },
    { id: 'seifu', grade: '中1', label: '正負の数', cols: 3, rows: 10 },
    { id: 'houteishiki', grade: '中1', label: '一次方程式', cols: 2, rows: 10, eq: false, space: 10 },
  ];
  const UNIT_BY_ID = {};
  UNITS.forEach((u) => { UNIT_BY_ID[u.id] = u; });

  /**
   * 1枚ぶんの問題を作る。
   * @param {{unit:string, count?:number, seed?:number}} opt
   */
  function makeSheet(opt) {
    const u = UNIT_BY_ID[opt.unit];
    if (!u) throw new Error('知らない単元です: ' + opt.unit);
    const count = opt.count || u.cols * u.rows;
    const r = rng(opt.seed == null ? 1 : opt.seed);
    const items = [];
    const seen = new Set();
    let guard = 0;
    while (items.length < count) {
      if (++guard > count * 200) throw new Error('同じ問題ばかりで埋まりません: ' + opt.unit);
      const it = GEN[u.id](r, items.length);
      if (seen.has(it.q)) continue;      // 同じ問題を2回出さない
      seen.add(it.q);
      items.push(it);
    }
    return { unit: u, count, seed: opt.seed == null ? 1 : opt.seed, items };
  }

  const api = { UNITS, UNIT_BY_ID, makeSheet, fracStr, gcd, lcm, numStr };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.SansuCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
