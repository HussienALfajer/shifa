// The one range a download asks for (RFC 9110 §14; spec A-12 criterion 37: a part goes on where it
// was cut). Several ranges, one past the end, or one of another version of the bytes are answered
// with the whole, which a client must accept.
export function rangeOf(
  { asked, ifRange }: { asked: string | undefined; ifRange: string | undefined },
  size: number,
  etag: string,
): { from: number; to: number } | null {
  if (ifRange !== undefined && ifRange !== etag) return null;
  const found = /^bytes=(\d{0,15})-(\d{0,15})$/.exec(asked ?? '');
  if (!found) return null;
  const [, first = '', last = ''] = found;
  if (first === '') {
    // `-500`: the last 500.
    const tail = Number(last);
    return last === '' || tail === 0 ? null : { from: Math.max(0, size - tail), to: size - 1 };
  }
  const from = Number(first);
  const to = last === '' ? size - 1 : Math.min(Number(last), size - 1);
  return from > to ? null : { from, to };
}
