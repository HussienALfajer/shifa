import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/providers.dart';

/// Whether an account is open on this phone.
enum SessionState {
  /// The keystore was not read yet.
  unknown,

  /// Nobody is signed in: doctors can be searched and read.
  guest,

  /// An account is open.
  open,

  /// An account is open and being deleted: only restoring it answers.
  leaving,
}

/// The account open on this phone.
final sessionProvider = NotifierProvider<Session, SessionState>(Session.new);

/// Keeps the token in the keystore and beside the HTTP client. What the store
/// holds is not its concern: the gate erases that when a session ends.
class Session extends Notifier<SessionState> {
  @override
  SessionState build() => SessionState.unknown;

  /// Reads the keystore at a cold start. Throws when it does not answer.
  Future<void> load() async {
    if (state != SessionState.unknown) return;
    final keys = ref.read(sessionKeysProvider);
    final credentials = ref.read(apiCredentialsProvider);
    final token = await keys.token();
    credentials
      ..device = await keys.device()
      ..token = token;
    if (!ref.mounted) return;
    state = token == null ? SessionState.guest : SessionState.open;
  }

  /// An account was opened here with [token], answered once by the server.
  Future<void> open(String token, {bool leaving = false}) async {
    // Kept before it is used: a token the phone then forgot could not be
    // ended from here.
    await ref.read(sessionKeysProvider).writeToken(token);
    ref.read(apiCredentialsProvider).token = token;
    if (ref.mounted) state = leaving ? SessionState.leaving : SessionState.open;
  }

  /// The server says that the account is being deleted.
  void foundLeaving() {
    if (state == SessionState.open) state = SessionState.leaving;
  }

  /// The account was restored.
  void restored() {
    if (state == SessionState.leaving) state = SessionState.open;
  }

  /// Forgets the token. In memory first, so that nothing more is asked in the
  /// account's name even when the keystore is slow.
  Future<void> forget() async {
    ref.read(apiCredentialsProvider).token = null;
    state = SessionState.guest;
    await ref.read(sessionKeysProvider).deleteToken();
  }
}
