/* A-08 proposals: synthetic data and the Arabic instruction line the drawings share. No interface here. */
(function () {
  const D = (id, name, ar, strength, form, group, usual, extra) => ({ id, name, ar, strength, form, group, usual, src: 'platform', ...extra });
  const u = (dose, freq, timing, dur, durUnit, extra) => ({ dose, freq, timing, dur, durUnit, ...extra });
  const FORMS = {
    tab: { ar: 'مضغوطات', unit: ['حبة', 'حبتان', 'حبات'], count: true, half: true },
    cap: { ar: 'كبسولات', unit: ['كبسولة', 'كبسولتان', 'كبسولات'], count: true },
    loz: { ar: 'أقراص استحلاب', unit: ['قرص', 'قرصان', 'أقراص'], count: true, masc: true },
    syr: { ar: 'شراب', ml: true },
    wash: { ar: 'مضمضة', ml: true },
    drops: { ar: 'نقط فموية', unit: ['نقطة', 'نقطتان', 'نقط'] },
    spray: { ar: 'بخاخ أنفي', unit: ['بخة', 'بختان', 'بخات'] },
    cream: { ar: 'كريم', layer: true },
    free: { ar: '' }
  };
  const DRUGS = [
    D('par500', 'Paracetamol', 'باراسيتامول', '500 mg', 'tab', 'مسكنات وخافضات حرارة', u(1, 3, 'after', 5, 'd'), { fav: true }),
    D('par1000', 'Paracetamol', 'باراسيتامول', '1 g', 'tab', 'مسكنات وخافضات حرارة', u(1, 3, 'after', 3, 'd')),
    D('par120', 'Paracetamol', 'باراسيتامول', '120 mg/5 mL', 'syr', 'مسكنات وخافضات حرارة', u(5, 4, 'none', 3, 'd')),
    D('par100', 'Paracetamol', 'باراسيتامول', '100 mg/mL', 'drops', 'مسكنات وخافضات حرارة', u(10, 4, 'none', 3, 'd')),
    D('amx500', 'Amoxicillin', 'أموكسيسيلين', '500 mg', 'cap', 'بنسلينات', u(1, 3, 'none', 7, 'd')),
    D('amc625', 'Amoxicillin + Clavulanic acid', 'أموكسيسيلين وحمض الكلافولانيك', '625 mg', 'tab', 'بنسلينات', u(1, 3, 'with', 7, 'd')),
    D('cfx500', 'Cefalexin', 'سيفالكسين', '500 mg', 'cap', 'سيفالوسبورينات', u(1, 4, 'none', 7, 'd')),
    D('azi500', 'Azithromycin', 'أزيثرومايسين', '500 mg', 'tab', 'ماكروليدات', u(1, 1, 'none', 3, 'd')),
    D('chx', 'Chlorhexidine', 'كلورهيكسيدين', '0.12%', 'wash', 'مطهرات فموية', u(15, 2, 'after', 7, 'd'), { fav: true }),
    D('nacl', 'Sodium chloride', 'كلوريد الصوديوم', '0.9%', 'spray', 'محاليل أنفية', u(2, 3, 'none', 5, 'd'), { fav: true }),
    D('ome20', 'Omeprazole', 'أوميبرازول', '20 mg', 'cap', 'مثبطات مضخة البروتون', u(1, 1, 'before', 14, 'd'), { recent: true }),
    D('aml5', 'Amlodipine', 'أملوديبين', '5 mg', 'tab', 'حاصرات الكالسيوم', u(1, 1, 'none', 1, 'on'), { recent: true }),
    D('lor10', 'Loratadine', 'لوراتادين', '10 mg', 'tab', 'مضادات الهيستامين', u(1, 1, 'none', 7, 'd'), { fav: true }),
    D('clinic1', 'عسل وليمون', 'عسل وليمون', '', 'loz', '', u(1, 4, 'none', 5, 'd'), { src: 'clinic' })
  ];
  const byId = Object.fromEntries(DRUGS.map((d) => [d.id, d]));
  const num = (n) => String(Number(n));
  function dose(n, form) {
    const f = FORMS[form] || FORMS.free;
    n = Number(n);
    if (f.layer) return 'طبقة رقيقة';
    if (f.ml) return num(n) + ' مل';
    if (!f.unit) return '';
    const [one, two, many] = f.unit;
    if (n === 0.5) return 'نصف ' + one;
    if (n === 1) return one + (f.masc ? ' واحد' : ' واحدة');
    if (n === 1.5) return one + ' ونصف';
    if (n === 2) return two;
    if (n === 2.5) return two + ' ونصف';
    if (n % 1) return num(n) + ' ' + one;
    return num(n) + ' ' + (n <= 10 ? many : one);
  }
  const TIMES = { 1: 'مرة يوميًا', 2: 'مرتين يوميًا' };
  function freq(l) {
    if (l.freq === 'once') return 'جرعة واحدة فقط';
    if (l.freq === 'every') return 'كل ' + (l.every === 1 ? 'ساعة' : l.every === 2 ? 'ساعتين' : num(l.every || 8) + (l.every > 10 ? ' ساعة' : ' ساعات')) + (l.prn ? ' عند اللزوم' : '');
    if (l.prn) return 'عند اللزوم، حتى ' + ({ 1: 'مرة واحدة يوميًا', 2: 'مرتين يوميًا' }[l.freq] || num(l.freq) + ' مرات يوميًا');
    return TIMES[l.freq] || num(l.freq) + ' مرات يوميًا';
  }
  const TIMING = { before: 'قبل الطعام', with: 'مع الطعام', after: 'بعد الطعام', bed: 'عند النوم', none: '' };
  function dur(l) {
    if (l.freq === 'once') return '';
    if (l.durUnit === 'on') return 'باستمرار حتى المراجعة';
    const n = Number(l.dur);
    const w = { d: ['يوم واحد', 'يومين', 'أيام', 'يومًا'], w: ['أسبوع واحد', 'أسبوعين', 'أسابيع', 'أسبوعًا'], m: ['شهر واحد', 'شهرين', 'أشهر', 'شهرًا'] }[l.durUnit || 'd'];
    return 'لمدة ' + (n === 1 ? w[0] : n === 2 ? w[1] : num(n) + ' ' + (n <= 10 ? w[2] : w[3]));
  }
  function sig(l) {
    if (l.free) return l.freeSig || '';
    if (missing(l).length) return 'ينقص: ' + missing(l).join('، ');
    return [dose(l.dose, l.form), freq(l), TIMING[l.timing], dur(l)].filter(Boolean).join(' · ');
  }
  /* A suggested quantity, for what is counted only (tablets, capsules). */
  function qty(l) {
    const f = FORMS[l.form];
    if (!f || !f.count || l.durUnit === 'on') return null;
    const per = l.freq === 'once' ? 1 : l.freq === 'every' ? 24 / (l.every || 8) : l.freq;
    const days = l.freq === 'once' ? 1 : Number(l.dur) * { d: 1, w: 7, m: 30 }[l.durUnit || 'd'];
    return per ? Math.ceil(l.dose * per * days) : null;
  }
  function line(id, over) {
    const d = byId[id];
    const l = { key: id + '-' + Math.random().toString(36).slice(2, 7), drug: id, name: d.name, ar: d.ar, strength: d.strength, form: d.form, group: d.group, src: d.src, note: '', ...d.usual, ...over };
    if (l.qty === undefined) l.qty = qty(l);
    return l;
  }
  const FREE = { key: 'free1', free: true, name: 'محلول ملحي دافئ للغرغرة', strength: '', form: 'free', group: '', src: 'free', freeSig: 'نصف ملعقة صغيرة ملح في كأس ماء دافئ، غرغرة 3 مرات يوميًا', note: '', qty: null };
  /* The recorded allergy of the synthetic patient against a line. */
  function check(l) {
    if (l.free) return 'free';
    if (!l.group) return 'nogroup';
    if (l.group === 'بنسلينات') return 'match';
    if (l.group === 'سيفالوسبورينات') return 'related';
    return 'clear';
  }
  /* What a line still needs before it can be issued. */
  function missing(l) {
    if (l.free) return l.freeSig ? [] : ['التعليمات'];
    const m = [];
    if (!(FORMS[l.form] || {}).layer && !(Number(l.dose) > 0)) m.push('الجرعة');
    if (!l.freq) m.push('عدد المرات');
    if (l.freq !== 'once' && l.durUnit !== 'on' && !(Number(l.dur) > 0)) m.push('المدة');
    return m;
  }
  const words = (n) => (n === 1 ? 'دواء واحد' : n === 2 ? 'دواءان' : n + (n > 10 ? ' دواءً' : ' أدوية'));
  const base = () => [line('par500'), line('chx', { note: 'لا تُبتلع' }), line('nacl')];
  const full = () => [...long(), ...['كمادات دافئة على الرقبة', 'بخار ماء دافئ', 'شاي أعشاب دافئ', 'عسل قبل النوم', 'مرطب شفاه'].map((name, i) => ({ ...FREE, key: 'fx' + i, name, freeSig: 'مرة يوميًا' }))];
  const long = () => [line('par500'), line('azi500'), line('chx', { note: 'لا تُبتلع' }), line('nacl'), line('ome20'), line('lor10'), line('aml5'), { ...FREE }, line('clinic1'),
    { ...line('amc625'), name: 'Aluminium hydroxide + Magnesium hydroxide + Simeticone', strength: '200 mg + 200 mg + 25 mg/5 mL', form: 'syr', dose: 10, freq: 3, timing: 'after', dur: 10, durUnit: 'd', qty: null, group: 'مضادات حموضة' }];
  window.A08 = { DRUGS, FORMS, byId, sig, qty, line, check, missing, dose, FREE, words, base, long, full, form: (l) => (FORMS[l.form] || FORMS.free).ar };
})();
/* What every checkpoint-2 board shares: theme, device, the state panel. */
window.A08.common = function (self, GROUPS, person) {
  const view = self.state.view, theme = self.state.theme ?? self.props.theme ?? 'light', device = self.props.device ?? 'desktop';
  return {
    view, theme, device, light: theme === 'light', dark: theme === 'dark', lightCls: theme === 'light' ? 'on' : '', darkCls: theme === 'dark' ? 'on' : '',
    toLight: () => self.setState({ theme: 'light' }), toDark: () => self.setState({ theme: 'dark' }), isPhone: device === 'phone', notPhone: device !== 'phone',
    deviceName: { desktop: 'حاسوب 1440', tablet: 'لوحي 1024', phone: 'هاتف 390' }[device], person: person || 'سامر حداد',
    yes: true, zero: 0, one: 1, two: 2, four: 4, six: 6, eight: 8, n365: 365,
    switcherItems: [{ group: 'الفرع', value: 'b1', radios: [{ value: 'b1', label: 'فرع الشهباء', description: 'حلب' }, { value: 'b2', label: 'فرع اعزاز', description: 'اعزاز' }] }],
    retryActions: [{ label: 'إعادة المحاولة', variant: 'primary' }],
    groups: GROUPS.map((g) => ({ title: g.title, items: g.items.map(([id, label]) => ({ label, cls: id === view ? 'on' : '', pick: () => self.go(id) })) }))
  };
};
/* Dates as day/month/year, and the inclusive last day of a leave. */
window.A08.date = (iso, plus) => { const [y, m, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + (plus || 0))); const p = (n) => String(n).padStart(2, '0'); return `${p(t.getUTCDate())}/${p(t.getUTCMonth() + 1)}/${t.getUTCFullYear()}`; };
window.A08.days = (n) => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n + (n <= 10 ? ' أيام' : ' يومًا'));
/* The three report types, their prefill from the chart and the words they print. */
window.A08.TYPE = { leave: 'إجازة مرضية', report: 'تقرير طبي', referral: 'رسالة إحالة' };
window.A08.report = (t) => ({
  leave: { start: '2026-12-16', days: 3, employer: '', reason: '', dx: false, visit: true },
  report: { to: 'من يهمّه الأمر', history: 'ألم بلعوم وحرارة منذ يومين.', findings: 'احمرار بلعوم دون نضحة. الحرارة 38.2. الصدر سليم.', dxText: 'التهاب البلعوم الحاد', rec: 'راحة وسوائل دافئة، ومراجعة إن استمرت الحرارة أكثر من 3 أيام.' },
  referral: { to: 'د. باسل الخطيب · أنف وأذن وحنجرة', reason: 'التهاب بلعوم متكرر، 5 مرات خلال سنة. يُرجى التقييم والرأي في استئصال اللوزتين.', summary: 'ارتفاع ضغط منذ 2019، مضبوط بالعلاج. آخر ضغط 128/82.', meds: 'Amlodipine 5 mg، حبة صباحًا. Omeprazole 20 mg، كبسولة قبل الفطور.', allergies: 'بنسلين: شديدة، طفح وضيق نفس' }
}[t]);
window.A08.reportText = (t, v) => {
  const A = window.A08, S = (x, y) => (y && y.trim() ? [{ t: x, x: y }] : []);
  if (t === 'leave') { const n = Math.max(1, Number(v.days) || 1), end = A.date(v.start, n - 1);
    return { leave: true, hasTo: !!v.employer, to: v.employer, start: A.date(v.start), end, back: A.date(v.start, n), span: A.days(n),
      body: `${v.visit ? 'راجعتني المريضة ريم أحمد العلي بتاريخ 16/12/2026، و' : ''}أوصي للمريضة ${v.visit ? '' : 'ريم أحمد العلي '}بإجازة مرضية مدتها ${A.days(n)}، من ${A.date(v.start)} إلى ${end} ضمنًا.`.replace('وأوصي للمريضة بإجازة', 'وأوصي لها بإجازة'), secs: [...S('السبب', v.reason), ...S('التشخيص', v.dx ? 'التهاب البلعوم الحاد' : '')] }; }
  if (t === 'report') return { leave: false, hasTo: true, to: v.to, body: 'راجعتني المريضة ريم أحمد العلي بتاريخ 16/12/2026، وهذا بيان حالتها.', secs: [...S('القصة المرضية', v.history), ...S('الفحص', v.findings), ...S('التشخيص', v.dxText), ...S('التوصية', v.rec)] };
  return { leave: false, hasTo: true, to: v.to, body: 'أحيل إليكم المريضة ريم أحمد العلي، وأشكر تعاونكم.', secs: [...S('سبب الإحالة', v.reason), ...S('ملخص الحالة', v.summary), { t: 'الأدوية الحالية', x: v.meds?.trim() || 'لا أدوية مسجّلة' }, { t: 'الحساسية', x: v.allergies?.trim() || 'لم تُكتب' }] };
};
window.A08.ltr = (s) => '\u2066' + s + '\u2069';
window.A08.full1 = (id) => { const d = window.A08.byId[id]; return d.strength ? window.A08.ltr(d.name + ' ' + d.strength) : d.name; };
/* The clinic's branding and layout choices, as one paper reads them. */
window.A08.brand = (p) => { const b = p.brand ?? {}, logo = b.logo ?? p.logo !== 'none', pos = b.pos ?? 'right', on = logo && pos !== 'none';
  return { clinic: b.clinic ?? 'مجمع النجار الطبي', line2: b.line2 ?? 'طب أسرة · أسنان · عظمية', foot: b.foot ?? 'فرع الشهباء · حلب، حي الشهباء، شارع تجريبي 12 · \u2066021 000 0000\u2069', hasLogo: on, headCls: !on ? 'noLogo' : pos === 'center' ? 'center' : '', bigCls: b.large ? 'large' : '', hasFile: b.file ?? true, topH: `height: ${b.top ?? 35}mm;`, botH: `height: ${b.bottom ?? 20}mm; margin-top: 2.5mm;`, hasBot: (b.bottom ?? 20) > 0, topText: `مساحة ترويسة ورق العيادة المطبوع · ${b.top ?? 35} مم · لا يُطبع هنا شيء`, botText: `أسفل الورق المطبوع · ${b.bottom ?? 20} مم`, lic: p.lic ?? '00000', hasLic: (p.lic ?? '00000') !== '', hasStamp: p.stamp ?? true }; };
