import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:path_provider/path_provider.dart';
import 'package:patient_app/src/api/notice_tray.dart';
import 'package:patient_app/src/api/push.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/environment.dart';
import 'package:patient_app/src/app/phone.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/data/session/session_keys.dart';
import 'package:patient_app/src/data/store/store_key.dart';
import 'package:patient_app/src/data/store/store_opener.dart';
import 'package:patient_app/src/notices/behind.dart';
import 'package:patient_app/src/notices/notices.dart';

/// The app on a real phone. [behind] when Android woke it without a screen:
/// it then only reads the store, and leaves its repair to the next opening.
Future<List<Override>> launch({bool behind = false}) async {
  final environment = AppEnvironment.fromDefines();
  final tray = AndroidTray(pressBehind);
  final (phone, directory, push, _) = await (
    ThisPhone.read(),
    getApplicationSupportDirectory(),
    behind ? Future.value(const NoPush()) : FirebasePush.start(pushBehind),
    tray.prepare(channel: Notices.words.patientAppNoticeChannel),
  ).wait;
  return [
    behindProvider.overrideWithValue(behind),
    environmentProvider.overrideWithValue(environment),
    phoneProvider.overrideWithValue(phone),
    pushServiceProvider.overrideWithValue(push),
    noticeTrayProvider.overrideWithValue(tray),
    sessionKeysProvider.overrideWithValue(SecureSessionKeys()),
    storeOpenerProvider.overrideWithValue(
      StoreOpener(directory: directory, keys: SecureStoreKeys()),
    ),
  ];
}
