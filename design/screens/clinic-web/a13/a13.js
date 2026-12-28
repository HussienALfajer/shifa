/* A-13 proposals: one synthetic clinic's Thursday 3 December 2026, 10:49. Works out what each member's
   home shows; draws nothing. Every total is the sum of its branches. Nothing real. */
(function () {
  const L = (s) => '\u2066' + s + '\u2069', sum = (a) => a.reduce((x, y) => x + y, 0);
  const money = (n, c) => `${L((n / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','))} ${{ USD: 'دولار', SYP: 'ل.س', TRY: 'ل.ت' }[c]}`;
  const plural = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : `${L(n)} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`);
  const BR = { shahba: { name: 'فرع الشهباء', city: 'حلب' }, azaz: { name: 'فرع اعزاز', city: 'اعزاز' } };
  const LONG = { shahba: 'فرع الشهباء الجديدة للعيادات التخصصية وطب الأسنان', azaz: 'فرع اعزاز قرب المشفى الوطني، الطابق الثاني' };
  const WHO = {
    owner: { name: 'عمر النجار', role: 'المالك', all: true, roles: ['owner'] },
    ownerdoc: { name: 'عمر النجار', role: 'مالك وطبيب', all: true, roles: ['doctor', 'owner'] },
    doc: { name: 'سامر حداد', role: 'طبيب', roles: ['doctor'] },
    desk: { name: 'سمر قدور', role: 'الاستقبال', roles: ['reception'] },
    assist: { name: 'ديما الكيالي', role: 'المساعد', roles: ['assistant'] },
    acc: { name: 'غادة السيد', role: 'المحاسبة', all: true, roles: ['accountant'] }
  };
  /* waiting, in the rooms, still to come, done, no-show; average wait; next appointment */
  const DAY = { shahba: { q: [6, 2, 9, 7, 1], avg: 18, next: '11:00' }, azaz: { q: [3, 1, 5, 4, 0], avg: 12, next: '11:15' } };
  const OWN = { shahba: { q: [3, 1, 4, 5], avg: 21, next: '11:15' }, azaz: { q: [1, 0, 2, 0], avg: null, next: '11:40' } };
  const NEW = { q: [0, 0, 2, 0, 0], avg: null, next: '12:00' };
  const BILL = { shahba: { due: 4, open: 2 }, azaz: { due: 2, open: 1 } };
  const GOT = { shahba: { USD: 26500, SYP: 2179000, TRY: 235000 }, azaz: { USD: 4000, SYP: 0, TRY: 940000 } }, RATE = { USD: 1, SYP: 145.25, TRY: 47 };
  /* What waits: icon, name, by branch (or one number for the clinic), the oldest, the page. */
  const IT = {
    ownDrawer: { icon: 'archive', n: 'صندوقك ما زال مفتوحًا من يوم سابق', by: { shahba: 1, azaz: 0 }, s: 'فُتح الأربعاء 02/12 · عُدّه وأغلقه', bare: true, href: 'A06Drawer.dc.html', page: 'صندوقي' },
    unsigned: { icon: 'pencil', n: 'بانتظار توقيعك', all: 4, s: '3 زيارات تأخّر توقيعها، وملحق جديد', old: 'أقدمها منذ 3 أيام', href: 'A07Unsigned.dc.html', page: 'بانتظار التوقيع' },
    drawers: { icon: 'check-circle', n: 'صناديق بانتظار الموافقة', by: { shahba: 1, azaz: 1 }, old: 'أقدمها منذ يومين', href: 'A13Drawers.dc.html', page: 'الصناديق' },
    rates: { icon: 'warning', n: 'أسعار صرف لم تُحدَّث اليوم', by: { shahba: 0, azaz: 1 }, s: 'الليرة التركية', href: 'A06RateAdmin.dc.html', page: 'أسعار الصرف' },
    requests: { icon: 'calendar-plus', n: 'طلبات الحجز', by: { shahba: 2, azaz: 0 }, old: 'أقدمها منذ 40 د', href: 'A11Requests.dc.html', page: 'طلبات الحجز' },
    moving: { icon: 'calendar', n: 'مواعيد تحتاج نقلاً', by: { shahba: 1, azaz: 3 }, old: 'أقربها غدًا', href: 'A04NeedsMoving.dc.html', page: 'مواعيد تحتاج نقلاً' },
    ownMoving: { icon: 'calendar', n: 'مواعيدك التي تحتاج نقلاً', by: { shahba: 1, azaz: 0 }, old: 'أقربها غدًا', href: 'A04NeedsMoving.dc.html', page: 'مواعيد تحتاج نقلاً' },
    messages: { icon: 'share', n: 'رسائل بانتظار الإرسال', by: { shahba: 5, azaz: 2 }, old: 'أقدمها منذ ساعة', href: 'A09Tasks.dc.html', page: 'الرسائل' },
    follow: { icon: 'phone', n: 'متابعات لم تُحجز', by: { shahba: 3, azaz: 1 }, old: 'أقدمها منذ 6 أيام', href: 'A09FollowUps.dc.html', page: 'متابعات لم تُحجز' },
    overdue: { icon: 'clock', n: 'أقساط متأخرة', by: { shahba: 5, azaz: 2 }, old: 'أقدمها منذ 24 يومًا', href: 'A12Report.dc.html', page: 'الأقساط' },
    statements: { icon: 'file-text', n: 'كشوف أطباء بانتظار الموافقة', all: 3, whole: true, old: 'تشرين الثاني 2026', href: 'A13Statements.dc.html', page: 'كشوف الأطباء' },
    lateVisits: { icon: 'pencil', n: 'زيارات تأخّر توقيعها عند الأطباء', all: 4, whole: true, old: 'أقدمها منذ 5 أيام', href: 'A07Unsigned.dc.html', page: 'بانتظار التوقيع' }
  };
  const OF = { doctor: ['unsigned', 'ownMoving'], reception: ['ownDrawer', 'requests', 'moving', 'messages', 'follow'], assistant: ['moving'], accountant: ['ownDrawer', 'drawers', 'rates', 'overdue'], owner: ['drawers', 'statements', 'lateVisits', 'requests', 'moving', 'overdue'] };
  const MAIN = [['doctor', 'دوري', 'A10MyQueue.dc.html'], ['reception', 'الدور اليوم', 'A05Board.dc.html'], ['assistant', 'الدور اليوم', 'A05Board.dc.html'], ['owner', 'الدور اليوم', 'A05Board.dc.html'], ['accountant', 'الحسابات', 'A06Rates.dc.html']];
  const SECOND = { ownerdoc: ['التقارير', 'A12Home.dc.html'], owner: ['التقارير', 'A12Home.dc.html'], assist: ['أوراق اليوم', 'A08Today.dc.html'] };
  const STEPS = [['doctor', 'أضف طبيبًا', 'ادعُه من «الفريق»، أو أضف دور الطبيب إلى حسابك', 'أُضيف طبيب', 'TeamDesktop.dc.html'], ['hours', 'حدّد أوقات عمل طبيب', 'لا يُحجز موعد قبلها', 'أوقات العمل محددة', 'A04Hours.dc.html'], ['type', 'أضف نوع موعد', 'مثل: كشف 20 د، مراجعة 10 د', 'أُضيف نوع موعد', 'A04Types.dc.html'], ['service', 'أضف خدمة بسعر', 'لتصدر أول فاتورة', 'أُضيفت خدمة بسعر', 'A06PriceList.dc.html'], ['rate', 'أدخل سعر صرف اليوم', 'الليرة السورية والليرة التركية', 'أسعار الصرف مدخلة', 'A06RateAdmin.dc.html']];
  const NAV = [['home', 'house', 'الرئيسية', 'A13Home'], ['pat', 'users', 'المرضى', 'A03Search', 'owner doctor reception assistant accountant'], ['msg', 'share', 'الرسائل', 'A09Tasks', 'reception'], ['cal', 'calendar', 'المواعيد', 'A04Calendar', 'owner doctor reception assistant'], ['req', 'calendar-plus', 'طلبات الحجز', 'A11Requests', 'owner reception'], ['queue', 'bell', 'الدور اليوم', 'A05Board', 'owner reception assistant'], ['mine', 'users', 'دوري', 'A10MyQueue', 'doctor'], ['bill', 'archive', 'الحسابات', 'A06Rates', 'owner reception accountant'], ['rep', 'file-text', 'التقارير', 'A12Home', 'owner doctor accountant'], ['papers', 'printer', 'أوراق اليوم', 'A08Today', 'reception assistant'], ['team', 'users', 'الفريق', 'TeamDesktop', 'owner'], ['branches', 'buildings', 'الفروع', 'BranchesDesktop', 'owner'], ['set', 'gear', 'إعدادات العيادة', 'SettingsDesktop', 'owner'], ['me', 'user', 'حسابي', 'AccountDesktop', 'owner doctor reception assistant accountant']];

  const vals = (br) => (br === 'all' ? Object.keys(BR) : [br]);
  const FIG = ['في الانتظار', 'في الغرف', 'لم يحضروا بعد', 'انتهى', 'لم يحضر'];
  function figures(who, br, o = {}) {
    const zero = o.zero, open = vals(br).filter((b) => b !== o.off);
    const w = WHO[who], out = [], add = (t, tiles) => out.push({ t, tiles, n: 'n' + tiles.length });
    const q = (d, n) => FIG.slice(0, n).map((k, i) => ({ k: n === 4 && i === 1 ? 'في الغرفة' : k, big: i === 0 ? 'big' : '', v: L(zero ? 0 : d.q[i]), s: zero ? '' : i === 0 && d.avg ? `متوسط الانتظار ${L(d.avg)} د` : i === 2 && d.next ? `التالي ${L(d.next)}` : '' }));
    const day = o.fresh ? NEW : { q: [0, 1, 2, 3, 4].map((i) => sum(open.map((b) => DAY[b].q[i]))), avg: br === 'all' ? null : DAY[br].avg, next: br === 'all' ? '11:00' : DAY[br].next };
    if (w.roles.includes('doctor')) add(who === 'ownerdoc' ? 'مرضاك أنت' : '', q(OWN[br === 'all' ? 'shahba' : br], 4));
    if (w.roles.some((r) => ['reception', 'assistant', 'owner'].includes(r))) add(who === 'ownerdoc' ? (br === 'all' ? 'كل الفروع' : 'الفرع كله') : '', q(day, 5));
    if (out.length > 1) out[1].line = out[1].tiles.map((x) => ({ k: x.k, v: x.v }));
    if (w.roles.includes('accountant')) add('', [{ k: 'فواتير اليوم لم تُدفع', v: L(zero ? 0 : sum(vals(br).map((b) => BILL[b].due))), s: 'تشمل المسودات' }, { k: 'صناديق مفتوحة الآن', v: L(zero ? 0 : sum(vals(br).map((b) => BILL[b].open))), s: '' }]);
    out.forEach((x) => { x.line = x.line ?? null; x.grid = !x.line; });
    return out;
  }
  const countOf = (it, br) => (it.all !== undefined ? it.all : sum(vals(br).map((b) => it.by[b])));
  function items(who, br) {
    const keys = [...new Set(WHO[who].roles.flatMap((r) => OF[r]))].filter((k) => !(k === 'ownMoving' && who === 'ownerdoc'));
    return keys.map((k) => ({ k, ...IT[k], c: countOf(IT[k], br), where: IT[k].by && br === 'all' ? Object.keys(BR).filter((b) => IT[k].by[b] > 0) : [] })).filter((x) => x.c > 0);
  }
  function lines(who, names) {
    const acc = who === 'acc';
    return { heads: acc ? ['فواتير لم تُدفع', 'صناديق مفتوحة', 'بنود تنتظرك'] : ['في الانتظار', 'انتهى', 'بنود تنتظرك'], rows: Object.keys(BR).map((b) => ({ b, name: names[b], v: acc ? [BILL[b].due, BILL[b].open] : [DAY[b].q[0], DAY[b].q[3]], w: sum(items(who, 'all').filter((i) => i.by).map((i) => i.by[b])) })) };
  }
  function amount(br) { const own = ['USD', 'SYP', 'TRY'].map((c) => [c, sum(vals(br).map((b) => GOT[b][c]))]).filter((x) => x[1]); return { total: money(sum(own.map(([c, n]) => Math.round(n / RATE[c]))), 'USD'), own: own.map(([c, n]) => money(n, c)).join(' + ') }; }
  const main = (who) => MAIN.find((m) => WHO[who].roles.includes(m[0]));
  const swItems = (self, w, br, names) => [...(w.all ? [['all', 'كل الفروع', '']] : []), ...Object.keys(BR).map((b) => [b, names[b], BR[b].city])].map(([b, label, city]) => ({ label, city, on: b === br, cls: b === br ? 'on' : '', go: () => { self.setState({ sw: false }); if (b !== br) self.to(b); } }));
  const nav = (who, cur, solo) => NAV.filter((n) => !n[4] || n[4].split(' ').some((r) => WHO[who].roles.includes(r))).filter((n) => !(solo && n[0] === 'branches')).map(([id, icon, label, h]) => ({ icon, label, href: h + '.dc.html', cls: id === cur ? 'current' : '' }));
  const CLINIC = 'مجمع النجار الطبي';
  function frame(self, GROUPS, who, cur, o = {}) {
    const st = self.state, theme = st.theme ?? self.props.theme ?? 'light', device = self.props.device ?? 'desktop', w = WHO[who], br = o.br ?? 'shahba', name = o.solo ? '' : br === 'all' ? ' · كل الفروع' : ` · ${o.names?.[br] ?? BR[br].name}`;
    return { theme, device, light: theme !== 'dark', dark: theme === 'dark', lightCls: theme !== 'dark' ? 'on' : '', darkCls: theme === 'dark' ? 'on' : '', toLight: () => self.setState({ theme: 'light' }), toDark: () => self.setState({ theme: 'dark' }), isPhone: device === 'phone', notPhone: device !== 'phone',
      deviceName: { desktop: 'حاسوب 1366', tablet: 'لوحي 768', phone: 'هاتف 390' }[device], person: w.name, nav: nav(who, cur, o.solo), clinicName: CLINIC + name, clinicOnly: CLINIC, swHref: (h) => (device === 'phone' ? h.replace(/^(A13(?:Drawers|Statements))\./, '$1Phone.') : h), brOnly: br === 'all' ? 'كل الفروع' : o.names?.[br] ?? BR[br].name, swOn: !o.solo && !o.fixed, swOff: !!(o.solo || o.fixed), swPhone: device === 'phone' && !o.solo && !o.fixed, swWide: device !== 'phone' && !o.solo && !o.fixed, swOpen: !!st.sw, swT: () => self.setState({ sw: !st.sw }), sw: swItems(self, w, br, o.names ?? { shahba: BR.shahba.name, azaz: BR.azaz.name }), swTitle: 'الفروع في ' + CLINIC, sz: device === 'desktop' ? 'sm' : 'md', five: 5, three: 3, two: 2,
      solo: !!o.solo, multi: !o.solo,
      groups: GROUPS.map((g) => ({ title: g.title, items: g.items.map(([id, label]) => ({ label, cls: st.on?.includes(id) || id === st.view ? 'on' : '', pick: () => self.go(id) })) })) };
  }
  window.A13 = { L, plural, BR, LONG, WHO, SECOND, STEPS, CLINIC, figures, items, lines, amount, main, frame, money, names: (long) => (long ? LONG : { shahba: BR.shahba.name, azaz: BR.azaz.name }) };
})();
