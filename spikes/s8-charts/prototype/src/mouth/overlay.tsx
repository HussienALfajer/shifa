// Words that lie on the sheet itself: the names of the jaws, and which half is before and after.
export function Names() {
  return (
    <div className="names">
      {(['upper', 'lower'] as const).map((jaw) => (
        <div key={jaw} data-jaw={jaw}>
          <span>يمين المريض</span>
          <b>{jaw === 'upper' ? 'الفك العلوي' : 'الفك السفلي'}</b>
          <span>يسار المريض</span>
        </div>
      ))}
    </div>
  );
}
/** `foot` is what lies over the sheet's lower edge, in pixels. */
export function Twin({
  foot,
  was,
  now,
}: {
  foot: number;
  /** Depths of a pocket then and now; without them it is before and after the treatment. */
  was: number | undefined;
  now: number | undefined;
}) {
  const [left, right] =
    was === undefined
      ? ['بعد العلاج', 'الآن']
      : [`الآن: ${String(now)} مم`, `الفحص السابق: ${String(was)} مم`];
  return (
    <div className="twin" style={{ bottom: foot }}>
      <span>{left}</span>
      <span>{right}</span>
    </div>
  );
}
