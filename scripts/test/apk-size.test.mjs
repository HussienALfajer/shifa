// The size budget and the start time of the patient app's APKs (spec A-11b, criterion 32).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { APK_ABIS, APK_LIMIT_BYTES, apkReport, median, totalTime } from '../lib/apk-size.mjs';

const sizes = (bytes) => Object.fromEntries(APK_ABIS.map((abi) => [abi, bytes]));

describe('apkReport', () => {
  it('passes three APKs under the limit and lists each', () => {
    const { lines, problems } = apkReport(sizes(APK_LIMIT_BYTES - 1));
    assert.deepEqual(problems, []);
    assert.equal(lines.length, 2 + APK_ABIS.length);
  });

  it('red: one at the limit fails and is named', () => {
    const { problems } = apkReport({ ...sizes(1), 'arm64-v8a': APK_LIMIT_BYTES });
    assert.equal(problems.length, 1);
    assert.match(problems[0], /^arm64-v8a: 30\.0 MB/);
  });

  it('red: a missing ABI fails, so an empty build cannot pass', () => {
    assert.equal(apkReport({}).problems.length, APK_ABIS.length);
  });
});

describe('start times', () => {
  it('takes the middle one', () => {
    assert.equal(median([900, 100, 500]), 500);
    assert.equal(median([4, 1, 3, 2]), 2);
  });

  it('reads TotalTime, and nothing from a failed start', () => {
    assert.equal(totalTime('Status: ok\nTotalTime: 812\nWaitTime: 815\n'), 812);
    assert.equal(totalTime('Error: Activity not found\n'), undefined);
  });
});
