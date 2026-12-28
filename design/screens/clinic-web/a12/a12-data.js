/* A-12 proposals: one synthetic clinic's accounts, September to 3 December 2026. Every figure on the
   boards is summed from these rows, so a figure always equals the rows behind it. Nothing real. */
(function () {
  let seed = 20261203;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const pick = (a) => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), hit = (p) => rnd() < p;
  const DAY = 86400000, iso = (t) => new Date(t).toISOString().slice(0, 10), ms = (d) => Date.parse(d + 'T00:00:00Z'), add = (d, n) => iso(ms(d) + n * DAY);
  const TODAY = '2026-12-03', FIRST = '2026-09-01';
  const DOCS = [
    { id: 'samer', name: 'د. سامر حداد', job: 'طب أسرة', br: ['shahba'], load: 5, rules: [{ from: '2026-06-01', pct: 40, lab: 0 }], svc: [['كشف', 1200, 0, 5], ['مراجعة', 600, 0, 3], ['تخطيط قلب', 1500, 0, 1], ['ضماد', 800, 0, 1]] },
    { id: 'basel', name: 'د. باسل الخطيب', job: 'أسنان', br: ['shahba'], load: 2.2, rules: [{ from: '2026-06-01', pct: 30, lab: 100 }, { from: '2026-11-01', pct: 35, lab: 100 }], svc: [['حشوة', 3500, 0, 4], ['سحب عصب', 8000, 0, 2], ['تاج خزف', 15000, 4500, 1], ['تنظيف', 2500, 0, 2]] },
    { id: 'hala', name: 'د. هالة منصور', job: 'أسنان', br: ['azaz'], load: 2, rules: [{ from: '2026-10-01', pct: 30, lab: 50 }], svc: [['حشوة', 3000, 0, 4], ['سحب عصب', 7000, 0, 2], ['تاج خزف', 13000, 4000, 1], ['قلع', 2000, 0, 2]] },
    { id: 'yazan', name: 'د. يزن العمر', job: 'أطفال', br: ['shahba', 'azaz'], load: 2.4, rules: [], from: '2026-11-20', svc: [['كشف أطفال', 1200, 0, 4], ['مراجعة', 500, 0, 2]] }
  ];
  const BR = { shahba: 'فرع الشهباء', azaz: 'فرع اعزاز' };
  const G = ['ريم', 'خالد', 'منى', 'زياد', 'رهف', 'سعاد', 'ياسر', 'هدى', 'مصطفى', 'آمنة', 'فادي', 'نور', 'وليد', 'سلمى', 'كريم', 'دانا'], F = ['أحمد', 'يوسف', 'سليم', 'فادي', 'عبد الله', 'محمود', 'حسن'], L = ['العلي', 'السيد', 'المصري', 'الحسن', 'الأحمد', 'الإدلبي', 'طرابيشي', 'قدور', 'النجار', 'شيخو'];
  const PAT = Array.from({ length: 190 }, (_, i) => ({ id: i, file: String(10040 + i * 3), name: `${G[i % 16]} ${F[(i * 3 + (i >> 4)) % 7]} ${L[(i * 7 + (i >> 3)) % 10]}`, phone: `0900 000 ${String(100 + i)}` }));
  const DAYS = []; for (let d = FIRST; d <= TODAY; d = add(d, 1)) DAYS.push(d);
  /* Rates per US dollar: receive; give is a little lower. */
  const RATE = {}; DAYS.forEach((d, i) => { RATE[d] = { USD: 1, SYP: 141 + Math.round((4.25 * i / (DAYS.length - 1)) * 4) / 4, TRY: 45 + Math.round((2 * i / (DAYS.length - 1)) * 10) / 10 }; });
  const rate = (d, c) => (RATE[d] ?? RATE[d < FIRST ? FIRST : TODAY])[c], give = (d, c) => (c === 'USD' ? 1 : Math.round(rate(d, c) * 0.995 * 100) / 100), UNIT = { USD: 100, SYP: 1000, TRY: 500 };
  const inv = [], rec = [], plans = [], exp = [], ses = [], appt = [], charts = [], fup = [];
  let ino = 1200, rno = 2400;
  const closed = (d) => new Date(ms(d)).getUTCDay() === 5;
  /* A receipt: what came in (base cents), what it paid of an invoice, credit, rounding. */
  const receipt = (d, o) => { const r = { no: `R-${String(++rno).padStart(6, '0')}`, d, cur: 'USD', amt: 0, got: 0, col: 0, creditIn: 0, creditUse: 0, creditOut: 0, round: 0, gain: 0, ...o }; r.round = r.got - r.col - r.creditIn + r.creditUse + r.creditOut; rec.push(r); return r; };
  const pay = (v, d, part, late) => {
    if (d > TODAY) return false;
    const left = v.net - v.paid, a = Math.min(left, Math.round(v.net * part)); if (a <= 0) return false;
    v.paid += a; v.last = d;
    const cur = v.cur !== 'USD' && hit(0.12) ? 'USD' : v.cur, col = Math.round(a / rate(d, v.cur)), u = UNIT[cur];
    let amt = cur === v.cur ? Math.round(a / u) * u : Math.round(col / 100) * 100; if (!amt) amt = u;
    const got = Math.round(amt / rate(d, cur)), change = cur !== 'SYP' && hit(0.25) ? int(2, 9) * 100 : 0;
    receipt(d, { inv: v, p: v.p, doc: v.doc, br: v.br, svc: v.svc, cur, amt, got, col, late, gain: change ? Math.round((change * rate(d, 'SYP')) / give(d, 'SYP')) - change : 0, change });
    return true;
  };
  DAYS.forEach((d) => {
    if (closed(d)) return;
    DOCS.forEach((doc) => {
      if (doc.from && d < doc.from) return;
      const n = Math.max(0, Math.round(doc.load + (rnd() - 0.5) * 3)), br = pick(doc.br);
      for (let k = 0; k < n; k++) {
        const bag = doc.svc.flatMap((s) => Array(s[3]).fill(s)), s = pick(bag), p = pick(PAT), cur = s[1] >= 13000 ? 'USD' : br === 'azaz' ? 'TRY' : 'SYP', q = rate(d, cur), u = UNIT[cur];
        const gross = Math.round((s[1] * q) / u) * u, disc = hit(0.13) ? Math.round((gross * 0.1) / u) * u : 0, net = gross - disc, base = Math.round(net / q);
        const v = { no: `2026-${String(++ino).padStart(6, '0')}`, d, p, doc: doc.id, br, svc: s[0], cur, gross, disc, net, base, discB: Math.round(gross / q) - base, q, lab: s[2], paid: 0, last: null };
        inv.push(v);
        if (hit(0.018)) { v.void = add(d, int(0, 3)); if (v.void > TODAY) v.void = TODAY; continue; }
        if (s[1] >= 13000 && hit(0.6)) { const each = Math.round(net / 4 / 100) * 100, due = [0, 30, 60, 90].map((x, i) => ({ d: add(d, x), amt: i === 3 ? net - each * 3 : each, paid: false })); v.plan = due; plans.push(v); due.forEach((x) => { const at = add(x.d, hit(0.75) ? 0 : int(3, 40)); if (hit(0.9) && at <= TODAY) x.paid = pay(v, closed(at) ? add(at, 1) : at, x.amt / net); }); continue; }
        const r = rnd();
        if (r < 0.86) pay(v, d, 1); else { if (r < 0.95) pay(v, d, 0.5); if (hit(0.72)) { const at = add(d, int(6, 34)); pay(v, closed(at) ? add(at, 1) : at, 1); } }
      }
    });
    if (hit(0.3)) { const a = pick([2000, 3000, 5000]); receipt(d, { p: pick(PAT), br: 'shahba', amt: a, got: a, creditIn: a, kind: 'عربون' }); }
    if (hit(0.12)) { const v = inv.find((x) => !x.void && !x.plan && x.net > x.paid && x.d < d && x.paid === 0); if (v) { const a = Math.min(v.net, Math.round(1500 * v.q)), col = Math.round(a / v.q); v.paid += a; v.last = d; receipt(d, { inv: v, p: v.p, doc: v.doc, br: v.br, svc: v.svc, cur: 'USD', amt: 0, col, creditUse: col, kind: 'من رصيد المريض' }); } }
    if (hit(0.07)) { const v = [...rec].reverse().find((x) => x.inv && x.col > 0 && !x.inv.plan && x.d < d && !x.inv.back); if (v) { v.inv.back = true; const u = UNIT.SYP, col = -Math.round(v.col / 2), amt = Math.round((col * give(d, 'SYP')) / u) * u; v.inv.net = v.inv.paid; receipt(d, { inv: v.inv, p: v.p, doc: v.doc, br: v.br, svc: v.svc, cur: 'SYP', amt, got: Math.round(amt / give(d, 'SYP')), col, kind: 'استرداد' }); } }
    if (hit(0.03)) receipt(d, { p: pick(PAT), br: 'shahba', amt: -2000, got: -2000, creditOut: 2000, kind: 'ردّ رصيد' });
    /* Expenses, sessions, visits and charts of the day. */
    const cats = [['مواد استهلاكية', 1500, 6000], ['كهرباء ومولدة', 800, 2500], ['نظافة', 300, 900], ['ضيافة', 200, 700], ['صيانة', 1000, 5000], ['نقل', 200, 600]];
    Object.keys(BR).forEach((br) => {
      if (hit(0.45)) { const [cat, a, b] = pick(cats), cur = br === 'azaz' ? 'TRY' : hit(0.2) ? 'USD' : 'SYP', base = int(a, b), u = UNIT[cur], amt = Math.max(u, Math.round((base * give(d, cur)) / u) * u); exp.push({ d, br, cat, cur, amt, base: Math.round(amt / rate(d, cur)), by: br === 'azaz' ? 'لمى عثمان' : pick(['سمر قدور', 'رنا خليل']), photo: hit(0.6) }); }
      (br === 'azaz' ? ['لمى عثمان'] : ['سمر قدور', 'رنا خليل']).forEach((who) => { const mine = rec.filter((r) => r.d === d && r.br === br && r.amt), x = {}; ['SYP', 'TRY', 'USD'].forEach((c) => { const e = Math.round(mine.filter((r) => r.cur === c).reduce((s, r) => s + r.amt, 0) / (br === 'azaz' ? 1 : 2) / UNIT[c]) * UNIT[c]; if (br === 'azaz' || c !== 'TRY') x[c] = { exp: e, diff: hit(0.09) ? pick([-1, 1, -2]) * UNIT[c] : 0 }; }); ses.push({ d, br, who, x, open: d === TODAY, by: Object.values(x).some((c) => c.diff) ? 'غادة السيد' : '', late: hit(0.03) }); });
    });
    DOCS.forEach((doc) => { if (doc.from && d < doc.from) return; const br = pick(doc.br); for (let k = 0, n = Math.round(doc.load * 1.6 + rnd() * 2); k < n; k++) { const r = rnd(), lead = pick([0, 0, 1, 2, 3, 5, 9, 16]), p = lead > 7 ? 0.2 : lead > 1 ? 0.1 : 0.05, src = lead === 0 ? 'دون موعد' : hit(0.7) ? 'هاتف' : 'الاستقبال'; appt.push({ d, doc: doc.id, br, src, lead, p: pick(PAT), st: src === 'دون موعد' ? 'seen' : r < p ? 'miss' : r < p + 0.08 ? 'off' : 'seen', why: pick(['طلب المريض', 'طلب المريض', 'اعتذر الطبيب', 'خطأ في الحجز']) }); } });
    for (let k = int(1, 4); k > 0; k--) { const br = hit(0.65) ? 'shahba' : 'azaz'; const np = { id: 1000 + charts.length, file: String(10700 + charts.length * 2), name: `${G[(charts.length * 5) % 16]} ${F[(charts.length * 3) % 7]} ${L[(charts.length * 7 + 4) % 10]}`, phone: `0900 001 ${String(100 + (charts.length % 800))}` }; const vis = appt.filter((x) => x.d === d && x.br === br && x.st === 'seen' && x.p.id < 1000); if (vis.length) vis[0].p = np; charts.push({ d, br, p: np, by: br === 'azaz' ? 'لمى عثمان' : pick(['سمر قدور', 'رنا خليل']), doc: br === 'azaz' ? 'hala' : pick(['samer', 'basel']) }); }
    if (hit(0.75)) { const booked = hit(0.7), doc = pick(['samer', 'samer', 'basel', 'hala']), due = add(d, pick([7, 14, 14, 30])); fup.push({ d, doc, br: doc === 'hala' ? 'azaz' : 'shahba', p: pick(PAT), due, st: !booked ? 'none' : due > TODAY ? 'soon' : pick(['seen', 'seen', 'seen', 'seen', 'miss', 'off']) }); }
  });
  exp.push(...['2026-10-01', '2026-11-01', '2026-12-01'].flatMap((d) => [{ d, br: 'shahba', cat: 'إيجار', cur: 'USD', amt: 45000, base: 45000, by: 'غادة السيد', photo: true }, { d, br: 'azaz', cat: 'إيجار', cur: 'TRY', amt: 1200000, base: Math.round(1200000 / rate(d, 'TRY')), by: 'لمى عثمان', photo: true }]));
  exp.sort((a, b) => (a.d < b.d ? -1 : 1));
  [...rec].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)).forEach((r, i) => { r.no = `R-${String(1204 + i).padStart(6, '0')}`; });
  rec.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  ses.forEach((s) => Object.values(s.x).forEach((x) => { if (x.exp + x.diff < 0) x.diff = 0; }));
  /* Two crowns whose lab cost nobody typed yet: the check before approval names them. */
  rec.filter((r) => r.inv && r.doc === 'basel' && r.d.startsWith('2026-11') && r.inv.lab && !r.inv.plan).slice(0, 2).forEach((r) => { r.inv.lab = 0; r.inv.noLab = true; });
  const nov = ses.filter((s) => s.d.startsWith('2026-11')); nov.forEach((s) => { s.late = false; }); nov[nov.length - 9].late = true;
  window.A12D = { TODAY, FIRST, DAYS, DOCS, BR, PAT, inv, rec, plans, exp, ses, appt, charts, fup, rate, give, add, iso, ms, UNIT, closed };
})();
