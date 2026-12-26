import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/gate_state.dart';
import 'package:patient_app/src/app/turn.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/pending/pending_queue.dart';
import 'package:patient_app/src/data/pending/pending_write.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_part.dart';

/// What a patient may ask for without a connection (criterion 31).
enum Change {
  /// «أكّد الحضور».
  confirm('appointment.confirm'),

  /// «ألغِ الموعد».
  cancel('appointment.cancel');

  new(this.kind);

  /// Its name in the queue.
  final String kind;
}

/// What came of a change.
sealed class Changed {
  const new();
}

/// The clinic has it.
final class ChangeDone extends Changed {
  /// Done.
  const new();
}

/// It waits on the phone and is sent by itself.
final class ChangeWaits extends Changed {
  /// Waits.
  const new();
}

/// The server said no.
final class ChangeRefused extends Changed {
  /// With [code].
  const new(this.code);

  /// The server's code.
  final String code;
}

/// A change of an appointment that is still on the phone.
class WaitingChange {
  /// Of [write].
  const new(this.write, this.change);

  /// The queue's own.
  final PendingWrite write;

  /// Which.
  final Change change;

  /// Of which appointment.
  String get appointmentId => write.body['id']! as String;

  /// The server's code, when it said no.
  String? get refused => write.refused;
}

/// The changes still on the phone, by appointment: the last one of each.
final StreamProvider<Map<String, WaitingChange>> waitingChangesProvider =
    StreamProvider<Map<String, WaitingChange>>((ref) {
      final queue = ref.watch(appGateProvider.select((state) => state.queue));
      if (queue == null) return Stream.value(const {});
      return queue.watch().map(
        (writes) => {
          for (final write in writes)
            for (final change in Change.values)
              if (change.kind == write.kind)
                write.body['id']! as String: WaitingChange(write, change),
        },
      );
    });

/// Changes appointments.
final appointmentChangesProvider = Provider<AppointmentChanges>(
  AppointmentChanges.new,
);

/// See [appointmentChangesProvider].
class AppointmentChanges {
  /// Reads what it needs from [_ref].
  new(this._ref);

  final Ref _ref;

  /// Asks for [change] of [item]. Kept first and sent at once: whatever
  /// happens to the connection or the app meanwhile, it is asked for once.
  Future<Changed> make(Change change, Appointment item) => add(
    change,
    id: item.id,
    personId: item.personId,
    updatedAt: item.updatedAt,
  );

  /// See [make]; not sent for [undoFor], so that «تراجع» takes it back.
  Future<Changed> add(
    Change change, {
    required String id,
    required String? personId,
    required DateTime updatedAt,
    Duration undoFor = Duration.zero,
    String? commandId,
  }) async {
    final AppState(:queue!, :store!) = _ref.read(appGateProvider);
    final command = commandId ?? newId();
    await queue.add(
      commandId: command,
      part: personId == null ? const AccountPart() : PersonPart(personId),
      kind: change.kind,
      undoFor: undoFor,
      body: {'id': id, 'updatedAt': updatedAt.toUtc().toIso8601String()},
    );
    if (undoFor > Duration.zero) return const ChangeWaits();
    return await finish(command) ?? const ChangeDone();
  }

  /// Sends what is due and says what came of [command]; null when it was taken
  /// back.
  Future<Changed?> finish(String command) async {
    final AppState(:queue, :store) = _ref.read(appGateProvider);
    // The session ended meanwhile, and what waited with it.
    if (queue == null || store == null) return null;
    await queue.flush();
    final left = (await store.pending())
        .where((write) => write.commandId == command)
        .firstOrNull;
    return switch (left) {
      // Gone from the queue: sent, maybe by the app that was opened meanwhile.
      null => await queue.wasTakenBack(command) ? null : const ChangeDone(),
      PendingWrite(:final refused?) => ChangeRefused(refused),
      _ => const ChangeWaits(),
    };
  }

  /// «تراجع عن الإلغاء»; false when the clinic may have it already.
  Future<bool> takeBack(WaitingChange change) =>
      takeBackCommand(change.write.commandId);

  /// See [takeBack].
  Future<bool> takeBackCommand(String command) async =>
      await _ref.read(appGateProvider).queue?.takeBack(command) ?? false;

  /// Whether a [change] of the appointment [id] is still to be sent.
  Future<bool> waits(Change change, String id) async =>
      (await _waiting(change, id)).isNotEmpty;

  /// Takes back every [change] of the appointment [id] that has not left.
  Future<void> takeBackAll(Change change, String id) async {
    for (final write in await _waiting(change, id)) {
      await takeBackCommand(write.commandId);
    }
  }

  Future<List<PendingWrite>> _waiting(Change change, String id) async => [
    for (final write
        in await _ref.read(appGateProvider).store?.pending() ??
            const <PendingWrite>[])
      if (write.waiting && write.kind == change.kind && write.body['id'] == id)
        write,
  ];

  /// The patient has read why it was refused.
  Future<void> acknowledge(WaitingChange change) async => await _ref
      .read(appGateProvider)
      .queue
      ?.acknowledge(change.write.commandId);

  /// An answer that is the appointment as it is now: everything that shows it
  /// is up to date again.
  Future<void> took(Json json) async {
    final id = json['id'];
    if (id is String && _ref.read(appointmentProvider(id).exists)) {
      await _ref.read(appointmentProvider(id).notifier).take(json);
    }
    if (id is String) _readTurn(id);
    readAgain();
  }

  void _readTurn(String id) {
    if (_ref.read(turnProvider(id).exists)) {
      unawaited(_ref.read(turnProvider(id).notifier).again());
    }
  }

  /// Something changed: the lists are asked for again.
  void readAgain([String? id]) {
    if (id != null) {
      if (_ref.read(appointmentProvider(id).exists)) {
        unawaited(_ref.read(appointmentProvider(id).notifier).again());
      }
      _readTurn(id);
    }
    if (_ref.read(appointmentsProvider.exists)) {
      unawaited(_ref.read(appointmentsProvider.notifier).again());
    }
    if (_ref.read(homeProvider.exists)) {
      unawaited(_ref.read(homeProvider.notifier).again());
    }
  }
}

/// Who sends each [Change] that waits.
Map<String, PendingHandler> appointmentHandlers(Ref ref) => {
  for (final change in Change.values)
    change.kind: (write) => _send(ref, change, write),
};

Future<PendingOutcome> _send(Ref ref, Change change, PendingWrite write) async {
  final repository = ref.read(appointmentsRepositoryProvider);
  final id = write.body['id']! as String;
  final updatedAt = DateTime.parse(write.body['updatedAt']! as String);
  final Json answer;
  try {
    answer = await switch (change) {
      Change.confirm => repository.confirm(
        id,
        commandId: write.commandId,
        updatedAt: updatedAt,
        pressedAt: write.createdAt,
      ),
      Change.cancel => repository.cancel(
        id,
        commandId: write.commandId,
        updatedAt: updatedAt,
      ),
    };
  } on AppError catch (error) {
    switch (error) {
      case RefusedError(:final code):
        // It is no longer as the patient saw it.
        ref.read(appointmentChangesProvider).readAgain(id);
        return PendingRefused(code);
      case OfflineError(unsent: true) || TooOldError() || SessionError():
        return const PendingLater.unsent();
      case OfflineError() || TooManyError() || ServerError():
        return const PendingLater();
    }
  }
  try {
    await ref.read(appointmentChangesProvider).took(answer);
  } on Object {
    // The clinic has it; what shows it asks again by itself.
  }
  return const PendingDone();
}
