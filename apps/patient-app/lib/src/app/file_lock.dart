import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/providers.dart';

/// Whether «ملفي» is locked, when the patient has the lock on.
final fileLockProvider = NotifierProvider<FileLock, bool>(FileLock.new);

/// Locks the medical file at each cold start and again after five minutes
/// away from the app (criterion 42). The slice that shows the file (A-11b-06)
/// asks for the fingerprint or the code and then calls [unlock].
class FileLock extends Notifier<bool> {
  /// How long the app may be away before the file locks again.
  static const awayLimit = Duration(minutes: 5);

  DateTime? _leftAt;

  @override
  bool build() => true;

  /// The patient proved who they are.
  void unlock() => state = false;

  /// The app went behind another one.
  void left() => _leftAt ??= ref.read(nowProvider)();

  /// The app is back.
  void returned() {
    final leftAt = _leftAt;
    _leftAt = null;
    if (leftAt == null) return;
    final away = ref.read(nowProvider)().difference(leftAt);
    // A clock set back would make any absence look short.
    if (away.isNegative || away >= awayLimit) state = true;
  }
}
