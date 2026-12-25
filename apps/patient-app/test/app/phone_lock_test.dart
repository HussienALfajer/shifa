// «قفل ملفي الطبي» is off until it is turned on, and stays as it was left on
// this phone (spec A-11b, criterion 5).
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/phone_lock.dart';

import '../support/app.dart';
import '../support/store.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('off at first; on after a restart when it was turned on', () async {
    final disk = PhoneStore();
    final app = TestApp(disk: disk, signedIn: true);
    app.container.listen(fileLockSettingProvider, (_, _) {});
    // Nobody knows before the store has answered.
    expect(app.container.read(fileLockSettingProvider), isNull);
    await app.start();
    expect(app.container.read(fileLockSettingProvider), isFalse);
    await app.container.read(fileLockSettingProvider.notifier).turn(on: true);
    expect(app.container.read(fileLockSettingProvider), isTrue);
    app.container.dispose();

    disk.restart();
    final again = TestApp(disk: disk, signedIn: true);
    again.container.listen(fileLockSettingProvider, (_, _) {});
    await again.start();
    expect(again.container.read(fileLockSettingProvider), isTrue);
  });

  test('it goes with the account', () async {
    final app = TestApp(signedIn: true);
    app.container.listen(fileLockSettingProvider, (_, _) {});
    await app.start();
    await app.container.read(fileLockSettingProvider.notifier).turn(on: true);
    await app.container.read(appGateProvider.notifier).signOut();
    await app.settle();
    expect(app.container.read(fileLockSettingProvider), isFalse);
  });

  test('a phone that does not answer leaves the file shut', () async {
    const lock = AndroidPhoneLock();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(phoneChannel, (call) async => null);
    // Not «it has no lock», which would open the file without asking.
    expect(await lock.available(), isTrue);
    expect(await lock.unlock('x'), isFalse);
  });
}
