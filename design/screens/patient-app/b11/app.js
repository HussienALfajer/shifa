/* A-11b proposals (design slice A-11b-01): one small view helper for the patient app boards. Synthetic data only. Today is Wednesday 23/12/2026. */
(function () {
  window.B11 = {
    vals(c, GROUPS, PICKS, DATA) {
      const view = c.state.view, theme = c.state.theme ?? c.props.theme ?? 'light', device = c.state.device ?? c.props.device ?? 'normal';
      const is = {}, go = {}, k = {}, p = {}, on = {};
      GROUPS.forEach((g) => g.items.forEach(([id]) => { is[id] = id === view; go[id] = () => c.go(id); }));
      Object.entries(PICKS).forEach(([key, [n, def]]) => { const cur = c.state['pk_' + key] ?? def; for (let i = 0; i < n; i++) { k[key + i] = cur === i ? 'on' : ''; on[key + i] = cur === i; p[key + i] = () => c.setState({ ['pk_' + key]: i }); } });
      const dv = [['normal', 'عادي 390'], ['small', 'صغير 320'], ['big', 'نص مضاعف']];
      return { ...DATA, view, theme, light: theme === 'light', dark: theme === 'dark', is, go, k, p, on, yes: true, no: false,
        appCls: 'app ' + device, deviceName: dv.find((d) => d[0] === device)[1],
        themes: [['light', 'فاتح'], ['dark', 'داكن']].map(([id, label]) => ({ label, cls: theme === id ? 'pick on' : 'pick', pick: () => c.setState({ theme: id }) })),
        devices: dv.map(([id, label]) => ({ label, cls: device === id ? 'pick on' : 'pick', pick: () => c.setState({ device: id }) })),
        groups: GROUPS.map((g) => ({ title: g.title, items: g.items.map(([id, label]) => ({ label, cls: id === view ? 'pick on' : 'pick', pick: () => c.go(id) })) })) };
    }
  };
})();
