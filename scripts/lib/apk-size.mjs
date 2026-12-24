// The patient app's size budget (spec A-11b, criterion 32): the APK of each ABI under 30 MB, the
// megabytes of a mobile bill (1,000,000 bytes).
export const APK_LIMIT_BYTES = 30_000_000;

/** The ABIs we hand out; x86_64 is the emulator's and Chromebooks'. */
export const APK_ABIS = Object.freeze(['armeabi-v7a', 'arm64-v8a', 'x86_64']);

/** The file `flutter build apk --release --split-per-abi` writes for `abi`. */
export function apkName(abi) {
  return `app-${abi}-release.apk`;
}

/**
 * @param {Record<string, number | undefined>} sizes bytes by ABI
 * @returns {{ lines: string[], problems: string[] }} a Markdown table and what breaks the budget
 */
export function apkReport(sizes, limit = APK_LIMIT_BYTES) {
  const mb = (bytes) => (bytes / 1_000_000).toFixed(1);
  const lines = ['| ABI | APK (MB) | Limit (MB) |', '|---|---|---|'];
  const problems = [];
  for (const abi of APK_ABIS) {
    const bytes = sizes[abi];
    if (bytes === undefined) {
      problems.push(`no APK for ${abi}`);
      continue;
    }
    lines.push(`| ${abi} | ${mb(bytes)} | ${mb(limit)} |`);
    if (bytes >= limit) problems.push(`${abi}: ${mb(bytes)} MB is not under ${mb(limit)} MB`);
  }
  return { lines, problems };
}

/** The middle of `values`; the lower one of two. */
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

/** `TotalTime` in milliseconds from `am start -W`, or undefined. */
export function totalTime(output) {
  const match = /^TotalTime: (\d+)\s*$/m.exec(output);
  return match ? Number(match[1]) : undefined;
}
