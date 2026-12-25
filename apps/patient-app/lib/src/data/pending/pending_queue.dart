import 'dart:async';

import 'package:patient_app/src/core/now.dart';
import 'package:patient_app/src/data/pending/pending_write.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_part.dart';

/// What came of sending one write.
sealed class PendingOutcome {
  const new();
}

/// The server has it.
final class PendingDone extends PendingOutcome {
  /// The server has it.
  const new();
}

/// The server said no, such as past the deadline; the patient is told.
final class PendingRefused extends PendingOutcome {
  /// Refused with [code].
  const new(this.code);

  /// The server's error code.
  final String code;
}

/// Nothing was decided: the same command is sent again later.
final class PendingLater extends PendingOutcome {
  /// The server failed or its answer was lost: it may have the write.
  const new() : unsent = false;

  /// No connection: the write never left the phone.
  const new unsent() : unsent = true;

  /// Whether the server cannot have it, so that it can still be taken back.
  final bool unsent;
}

/// Sends one kind of write.
typedef PendingHandler = Future<PendingOutcome> Function(PendingWrite write);

/// Sends the waiting writes in the order they were made, one at a time. The
/// slice that brings a kind of write registers its handler.
class PendingQueue {
  /// The queue of [_store]; [handlers] by [PendingWrite.kind].
  new(
    this._store, {
    required Map<String, PendingHandler> handlers,
    this._now = systemNow,
    this.firstRetry = const Duration(seconds: 30),
    this.lastRetry = const Duration(minutes: 15),
  }) : _handlers = Map.unmodifiable(handlers);

  final PatientStore _store;
  final Map<String, PendingHandler> _handlers;
  final Now _now;

  /// The wait after the first failure; doubled after each one.
  final Duration firstRetry;

  /// The longest wait between two attempts.
  final Duration lastRetry;

  Future<void>? _running;
  bool _again = false;
  bool _closed = false;
  String? _sending;
  Timer? _timer;
  int _failures = 0;

  /// Every write still on the phone, waiting or refused.
  Stream<List<PendingWrite>> watch() => _store.watchPending();

  /// Keeps a write and sends it as soon as it can be; with [undoFor], not
  /// before that long, so that «تراجع» takes it back.
  Future<void> add({
    required String commandId,
    required StorePart part,
    required String kind,
    required Json body,
    Duration undoFor = Duration.zero,
  }) async {
    if (!_handlers.containsKey(kind)) {
      throw ArgumentError.value(kind, 'kind', 'no handler');
    }
    final now = _now();
    await _store.addPending(
      PendingWrite(
        commandId: commandId,
        part: part.path,
        kind: kind,
        body: body,
        createdAt: now,
        sendAfter: now.add(undoFor),
      ),
    );
    unawaited(flush());
  }

  /// Takes back a write that has not been sent. False when it is on its way,
  /// already gone, or sent once without an answer: then it can no longer be
  /// stopped here, and saying so would be untrue.
  Future<bool> takeBack(String commandId) async {
    if (_sending == commandId) return false;
    final waiting = await _store.pending();
    // Asked again: reading took a moment in which it may have left.
    if (_sending == commandId) return false;
    final mine = waiting.where((w) => w.commandId == commandId).firstOrNull;
    if (mine == null || !mine.waiting || mine.mayHaveArrived) return false;
    _takenBack.add(commandId);
    await _store.removePending(commandId);
    final before = (await _store.meta(_takenBackName) ?? '').split(' ');
    await _store.setMeta(
      _takenBackName,
      [commandId, ...before.take(_rememberedTakenBack)].join(' ').trim(),
    );
    return true;
  }

  /// In the store's meta: the commands taken back last. The one who waits for
  /// what comes of a write may be another part of the app than the one where
  /// it is taken back.
  static const _takenBackName = 'taken_back';
  static const _rememberedTakenBack = 9;

  /// Whether [commandId] left the queue because it was taken back, and not
  /// because it was sent.
  Future<bool> wasTakenBack(String commandId) async =>
      _takenBack.contains(commandId) ||
      (await _store.meta(_takenBackName) ?? '').contains(commandId);

  /// Never sent again, even by a round that read them a moment before.
  final _takenBack = <String>{};

  /// Forgets a refused write once the patient has read why.
  Future<void> acknowledge(String commandId) => _store.removePending(commandId);

  /// Sends what is waiting. Called on every return of the connection and of
  /// the app; calls that meet a run in progress join it, so nothing is sent
  /// twice side by side.
  Future<void> flush() {
    if (_closed) return Future.value();
    _timer?.cancel();
    if (_running case final running?) {
      _again = true;
      return running;
    }
    return _running = _run();
  }

  /// Stops sending; what waits stays in the store.
  Future<void> close() async {
    _closed = true;
    _timer?.cancel();
    await _running;
  }

  Future<void> _run() async {
    try {
      do {
        _again = false;
        if (!await _round()) {
          // Asked meanwhile: the connection came back during this round.
          if (_again) continue;
          _retryLater();
          return;
        }
        _failures = 0;
        await _waitForNext();
      } while (_again && !_closed);
    } on Object {
      // Closed while it was reading: the store is gone, and so is the work.
      if (!_closed) rethrow;
    } finally {
      // At once, not in a later microtask: a call in between would join a run
      // that no longer looks.
      _running = null;
    }
  }

  /// Sends everything that is due; false when something still waits for a
  /// better moment. A write that fails holds up only what was asked after it
  /// about the same part: another clinic's cancellation still leaves.
  Future<bool> _round() async {
    final tried = <String>{};
    final stuck = <String>{};
    while (!_closed) {
      final due = (await _store.pending()).where(
        (w) =>
            w.waiting &&
            !tried.contains(w.commandId) &&
            !_takenBack.contains(w.commandId) &&
            !stuck.contains(w.part) &&
            _isDue(w) &&
            _handlers.containsKey(w.kind),
      );
      if (due.isEmpty) return stuck.isEmpty;
      final write = due.first;
      tried.add(write.commandId);
      _sending = write.commandId;
      try {
        // Before it leaves: the app may be stopped while the server works.
        await _store.setMayHaveArrived(write.commandId, value: true);
        switch (await _handlers[write.kind]!(write)) {
          case PendingDone():
            await _store.removePending(write.commandId);
          case PendingRefused(:final code):
            await _store.refusePending(write.commandId, code);
          case PendingLater(unsent: true):
            if (!write.mayHaveArrived) {
              await _store.setMayHaveArrived(write.commandId, value: false);
            }
            return false;
          case PendingLater():
            stuck.add(write.part);
        }
      } on Object {
        // A handler that broke has decided nothing.
        stuck.add(write.part);
      } finally {
        _sending = null;
      }
    }
    return true;
  }

  /// Its time to be taken back is over. A phone whose clock was put back since
  /// would wait far too long, so a write «from the future» is due at once.
  bool _isDue(PendingWrite write) {
    final now = _now();
    return !write.sendAfter.isAfter(now) || write.createdAt.isAfter(now);
  }

  void _retryLater() {
    if (_closed) return;
    var wait = firstRetry * (1 << _failures.clamp(0, 10));
    if (wait > lastRetry) wait = lastRetry;
    _failures += 1;
    _wake(wait);
  }

  /// Wakes for the first write whose time to be taken back is still running.
  Future<void> _waitForNext() async {
    if (_closed) return;
    final now = _now();
    final times = [
      for (final w in await _store.pending())
        if (w.waiting && !_isDue(w)) w.sendAfter,
    ]..sort();
    if (times.isNotEmpty && !_closed) _wake(times.first.difference(now));
  }

  void _wake(Duration wait) {
    _timer?.cancel();
    _timer = Timer(wait, () => unawaited(flush()));
  }
}
