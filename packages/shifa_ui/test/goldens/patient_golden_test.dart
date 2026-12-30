// The patient app's components (A-11b-02) at the three text sizes, light
// beside dark, right to left. Under reduced motion, so the two signature
// animations show their still pictures (criterion 33).
import 'package:flutter_test/flutter_test.dart';

import '../support/account_samples.dart';
import '../support/mouth_samples.dart';
import '../support/patient_samples.dart';
import '../support/plan_samples.dart';
import 'support.dart';

void main() {
  group('patient app', () {
    for (final MapEntry(key: file, value: states) in {
      ...samples,
      ...accountSamples,
      ...mouthSamples,
      ...planSamples,
    }.entries) {
      shifaGoldenTest(
        '$file at three text sizes, RTL, light and dark',
        fileName: 'patient_$file',
        states: states,
        textScales: const [1, 1.3, 2],
      );
    }
  });
}
