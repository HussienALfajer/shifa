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
    dropped: { label: 'لم تعد لازمة', tone: 'neutral', icon: 'minus' },
    manual: { label: 'أُرسلت يدويًا', tone: 'success', icon: 'user' },
    called: { label: 'أُبلغت بالهاتف', tone: 'success', icon: 'phone' }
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
