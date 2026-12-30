// Every state of the boards `A11bInbox` and `A11bSettings`, and what the
// others show of notifications (spec A-11b, criteria 28, 30, 33, 43, 51, 62).
@Tags(['pictures'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/devices/devices.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/settings_answers.dart';
import '../support/shots.dart';
import '../support/visit_answers.dart';
import '../support/visit_steps.dart';

typedef Act = Future<void> Function(WidgetTester tester, TestApp app);

Act tap(List<String> labels) => (tester, _) async {
  for (final label in labels) {
    await press(tester, label);
  }
};

TestApp _off() =>
    settingsApp(home: homeAnswer(coming: [salmaVisit()]))
      ..tray.allows = (allowed: true, channel: ChannelLevel.off);

TestApp _unproven() => unproven(settingsApp());

/// The proof of the account's own number came to [state].
Act _proof(String state) => (tester, app) async {
  app.api.answers['$sessionProofPath/$proofId'] = (200, sessionProof(state));
  await tap(['أعطني الرمز'])(tester, app);
  await pass(tester, const Duration(seconds: 3));
};

Shot _set(String name, String at, {TestApp Function()? app, Act? act}) =>
    Shot('set-$name', at, app ?? settingsApp, act);

Future<void> _phone(WidgetTester tester, TestApp app) async {
  await type(tester, 'الرقم الجديد', '0930000456');
  await press(tester, 'أعطني الرمز');
}

final _verified = (
  200,
  {'state': 'verified', 'expiresAt': '2026-12-23T08:10:00.000Z'},
);

void main() => takeShots([
  const Shot('inbox-list', Routes.inbox, settingsApp),
  Shot(
    'inbox-read',
    Routes.inbox,
    () => settingsApp(inbox: inboxLines(read: true)),
  ),
  Shot(
    'inbox-asked',
    Routes.inbox,
    () => settingsApp(inbox: [openingLine, deletionLine, deletedLine]),
  ),
  Shot('inbox-empty', Routes.inbox, () => settingsApp(inbox: const [])),
  Shot(
    'inbox-offline',
    Routes.inbox,
    settingsApp,
    (tester, app) => line(tester, app, on: false),
  ),
  const Shot('inbox-off', Routes.inbox, _off),
  const Shot('home-off', Routes.home, _off),
  _set(
    'root',
    Routes.account,
    act: (tester, app) async {
      await tester.runAsync(() async {
        await app.container
            .read(storeProvider)
            .setMeta(ownPhoneName, '+963930000123');
        await app.container
            .read(fileLockSettingProvider.notifier)
            .turn(on: true);
      });
      app.container.invalidate(ownPhoneProvider);
      await TestApp.settleScreen(tester);
    },
  ),
  _set('look', Routes.look),
  _set('notif', Routes.notices),
  _set('tested', Routes.notices, act: tap(['جرّب إشعارًا الآن'])),
  _set('notif-off', Routes.notices, app: _off),
  _set(
    'notif-ask',
    Routes.notices,
    app: () =>
        settingsApp()
          ..tray.allows = (allowed: false, channel: ChannelLevel.high),
  ),
  _set(
    'notif-quiet',
    Routes.notices,
    app: () =>
        settingsApp()..tray.allows = (allowed: true, channel: ChannelLevel.low),
  ),
  _set(
    'notif-none',
    Routes.notices,
    app: () => settingsApp()..push.token = null,
  ),
  _set(
    'notif-battery',
    Routes.notices,
    app: () => settingsApp()..phone.batteryUse = BatteryUse.restricted,
  ),
  _set(
    'battery',
    Routes.battery,
    app: () => settingsApp()..phone.brand = 'xiaomi',
  ),
  _set(
    'battery-huawei',
    Routes.battery,
    app: () => settingsApp()..phone.brand = 'HUAWEI',
  ),
  _set('allow', Routes.allowNotices(Routes.appointments)),
  _set('devices', Routes.devices),
  _set('end-device', Routes.devices, act: tap(['أخرجه'])),
  _set('ended', Routes.devices, act: tap(['أخرجه', 'أخرجه'])),
  _set('lock', Routes.lock),
  _set('lock-none', Routes.lock, app: () => settingsApp()..lock.there = false),
  _set('lock-offer', Routes.lockOffer),
  _set('phone', Routes.phone),
  _set('phone-code', Routes.phone, act: _phone),
  _set(
    'phone-used',
    Routes.phone,
    act: (tester, app) async {
      app.api.answers['$phoneChangePath/$proofId'] = refused('phone_in_use');
      await _phone(tester, app);
      await pass(tester, const Duration(seconds: 3));
    },
  ),
  _set('privacy', Routes.privacy),
  _set('sign-out', Routes.account, act: tap(['تسجيل الخروج'])),
  _set('delete', Routes.delete),
  _set('delete-visits', Routes.delete, act: tap(['متابعة'])),
  _set(
    'delete-one-clinic',
    Routes.delete,
    app: () => settingsApp(inOneClinic: true),
    act: tap(['متابعة']),
  ),
  _set('prove-first', Routes.phone, app: _unproven),
  _set('prove', Routes.phoneProof, app: _unproven),
  _set(
    'prove-code',
    Routes.phoneProof,
    app: _unproven,
    act: tap(['أعطني الرمز']),
  ),
  _set(
    'prove-other',
    Routes.phoneProof,
    app: _unproven,
    act: _proof('wrong_sender'),
  ),
  _set(
    'prove-late',
    Routes.phoneProof,
    app: _unproven,
    act: (tester, app) async {
      await tap(['أعطني الرمز', 'افتح واتساب وأرسل'])(tester, app);
      app.disk.clock.advanceBy(const Duration(minutes: 1));
      await pass(tester, const Duration(seconds: 6));
    },
  ),
  _set(
    'prove-noWhatsApp',
    Routes.phoneProof,
    app: () => _unproven()..phone.opensLinks = false,
    act: tap(['أعطني الرمز', 'افتح واتساب وأرسل']),
  ),
  _set(
    'prove-expired',
    Routes.phoneProof,
    app: _unproven,
    act: _proof('expired'),
  ),
  _set(
    'prove-hidden',
    Routes.phoneProof,
    app: _unproven,
    act: _proof('hidden_number'),
  ),
  _set(
    'prove-tooMany',
    Routes.phoneProof,
    app: () =>
        _unproven()..api.answers[sessionProofPath] = (429, refusal('too_many')),
    act: tap(['أعطني الرمز']),
  ),
  _set(
    'prove-down',
    Routes.phoneProof,
    app: () =>
        _unproven()
          ..api.answers[sessionProofPath] = (503, refusal('verification_down')),
    act: tap(['أعطني الرمز']),
  ),
  _set(
    'prove-done',
    Routes.phone,
    app: _unproven,
    act: (tester, app) async {
      proveNumber(app);
      await tap(['أثبت رقمي', 'أعطني الرمز'])(tester, app);
      await pass(tester, const Duration(seconds: 3));
    },
  ),
  _set(
    'phone-unproven',
    Routes.phone,
    app: () =>
        settingsApp()
          ..api.answers['POST $phoneChangePath'] = refused('phone_unproven'),
    act: _phone,
  ),
  _set(
    'delete-last',
    Routes.delete,
    act: (tester, app) async {
      app.api.answers['$deletionPath/proof/$proofId'] = _verified;
      await tap(['متابعة', 'أكّد برمز واتساب واحذف'])(tester, app);
      await pass(tester, const Duration(seconds: 3));
    },
  ),
  _set(
    'deleted',
    Routes.delete,
    act: (tester, app) async {
      app.api.answers['$deletionPath/proof/$proofId'] = _verified;
      await tap(['متابعة', 'أكّد برمز واتساب واحذف'])(tester, app);
      await pass(tester, const Duration(seconds: 3));
      await press(tester, 'احذف حسابي الآن');
    },
  ),
]);
