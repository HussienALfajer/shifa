import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

/// The store refuses longer ones (docs/process/patient-app-release.md).
void main() {
  for (final (name, most) in [
    ('title', 30),
    ('short_description', 80),
    ('full_description', 4000),
  ]) {
    test('the store listing’s $name fits', () {
      final words = File('store/ar/$name.txt').readAsStringSync().trim();
      expect(words, isNotEmpty);
      expect(words.length, lessThanOrEqualTo(most));
      expect(RegExp('[A-Za-z]').hasMatch(words), isFalse);
    });
  }
}
