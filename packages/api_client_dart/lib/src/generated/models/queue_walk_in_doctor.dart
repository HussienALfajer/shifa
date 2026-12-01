// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_room.dart';
import 'queue_walk_in_rule_view.dart';
import 'queue_walk_in_unavailable.dart';
import 'shift_mode.dart';

part 'queue_walk_in_doctor.g.dart';

@JsonSerializable()
class QueueWalkInDoctor {
  const QueueWalkInDoctor({
    required this.ahead,
    required this.available,
    required this.delayMinutes,
    required this.expectedAt,
    required this.memberId,
    required this.mode,
    required this.name,
    required this.nextNumber,
    required this.overCapacity,
    required this.placeAfter,
    required this.queueId,
    required this.reason,
    required this.room,
    required this.rule,
    required this.startsAt,
  });

  factory QueueWalkInDoctor.fromJson(Map<String, Object?> json) =>
      _$QueueWalkInDoctorFromJson(json);

  final int ahead;
  final bool available;
  @JsonKey(includeIfNull: true)
  final int? delayMinutes;
  @JsonKey(includeIfNull: true)
  final DateTime? expectedAt;
  final String memberId;
  final ShiftMode mode;
  final String name;
  final int nextNumber;
  final bool overCapacity;
  final List<String> placeAfter;
  final String queueId;
  @JsonKey(includeIfNull: true)
  final QueueWalkInUnavailable? reason;
  @JsonKey(includeIfNull: true)
  final QueueRoom? room;
  final QueueWalkInRuleView rule;
  @JsonKey(includeIfNull: true)
  final DateTime? startsAt;

  Map<String, Object?> toJson() => _$QueueWalkInDoctorToJson(this);
}
