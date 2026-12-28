/* A-09 proposals for admin web: view helpers only. Synthetic data. */
window.A08 = {};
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
/* A-09 proposals (slice A-09-01): shared view helpers. Loaded after a08.js. Synthetic data only. */
(function () {
  const iso = (s) => '\u2066' + s + '\u2069';
  /* Message state words shared by the chart, the appointment and the owner's page. */
  const MSG = {
    waiting: { label: 'بالانتظار', tone: 'neutral', icon: 'clock' },
    sent: { label: 'أُرسلت', tone: 'neutral', icon: 'check' },
    delivered: { label: 'وصلت', tone: 'info', icon: 'check-circle' },
    read: { label: 'قُرئت', tone: 'success', icon: 'eye' },
    failed: { label: 'لم تُرسل', tone: 'danger', icon: 'x-circle' },
    maybe: { label: 'ربما أُرسلت', tone: 'warning', icon: 'warning' },
    dropped: { label: 'أُسقطت', tone: 'neutral', icon: 'minus' },
    manual: { label: 'أُرسلت يدويًا', tone: 'success', icon: 'user' }
  };
  function base(c, GROUPS, person) {
    const A = window.A08.common(c, GROUPS, person), is = {}, go = {};
    GROUPS.forEach((g) => g.items.forEach(([id]) => { is[id] = id === A.view; go[id] = () => c.go(id); }));
    const set = (k) => (v) => c.setState({ [k]: v && v.target ? v.target.value : v });
    return { ...A, is, go, set, st: c.state, n: { one: 1, two: 2, three: 3, four: 4, six: 6, eight: 8 }, stateCls: (b) => (b ? 'on' : '') };
  }
  /* One message state: ticks for what WhatsApp reports, a badge for what needs a word. */
  function state(k) { const m = MSG[k]; const tick = ['sent', 'delivered', 'read'].includes(k); return { ...m, k, tick, two: k === 'delivered' || k === 'read', badge: !tick, cls: k === 'read' ? 'ticks read' : 'ticks' }; }
  const row = (event, ch, at, k, why) => ({ event, ch, at, why: why || '', hasWhy: !!why, s: state(k) });
  window.A09 = { state, row, iso, MSG, base, any: (view, ...ids) => ids.includes(view) };
})();
