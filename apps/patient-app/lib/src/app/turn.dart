import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:patient_app/src/api/turn_socket.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/data/appointments/turn.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// The live turn of an appointment; the last figures are kept with their
/// time (criterion 16).
final NotifierProviderFamily<TurnNotifier, Loaded<Turn>, String> turnProvider =
    NotifierProvider.autoDispose.family<TurnNotifier, Loaded<Turn>, String>(
      TurnNotifier.new,
    );

/// See [turnProvider].
class TurnNotifier extends CachedNotifier<Turn> {
  /// Of the appointment [id].
  new(this.id);

  /// The name of the documents in the store.
  static const keptAs = 'turn';

  /// Which appointment.
  final String id;

  @override
  String get kind => keptAs;

  @override
  String get docId => id;

  @override
  Future<Json> ask() => ref.read(appointmentsRepositoryProvider).turn(id);

  /// Only of today: a turn kept yesterday says nothing any more.
  @override
  Future<StoredDoc?> kept(PatientStore store) async {
    final doc = await super.kept(store);
    return doc != null && isToday(doc, ref.read(nowProvider)()) ? doc : null;
  }

  /// Whether [doc] was kept on the clinic's day of [now].
  static bool isToday(StoredDoc doc, DateTime now) =>
      clinicDayKey(clinicTime(doc.savedAt)) == clinicDayKey(clinicTime(now));

  @override
  Turn read(Json json) => Turn.fromJson(json);
}

/// Opens the live channel; a test gives its own.
final turnSocketProvider = Provider<OpenTurnSocket>((_) => WebTurnSocket.open);

/// Whether the live channel is open. While it is not, the screens ask by
/// themselves every [LiveTurns.period].
final NotifierProvider<LiveTurns, bool> liveTurnsProvider =
    NotifierProvider.autoDispose<LiveTurns, bool>(LiveTurns.new);

/// Counts the signals that a queue moved.
final turnSignalProvider = NotifierProvider<TurnSignal, int>(TurnSignal.new);

/// See [turnSignalProvider].
class TurnSignal extends Notifier<int> {
  @override
  int build() => 0;

  /// Something moved.
  void moved() => state += 1;
}

/// See [liveTurnsProvider]. The channel carries no figure: a signal only says
/// that the turn is worth reading again.
class LiveTurns extends Notifier<bool> {
  /// How often a turn is asked for without the channel.
  static const period = Duration(seconds: 20);

  TurnSocket? _socket;
  StreamSubscription<void>? _signals;
  bool _opening = false;

  /// The turns some screen shows; the channel carries those of the moment it
  /// was opened, so a new one asks for another.
  final _shown = <String>{};

  @override
  bool build() {
    ref.onDispose(_close);
    unawaited(Future.microtask(open));
    return false;
  }

  /// Some screen shows the turns of [appointments].
  void follow(Iterable<String> appointments) {
    final fresh = appointments.where((id) => !_shown.contains(id)).toList();
    if (fresh.isEmpty) return;
    _shown.addAll(fresh);
    // One that is being opened is asked for after they were.
    if (_socket != null) unawaited(_openAnew());
  }

  Future<void> _openAnew() async {
    _close();
    _down();
    await open();
  }

  /// Opens it unless it is open. Without the service, without a turn today or
  /// without a connection it stays closed, and is tried again when next asked.
  Future<void> open() async {
    if (_opening || _socket != null || !ref.mounted) return;
    _opening = true;
    try {
      final channel = await ref.read(appointmentsRepositoryProvider).channel();
      if (!ref.mounted) return;
      final socket = await ref.read(turnSocketProvider)(
        ref.read(environmentProvider).apiUrl,
        channel.path,
        channel.token,
      );
      if (!ref.mounted) return await socket.close();
      _socket = socket;
      _signals = socket.signals.listen((_) => _moved(), onDone: _down);
      state = true;
      // What moved before it was open.
      _moved();
    } on Object {
      // The screens go on asking.
    } finally {
      _opening = false;
    }
  }

  void _moved() {
    if (ref.mounted) ref.read(turnSignalProvider.notifier).moved();
  }

  void _down() {
    _socket = null;
    _signals = null;
    if (ref.mounted) state = false;
  }

  void _close() {
    unawaited(_signals?.cancel());
    unawaited(_socket?.close());
  }
}
