// Whether the server can be reached, from what happened to requests.
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/api/connection.dart';

void main() {
  late int probes;
  late bool serverUp;
  late List<bool> seen;
  late ConnectionMonitor monitor;

  setUp(() {
    probes = 0;
    serverUp = false;
    seen = [];
    monitor = ConnectionMonitor(
      probe: () async {
        probes += 1;
        serverUp ? monitor.reached() : monitor.unreached();
      },
      onChanged: ({required online}) => seen.add(online),
    );
  });

  testWidgets('one failed request is no connection; one answer ends it', (
    tester,
  ) async {
    expect(monitor.online, isTrue);
    monitor
      ..unreached()
      ..unreached();
    expect(seen, [false]);
    monitor
      ..reached()
      ..reached();
    expect(seen, [false, true]);
    await tester.pump(const Duration(minutes: 5));
    expect(probes, 0, reason: 'nothing to ask while it answers');
  });

  testWidgets('it asks again less and less often, and stops at an answer', (
    tester,
  ) async {
    monitor.unreached();
    await tester.pump(const Duration(seconds: 5));
    expect(probes, 1);
    await tester.pump(const Duration(seconds: 9));
    expect(probes, 1);
    await tester.pump(const Duration(seconds: 1));
    expect(probes, 2);
    await tester.pump(const Duration(minutes: 10));
    final asked = probes;
    expect(asked, lessThan(15), reason: 'once a minute at most');
    serverUp = true;
    await tester.pump(const Duration(minutes: 1));
    expect(monitor.online, isTrue);
    await tester.pump(const Duration(minutes: 10));
    expect(probes, asked + 1);
  });

  testWidgets('leaving the network shows at once; joining one asks at once', (
    tester,
  ) async {
    monitor.networkChanged(joined: false);
    expect(monitor.online, isFalse);
    serverUp = true;
    monitor.networkChanged(joined: true);
    await tester.pump();
    expect(probes, 1);
    expect(monitor.online, isTrue);
  });

  testWidgets('a network without internet is still no connection', (
    tester,
  ) async {
    monitor
      ..unreached()
      ..networkChanged(joined: true);
    await tester.pump();
    expect(monitor.online, isFalse);
    monitor.close();
  });

  testWidgets('behind another app it asks nothing; back, it asks at once', (
    tester,
  ) async {
    monitor
      ..unreached()
      ..pause();
    await tester.pump(const Duration(minutes: 10));
    expect(probes, 0);
    monitor.resume();
    await tester.pump();
    expect(probes, 1);
    monitor.close();
    await tester.pump(const Duration(minutes: 10));
    expect(probes, 1);
  });
}
