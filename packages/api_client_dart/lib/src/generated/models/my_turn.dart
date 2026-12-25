// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'my_turn_act.dart';
import 'my_turn_state.dart';
import 'queue_delay_reason.dart';
import 'turn_alerts.dart';
import 'turn_arrival.dart';
import 'turn_call.dart';

part 'my_turn.g.dart';

@JsonSerializable()
class MyTurn {
  const MyTurn({
    required this.ahead,
    required this.aheadEstimated,
    required this.alerts,
    required this.allowed,
    required this.arrival,
    required this.calls,
    required this.delayMinutes,
    required this.delayReason,
    required this.expectedAt,
    required this.leaveAt,
    required this.now,
    required this.room,
    required this.shiftStartsAt,
    required this.startsAt,
    required this.state,
    required this.updatedAt,
    required this.yours,
  });

  factory MyTurn.fromJson(Map<String, Object?> json) => _$MyTurnFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? ahead;
  final bool aheadEstimated;
  final TurnAlerts alerts;
  final List<MyTurnAct> allowed;
  @JsonKey(includeIfNull: true)
  final TurnArrival? arrival;
  final List<TurnCall> calls;
  @JsonKey(includeIfNull: true)
  final int? delayMinutes;
  @JsonKey(includeIfNull: true)
  final QueueDelayReason? delayReason;
  @JsonKey(includeIfNull: true)
  final DateTime? expectedAt;
  @JsonKey(includeIfNull: true)
  final DateTime? leaveAt;
  @JsonKey(includeIfNull: true)
  final int? now;
  final String room;
  final DateTime shiftStartsAt;
  final DateTime startsAt;
  final MyTurnState state;
  final DateTime updatedAt;
  @JsonKey(includeIfNull: true)
  final int? yours;

  Map<String, Object?> toJson() => _$MyTurnToJson(this);
}
