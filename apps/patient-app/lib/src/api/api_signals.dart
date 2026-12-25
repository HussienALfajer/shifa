import 'dart:async';

import 'package:patient_app/src/api/app_error.dart';

/// What the answers say about more than their own screen.
sealed class ApiSignal {
  const new();
}

/// The server answered, whatever it said.
final class ServerReached extends ApiSignal {
  /// The server answered.
  const new();
}

/// The server could not be reached.
final class ServerUnreached extends ApiSignal {
  /// No answer came.
  const new();
}

/// The server no longer talks to this version.
final class AppTooOld extends ApiSignal {
  /// This version is too old.
  const new();
}

/// The session is over: what the phone keeps must go.
final class SessionOver extends ApiSignal {
  /// Over for [reason].
  const new(this.reason);

  /// Why.
  final SessionEnd reason;
}

/// The account is being deleted (`being_deleted`): only restoring it answers.
final class AccountLeaving extends ApiSignal {
  /// Being deleted.
  const new();
}

/// Carries [ApiSignal]s from the one HTTP client to whoever acts on them, so
/// that the client knows none of them.
class ApiSignals {
  final _controller = StreamController<ApiSignal>.broadcast();

  /// The signals as they come.
  Stream<ApiSignal> get stream => _controller.stream;

  /// Says [signal].
  void add(ApiSignal signal) {
    if (!_controller.isClosed) _controller.add(signal);
  }

  /// Says nothing more.
  Future<void> close() => _controller.close();
}
