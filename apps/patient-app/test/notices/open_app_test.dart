// Work that Android hands to the app's back: the running app takes it, and
// waits until it is open itself (slice A-11b-05).
import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/notices/open_app.dart';

void main() {
  test('goes to the app that runs, which says when it is done', () async {
    final done = Completer<void>();
    final got = <Behind>[];
    final stop = OpenApp.listen((work) {
      got.add(work);
      return done.future;
    });
    addTearDown(stop);
    var back = false;
    final handed = OpenApp.hand({'work': 'push'}).then((taken) {
      back = true;
      return taken;
    });
    await pumpEventQueue();
    expect(got, [
      {'work': 'push'},
    ]);
    expect(back, isFalse, reason: 'Android stops what has answered');
    done.complete();
    expect(await handed, isTrue);
  });

  test('stays here when no app runs, or only its name does', () async {
    expect(await OpenApp.hand({'work': 'push'}), isFalse);
    OpenApp.listen((_) async {})();
    expect(await OpenApp.hand({'work': 'push'}), isFalse);
  });
}
