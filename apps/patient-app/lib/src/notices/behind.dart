import 'dart:async';
import 'dart:ui';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show ProviderListenable;
import 'package:patient_app/src/api/api_client.dart';
import 'package:patient_app/src/api/notice_tray.dart';
import 'package:patient_app/src/api/push.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/gate_state.dart';
import 'package:patient_app/src/app/launch.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/core/quiet_errors.dart';
import 'package:patient_app/src/notices/notice_presses.dart';
import 'package:patient_app/src/notices/notices.dart';
import 'package:patient_app/src/notices/open_app.dart';

// Android starts these two on their own, in an isolate without a screen.

/// A push arrived while the app is not in front.
@pragma('vm:entry-point')
Future<void> pushBehind(RemoteMessage message) async {
  final push = pushOf(message);
  // All of it, the opening of the app too: nobody touched the phone.
  await byItself(
    () => _behind({
      ...push.data,
      'work': 'push',
      'drawn': push.title == null ? 'no' : 'yes',
    }),
  );
}

/// A button of a notification was pressed.
@pragma('vm:entry-point')
Future<void> pressBehind(NotificationResponse press) => _behind({
  ...aboutOf(press.payload).data,
  'work': actOf(press),
  'commandNow': newId(),
});

Future<void> _behind(Behind work) async {
  if (await OpenApp.hand(work)) return;
  WidgetsFlutterBinding.ensureInitialized();
  quietErrors();
  DartPluginRegistrant.ensureInitialized();
  final app = ProviderContainer(overrides: await launch(behind: true));
  try {
    final open = await _opened(app);
    if (open) await doBehind(app.read, work);
  } finally {
    app.dispose();
  }
}

/// Waits for the store; false when the app cannot be used as it is.
Future<bool> _opened(ProviderContainer app) async {
  final gate = Completer<Gate>();
  app.listen(appGateProvider.select((state) => state.gate), (_, now) {
    if (now is! GateOpening && !gate.isCompleted) gate.complete(now);
  }, fireImmediately: true);
  return await gate.future is GateOpen;
}

/// Does [work], in the running app or behind it.
Future<void> doBehind(
  T Function<T>(ProviderListenable<T> provider) read,
  Behind work,
) async {
  final push = Push(
    {...work}..removeWhere(
      (key, _) => const {'work', 'drawn', 'commandNow'}.contains(key),
    ),
  );
  if (work['work'] == 'push') {
    await read(noticesProvider).received(push, drawn: work['drawn'] == 'yes');
  } else {
    await read(noticePressesProvider)
        .pressed(work['work']!, push, work['commandNow']!);
  }
}
