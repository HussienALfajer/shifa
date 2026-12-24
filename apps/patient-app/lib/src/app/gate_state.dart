import 'package:flutter/foundation.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/data/config/app_config.dart';
import 'package:patient_app/src/data/pending/pending_queue.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// What stands between the patient and the app, if anything.
@immutable
sealed class Gate {
  const new();
}

/// The store is being opened: the first moment of a cold start.
final class GateOpening extends Gate {
  /// Being opened.
  const new();
}

/// The store did not open; nothing was erased.
final class GateFailed extends Gate {
  /// Did not open.
  const new();
}

/// This version is too old for the server; what is kept stays readable.
final class GateUpdate extends Gate {
  /// Too old; [phoneTooOld] when the newest version would not run here.
  const new({this.phoneTooOld = false});

  /// Whether updating cannot help.
  final bool phoneTooOld;
}

/// The server is being worked on.
final class GateMaintenance extends Gate {
  /// Until [until].
  const new(this.until);

  /// When it should be over, in UTC.
  final DateTime until;
}

/// The session is over and what the phone kept is gone.
final class GateSignedOut extends Gate {
  /// Over for [reason].
  const new(this.reason);

  /// Why.
  final SessionEnd reason;
}

/// Nothing: the app is open.
final class GateOpen extends Gate {
  /// Open.
  const new();
}

/// The gate and what lies behind it.
@immutable
class AppState {
  /// The state behind [gate].
  const new({required this.gate, this.store, this.queue, this.config});

  /// What the patient meets first.
  final Gate gate;

  /// What the phone keeps; null until it is open.
  final PatientStore? store;

  /// What waits to be sent.
  final PendingQueue? queue;

  /// What the server last said about the app.
  final AppConfig? config;
}
