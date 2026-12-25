import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// How today's turn stands.
enum TurnState {
  /// Not arrived yet.
  coming,

  /// In the waiting room.
  waiting,

  /// «تفضّل»: called just now.
  called,

  /// With the doctor.
  inside,

  /// The visit is over.
  done,

  /// Called and not found: reception puts them back.
  passed,

  /// The doctor's day ended before the turn came.
  stopped,

  /// The doctor's day was called off.
  dayOff,

  /// The appointment was called off.
  cancelled,
}

/// Who recorded that the patient arrived.
enum Arrival {
  /// The patient, by the code on the screen.
  patient,

  /// Reception.
  staff,

  /// Reception took back what the patient recorded.
  undone,
}

/// Why it is late, once the clinic said so.
enum DelayReason {
  /// The doctor began late.
  lateStart,

  /// An emergency.
  emergency,

  /// A visit takes long.
  longVisit,

  /// Something else.
  other,
}

/// The live turn of an appointment, on its day.
@immutable
class Turn {
  /// As the clinic has it at [readAt].
  const new({
    required this.state,
    required this.startsAt,
    required this.shiftStartsAt,
    required this.room,
    required this.readAt,
    this.now,
    this.yours,
    this.ahead,
    this.estimated = false,
    this.expectedAt,
    this.delay,
    this.delayReason,
    this.arrival,
    this.calls = const [],
    this.leaveAt,
    this.near,
    this.travel,
    this.canCheckIn = false,
    this.canCancel = false,
    this.canSetAlerts = false,
  });

  /// Reads the server's own JSON, also as the store kept it.
  factory fromJson(Json json) => Turn.of(api.MyTurn.fromJson(json));

  /// From the server's model.
  factory of(api.MyTurn turn) => Turn(
    state: switch (turn.state) {
      api.MyTurnState.waiting => TurnState.waiting,
      api.MyTurnState.called => TurnState.called,
      api.MyTurnState.inRoom => TurnState.inside,
      api.MyTurnState.done => TurnState.done,
      api.MyTurnState.passed => TurnState.passed,
      api.MyTurnState.stopped => TurnState.stopped,
      api.MyTurnState.dayOff => TurnState.dayOff,
      api.MyTurnState.cancelled => TurnState.cancelled,
      _ => TurnState.coming,
    },
    startsAt: turn.startsAt,
    shiftStartsAt: turn.shiftStartsAt,
    room: turn.room,
    readAt: turn.updatedAt,
    now: turn.now,
    yours: turn.yours,
    ahead: turn.ahead,
    estimated: turn.aheadEstimated,
    expectedAt: turn.expectedAt,
    delay: switch (turn.delayMinutes) {
      null => null,
      final minutes => Duration(minutes: minutes),
    },
    delayReason: switch (turn.delayReason) {
      api.QueueDelayReason.lateStart => DelayReason.lateStart,
      api.QueueDelayReason.emergencyCase => DelayReason.emergency,
      api.QueueDelayReason.longProcedure => DelayReason.longVisit,
      null => null,
      _ => DelayReason.other,
    },
    arrival: switch (turn.arrival) {
      api.TurnArrival.patient => Arrival.patient,
      api.TurnArrival.staff => Arrival.staff,
      api.TurnArrival.undone => Arrival.undone,
      _ => null,
    },
    calls: [for (final call in turn.calls) call.at],
    leaveAt: turn.leaveAt,
    near: turn.alerts.near,
    travel: turn.alerts.travelMinutes,
    canCheckIn: turn.allowed.contains(api.MyTurnAct.checkIn),
    canCancel: turn.allowed.contains(api.MyTurnAct.cancel),
    canSetAlerts: turn.allowed.contains(api.MyTurnAct.alerts),
  );

  /// How it stands.
  final TurnState state;

  /// The appointment's time, or a number's expected time at booking.
  final DateTime startsAt;

  /// When the doctor begins.
  final DateTime shiftStartsAt;

  /// Where to go: the room, or the doctor's name.
  final String room;

  /// When the clinic said so.
  final DateTime readAt;

  /// The number inside; null before the first.
  final int? now;

  /// The patient's number; null of a time before they arrive.
  final int? yours;

  /// How many are before them.
  final int? ahead;

  /// Whether [ahead] counts numbers, because the patient has not arrived.
  final bool estimated;

  /// About when they go in.
  final DateTime? expectedAt;

  /// How late the doctor is; zero when the clinic did not say how long.
  final Duration? delay;

  /// Why.
  final DelayReason? delayReason;

  /// Whether and by whom they were said to be there.
  final Arrival? arrival;

  /// The call and its recalls, the first one first.
  final List<DateTime> calls;

  /// «متى أنطلق؟».
  final DateTime? leaveAt;

  /// Told when this many are before them; null: not told.
  final int? near;

  /// The way takes this many minutes; null: not told when to leave.
  final int? travel;

  /// «سجّل وصولي» is open.
  final bool canCheckIn;

  /// The number can still be given up.
  final bool canCancel;

  /// [near] and [travel] can be chosen.
  final bool canSetAlerts;

  /// Still to be seen: the figures move.
  bool get moving => state == TurnState.coming || state == TurnState.waiting;

  /// Nothing more comes of it today.
  bool get over => switch (state) {
    TurnState.done ||
    TurnState.stopped ||
    TurnState.dayOff ||
    TurnState.cancelled => true,
    _ => false,
  };

  /// «اقترب دورك»: no more are before them than they asked to be told at.
  bool get isNear => switch ((ahead, near)) {
    (final ahead?, final near?) => moving && ahead <= near,
    _ => false,
  };
}
