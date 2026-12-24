// «ملفي» locks again after five minutes away (spec A-11b, criterion 42).
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/file_lock.dart';
import 'package:patient_app/src/app/providers.dart';

void main() {
  late DateTime now;
  late ProviderContainer container;
  FileLock lock() => container.read(fileLockProvider.notifier);
  bool locked() => container.read(fileLockProvider);

  setUp(() {
    now = DateTime.utc(2026, 12, 20, 8);
    container = ProviderContainer(
      overrides: [nowProvider.overrideWithValue(() => now)],
    );
    addTearDown(container.dispose);
    container.listen(fileLockProvider, (_, _) {});
  });

  test('a cold start is locked', () => expect(locked(), isTrue));

  for (final (away, expected) in [
    (const Duration(minutes: 4, seconds: 59), false),
    (const Duration(minutes: 5), true),
    (const Duration(minutes: -1), true),
  ]) {
    test('away for $away: ${expected ? 'locked' : 'open'}', () {
      lock()
        ..unlock()
        ..left();
      now = now.add(away);
      lock().returned();
      expect(locked(), expected);
    });
  }

  test('time spent in the app does not count', () {
    lock().unlock();
    now = now.add(const Duration(hours: 1));
    lock().left();
    now = now.add(const Duration(minutes: 1));
    lock().returned();
    expect(locked(), isFalse);
  });
}
