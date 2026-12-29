// The still mouth with its marks (OD-335, slice B-01-08): an adult's with all
// of them, a child's with milk teeth and their followers, a small child's.
import 'package:flutter_test/flutter_test.dart';

import '../mouth_test.dart' show drawn;
import '../support/mouth_samples.dart';
import 'support.dart';

void main() {
  group('mouth', () {
    shifaGoldenTest(
      'the still mouth, light and dark',
      fileName: 'mouth',
      pumpBefore: drawn,
      states: {
        'adult': mouthOf(adult, chosen: 46),
        'child': mouthOf(child, chosen: 85),
        'small child': mouthOf(small),
      },
    );
  });
}
