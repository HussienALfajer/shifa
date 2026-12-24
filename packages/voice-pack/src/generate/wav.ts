// Mono 16-bit WAV in, samples out: what the speech engine answers with.

export interface Sound {
  readonly samples: Float32Array;
  readonly rate: number;
}

export function readWav(bytes: Uint8Array): Sound {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (bytes.length < 12 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('not a WAV');
  let rate = 0;
  for (let at = 12; at + 8 <= bytes.length; ) {
    const size = view.getUint32(at + 4, true);
    if (tag(at) === 'fmt ') {
      const pcm16Mono = [20, 22, 34].map((field) => view.getUint16(field - 12 + at, true));
      if (pcm16Mono.join() !== '1,1,16') throw new Error('not mono 16-bit PCM');
      rate = view.getUint32(at + 12, true);
    } else if (tag(at) === 'data') {
      if (rate === 0) throw new Error('sound before its format');
      const count = Math.floor(Math.min(size, bytes.length - at - 8) / 2);
      const samples = Float32Array.from(
        { length: count },
        (_, i) => view.getInt16(at + 8 + i * 2, true) / 32768,
      );
      return { samples, rate };
    }
    at += 8 + size + (size % 2);
  }
  throw new Error('a WAV without sound');
}
