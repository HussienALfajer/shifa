/* A-10 proposals: what the drawings share. Synthetic data and pure helpers; no interface here. */
(function () {
  const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const HUND = ['', 'مئة', 'مئتان', 'ثلاثمئة', 'أربعمئة', 'خمسمئة', 'ستمئة', 'سبعمئة', 'ثمانمئة', 'تسعمئة'];
  const words = (n) => {
    const h = Math.floor(n / 100), r = n % 100, out = [];
    if (h) out.push(HUND[h]);
    if (r && r < 20) out.push(ONES[r]);
    else if (r) { if (r % 10) out.push(ONES[r % 10]); out.push(TENS[Math.floor(r / 10)]); }
    return out.join(' و');
  };
  const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));
  const PLACES = ['غرفة الفحص', 'غرفة المعاينة', 'غرفة الإجراءات', 'غرفة الضماد', 'غرفة التمريض', 'غرفة التصوير', 'المختبر', 'الصيدلية', 'الاستقبال', 'المحاسبة', 'الإدارة', 'الطابق الأرضي', 'الطابق الأول', 'الطابق الثاني'];
  const PHRASES = [
    ...seq(20, (n) => ({ value: `c${n}`, label: `العيادة رقم ${n}`, say: `العيادة رقم ${words(n)}` })),
    ...seq(20, (n) => ({ value: `r${n}`, label: `الغرفة رقم ${n}`, say: `الغرفة رقم ${words(n)}` })),
    ...seq(10, (n) => ({ value: `k${n}`, label: `الكرسي رقم ${n}`, say: `الكرسي رقم ${words(n)}` })),
    ...PLACES.map((p, i) => ({ value: `p${i + 1}`, label: p, say: p }))
  ];
  const phrase = (id) => PHRASES.find((p) => p.value === id);
  /* A spoken destination after «إلى»: the definite article joins («إلى العيادة»), nothing changes in writing. */
  const say = (n, id) => (id ? `الرقم ${words(n)}، إلى ${phrase(id).say}` : `الرقم ${words(n)}، انظر إلى الشاشة`);
  /* The sound states of a screen: words, look, icon. */
  const SOUND = {
    on: ['الصوت يعمل', 'ok', 'loud'], blocked: ['الصوت غير مفعّل', 'warn', 'mute'], down: ['ينزّل الأصوات 60%', 'info', 'small'],
    quiet: ['صامتة: وقت هادئ', '', 'mute'], muted: ['مكتومة حتى 10:55', '', 'mute'], show: ['للعرض فقط', '', 'mute'], unknown: ['الصوت غير معروف', '', 'mute'], off: ['الصوت متوقف', '', 'mute']
  };
  const sound = (k, label) => ({ label: label ?? SOUND[k][0], cls: SOUND[k][1], ic: SOUND[k][2] });
  /* A call's result on one screen, as the log and the strip say it. */
  const RESULT = {
    voice: ['سُمع', 'ok', 'loud'], partial: ['سُمع الرقم دون الوجهة', 'ok', 'small'], chime: ['سُمع الجرس فقط', 'warn', 'small'], silent: ['ظهر دون صوت', 'warn', 'mute'],
    quiet: ['ظهر دون صوت: وقت هادئ', '', 'mute'], missed: ['وصل متأخرًا فلم يُنطق', 'warn', 'mute'], none: ['لا تأكيد', 'warn', 'mute'], show: ['ظهر على الشاشة', '', 'mute']
  };
  const result = (k) => ({ label: RESULT[k][0], cls: RESULT[k][1], ic: RESULT[k][2] });
  /* Minutes since midnight, and which volume holds at a time (periods may cross midnight). */
  const mins = (t) => { const [h, m] = (t || '00:00').split(':').map(Number); return h * 60 + m; };
  const inside = (p, m) => { const a = mins(p.from), b = mins(p.to); return a < b ? m >= a && m < b : m >= a || m < b; };
  const at = (cfg, t) => { const p = cfg.periods.find((x) => inside(x, mins(t))); return p ? (p.mute ? 0 : p.vol) : cfg.vol; };
  const spans = (p) => { const a = mins(p.from), b = mins(p.to); return a < b ? [[a, b]] : [[a, 1440], [0, b]]; };
  const clash = (ps) => { const bad = new Set(); ps.forEach((p, i) => ps.forEach((q, j) => { if (i < j && spans(p).some(([a, b]) => spans(q).some(([c, d]) => a < d && c < b))) { bad.add(i); bad.add(j); } })); return bad; };
  window.A10 = { words, PHRASES, phrase, say, sound, result, mins, at, clash, seq };
  window.A10.common = function (self, GROUPS, person) {
    const view = self.state.view, theme = self.state.theme ?? self.props.theme ?? 'light', device = self.props.device ?? 'desktop';
    return {
      view, theme, device, light: theme !== 'dark', dark: theme === 'dark', lightCls: theme !== 'dark' ? 'on' : '', darkCls: theme === 'dark' ? 'on' : '',
      toLight: () => self.setState({ theme: 'light' }), toDark: () => self.setState({ theme: 'dark' }),
      isPhone: device === 'phone', isTablet: device === 'tablet', isDesktop: device === 'desktop', notPhone: device !== 'phone', person: person || 'أحمد النجار',
      deviceName: { desktop: 'حاسوب 1440', tablet: 'لوحي 1024', phone: 'هاتف 390' }[device],
      yes: true, zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10, hundred: 100, minus50: -50, plus50: 50,
      switcherItems: [{ group: 'الفرع', value: 'b1', radios: [{ value: 'b1', label: 'فرع الشهباء', description: 'حلب' }, { value: 'b2', label: 'فرع اعزاز', description: 'اعزاز' }] }],
      retryActions: [{ label: 'إعادة المحاولة', variant: 'primary' }],
      groups: GROUPS.map((g) => ({ title: g.title, items: g.items.map(([id, label]) => ({ label, cls: id === view ? 'on' : '', pick: () => self.go(id) })) }))
    };
  };
  /* On a phone the current settings tab is brought into view. */
  let tries = 0;
  const t = setInterval(() => { document.querySelectorAll('.phone .setTabs').forEach((n) => { const on = n.querySelector('.on'); if (on && !n.dataset.seen) { n.dataset.seen = '1'; n.scrollLeft += on.getBoundingClientRect().left - n.getBoundingClientRect().left - (n.clientWidth - on.offsetWidth) / 2; } }); if (++tries > 40) clearInterval(t); }, 250);
})();
