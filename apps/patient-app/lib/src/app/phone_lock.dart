import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/app_gate.dart';

/// What only Android itself does (`MainActivity.kt`).
const phoneChannel = MethodChannel('shifa/phone');

/// The phone's own lock: its fingerprint, face, pattern or code. The app
/// learns only whether it was opened.
abstract interface class PhoneLock {
  /// Whether the phone has a lock at all; without one there is nothing to ask.
  Future<bool> available();

  /// Asks for it under the title [reason]; false when it was not opened.
  Future<bool> unlock(String reason);
}

/// The real [PhoneLock].
class AndroidPhoneLock implements PhoneLock {
  /// Asks Android.
  const new();

  @override
  Future<bool> available() async {
    try {
      final has = await phoneChannel.invokeMethod<bool>('lockAvailable');
      // Only a clear no opens the file without asking.
      return has ?? true;
    } on PlatformException {
      return true;
    }
  }

  @override
  Future<bool> unlock(String reason) => _ask('unlock', {'reason': reason});

  /// Anything but a clear yes is a no.
  static Future<bool> _ask(String method, [Map<String, Object>? asked]) async {
    try {
      return await phoneChannel.invokeMethod<bool>(method, asked) ?? false;
    } on PlatformException {
      return false;
    }
  }
}

/// The phone's own lock.
final phoneLockProvider = Provider<PhoneLock>((_) => const AndroidPhoneLock());

/// Whether the patient wants «ملفي» locked: null until the store was read.
/// Kept on this phone alone, and gone with the account.
final fileLockSettingProvider = NotifierProvider<FileLockSetting, bool?>(
  FileLockSetting.new,
);

/// See [fileLockSettingProvider]. Off until the patient turns it on.
class FileLockSetting extends Notifier<bool?> {
  static const _name = 'file_lock';

  @override
  bool? build() {
    final store = ref.watch(appGateProvider.select((s) => s.store));
    if (store != null) {
      // A store that does not answer leaves the file closed, not open.
      store.meta(_name).then((kept) {
        if (ref.mounted && state == null) state = kept == 'on';
      }).ignore();
    }
    return null;
  }

  /// Turns it [on] or off. Whoever turns it off proves first that the phone
  /// is theirs, as whoever opens the file does.
  Future<void> turn({required bool on}) async {
    await ref.read(storeProvider).setMeta(_name, on ? 'on' : 'off');
    if (ref.mounted) state = on;
  }
}
